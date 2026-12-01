<!--
  생산일지 [월 목록] 탭 — 그 달 생산일지 줄을 날짜순으로 모아 제조사 «월간 생산이력» 모양으로 보여 준다
  (docs/design/production-log-api.md «12-01 추가 — 생산일지(HISTORY)»)

  - 조회: GET /history/monthly?companyId=&month=yyyy-MM (날짜 → 줄 순서) + 월 합계
  - 날짜가 바뀌는 줄에 구분선, 날짜는 그 날짜 첫 줄에만. 날짜를 누르면 그날 [일지]로 이동
  - [엑셀 내려받기] GET /history/monthly/export
  - [엑셀 올리기] (쓰기 역할만) POST /history/import?dryRun=true → 미리보기 → [올리기] dryRun=false
    그날 생산일지가 이미 있으면 건너뛴다(덮어쓰지 않음). 새로 만든 일지는 «작성중»
-->
<template>
  <div class="history-month-tab">
    <div class="pl-section bar">
      <div class="month-nav">
        <button type="button" class="pl-btn nav-arrow" aria-label="이전 달" @click="moveMonth(-1)"><i class="fas fa-chevron-left" /></button>
        <input
          type="month"
          class="month-input"
          :value="month"
          aria-label="조회 월"
          @change="onMonthInput(($event.target as HTMLInputElement).value)"
        >
        <button type="button" class="pl-btn nav-arrow" aria-label="다음 달" @click="moveMonth(1)"><i class="fas fa-chevron-right" /></button>
        <button v-if="month !== thisMonth" type="button" class="pl-btn small" @click="setMonth(thisMonth)">이번 달</button>
      </div>
      <div class="bar-actions">
        <GuardedButton
          class="pl-btn"
          :blocked="!data || data.rows.length === 0"
          reason="이 달에 생산일지 줄이 없습니다. 일지를 저장한 뒤 내려받으세요."
          :disabled="busy !== ''"
          @click="onExport"
        >
          <i v-if="busy === 'export'" class="fas fa-spinner fa-spin" /><i v-else class="fas fa-file-excel" /> 엑셀 내려받기
        </GuardedButton>
        <template v-if="canWrite">
          <button type="button" class="pl-btn primary" :disabled="busy !== ''" @click="pickFile">
            <i v-if="busy === 'preview'" class="fas fa-spinner fa-spin" /><i v-else class="fas fa-file-upload" /> 엑셀 올리기
          </button>
          <input
            ref="fileInput"
            type="file"
            class="hidden-file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            @change="onFileChange"
          >
        </template>
      </div>
    </div>

    <div v-if="loading" class="pl-section pl-empty"><i class="fas fa-spinner fa-spin" /> 불러오는 중…</div>
    <div v-else-if="error" class="pl-section pl-empty err-text">{{ error }}</div>

    <div v-else-if="data" class="pl-section">
      <div class="pl-section-title">
        <span>{{ monthLabel }} 생산이력 <span class="pl-muted">일지 {{ fmtNum(data.logCount, 0) }}일 · {{ data.rows.length }}회차</span></span>
        <span class="pl-muted">날짜를 누르면 그날 일지로 이동합니다.</span>
      </div>

      <div v-if="data.rows.length === 0" class="pl-empty">
        이 달에 저장된 생산일지가 없습니다.<template v-if="canWrite"> [일지] 탭에서 입력하거나 [엑셀 올리기]로 넣으세요.</template>
      </div>

      <!-- ───── 넓은 화면: 엑셀과 같은 칸 순서 ───── -->
      <div v-else-if="!narrow" class="pl-table-wrap">
        <table class="pl-table month-table">
          <thead>
            <tr>
              <th rowspan="2" class="sticky-date">작업일자</th>
              <th rowspan="2">발포시간<br>(m/min)</th>
              <th rowspan="2">속도RPM<br>(m/min)</th>
              <th rowspan="2">주입밀도<br>(kg/㎥)</th>
              <th rowspan="2">범주</th>
              <th rowspan="2">폭<br>(mm)</th>
              <th rowspan="2">길이<br>(mm)</th>
              <th rowspan="2">두께<br>(mm)</th>
              <th rowspan="2">생산<br>수량</th>
              <th rowspan="2">양품<br>수량</th>
              <th rowspan="2">불량<br>수량</th>
              <th colspan="6">불량 유형</th>
              <th rowspan="2">특이사항</th>
              <th colspan="8" class="g-resin">원액사용량</th>
              <th rowspan="2">양품㎡<br><span class="th-note">(화면 전용)</span></th>
            </tr>
            <tr>
              <th v-for="f in HISTORY_DEFECT_FIELDS" :key="f.key">{{ f.label }}</th>
              <th v-for="f in HISTORY_MATERIAL_FIELDS" :key="f.key" class="g-resin">{{ f.label }}</th>
              <th class="g-resin">합계</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in data.rows" :key="r.rowId ?? i" :class="{ 'date-start': i > 0 && isFirstOfDate(i) }">
              <td class="sticky-date date-cell">
                <template v-if="isFirstOfDate(i)">
                  <button type="button" class="date-link" @click="emit('open-date', r.productionDate)">
                    {{ shortDate(r.productionDate) }}
                  </button>
                  <span v-if="r.status" class="pl-badge" :class="`st-${r.status}`">{{ LOG_STATUS_LABELS[r.status] }}</span>
                </template>
              </td>
              <td class="num">{{ fmtNum(r.foamMinutes, 2) }}</td>
              <td class="num">{{ fmtNum(r.speedRpm, 3) }}</td>
              <td class="num">{{ fmtNum(r.injectionDensity, 3) }}</td>
              <td class="name-cell">{{ r.productName || '-' }}</td>
              <td class="num">{{ fmtNum(r.widthMm) }}</td>
              <td class="num">{{ fmtNum(r.lengthMm) }}</td>
              <td class="num">{{ fmtNum(r.thicknessMm) }}</td>
              <td class="pl-calc">{{ fmtNum(r.totalQty, 0) }}</td>
              <td class="num">{{ fmtNum(r.goodQty, 0) }}</td>
              <td class="pl-calc">{{ fmtNum(r.badQty, 0) }}</td>
              <td v-for="f in HISTORY_DEFECT_FIELDS" :key="f.key" class="num">{{ blankZero(r[f.key]) }}</td>
              <td class="remark-cell">{{ r.remark || '' }}</td>
              <td v-for="f in HISTORY_MATERIAL_FIELDS" :key="f.key" class="num">{{ fmtNum(r[f.key], 3) }}</td>
              <td class="pl-calc strong">{{ fmtNum(r.materialTotal, 3) }}</td>
              <td class="pl-calc">{{ fmtNum(r.goodM2, 2) }}</td>
            </tr>
          </tbody>
          <tfoot v-if="totals">
            <tr>
              <td class="sticky-date total-label">월 합계</td>
              <td>{{ fmtNum(totals.foamMinutes, 2) }}</td>
              <td colspan="6" />
              <td>{{ fmtNum(totals.totalQty, 0) }}</td>
              <td>{{ fmtNum(totals.goodQty, 0) }}</td>
              <td>{{ fmtNum(totals.badQty, 0) }}</td>
              <td v-for="f in HISTORY_DEFECT_FIELDS" :key="f.key">{{ fmtNum(totals[f.key], 0) }}</td>
              <td />
              <td v-for="f in HISTORY_MATERIAL_FIELDS" :key="f.key">{{ fmtNum(totals[f.key], 3) }}</td>
              <td>{{ fmtNum(totals.materialTotal, 3) }}</td>
              <td>{{ fmtNum(totals.goodM2, 2) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- ───── 좁은 화면: 날짜별 묶음 + 줄 카드 ───── -->
      <div v-else>
        <div v-for="g in dateGroups" :key="g.date" class="date-group">
          <div class="group-head">
            <button type="button" class="date-link big" @click="emit('open-date', g.date)">
              {{ g.date }} <i class="fas fa-chevron-right" />
            </button>
            <span v-if="g.status" class="pl-badge" :class="`st-${g.status}`">{{ LOG_STATUS_LABELS[g.status] }}</span>
          </div>
          <div v-for="(r, j) in g.rows" :key="r.rowId ?? j" class="pl-card row-card">
            <div class="row-card-head">
              <span>{{ j + 1 }}회차 · {{ r.productName || '범주 없음' }}<template v-if="r.thicknessMm !== null"> · {{ fmtNum(r.thicknessMm) }}T</template></span>
            </div>
            <div class="kv">
              <span>생산 / 양품 / 불량</span>
              <b>{{ fmtNum(r.totalQty, 0) }} / {{ fmtNum(r.goodQty, 0) }} / {{ fmtNum(r.badQty, 0) }}</b>
            </div>
            <div v-if="defectText(r)" class="kv"><span>불량 유형</span><b>{{ defectText(r) }}</b></div>
            <div class="kv"><span>원액 합계</span><b>{{ fmtNum(r.materialTotal, 3) }}</b></div>
            <div class="kv"><span>양품㎡</span><b>{{ fmtNum(r.goodM2, 2) }}</b></div>
            <div v-if="r.remark" class="kv"><span>특이사항</span><b class="remark-val">{{ r.remark }}</b></div>
          </div>
        </div>
        <div v-if="totals" class="pl-card totals-card">
          <div class="pl-card-head">월 합계 ({{ totals.rowCount ?? data.rows.length }}회차)</div>
          <div class="pl-grid">
            <div class="pl-field"><span>생산수량</span><div class="pl-calc-box">{{ fmtNum(totals.totalQty, 0) }}</div></div>
            <div class="pl-field"><span>양품 / 불량</span><div class="pl-calc-box">{{ fmtNum(totals.goodQty, 0) }} / {{ fmtNum(totals.badQty, 0) }}</div></div>
            <div class="pl-field"><span>양품㎡</span><div class="pl-calc-box">{{ fmtNum(totals.goodM2, 2) }}</div></div>
            <div class="pl-field"><span>원액 합계</span><div class="pl-calc-box"><b>{{ fmtNum(totals.materialTotal, 3) }}</b></div></div>
          </div>
        </div>
      </div>
    </div>

    <!-- ───── 엑셀 올리기 미리보기 ───── -->
    <Teleport to="body">
      <div v-if="importPreview" class="pl-modal-overlay" @click.self="closePreview">
        <div class="pl-modal wide" role="dialog" aria-modal="true" aria-label="엑셀 올리기 미리보기">
          <div class="pl-modal-head">
            <span>엑셀 올리기 미리보기 <span class="pl-muted">{{ importFile?.name }}</span></span>
            <button type="button" class="pl-icon-btn" aria-label="닫기" :disabled="busy === 'import'" @click="closePreview">
              <i class="fas fa-times" />
            </button>
          </div>
          <div class="pl-modal-body">
            <p class="pl-muted preview-desc">
              날짜마다 생산일지 1장(작성중)을 만듭니다. 그날 생산일지가 이미 있으면 건너뜁니다(덮어쓰지 않음).
            </p>

            <div v-if="importPreview.days.length === 0" class="pl-empty">읽은 줄이 없습니다. 파일 모양(4행 머리글 «작업일자»…)을 확인하세요.</div>
            <div v-else class="pl-table-wrap">
              <table class="pl-table preview-table">
                <thead>
                  <tr><th>작업일자</th><th>줄 수</th><th>처리</th></tr>
                </thead>
                <tbody>
                  <tr v-for="d in importPreview.days" :key="d.date" :class="{ skip: d.action === 'SKIP_EXISTS' }">
                    <td class="text-center">{{ d.date }}</td>
                    <td class="num">{{ fmtNum(d.rowCount, 0) }}</td>
                    <td>
                      <span v-if="d.action === 'CREATE'" class="pl-badge ok">새로 만듦</span>
                      <span v-else class="pl-badge muted">
                        이미 있음 — 건너뜀<template v-if="d.existingStatus"> ({{ LOG_STATUS_LABELS[d.existingStatus] }})</template>
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="preview-summary">
              <div class="kv"><span>새로 만들 일지</span><b>{{ createCount }}일</b></div>
              <div class="kv"><span>건너뛸 날짜</span><b>{{ importPreview.days.length - createCount }}일</b></div>
              <template v-if="importPreview.totals">
                <div class="kv"><span>전체 줄</span><b>{{ fmtNum(importPreview.totals.rowCount, 0) }}회차</b></div>
                <div class="kv"><span>생산 / 양품 / 불량</span><b>{{ fmtNum(importPreview.totals.totalQty, 0) }} / {{ fmtNum(importPreview.totals.goodQty, 0) }} / {{ fmtNum(importPreview.totals.badQty, 0) }}</b></div>
                <div class="kv"><span>원액 합계</span><b>{{ fmtNum(importPreview.totals.materialTotal, 3) }}</b></div>
              </template>
            </div>

            <div v-if="importPreview.newProductNames.length > 0" class="notice info">
              <b><i class="fas fa-plus-circle" /> 새로 만들 범주</b>
              <span>{{ importPreview.newProductNames.join(', ') }}</span>
              <span class="pl-muted">설정의 범주 목록에 없는 이름이라 [올리기] 때 추가됩니다.</span>
            </div>
            <div v-if="importPreview.warnings.length > 0" class="notice warn">
              <b><i class="fas fa-exclamation-triangle" /> 확인할 것 {{ importPreview.warnings.length }}건</b>
              <ul>
                <li v-for="(w, i) in importPreview.warnings" :key="i">{{ w }}</li>
              </ul>
            </div>
          </div>
          <div class="pl-modal-foot">
            <button type="button" class="pl-btn" :disabled="busy === 'import'" @click="closePreview">취소</button>
            <GuardedButton
              class="pl-btn primary"
              :blocked="createCount === 0"
              reason="새로 만들 날짜가 없습니다. 모든 날짜에 이미 생산일지가 있습니다."
              :disabled="busy === 'import'"
              @click="runImport"
            >
              <i v-if="busy === 'import'" class="fas fa-spinner fa-spin" /><i v-else class="fas fa-upload" /> 올리기
            </GuardedButton>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GuardedButton from '~/components/ui/GuardedButton.vue'
import {
  productionLogService, fmtNum, LOG_STATUS_LABELS, HISTORY_DEFECT_FIELDS, HISTORY_MATERIAL_FIELDS
} from '~/services/production-log.service'
import type {
  HistoryImportResponse, HistoryMonthResponse, HistoryMonthRow, HistoryTotals, ProductionLogStatus
} from '~/services/production-log.service'
import { getLocalDateString } from '~/utils/format'

interface Props {
  companyId: number | null
  /** 엑셀 올리기 가능 (제조사 담당자·시스템관리자) */
  canWrite?: boolean
  narrow?: boolean
  /** 처음 보여 줄 달 (yyyy-MM) — 없으면 이번 달 */
  initialMonth?: string | null
}
const props = withDefaults(defineProps<Props>(), {
  canWrite: false,
  narrow: false,
  initialMonth: null
})

const emit = defineEmits<{
  'open-date': [date: string]
  'month-change': [month: string]
  /** 올리기로 새 범주가 생겼을 수 있음 — 화면이 범주 목록을 다시 읽는다 */
  imported: []
  message: [text: string, tone: 'ok' | 'error']
}>()

const thisMonth = getLocalDateString().slice(0, 7)
const month = ref(props.initialMonth && /^\d{4}-\d{2}$/.test(props.initialMonth) ? props.initialMonth : thisMonth)
const data = ref<HistoryMonthResponse | null>(null)
const loading = ref(false)
const error = ref('')
const busy = ref<'' | 'export' | 'preview' | 'import'>('')

const fileInput = ref<HTMLInputElement | null>(null)
const importFile = ref<File | null>(null)
const importPreview = ref<HistoryImportResponse | null>(null)

const monthLabel = computed(() => {
  const [y, m] = month.value.split('-')
  return `${y}년 ${Number(m)}월`
})

const totals = computed<HistoryTotals | null>(() => data.value?.totals ?? null)

const createCount = computed(() => importPreview.value?.days.filter(d => d.action === 'CREATE').length ?? 0)

/** 휴대폰 카드용 — 날짜별 묶음 */
const dateGroups = computed(() => {
  const groups: { date: string, status: ProductionLogStatus | null, rows: HistoryMonthRow[] }[] = []
  ;(data.value?.rows ?? []).forEach((r) => {
    const last = groups[groups.length - 1]
    if (last && last.date === r.productionDate) {
      last.rows.push(r)
    } else {
      groups.push({ date: r.productionDate, status: r.status, rows: [r] })
    }
  })
  return groups
})

function isFirstOfDate (i: number): boolean {
  const rows = data.value?.rows ?? []
  return i === 0 || rows[i - 1].productionDate !== rows[i].productionDate
}

/** yyyy-MM-dd → MM-dd (요일) */
function shortDate (d: string): string {
  const dt = new Date(`${d}T00:00:00`)
  const wd = Number.isNaN(dt.getTime()) ? '' : ` (${['일', '월', '화', '수', '목', '금', '토'][dt.getDay()]})`
  return `${d.slice(5)}${wd}`
}

/** 불량 유형 칸은 엑셀처럼 0 이면 비워 둔다 */
function blankZero (v: number | null | undefined): string {
  return v === null || v === undefined || Number(v) === 0 ? '' : fmtNum(v, 0)
}

function defectText (r: HistoryMonthRow): string {
  return HISTORY_DEFECT_FIELDS
    .filter(f => Number(r[f.key] || 0) > 0)
    .map(f => `${f.label} ${fmtNum(r[f.key], 0)}`)
    .join(' · ')
}

// ───── 월 이동 ─────

function setMonth (m: string) {
  if (!/^\d{4}-\d{2}$/.test(m) || m === month.value) { return }
  month.value = m
}

function onMonthInput (v: string) {
  if (v) { setMonth(v) }
}

function moveMonth (delta: number) {
  const [y, m] = month.value.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
}

// ───── 조회 ─────

let loadSeq = 0
async function load () {
  const seq = ++loadSeq
  if (!props.companyId) { data.value = null; loading.value = false; return }
  loading.value = true
  error.value = ''
  try {
    const res = await productionLogService.getHistoryMonthly(props.companyId, month.value)
    if (seq !== loadSeq) { return }
    data.value = { ...res, rows: res.rows ?? [] }
  } catch (e) {
    if (seq !== loadSeq) { return }
    data.value = null
    error.value = e instanceof Error ? e.message : '월 생산이력을 불러오지 못했습니다.'
  } finally {
    if (seq === loadSeq) { loading.value = false }
  }
}

watch(month, (m) => {
  emit('month-change', m)
  load()
})
watch(() => props.companyId, () => { load() }, { immediate: true })

// ───── 엑셀 내려받기 ─────

async function onExport () {
  busy.value = 'export'
  try {
    await productionLogService.exportHistoryMonthly(props.companyId, month.value)
  } catch (e) {
    emit('message', e instanceof Error ? e.message : '엑셀 내려받기에 실패했습니다.', 'error')
  } finally {
    busy.value = ''
  }
}

// ───── 엑셀 올리기: 파일 고르기 → 미리보기(dryRun) → 올리기 ─────

function pickFile () {
  fileInput.value?.click()
}

async function onFileChange (e: Event) {
  const el = e.target as HTMLInputElement
  const file = el.files?.[0] ?? null
  // 같은 파일을 다시 골라도 change 가 나도록 비운다
  el.value = ''
  if (!file) { return }
  if (!/\.xlsx$/i.test(file.name)) {
    emit('message', '엑셀(.xlsx) 파일만 올릴 수 있습니다.', 'error')
    return
  }
  busy.value = 'preview'
  try {
    importPreview.value = await productionLogService.importHistory(props.companyId, file, true)
    importFile.value = file
  } catch (err) {
    emit('message', err instanceof Error ? err.message : '엑셀을 읽지 못했습니다.', 'error')
  } finally {
    busy.value = ''
  }
}

function closePreview () {
  if (busy.value === 'import') { return }
  importPreview.value = null
  importFile.value = null
}

async function runImport () {
  const file = importFile.value
  if (!file) { return }
  busy.value = 'import'
  try {
    const res = await productionLogService.importHistory(props.companyId, file, false)
    const created = res.createdLogIds?.length ?? 0
    const skipped = (res.days ?? []).filter(d => d.action === 'SKIP_EXISTS').length
    importPreview.value = null
    importFile.value = null
    emit('imported')
    emit('message', `생산일지 ${created}일을 만들었습니다(작성중).${skipped > 0 ? ` 이미 있던 ${skipped}일은 건너뛰었습니다.` : ''} 각 일지를 확인한 뒤 제출하세요.`, 'ok')
    // 올린 자료의 달로 옮겨 바로 보이게 한다
    const firstMonth = res.days?.[0]?.date?.slice(0, 7)
    if (firstMonth && firstMonth !== month.value) {
      month.value = firstMonth
    } else {
      await load()
    }
  } catch (err) {
    emit('message', err instanceof Error ? err.message : '엑셀 올리기에 실패했습니다.', 'error')
  } finally {
    busy.value = ''
  }
}

defineExpose({ load })
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.history-month-tab { min-width: 0; }
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
}
.month-nav { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.nav-arrow { min-width: 44px; padding: 0; }
.month-input {
  min-height: 40px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: 0 8px;
  font-size: 1rem;
  font-weight: 600;
}
.bar-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.hidden-file { display: none; }
.err-text { color: #b91c1c; }

.month-table thead th { line-height: 1.25; }
.th-note { font-size: 0.68rem; font-weight: 500; color: #6b7280; }
.month-table td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.month-table .name-cell { white-space: nowrap; }
.month-table .remark-cell { min-width: 100px; max-width: 200px; overflow-wrap: anywhere; }
/* 날짜가 바뀌는 줄 — 구분선 */
.month-table tr.date-start td { border-top: 2px solid #6b7280; }
/* 가로 스크롤해도 날짜는 보이게 */
.month-table .sticky-date {
  position: sticky;
  left: 0;
  z-index: 2;
  min-width: 96px;
}
.month-table tbody td.sticky-date { background: #fff; }
.month-table tfoot td.sticky-date { background: #fef3c7; }
.month-table thead th.sticky-date { z-index: 3; }
.date-cell { white-space: nowrap; vertical-align: top; }
.date-cell .pl-badge { display: flex; width: fit-content; margin-top: 2px; }
.total-label { text-align: center !important; }
.date-link {
  min-height: 32px;
  padding: 0 4px;
  border: none;
  background: none;
  color: #1d4ed8;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
  white-space: nowrap;
}
.date-link.big { min-height: 44px; font-size: 1rem; text-decoration: none; }

.date-group { margin-bottom: 14px; }
.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-bottom: 2px solid #6b7280;
  margin-bottom: 8px;
}
.row-card { padding: 10px 12px; margin-bottom: 8px; }
.row-card-head { font-weight: 700; margin-bottom: 4px; overflow-wrap: anywhere; }
.kv {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 0.85rem;
  padding: 2px 0;
}
.kv > span { color: #6b7280; flex-shrink: 0; }
.kv > b { text-align: right; font-variant-numeric: tabular-nums; min-width: 0; overflow-wrap: anywhere; }
.remark-val { font-weight: 500; }
.totals-card { background: #fffbeb; }

.preview-desc { margin: 0 0 10px; line-height: 1.6; }
.preview-table { min-width: 0; }
.preview-table td.num { text-align: right; }
.preview-table tr.skip td { color: #9ca3af; }
.preview-summary {
  margin: 12px 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f9fafb;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 2px 16px;
}
.notice {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 8px;
  margin-top: 10px;
  font-size: 0.85rem;
}
.notice.info { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a; }
.notice.warn { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
.notice ul { margin: 0; padding-left: 18px; line-height: 1.6; }

@media (max-width: 767px) {
  .month-input { flex: 1; min-height: 44px; min-width: 0; }
  .bar-actions { width: 100%; }
  .bar-actions > * { flex: 1; }
  .date-link { min-height: 44px; }
}
</style>
