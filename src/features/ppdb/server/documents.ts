import sharp from 'sharp';
import type { AssetStorage } from '../../../shared/storage';
import { DOCUMENT_MAX_BYTES, type DocumentKind, type DocumentRequirement, type StoredDocument } from '../contract';

/** Where a registration's document lives in storage. Never under media/, so the public file route cannot reach it. */
export function documentKey(applicationId: string, item: Pick<StoredDocument, 'kind' | 'type'>): string {
  return `ppdb/${applicationId}/${item.kind}.${item.type === 'application/pdf' ? 'pdf' : 'jpg'}`;
}

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d];
const startsWith = (bytes: Uint8Array, signature: readonly number[]) => bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte);
const isWebp = (bytes: Uint8Array) => bytes.length >= 12 && Buffer.from(bytes.subarray(0, 4)).toString('ascii') === 'RIFF' && Buffer.from(bytes.subarray(8, 12)).toString('ascii') === 'WEBP';

/** What the bytes are; the file name and the type the browser claims decide nothing. */
function sniff(bytes: Uint8Array): 'image' | 'pdf' | null {
  if (startsWith(bytes, PDF)) return 'pdf';
  if (startsWith(bytes, JPEG) || startsWith(bytes, PNG) || isWebp(bytes)) return 'image';
  return null;
}

/** The longest side a document photo is kept at: KK and akta stay readable when printed on A4. */
const PHOTO_MAX_SIDE = 2400;

export interface PreparedDocument {
  kind: DocumentKind;
  type: StoredDocument['type'];
  data: Buffer;
}

export type PreparedDocuments = { ok: true; documents: PreparedDocument[] } | { ok: false; errors: Record<string, string[]> };

/**
 * Checks the files sent with a registration against what its form asks for
 * (`documentRequirements`): each required one present, each a photo or a PDF within the size
 * limit. Photos come back upright, at most 2400 px, as JPEG without their
 * metadata (a phone photo carries where it was taken); PDFs are kept as
 * sent. Files the school does not ask for are ignored.
 */
export async function prepareDocuments(requirements: readonly DocumentRequirement[], files: Partial<Record<DocumentKind, File>>): Promise<PreparedDocuments> {
  const errors: Record<string, string[]> = {};
  const documents: PreparedDocument[] = [];
  for (const requirement of requirements) {
    const path = `documents.${requirement.kind}`;
    const file = files[requirement.kind];
    if (!file || file.size === 0) {
      if (requirement.required) errors[path] = ['Berkas ini wajib diunggah'];
      continue;
    }
    if (file.size > DOCUMENT_MAX_BYTES) {
      errors[path] = [`Ukuran file paling besar ${DOCUMENT_MAX_BYTES / 1024 / 1024} MB`];
      continue;
    }
    const data = Buffer.from(await file.arrayBuffer());
    const kind = sniff(data.subarray(0, 16));
    if (kind === 'pdf') {
      documents.push({ kind: requirement.kind, type: 'application/pdf', data });
      continue;
    }
    if (kind === 'image') {
      try {
        const photo = await sharp(data, { failOn: 'error' })
          .rotate()
          .resize({ width: PHOTO_MAX_SIDE, height: PHOTO_MAX_SIDE, fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 84, mozjpeg: true })
          .toBuffer();
        documents.push({ kind: requirement.kind, type: 'image/jpeg', data: photo });
        continue;
      } catch {
        // Fall through: a damaged picture is refused like any other unreadable file.
      }
    }
    errors[path] = ['Kirim foto (JPG atau PNG) atau file PDF'];
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, documents };
}

/** Writes a registration's documents; on any failure, removes what was written and throws. */
export async function storeDocuments(storage: AssetStorage, applicationId: string, documents: readonly PreparedDocument[]): Promise<StoredDocument[]> {
  const written: string[] = [];
  try {
    for (const item of documents) {
      const key = documentKey(applicationId, item);
      await storage.put({ key, data: item.data, contentType: item.type });
      written.push(key);
    }
  } catch (error) {
    await Promise.all(written.map((key) => storage.delete(key).catch(() => false)));
    throw error;
  }
  return documents.map((item) => ({ kind: item.kind, type: item.type, size: item.data.length }));
}

/** Removes a registration's documents from storage. A file already gone is not an error. */
export async function removeDocuments(storage: AssetStorage, applicationId: string, documents: readonly StoredDocument[]): Promise<void> {
  await Promise.all(documents.map((item) => storage.delete(documentKey(applicationId, item)).catch(() => false)));
}
