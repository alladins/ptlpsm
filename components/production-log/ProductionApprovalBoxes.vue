<!--
  결재 칸 (담당·검토·확인·승인) + 결재 이력

  종이 양식 오른쪽 위 결재란과 같은 모양. 칸마다 지정자 이름 / 실제 처리자 + 처리일.
  결재선에서 비운 단계는 사선(건너뜀)으로 표시.
-->
<template>
  <div class="approval">
    <div class="boxes" role="table" aria-label="결재 칸">
      <div
        v-for="b in normalizedBoxes"
        :key="b.role"
        class="box"
        :class="{ skipped: b.skipped, done: !!b.actedAt }"
        role="cell"
      >
        <div class="box-label">{{ b.label }}</div>
        <div class="box-body">
          <template v-if="b.skipped">
            <span class="skip-mark" title="결재선에서 비운 단계 — 건너뜀">-</span>
          </template>
          <template v-else>
            <div class="name">{{ b.actedUserName || b.assignedUserName || '' }}</div>
            <div v-if="b.actedAt" class="date">{{ shortDate(b.actedAt) }}</div>
            <div v-if="b.onBehalf" class="behalf">대리</div>
            <div v-else-if="!b.actedAt && b.assignedUserName" class="wait">대기</div>
          </template>
        </div>
      </div>
    </div>

    <div v-if="history.length > 0" class="history">
      <button type="button" class="history-toggle" :aria-expanded="showHistory" @click="showHistory = !showHistory">
        <i class="fas" :class="showHistory ? 'fa-chevron-up' : 'fa-chevron-down'" />
        결재 이력 {{ history.length }}건
      </button>
      <ol v-if="showHistory" class="history-list">
        <li v-for="h in history" :key="h.approvalId">
          <span class="h-step" :class="`step-${h.step}`">{{ stepLabel(h.step) }}</span>
          <span class="h-who">{{ h.userName || '-' }}<em v-if="h.onBehalf"> (대리 처리)</em></span>
          <span class="h-when">{{ formatDateTime(h.actedAt) }}</span>
          <span v-if="h.reason" class="h-reason">사유: {{ h.reason }}</span>
        </li>
      </ol>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatDateTime, utcToKstDateString } from '~/utils/format'
import { APPROVAL_STEP_LABELS } from '~/services/production-log.service'
import type { ApprovalBox, ApprovalHistory, ApprovalStep } from '~/services/production-log.service'

interface Props {
  boxes?: ApprovalBox[]
  history?: ApprovalHistory[]
}
const props = withDefaults(defineProps<Props>(), {
  boxes: () => [],
  history: () => []
})

const showHistory = ref(false)

const DEFAULT_BOXES: ApprovalBox[] = [
  { role: 'WRITER', label: '담당', assignedUserId: null, assignedUserName: null, skipped: false, actedUserName: null, actedAt: null, onBehalf: false },
  { role: 'REVIEWER', label: '검토', assignedUserId: null, assignedUserName: null, skipped: false, actedUserName: null, actedAt: null, onBehalf: false },
  { role: 'CONFIRMER', label: '확인', assignedUserId: null, assignedUserName: null, skipped: false, actedUserName: null, actedAt: null, onBehalf: false },
  { role: 'APPROVER', label: '승인', assignedUserId: null, assignedUserName: null, skipped: false, actedUserName: null, actedAt: null, onBehalf: false }
]

const normalizedBoxes = computed(() => (props.boxes && props.boxes.length === 4 ? props.boxes : DEFAULT_BOXES))

/** UTC 일시 → KST «MM/DD» */
function shortDate (v: string | null): string {
  if (!v) { return '' }
  const d = utcToKstDateString(v)
  return d ? d.slice(5).replace('-', '/') : ''
}

function stepLabel (s: ApprovalStep): string {
  return APPROVAL_STEP_LABELS[s] || s
}
</script>

<style scoped>
@import '@/assets/css/production-log.css';

.approval { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.boxes {
  display: grid;
  grid-template-columns: repeat(4, 76px);
  border: 1px solid #374151;
}
.box { border-left: 1px solid #374151; display: flex; flex-direction: column; }
.box:first-child { border-left: none; }
.box-label {
  text-align: center;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.3em;
  padding: 2px 0;
  border-bottom: 1px solid #374151;
  background: #f9fafb;
}
.box-body {
  min-height: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2px;
  font-size: 0.78rem;
  text-align: center;
  position: relative;
}
.box.done .name { color: #1d4ed8; font-weight: 700; }
.box.skipped .box-body {
  background: linear-gradient(to top right, transparent calc(50% - 0.5px), #9ca3af, transparent calc(50% + 0.5px));
}
.skip-mark { color: #9ca3af; }
.date { color: #374151; font-size: 0.72rem; }
.behalf { color: #b45309; font-size: 0.7rem; }
.wait { color: #9ca3af; font-size: 0.7rem; }

.history { width: 100%; max-width: 420px; }
.history-toggle {
  background: none;
  border: none;
  color: #2563eb;
  font-size: 0.8rem;
  cursor: pointer;
  padding: 6px 0;
  min-height: 44px;
  min-width: 44px;
  float: right;
}
.history-list {
  clear: both;
  list-style: none;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #fafafa;
  font-size: 0.78rem;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.history-list li { display: flex; flex-wrap: wrap; gap: 4px 8px; }
.h-step { font-weight: 700; color: #1d4ed8; min-width: 56px; }
.h-step.step-REJECT, .h-step.step-CANCEL { color: #b91c1c; }
.h-step.step-APPROVE { color: #047857; }
.h-when { color: #6b7280; }
.h-reason { width: 100%; color: #7f1d1d; padding-left: 64px; white-space: pre-line; }

@media (max-width: 767px) {
  .approval { align-items: stretch; }
  .boxes { grid-template-columns: repeat(4, 1fr); }
  .history { max-width: none; }
}
</style>
