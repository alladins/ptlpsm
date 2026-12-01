<!--
  생산일지 확인·사유 입력 모달 (window.confirm / prompt 대신)

  - requireReason=true 이면 사유 입력칸이 나오고, 비어 있으면 [확인] 이 눌리지 않는다 (반려·승인 취소)
-->
<template>
  <Teleport to="body">
    <div v-if="open" class="pl-modal-overlay" @click.self="emit('close')">
      <div class="pl-modal" role="dialog" aria-modal="true">
        <div class="pl-modal-head">
          <span>{{ title }}</span>
          <button type="button" class="pl-icon-btn" aria-label="닫기" @click="emit('close')">
            <i class="fas fa-times" />
          </button>
        </div>
        <div class="pl-modal-body">
          <p v-if="message" class="msg">{{ message }}</p>
          <template v-if="requireReason">
            <label class="reason-label" for="pl-reason">사유 <b class="req">*</b></label>
            <textarea
              id="pl-reason"
              v-model="reason"
              class="reason"
              rows="4"
              :placeholder="reasonPlaceholder"
            />
            <p v-if="touched && !reason.trim()" class="err">사유를 입력하세요.</p>
          </template>
        </div>
        <div class="pl-modal-foot">
          <button type="button" class="pl-btn" :disabled="busy" @click="emit('close')">취소</button>
          <button
            type="button"
            class="pl-btn"
            :class="danger ? 'danger' : 'primary'"
            :disabled="busy"
            @click="onConfirm"
          >
            <i v-if="busy" class="fas fa-spinner fa-spin" />
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

interface Props {
  open: boolean
  title: string
  message?: string
  confirmLabel?: string
  requireReason?: boolean
  reasonPlaceholder?: string
  danger?: boolean
  busy?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  message: '',
  confirmLabel: '확인',
  requireReason: false,
  reasonPlaceholder: '',
  danger: false,
  busy: false
})

const emit = defineEmits<{ close: [], confirm: [reason: string] }>()

const reason = ref('')
const touched = ref(false)

watch(() => props.open, (v) => {
  if (v) { reason.value = ''; touched.value = false }
})

function onConfirm () {
  touched.value = true
  if (props.requireReason && !reason.value.trim()) { return }
  emit('confirm', reason.value.trim())
}
</script>

<style scoped>
@import '@/assets/css/production-log.css';

.msg { white-space: pre-line; color: #374151; margin: 0 0 12px; line-height: 1.6; }
.reason-label { display: block; font-size: 0.85rem; font-weight: 600; margin-bottom: 4px; }
.req { color: #dc2626; }
.reason {
  width: 100%;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: 8px;
  font-size: 0.9rem;
  box-sizing: border-box;
}
.err { color: #dc2626; font-size: 0.8rem; margin: 4px 0 0; }
</style>
