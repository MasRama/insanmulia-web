<script setup lang="ts">
import { ArrowRight, MessageCircle } from '@lucide/vue';
import { RouterLink } from 'vue-router';
import { siteRouteName, SITE_PORTAL_NAMES, type SitePortal } from '../../site-map';
import { LOGO } from '../site';

/** The PPDB block in the portal's colour: one registration for both schools, or a school's own invitation. */
const props = defineProps<{ portal: SitePortal; whatsapp?: string | null }>();
const ppdb = (jenjang: 'sd' | 'paud') => ({ name: siteRouteName('yayasan', 'ppdb'), query: { jenjang } });
const school = props.portal === 'yayasan' ? null : props.portal;
</script>

<template>
  <section class="s-sec">
    <div class="s-wrap">
      <div class="s-ppdb">
        <div>
          <div class="s-kick">{{ school ? `PPDB ${SITE_PORTAL_NAMES[school].short}` : 'PPDB Insan Mulia' }}</div>
          <h2>{{ school ? 'Bergabung bersama kami.' : 'Satu pendaftaran untuk PAUD dan SDIT.' }}</h2>
          <p v-if="school">Baca pengumuman, biaya, dan jadwal gelombang, lalu daftar online atau datang langsung ke {{ SITE_PORTAL_NAMES[school].name }}.</p>
          <p v-else>Pilih jenjang, baca pengumuman dan biayanya, lalu isi formulir online atau datang langsung ke sekolah.</p>
        </div>
        <div class="s-choice">
          <template v-for="level in school ? [school] : (['paud', 'sd'] as const)" :key="level">
            <RouterLink :to="ppdb(level)" class="s-ch">
              <span class="s-ch-logo"><img :src="LOGO[level]" alt="" width="56" height="56" loading="lazy" /></span>
              <span><b>{{ SITE_PORTAL_NAMES[level].short }}</b><small>{{ level === 'paud' ? 'KB, TK A, dan TK B' : 'Kelas 1 sampai 6' }}</small></span>
              <span class="s-ch-go" aria-hidden="true"><ArrowRight :size="20" /></span>
            </RouterLink>
          </template>
          <a v-if="school && whatsapp" :href="whatsapp" target="_blank" rel="noopener noreferrer" class="s-ch">
            <span class="s-ch-logo"><MessageCircle :size="26" aria-hidden="true" /></span>
            <span><b>Tanya panitia PPDB</b><small>Lewat WhatsApp</small></span>
            <span class="s-ch-go" aria-hidden="true"><ArrowRight :size="20" /></span>
          </a>
        </div>
      </div>
    </div>
  </section>
</template>
