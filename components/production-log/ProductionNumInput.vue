<!--
  생산일지 숫자 입력칸

  ⚠ v-model.number 를 쓰지 않는다 — 빈칸이 '' 로 남거나 0 이 빈칸 취급되는 함정이 있다.
    여기서는 «빈칸 = null, 0 = 0» 을 지킨다. 숫자가 아닌 글자는 반영하지 않는다.
  입력 중(예: "12.")에도 커서가 튀지 않도록 글자는 따로 들고 있다가, 밖에서 값이 바뀔 때만 맞춘다.
-->
<template>
  <input
    class="pl-in"
    type="text"
    :inputmode="integer ? 'numeric' : 'decimal'"
    :value="text"
    :readonly="readonly"
    :placeholder="placeholder"
    :aria-label="label || undefined"
    autocomplete="off"
    @input="onInput"
    @blur="onBlur"
  >
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

interface Props {
  modelValue?: number | null
  readonly?: boolean
  /** 정수만 (매수·일수 등) */
  integer?: boolean
  /** 음수 허용 여부 */
  allowNegative?: boolean
  placeholder?: string
  label?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  readonly: false,
  integer: false,
  allowNegative: false,
  placeholder: '',
  label: ''
})

const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const toText = (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? '' : String(v))
const text = ref(toText(props.modelValue))

watch(() => props.modelValue, (v) => {
  // 지금 글자를 숫자로 바꾼 값과 같으면 그대로 둔다 (입력 중 "12." 보호)
  const cur = parse(text.value)
  if (cur.ok && cur.value === (v ?? null)) { return }
  text.value = toText(v)
})

function parse (raw: string): { ok: boolean, value: number | null } {
  const s = raw.replace(/,/g, '').trim()
  if (s === '') { return { ok: true, value: null } }
  const re = props.integer
    ? (props.allowNegative ? /^-?\d+$/ : /^\d+$/)
    : (props.allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/)
  if (!re.test(s) || s === '.' || s === '-' || s === '-.') { return { ok: false, value: null } }
  const n = Number(s)
  return Number.isFinite(n) ? { ok: true, value: n } : { ok: false, value: null }
}

function onInput (e: Event) {
  const el = e.target as HTMLInputElement
  text.value = el.value
  const r = parse(el.value)
  if (r.ok) { emit('update:modelValue', r.value) }
}

function onBlur () {
  // 잘못된 글자가 남아 있으면 마지막 정상 값으로 되돌린다
  const r = parse(text.value)
  if (!r.ok) { text.value = toText(props.modelValue) }
}
</script>

<style scoped>
@import '@/assets/css/production-log.css';
</style>
