import { randomUUID } from 'node:crypto';
import { getCookie } from 'hono/cookie';
import { Hono } from 'hono';
import type { Context } from 'hono';
import {
  applicationInputSchema,
  applicationQuerySchema,
  DOCUMENT_KINDS,
  DOCUMENT_MAX_BYTES,
  documentRequirements,
  exportQuerySchema,
  LEVEL_LABEL,
  LEVELS,
  ppdbSettingsUpdateSchema,
  registrationSeason,
  reviewSchema,
  schoolToday,
  type ApplicationPage,
  type DocumentKind,
  type Level,
  type PpdbForm,
  type Receipt,
} from '../contract';
import { createGuard, jsonInput, publicRoute, queryInput, validationErrors } from '../../../shared/security';
import type { RoutePolicy } from '../../../shared/security';
import { documentKey, prepareDocuments, removeDocuments, storeDocuments } from './documents';
import { toCsv, toXlsx } from './export';
import { checkFormToken, issueFormToken } from './form-token';
import type { PpdbServerHost } from './host';
import {
  countApplications,
  deleteApplication,
  exportApplications,
  findApplication,
  formKey,
  insertApplication,
  isRegistered,
  listApplications,
  readPpdbSettings,
  reviewApplication,
  savePpdbSettings,
} from './repository';

/** A registration's answers are small; its documents are at most four files within the per-file limit. */
export const PPDB_ROUTE_POLICIES = [
  { path: '/applications', method: 'POST', bodyMaxBytes: DOCUMENT_KINDS.length * DOCUMENT_MAX_BYTES + 256 * 1024 },
] as const satisfies readonly RoutePolicy[];

function refuse(context: Context, status: 400 | 403 | 404 | 409 | 500, message: string, code: string, extra: object = {}) {
  return context.json({ success: false as const, message, code, ...extra }, status);
}

const notFound = (context: Context) => refuse(context, 404, 'Registration not found', 'APPLICATION_NOT_FOUND');

/**
 * The public form (`GET /form`, `POST /applications`) and the committee's
 * API: the list and export need ppdb.view; reviewing, deleting and the
 * settings need ppdb.manage.
 */
export function createPpdbRoutes(host: PpdbServerHost) {
  const now = () => host.now?.() ?? Date.now();
  const guard = createGuard(
    (context) => host.resolveActor(getCookie(context, host.sessionCookieName)),
    (actor, rule) => host.allows(actor.id, rule),
  );
  const canView = guard.allow(host.access.view);
  const canManage = guard.allow(host.access.manage);
  const submitLimit = host.submitLimit ?? (async (_context, next) => next());

  return new Hono()
    .get('/form', publicRoute, (context) => {
      const { settings } = readPpdbSettings();
      context.header('Cache-Control', 'no-store');
      const levels = Object.fromEntries(
        LEVELS.map((level) => {
          const { nextSteps: _nextSteps, groupLink: _groupLink, ...announcement } = settings.levels[level];
          return [level, announcement];
        }),
      ) as PpdbForm['levels'];
      const anyOpen = LEVELS.some((level) => settings.levels[level].open);
      const form: PpdbForm = { academicYear: settings.academicYear, levels, token: anyOpen ? issueFormToken(formKey(), now()) : '' };
      return context.json({ success: true as const, message: 'OK', data: form });
    })
    .post('/applications', publicRoute, submitLimit, async (context) => {
      const { settings } = readPpdbSettings();
      if (!LEVELS.some((level) => settings.levels[level].open)) return refuse(context, 403, 'Registration is closed', 'PPDB_CLOSED');
      // The answers come as JSON in the `data` field, each document as a file named after its kind.
      let form: Record<string, string | File> = {};
      try {
        form = (await context.req.parseBody()) as Record<string, string | File>;
      } catch {
        form = {};
      }
      let body: unknown = {};
      try {
        body = typeof form.data === 'string' ? JSON.parse(form.data) : {};
      } catch {
        body = {};
      }
      const spam = (body ?? {}) as { website?: unknown; token?: unknown; level?: unknown };
      // People never see the website field; only form-filling scripts write in it.
      if (typeof spam.website === 'string' && spam.website.trim() !== '') return refuse(context, 400, 'Registration refused', 'SPAM_REFUSED');
      const token = checkFormToken(formKey(), typeof spam.token === 'string' ? spam.token : '', now());
      if (token === 'too-fast' || token === 'invalid') return refuse(context, 400, 'Registration refused', 'SPAM_REFUSED');
      if (token === 'expired') return refuse(context, 409, 'The form was opened too long ago; reload it', 'FORM_EXPIRED');

      const files: Partial<Record<DocumentKind, File>> = {};
      for (const kind of DOCUMENT_KINDS) {
        // parseBody gives text fields as strings and files as File objects.
        const file = form[kind];
        if (file && typeof file !== 'string' && file.size > 0) files[kind] = file;
      }
      const parsed = applicationInputSchema.safeParse(body);
      if (!parsed.success) {
        // Report the missing documents with the answers, so a family fixes everything in one go.
        const errors = validationErrors(parsed.error);
        const level = (LEVELS as readonly unknown[]).includes(spam.level) ? (spam.level as Level) : null;
        for (const requirement of level ? documentRequirements(level, settings.levels[level], schoolToday(now())) : []) {
          if (requirement.required && !files[requirement.kind]) errors[`documents.${requirement.kind}`] = ['Berkas ini wajib diunggah'];
        }
        return context.json({ success: false as const, message: 'Validation failed', code: 'VALIDATION_ERROR' as const, errors }, 422);
      }
      const { website: _website, token: _token, agreement: _agreement, ...values } = parsed.data;
      const level = settings.levels[values.level];
      if (!level.open) return refuse(context, 403, `Registration for ${LEVEL_LABEL[values.level]} is closed`, 'PPDB_CLOSED');
      const season = registrationSeason(settings.academicYear, now());
      const duplicate = () => refuse(context, 409, `This NIK is already registered for ${LEVEL_LABEL[values.level]} this season`, 'ALREADY_REGISTERED');
      if (isRegistered(values.level, season, values.student.nik)) return duplicate();

      // What the form asked this family for: the committee's choice, and no transfer proof in a free wave.
      const requirements = documentRequirements(values.level, level, schoolToday(now()));
      const prepared = await prepareDocuments(requirements, files);
      if (!prepared.ok) return context.json({ success: false as const, message: 'Validation failed', code: 'VALIDATION_ERROR' as const, errors: prepared.errors }, 422);
      const id = randomUUID();
      let documents;
      try {
        documents = await storeDocuments(host.storage, id, prepared.documents);
      } catch {
        return refuse(context, 500, 'The documents could not be saved; send the form again', 'UPLOAD_FAILED');
      }
      const requested = requirements.map(({ kind, required }) => ({ kind, required }));
      const result = insertApplication(values, season, now(), { id, documents, requested });
      if (result.status === 'duplicate') {
        // Another send of the same child won the race: this one's files go.
        await removeDocuments(host.storage, id, documents);
        return duplicate();
      }
      const { application } = result;
      const receipt: Receipt = {
        code: application.code,
        level: application.level,
        group: application.group,
        name: application.student.name,
        createdAt: application.createdAt,
        nextSteps: level.nextSteps,
        groupLink: level.groupLink,
        confirm: level.contacts[0] ?? null,
      };
      return context.json({ success: true as const, message: 'Registered', data: { receipt } }, 201);
    })
    .get('/applications', canView, queryInput(applicationQuerySchema), (context) => {
      const query = context.req.valid('query');
      const { items, total } = listApplications(query);
      const page: ApplicationPage = { items, total, page: query.page, limit: query.limit, counts: countApplications() };
      return context.json({ success: true as const, message: 'OK', data: page });
    })
    .get('/applications/export', canView, queryInput(exportQuerySchema), (context) => {
      const actor = guard.actor(context);
      const { format, ...filter } = context.req.valid('query');
      const applications = exportApplications(filter);
      const stamp = new Date(now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const name = `pendaftar-ppdb${filter.level ? `-${filter.level}` : ''}-${stamp}.${format}`;
      host.report({
        action: 'ppdb.exported',
        resource: 'ppdb',
        actorId: actor.id,
        targetId: null,
        targetLabel: `${applications.length} pendaftar${filter.level ? ` ${LEVEL_LABEL[filter.level]}` : ''}`,
        metadata: { format, level: filter.level ?? 'semua', count: applications.length },
      });
      context.header('Cache-Control', 'no-store');
      context.header('Content-Disposition', `attachment; filename="${name}"`);
      if (format === 'csv') {
        context.header('Content-Type', 'text/csv; charset=utf-8');
        return context.body(new Uint8Array(toCsv(applications)));
      }
      context.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      return context.body(new Uint8Array(toXlsx(applications)));
    })
    .get('/applications/:id', canView, (context) => {
      const application = findApplication(context.req.param('id'));
      if (!application) return notFound(context);
      return context.json({ success: true as const, message: 'OK', data: { application } });
    })
    .get('/applications/:id/documents/:kind', canView, async (context) => {
      const application = findApplication(context.req.param('id'));
      if (!application) return notFound(context);
      const item = application.documents.find((document) => document.kind === context.req.param('kind'));
      const stored = item ? await host.storage.get(documentKey(application.id, item)).catch(() => undefined) : undefined;
      if (!item || !stored) return refuse(context, 404, 'Document not found', 'DOCUMENT_NOT_FOUND');
      const name = `${application.code}-${item.kind}.${item.type === 'application/pdf' ? 'pdf' : 'jpg'}`;
      return new Response(Buffer.from(stored.data), {
        headers: {
          'Content-Type': item.type,
          'Content-Length': String(stored.size),
          'Content-Disposition': `inline; filename="${name}"`,
          // Family documents: never kept by a shared cache or the browser's disk cache.
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    })
    .patch('/applications/:id', canManage, jsonInput(reviewSchema), (context) => {
      const actor = guard.actor(context);
      const input = context.req.valid('json');
      const result = reviewApplication(context.req.param('id'), { status: input.status, note: input.note }, input.revision, now());
      if (result.status === 'missing') return notFound(context);
      if (result.status === 'stale') {
        return refuse(context, 409, 'Someone else changed this registration since you opened it', 'STALE_REVISION', { current: result.application });
      }
      const { application } = result;
      host.report({ action: 'ppdb.reviewed', resource: 'ppdb', actorId: actor.id, targetId: application.id, targetLabel: application.code, metadata: { status: application.status } });
      return context.json({ success: true as const, message: 'Saved', data: { application } });
    })
    .delete('/applications/:id', canManage, async (context) => {
      const actor = guard.actor(context);
      const removed = deleteApplication(context.req.param('id'));
      if (!removed) return notFound(context);
      await removeDocuments(host.storage, removed.id, removed.documents);
      host.report({ action: 'ppdb.deleted', resource: 'ppdb', actorId: actor.id, targetId: removed.id, targetLabel: removed.code, metadata: { level: removed.level } });
      return context.json({ success: true as const, message: 'Deleted', data: { id: removed.id } });
    })
    .get('/settings', canManage, (context) => context.json({ success: true as const, message: 'OK', data: { record: readPpdbSettings() } }))
    .put('/settings', canManage, jsonInput(ppdbSettingsUpdateSchema), (context) => {
      const actor = guard.actor(context);
      const input = context.req.valid('json');
      const result = savePpdbSettings(input.settings, input.revision, actor.id, now());
      if (result.status === 'stale') {
        return refuse(context, 409, 'Someone else changed these settings since you opened them', 'STALE_REVISION', { current: result.record });
      }
      host.report({
        action: 'ppdb.configured',
        resource: 'ppdb',
        actorId: actor.id,
        targetId: null,
        targetLabel: LEVELS.map((level) => `${LEVEL_LABEL[level]} ${input.settings.levels[level].open ? 'dibuka' : 'ditutup'}`).join(', '),
        metadata: { sd: input.settings.levels.sd.open, paud: input.settings.levels.paud.open },
      });
      return context.json({ success: true as const, message: 'Saved', data: { record: result.record } });
    });
}
