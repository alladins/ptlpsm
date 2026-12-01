<!--
  생산일지 [집계] 탭 — 기간별 일·주·월 집계 + 그 기간 일지 목록(열기·엑셀)

  - 집계: GET /summary (생산일보 ㎡·양품·불량·불량률·불량 금액 + 원액일지 원료 사용량)
  - 목록: GET / (기간 안 일지, 최대 500건)
-->
<template>
  <div class="summary-tab">
    <div class="pl-section filter">
      <label class="f-item">
        <span>시작일</span>
        <input v-model="from" type="date" class="f-input">
      </label>
      <label class="f-item">
        <span>종료일</span>
        <input v-model="to" type="date" class="f-input">
      </label>
      <div class="f-quick">
        <button type="button" class="pl-btn small" @click="setThisMonth">이번 달</button>
        <button type="button" class="pl-btn small" @click="setLastMonth">지난 달</button>
      </div>
      <GuardedButton
        class="pl-btn primary"
        :blocked="!companyId"
        reason="제조사를 먼저 선택하세요."
        :disabled="loading"
        @click="load"
      >
        <i v-if="loading" class="fas fa-spinner fa-spin" /><i v-else class="fas fa-search" /> 조회
      </GuardedButton>
    </div>

    <p v-if="error" class="err">{{ error }}</p>

    <template v-if="summary">
      <!-- 기간 합계 -->
      <div class="pl-section">
        <div class="pl-section-title">
          기간 합계 <span class="pl-muted">{{ summary.fromDate }} ~ {{ summary.toDate }}</span>
        </div>
        <div class="kpis">
          <div class="kpi"><span>생산일보</span><b>{{ fmtNum(summary.total?.boardLogCount, 0) }}건</b></div>
          <div class="kpi"><span>총 생산량</span><b>{{ fmtNum(summary.total?.totalM2) }}㎡</b></div>
          <div class="kpi"><span>실제 생산량</span><b>{{ fmtNum(summary.total?.actualM2) }}㎡</b></div>
          <div class="kpi"><span>양품 / 불량</span><b>{{ fmtNum(summary.total?.goodQty, 0) }} / {{ fmtNum(summary.total?.badQty, 0) }}매</b></div>
          <div class="kpi"><span>불량</span><b>{{ fmtNum(summary.total?.badM2) }}㎡ · {{ fmtRate(summary.total?.badRate) }}</b></div>
          <div class="kpi"><span>불량 금액</span><b>{{ fmtWon(summary.total?.badAmount) }}</b></div>
        </div>
        <p v-if="Number(summary.total?.unpricedBadM2 || 0) > 0" class="pl-muted warn-line">
          <i class="fas fa-info-circle" /> 단가표에 없는 불량 {{ fmtNum(summary.total?.unpricedBadM2) }}㎡ 는 금액에서 빠졌습니다. [설정 › 불량 단가표]를 확인하세요.
        </p>
      </div>

      <!-- 일·주·월 표 -->
      <div class="pl-section">
        <div class="pl-section-title">
          <span>집계표</span>
          <div class="seg" role="tablist">
            <button
              v-for="p in PERIODS"
              :key="p.key"
              type="button"
              class="seg-btn"
              :class="{ active: period === p.key }"
              role="tab"
              :aria-selected="period === p.key"
              @click="period = p.key"
            >{{ p.label }}</button>
          </div>
        </div>
        <div v-if="rows.length === 0" class="pl-empty">이 기간에 저장된 일지가 없습니다.</div>
        <div v-else class="pl-table-wrap">
          <table class="pl-table">
            <thead>
              <tr>
                <th>{{ period === 'days' ? '일자' : '기간' }}</th>
                <th>생산일보</th>
                <th>총 생산량(㎡)</th>
                <th>실제 생산량(㎡)</th>
                <th>양품(매)</th>
                <th>불량(매)</th>
                <th>불량(㎡)</th>
                <th>불량률</th>
                <th>불량 금액</th>
                <th v-for="m in materialKeys" :key="m" class="g-resin">{{ m }}<br>(ton)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="`${r.fromDate}-${r.toDate}`">
                <td class="no period">{{ periodLabel(r) }}</td>
                <td class="pl-calc">{{ fmtNum(r.boardLogCount, 0) }}</td>
                <td class="pl-calc">{{ fmtNum(r.totalM2) }}</td>
                <td class="pl-calc">{{ fmtNum(r.actualM2) }}</td>
                <td class="pl-calc">{{ fmtNum(r.goodQty, 0) }}</td>
                <td class="pl-calc">{{ fmtNum(r.badQty, 0) }}</td>
                <td class="pl-calc">{{ fmtNum(r.badM2) }}</td>
                <td class="pl-calc">{{ fmtRate(r.badRate) }}</td>
                <td class="pl-calc">
                  {{ fmtWon(r.badAmount) }}
                  <span v-if="Number(r.unpricedBadM2 || 0) > 0" class="pl-badge alert" title="단가표에 없는 불량이 있어 금액에서 빠졌습니다">단가 없음</span>
                </td>
                <td v-for="m in materialKeys" :key="m" class="pl-calc">{{ fmtNum(r.materialUsageTon?.[m], 4) }}</td>
              </tr>
            </tbody>
            <tfoot v-if="summary.total">
              <tr>
                <td>합계</td>
                <td>{{ fmtNum(summary.total.boardLogCount, 0) }}</td>
                <td>{{ fmtNum(summary.total.totalM2) }}</td>
                <td>{{ fmtNum(summary.total.actualM2) }}</td>
                <td>{{ fmtNum(summary.total.goodQty, 0) }}</td>
                <td>{{ fmtNum(summary.total.badQty, 0) }}</td>
                <td>{{ fmtNum(summary.total.badM2) }}</td>
                <td>{{ fmtRate(summary.total.badRate) }}</td>
                <td>{{ fmtWon(summary.total.badAmount) }}</td>
                <td v-for="m in materialKeys" :key="m">{{ fmtNum(summary.total.materialUsageTon?.[m], 4) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- 일지 목록 -->
      <div class="pl-section">
        <div class="pl-section-title">
          <span>일지 목록 <span class="pl-muted">{{ logs.length }}건{{ logsTruncated ? ' (최근 500건까지)' : '' }}</span></span>
        </div>
        <div v-if="logs.length === 0" class="pl-empty">이 기간에 저장된 일지가 없습니다.</div>
        <div v-else class="pl-table-wrap">
          <table class="pl-table list-table">
            <thead>
              <tr>
                <th>생산일자</th>
                <th>양식</th>
                <th>상태</th>
                <th>작성자</th>
                <th>줄 수</th>
                <th>요약</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in logs" :key="l.logId">
                <td class="no">{{ l.productionDate }}</td>
                <td>{{ LOG_TYPE_LABELS[l.logType] }}</td>
                <td><span class="pl-badge" :class="`st-${l.status}`">{{ LOG_STATUS_LABELS[l.status] || l.status }}</span></td>
                <td>{{ l.writerName || '-' }}</td>
                <td class="pl-calc">{{ fmtNum(l.lineCount, 0) }}</td>
                <td class="summary-cell">
                  <template v-if="l.logType === 'BOARD'">
                    {{ fmtNum(l.totalM2) }}㎡ · 양품 {{ fmtNum(l.goodQty, 0) }} · 불량 {{ fmtNum(l.badQty, 0) }}매 ({{ fmtRate(l.badRate) }})
                  </template>
                  <template v-else>
                    원액 {{ fmtNum(l.totalKg, 1) }}kg · 양품 {{ fmtNum(l.goodQty, 0) }} · 불량 {{ fmtNum(l.badQty, 0) }}매
                    <span v-if="Number(l.reorderAlertCount || 0) > 0" class="pl-badge alert"><i class="fas fa-bell" /> 발주 필요 {{ l.reorderAlertCount }}</span>
                  </template>
                </td>
                <td class="actions">
                  <button type="button" class="pl-btn small" @click="emit('open-log', l)">열기</button>
                  <button type="button" class="pl-btn small" :disabled="exportingId === l.logId" @click="exportLog(l)">
                    <i v-if="exportingId === l.logId" class="fas fa-spinner fa-spin" /><i v-else class="fas fa-file-excel" /> 엑셀
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
    <div v-else-if="!loading" class="pl-empty">기간을 고르고 [조회]를 누르세요.</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GuardedButton from '~/components/ui/GuardedButton.vue'
import {
  productionLogService, LOG_TYPE_LABELS, LOG_STATUS_LABELS, fmtNum, fmtRate, fmtWon
} from '~/services/production-log.service'
import type { ProductionLogListItem, SummaryResponse, SummaryRow } from '~/services/production-log.service'
import { getLocalDateString } from '~/utils/format'

interface Props {
  companyId: number | null
}
const props = defineProps<Props>()
const emit = defineEmits<{ 'open-log': [item: ProductionLogListItem], error: [message: string] }>()

type PeriodKey = 'days' | 'weeks' | 'months'
const PERIODS: { key: PeriodKey, label: string }[] = [
  { key: 'days', label: '일별' },
  { key: 'weeks', label: '주별' },
  { key: 'months', label: '월별' }
]

const today = getLocalDateString()
const from = ref(`${today.slice(0, 7)}-01`)
const to = ref(today)
const period = ref<PeriodKey>('days')
const loading = ref(false)
const error = ref('')
const summary = ref<SummaryResponse | null>(null)
const logs = ref<ProductionLogListItem[]>([])
const logsTruncated = ref(false)
const exportingId = ref<number | null>(null)

const rows = computed<SummaryRow[]>(() => summary.value?.[period.value] ?? [])

/** 원료 이름 열 — 기간 안에 나온 원료 전부 */
const materialKeys = computed(() => {
  const keys: string[] = []
  const all = [...(summary.value?.days ?? []), ...(summary.value?.total ? [summary.value.total] : [])]
  all.forEach(r => Object.keys(r.materialUsageTon || {}).forEach((k) => { if (!keys.includes(k)) { keys.push(k) } }))
  return keys
})

function periodLabel (r: SummaryRow): string {
  if (r.periodType === 'DAY' || r.fromDate === r.toDate) { return r.fromDate }
  if (r.periodType === 'MONTH') { return `${r.fromDate.slice(0, 7)} (${r.fromDate.slice(8)}~${r.toDate.slice(8)}일)` }
  return `${r.fromDate} ~ ${r.toDate.slice(5)}`
}

function setThisMonth () {
  const t = getLocalDateString()
  from.value = `${t.slice(0, 7)}-01`
  to.value = t
}

function setLastMonth () {
  const t = getLocalDateString()
  const y = Number(t.slice(0, 4))
  const m = Number(t.slice(5, 7))
  const py = m === 1 ? y - 1 : y
  const pm = m === 1 ? 12 : m - 1
  const last = new Date(py, pm, 0).getDate()
  const mm = String(pm).padStart(2, '0')
  from.value = `${py}-${mm}-01`
  to.value = `${py}-${mm}-${String(last).padStart(2, '0')}`
}

async function load () {
  if (!props.companyId) { return }
  if (!from.value || !to.value || from.value > to.value) {
    error.value = '기간을 바르게 넣으세요. (시작일 ≤ 종료일)'
    return
  }
  error.value = ''
  loading.value = true
  try {
    const [s, page] = await Promise.all([
      productionLogService.getSummary(props.companyId, from.value, to.value),
      productionLogService.getList({ companyId: props.companyId, from: from.value, to: to.value, page: 0, size: 500 })
    ])
    summary.value = s
    logs.value = page.content || []
    logsTruncated.value = (page.totalElements || 0) > logs.value.length
  } catch (e) {
    error.value = e instanceof Error ? e.message : '집계를 불러오지 못했습니다.'
  } finally {
    loading.value = false
  }
}

async function exportLog (l: ProductionLogListItem) {
  exportingId.value = l.logId
  try {
    await productionLogService.exportExcel(l.logId, `${LOG_TYPE_LABELS[l.logType]}_${l.productionDate}.xlsx`)
  } catch (e) {
    emit('error', e instanceof Error ? e.message : '엑셀 내려받기에 실패했습니다.')
  } finally {
    exportingId.value = null
  }
}

// 회사가 바뀌면 지난 결과는 지우고 다시 조회
watch(() => props.companyId, (v) => {
  summary.value = null
  logs.value = []
  if (v) { load() }
}, { immediate: true })

defineExpose({ load })
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.filter {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px 14px;
}
.f-item { display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: #6b7280; }
.f-input {
  min-height: 40px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: 0 8px;
  font-size: 0.9rem;
}
.f-quick { display: flex; gap: 6px; }
.err { color: #b91c1c; white-space: pre-line; margin: 0 0 12px; }
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 10px;
}
.kpi {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.kpi span { font-size: 0.78rem; color: #6b7280; }
.kpi b { font-size: 1rem; color: #111827; }
.warn-line { margin-top: 8px; }
.seg { display: inline-flex; border: 1px solid #d1d5db; border-radius: 8px; overflow: hidden; }
.seg-btn {
  min-height: 36px;
  padding: 0 14px;
  border: none;
  background: #fff;
  font-size: 0.85rem;
  cursor: pointer;
}
.seg-btn + .seg-btn { border-left: 1px solid #d1d5db; }
.seg-btn.active { background: #2563eb; color: #fff; font-weight: 700; }
.period { white-space: nowrap; }
.list-table td { white-space: nowrap; }
.summary-cell { white-space: normal !important; min-width: 220px; }
.actions { display: flex; gap: 6px; }

@media (max-width: 767px) {
  .seg-btn { min-height: 44px; }
  .f-input { min-height: 44px; }
}
</style>
