<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { Eye, EyeOff } from '@lucide/vue';

/**
 * A labelled text field: the label above, a white box with a hairline
 * border, a hint or an error below. A password field carries an eye button
 * that shows what was typed, so a long password can be checked before it is
 * sent.
 */
const props = withDefaults(
  defineProps<{
    label: string;
    modelValue: string | number | null | undefined;
    type?: string;
    inputmode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'search' | 'url';
    placeholder?: string;
    autocomplete?: string;
    error?: string;
    hint?: string;
    multiline?: boolean;
    rows?: number;
    maxlength?: number;
    disabled?: boolean;
    required?: boolean;
    readonly?: boolean;
  }>(),
  { type: 'text', rows: 4 },
);
const emit = defineEmits<{ 'update:modelValue': [value: string]; blur: [] }>();
const id = useId();
const revealed = ref(false);
const isPassword = computed(() => props.type === 'password');
const inputType = computed(() => (isPassword.value && revealed.value ? 'text' : props.type));
const describedBy = computed(() => (props.error ? `${id}-error` : props.hint ? `${id}-hint` : undefined));

function input(event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement | HTMLTextAreaElement).value);
}
</script>

<template>
  <div class="im-field" :class="{ 'im-field--error': error, 'im-field--disabled': disabled }">
    <label :for="id" class="im-field-label">{{ label }}<span v-if="required" class="im-field-required" aria-hidden="true"> *</span></label>
    <div class="im-field-box">
      <textarea
        v-if="multiline"
        :id="id"
        :value="modelValue ?? ''"
        :placeholder="placeholder"
        :maxlength="maxlength"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :rows="rows"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        @input="input"
        @blur="emit('blur')"
      />
      <input
        v-else
        :id="id"
        :value="modelValue ?? ''"
        :type="inputType"
        :inputmode="inputmode"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        :maxlength="maxlength"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        @input="input"
        @blur="emit('blur')"
      />
      <button
        v-if="isPassword"
        type="button"
        class="im-field-reveal"
        :aria-label="revealed ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
        :aria-pressed="revealed"
        :disabled="disabled"
        @mousedown.prevent
        @click="revealed = !revealed"
      >
        <EyeOff v-if="revealed" :size="19" />
        <Eye v-else :size="19" />
      </button>
      <slot name="trail" />
    </div>
    <p v-if="error" :id="`${id}-error`" class="im-field-error" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-hint`" class="im-field-hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.im-field { display: grid; gap: 7px; min-width: 0; }
.im-field-label { color: var(--im-ink); font-size: 14px; font-weight: 700; }
.im-field-required { color: var(--im-paud); }
.im-field-box {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 46px;
  padding: 0 4px 0 14px;
  border: 1.5px solid var(--im-line);
  border-radius: 12px;
  background: var(--im-card);
  transition: border-color .15s, box-shadow .15s;
}
.im-field-box:focus-within { border-color: var(--im-plum); box-shadow: var(--im-focus); }
.im-field input, .im-field textarea {
  width: 100%;
  min-width: 0;
  padding: 11px 10px 11px 0;
  border: 0;
  outline: 0;
  background: none;
  font-size: 15px;
  line-height: 22px;
}
.im-field textarea { resize: vertical; }
.im-field input::placeholder, .im-field textarea::placeholder { color: var(--im-faint); }
.im-field-reveal { display: grid; flex: none; width: 38px; height: 38px; place-items: center; border-radius: 9px; color: var(--im-mute); }
.im-field-reveal:hover { background: var(--im-paper-2); color: var(--im-ink); }
.im-field--error .im-field-box { border-color: var(--im-red); }
.im-field--error .im-field-box:focus-within { box-shadow: 0 0 0 3px rgba(180, 50, 31, .16); }
.im-field--disabled .im-field-box { background: var(--im-paper-2); }
.im-field-error { margin: 0; color: var(--im-red); font-size: 13.5px; font-weight: 600; }
.im-field-hint { margin: 0; color: var(--im-mute); font-size: 13.5px; }
</style>
