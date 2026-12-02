<script setup lang="ts">
import { dismissToast, toasts } from '../toast';
</script>

<template>
  <div class="im-toaster" aria-live="polite">
    <TransitionGroup name="im-toast">
      <button
        v-for="item in toasts"
        :key="item.id"
        type="button"
        class="im-toast"
        :class="`im-toast--${item.tone}`"
        @click="dismissToast(item.id)"
      >
        {{ item.text }}
      </button>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.im-toaster {
  position: fixed;
  right: 24px;
  bottom: calc(24px + var(--im-safe-bottom));
  z-index: 3000;
  display: flex;
  max-width: min(420px, calc(100vw - 32px));
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: none;
}
.im-toast {
  padding: 13px 18px;
  border: 0;
  border-radius: 14px;
  background: var(--im-ink);
  box-shadow: 0 12px 28px -10px rgba(10, 24, 16, .5);
  color: #fff;
  font: 700 14px/1.4 var(--im-font);
  text-align: left;
  cursor: pointer;
  pointer-events: auto;
}
.im-toast--good { background: var(--im-plum); }
.im-toast--bad { background: var(--im-red); }
.im-toast--warn { background: var(--im-sun); color: var(--im-ink); }
.im-toast-enter-active, .im-toast-leave-active { transition: opacity .25s, transform .25s; }
.im-toast-enter-from, .im-toast-leave-to { opacity: 0; transform: translateY(10px); }
@media (max-width: 719px) {
  .im-toaster { right: 16px; left: 16px; max-width: none; align-items: stretch; }
}
</style>
