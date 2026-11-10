<!--
  공모·낙찰 수집 — ③ 수집 기록
  - 위: 수집 상태(자동 수집·인증키·기본 기간·호출 상한) + «지금 수집» + «과거 수집»(시작일~종료일, 최대 92일)
  - 가운데: 실행 기록
  - 아래: 원천 응답 붙여넣기 적재 (시스템관리자)
  - 수집이 진행 중이면 5초마다 기록·상태를 다시 읽는다 (끝나거나 탭을 떠나면 멈춤)
-->
<template>
  <div class="collect-tab">
    <!-- 수집 상태 -->
    <div class="status-panel">
      <!-- 상태 표시 · 지금 수집 · 과거 수집을 한 줄에 (넓은 화면) — 좁으면 줄바꿈되어 아래로 -->
      <div class="status-row">
        <div class="status-items">
          <div class="status-item">
            <span class="item-label">자동 수집(06:00)</span>
            <span v-if="!status" class="text-muted">-</span>
            <span v-else class="status-badge" :class="status.scheduleEnabled ? 'success' : 'warning'">
              {{ status.scheduleEnabled ? '켜짐' : '꺼짐' }}
            </span>
          </div>
          <div class="status-item">
            <span class="item-label">인증키</span>
            <span v-if="!status" class="text-muted">-</span>
            <span v-else class="status-badge" :class="status.keyConfigured ? 'success' : 'danger'">
              {{ status.keyConfigured ? '설정됨' : '미설정' }}
            </span>
          </div>
          <div class="status-item">
            <span class="item-label">기본 수집 기간</span>
            <strong>{{ status ? `${status.windowDays}일` : '-' }}</strong>
          </div>
          <div class="status-item">
            <span class="item-label">1회 호출 상한</span>
            <strong>{{ status ? `${formatNumber(status.maxCallsPerRun)}회` : '-' }}</strong>
          </div>
          <div v-if="status?.running" class="status-item">
            <span class="status-badge primary">
              <i class="fas fa-spinner fa-spin" />&nbsp;수집 중
            </span>
          </div>
        </div>

        <div v-if="canCollect" class="collect-action">
          <label class="item-label" for="collect-window-days">기간(일)</label>
          <input
            id="collect-window-days"
            v-model.number="windowDays"
            type="number"
            min="1"
            max="90"
            class="form-input window-input"
          >
          <GuardedButton
            type="button"
            class="btn-action btn-primary"
            :blocked="collectBlocked"
            :reason="collectBlockedReason"
            :disabled="!status || starting"
            @click="startCollect"
          >
            <i :class="starting ? 'fas fa-spinner fa-spin' : 'fas fa-cloud-download-alt'" /> 지금 수집
          </GuardedButton>
        </div>

        <!-- 과거 수집 — 시작일~종료일 (낙찰·계약만, 입찰공고 보강 없음) -->
        <div v-if="canCollect" class="collect-action backfill-action">
          <span class="item-label">과거 수집</span>
          <SearchDateRange
            v-model:start-date="backfillFrom"
            v-model:end-date="backfillTo"
            :show-presets="false"
            placeholder="시작일 ~ 종료일"
            class="backfill-range"
          />
          <label class="goods-only">
            <input v-model="backfillGoodsOnly" type="checkbox">
            물품만 (기간 제한 없음)
          </label>
          <GuardedButton
            type="button"
            class="btn-action btn-secondary"
            :blocked="backfillBlocked"
            :reason="backfillBlockedReason"
            :disabled="!status || starting"
            @click="startBackfill"
          >
            <i :class="starting ? 'fas fa-spinner fa-spin' : 'fas fa-history'" /> 과거 수집 실행
          </GuardedButton>
        </div>
      </div>
      <GuideNotice v-if="canCollect" icon="fa-history" tone="info" open-label="과거 수집 자세히" class="backfill-guide">
        <template #summary>
          과거 수집은 한 번에 <b>최대 {{ maxBackfillDays }}일</b> — 1년치는 분기씩 며칠에 나눠 실행하세요
        </template>
        <ul class="guide-list">
          <li>나라장터 API 는 <b>서비스별 하루 1,000회</b> 한도를 개발·운영이 함께 씁니다. 한 분기(92일)는 약 350~550회라 하루 1분기(많아야 2분기)씩 나눠 실행하세요.</li>
          <li>과거 수집은 <b>낙찰(용역·공사)·계약만</b> 받고 <b>입찰공고 보강은 하지 않습니다</b>. 그래서 종류(설계·공사) 분류가 사업명·기관 기준으로만 됩니다. 이후 매일 수집이 남는 한도로 조금씩 보강하고 다시 분류합니다.</li>
          <li>새로 받은 리드의 <b>첫 수집일은 낙찰일·계약일</b>로 기록됩니다 — 아침 요약에 몰리지 않고 목록에서 과거 날짜로 보입니다. 이미 받은 리드의 첫 수집일은 바뀌지 않습니다.</li>
          <li>담당 대리점은 과거 날짜가 아니라 <b>받은 날(오늘)의 담당 구역</b>으로 판정합니다.</li>
          <li>1회 호출 상한에 걸리면 기록에 «건너뜀»과 <b>다시 시작할 날짜</b>가 남습니다. 그 날짜를 시작일로 다시 실행하세요.</li>
          <li><b>물품만</b>을 켜면 물품 낙찰(분류 키워드 «물품 세부품명번호», 기본 기포단열재 2종)만 받습니다. 7일·품명당 1회 호출이라 몇 년치도 한 번에 받을 수 있습니다(1년 약 100회, 2024년부터 지금까지 약 300회 — 하루 한도 1,000회를 개발·운영이 함께 씀).</li>
        </ul>
        <template #note>
          시작일은 {{ status?.backfillMinDate || '3년 전' }} 이후, 종료일은 오늘까지만 지정할 수 있습니다.
        </template>
      </GuideNotice>

      <p v-if="status?.blockedReason" class="blocked-reason">
        <i class="fas fa-ban" /> {{ status.blockedReason }}
      </p>
    </div>

    <!-- 후처리가 끊겨 남은 리드 — 서버 재시작 등으로 «서버 재시작 등으로 중단됨» 이 난 뒤 (2026-10-13) -->
    <div v-if="unprocessedCount > 0" class="unprocessed-bar">
      <span>
        <i class="fas fa-exclamation-triangle" />
        후처리(판별·설계사무소·담당)가 안 된 리드 <strong>{{ formatNumber(unprocessedCount) }}</strong>건
        <span class="text-muted">— 서버 재시작 등으로 끊긴 것입니다. 남은 것만 다시 처리합니다(분당 약 800건).</span>
      </span>
      <GuardedButton
        v-if="canCollect"
        type="button"
        class="btn-action btn-primary"
        :blocked="!!status?.running"
        reason="수집 또는 다시 분류가 진행 중입니다. 끝난 뒤 누르세요."
        :disabled="reprocessing"
        @click="startReprocess"
      >
        <i :class="reprocessing ? 'fas fa-spinner fa-spin' : 'fas fa-redo'" /> 미처리만 다시 처리
      </GuardedButton>
    </div>

    <!-- 실행 기록 -->
    <div class="table-section">
      <div class="table-header">
        <div class="table-info">
          <RunLogFilter
            v-model:job="runJobGroup"
            v-model:problem-only="runProblemOnly"
            :total="runTotal"
            :job-options="RUN_JOB_GROUP_OPTIONS"
            :polling="polling && runPageNo === 0"
            :paused-note="polling && runPageNo > 0 ? '1쪽에서만 자동 새로 고침' : ''"
          />
        </div>
        <div class="table-actions">
          <button type="button" class="btn-action btn-secondary" :disabled="loadingRuns" @click="refresh">
            <i :class="loadingRuns ? 'fas fa-spinner fa-spin' : 'fas fa-sync-alt'" /> 새로 고침
          </button>
        </div>
      </div>

      <div v-if="loadingRuns && runs.length === 0" class="loading-message">
        <i class="fas fa-spinner fa-spin" />
        <p>데이터를 불러오는 중...</p>
      </div>
      <div v-else-if="runs.length === 0" class="no-data-message">
        <i class="fas fa-inbox" />
        <p>{{ runJobGroup || runProblemOnly ? '조건에 맞는 수집 기록이 없습니다.' : '수집 기록이 없습니다.' }}</p>
      </div>
      <div v-else class="table-container">
        <table class="data-table runs-table">
          <thead>
            <tr>
              <th>시작</th>
              <th>작업</th>
              <th>방식</th>
              <th>기간</th>
              <th>상태</th>
              <th>호출</th>
              <th>받음</th>
              <th>신규</th>
              <th>갱신</th>
              <th>메시지</th>
              <th>실행자</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="run in runs" :key="run.runId">
              <td class="nowrap">
                {{ formatDateTime(run.startedAt) }}
              </td>
              <td class="text-left">
                {{ collectJobLabel(run.job) }}
              </td>
              <td>{{ codeLabel(COLLECT_TRIGGER_LABELS, run.triggerType) }}</td>
              <td class="nowrap">
                <template v-if="run.windowFrom || run.windowTo">
                  {{ run.windowFrom || '' }} ~ {{ run.windowTo || '' }}
                </template>
                <span v-else class="text-muted">-</span>
              </td>
              <td>
                <span class="status-badge" :class="runBadge(run.status)">
                  {{ codeLabel(COLLECT_RUN_STATUS_LABELS, run.status) }}
                </span>
              </td>
              <td class="text-right">
                {{ formatNumber(run.apiCalls) }}
              </td>
              <td class="text-right">
                {{ formatNumber(run.fetched) }}
              </td>
              <td class="text-right">
                {{ formatNumber(run.inserted) }}
              </td>
              <td class="text-right">
                {{ formatNumber(run.updated) }}
              </td>
              <td class="text-left message-cell">
                {{ run.message || '-' }}
              </td>
              <td>{{ run.startedBy || '-' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Pagination
        v-if="runTotalPages > 1"
        :current-page="runPageNo"
        :total-pages="runTotalPages"
        :disabled="loadingRuns"
        @change="goRunPage"
      />
    </div>

    <CollectImportPanel v-if="canImport" @imported="onImported" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GuardedButton from '~/components/ui/GuardedButton.vue'
import Pagination from '~/components/ui/Pagination.vue'
import RunLogFilter from '~/components/ui/RunLogFilter.vue'
import GuideNotice from '~/components/ui/GuideNotice.vue'
import SearchDateRange from '~/components/ui/SearchDateRange.vue'
import CollectImportPanel from '~/components/admin/sales-lead/CollectImportPanel.vue'
import { salesLeadService } from '~/services/sales-lead.service'
import { formatDateTime, formatNumber } from '~/utils/format'
import { toApiError } from '~/utils/api-error'
import { codeLabel } from '~/types/agency'
import {
  COLLECT_RUN_STATUS_BADGE,
  COLLECT_RUN_STATUS_LABELS,
  COLLECT_TRIGGER_LABELS,
  collectJobLabel,
  type SalesCollectRun,
  type SalesCollectStatus
} from '~/types/sales-lead'

// canCollect: «지금 수집»(메뉴권한 SALES_LEAD 등록) / canImport: 붙여넣기 적재(시스템관리자 전용)
const props = defineProps<{ status: SalesCollectStatus | null, canCollect?: boolean, canImport?: boolean }>()

const emit = defineEmits<{ 'status-change': [status: SalesCollectStatus] }>()

const POLL_INTERVAL_MS = 5000

const runs = ref<SalesCollectRun[]>([])
const loadingRuns = ref(false)
const starting = ref(false)
/** 수동 수집 기간 — 상태를 처음 받으면 기본값(windowDays)으로 채운다 */
const windowDays = ref<number | null>(props.status?.windowDays ?? null)

const runBadge = (status?: string | null) =>
  (COLLECT_RUN_STATUS_BADGE as Record<string, string>)[status || ''] || 'info'

const collectBlocked = computed(() => !!props.status && (!!props.status.blockedReason || props.status.running))
const collectBlockedReason = computed(() => {
  if (!props.status) { return '' }
  if (props.status.blockedReason) { return props.status.blockedReason }
  if (props.status.running) { return '수집이 진행 중입니다. 끝난 뒤 다시 실행하세요.' }
  return ''
})

// ===== 과거 수집 =====
/** 시작일·종료일 (yyyy-MM-dd, KST) — 비워 두고 사용자가 고른다 */
const backfillFrom = ref('')
const backfillTo = ref('')
/** 물품 낙찰만 과거 수집 — 92일 제한 없음 (2026-11-10) */
const backfillGoodsOnly = ref(false)
const maxBackfillDays = computed(() => props.status?.backfillMaxDays || 92)

/** yyyy-MM-dd 두 날짜 사이 일수 (양 끝 포함) — 시간대 영향 없게 UTC 로 계산 */
const daysInclusive = (from: string, to: string): number => {
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = to.split('-').map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000) + 1
}

/** 기간 문제 — 없으면 '' (서버도 같은 규칙으로 다시 검사한다) */
const backfillRangeProblem = computed(() => {
  if (!backfillFrom.value || !backfillTo.value) {
    return '과거 수집할 시작일~종료일을 먼저 고르세요.'
  }
  const days = daysInclusive(backfillFrom.value, backfillTo.value)
  if (days < 1) { return '시작일이 종료일보다 늦습니다. 기간을 다시 고르세요.' }
  if (!backfillGoodsOnly.value && days > maxBackfillDays.value) {
    return `한 번에 최대 ${maxBackfillDays.value}일까지입니다 (지금 ${days}일). 분기씩 나눠 고르세요.`
  }
  const min = props.status?.backfillMinDate
  if (min && backfillFrom.value < min) {
    return `시작일은 ${min} 이후로 고르세요 (최대 3년 전까지).`
  }
  return ''
})

const backfillBlocked = computed(() => collectBlocked.value || !!backfillRangeProblem.value)
const backfillBlockedReason = computed(() => collectBlockedReason.value || backfillRangeProblem.value)

const startBackfill = async () => {
  const from = backfillFrom.value
  const to = backfillTo.value
  const days = daysInclusive(from, to)
  const what = backfillGoodsOnly.value ? '물품 낙찰' : '낙찰·계약'
  if (!confirm(`${from} ~ ${to} (${days}일) ${what}을 과거 수집합니다.\n입찰공고 보강은 하지 않습니다. 진행할까요?`)) {
    return
  }
  starting.value = true
  try {
    const next = await salesLeadService.startBackfill(from, to, backfillGoodsOnly.value)
    emit('status-change', next)
    await loadRuns(true)
    startPolling()
  } catch (e) {
    alert(toApiError(e).message)
    loadStatus().catch(() => {})
  } finally {
    starting.value = false
  }
}

// ===== 조회 (페이지·작업·문제만 — 2026-10-14, 최근 50건만 보이던 것) =====
const RUN_PAGE_SIZE = 20
const RUN_JOB_GROUP_OPTIONS = [
  { value: 'AWARD', label: '낙찰' },
  { value: 'CONTRACT', label: '계약' },
  { value: 'NOTICE', label: '입찰공고 보강' },
  { value: 'POST', label: '후처리·다시 분류' },
  { value: 'MALL', label: '조달 현황' },
  { value: 'IMPORT', label: '붙여넣기 적재' }
]
const runPageNo = ref(0)
const runTotal = ref(0)
const runTotalPages = ref(0)
const runJobGroup = ref('')
const runProblemOnly = ref(false)

/**
 * @param silent 폴링·작업 후 새로 고침 — 2쪽 이상을 보는 중이면 목록을 바꾸지 않는다 (보던 줄이 밀리지 않게)
 */
const loadRuns = async (silent = false) => {
  if (silent && runPageNo.value > 0) { return }
  if (!silent) { loadingRuns.value = true }
  try {
    const res = await salesLeadService.getRunPage({
      jobGroup: runJobGroup.value, problemOnly: runProblemOnly.value, page: runPageNo.value, size: RUN_PAGE_SIZE
    })
    runs.value = res.content || []
    runTotal.value = res.totalElements || 0
    runTotalPages.value = res.totalPages || 0
  } finally {
    loadingRuns.value = false
  }
}

const goRunPage = (p: number) => {
  runPageNo.value = p
  loadRuns().catch(e => console.error('수집 기록 조회 실패:', e))
}

watch([runJobGroup, runProblemOnly], () => goRunPage(0))

// ===== 후처리 안 된 리드 =====
const unprocessedCount = ref(0)
const reprocessing = ref(false)

const loadUnprocessed = async () => {
  try {
    unprocessedCount.value = await salesLeadService.getUnprocessedCount() || 0
  } catch (e) {
    // 안내 줄일 뿐이라 실패해도 화면은 그대로 — 콘솔에만
    console.error('미처리 리드 수 조회 실패:', e)
  }
}

const startReprocess = async () => {
  if (!confirm(`후처리가 안 된 리드 ${formatNumber(unprocessedCount.value)}건만 다시 처리합니다.\n도는 동안 서버를 재시작하면 또 끊깁니다. 진행할까요?`)) { return }
  reprocessing.value = true
  try {
    const next = await salesLeadService.reprocessUnprocessed()
    emit('status-change', next)
    await loadRuns(true)
    startPolling()
  } catch (e) {
    alert(toApiError(e).message)
  } finally {
    reprocessing.value = false
  }
}

const loadStatus = async (): Promise<SalesCollectStatus> => {
  loadUnprocessed()
  const next = await salesLeadService.getStatus()
  if (windowDays.value === null) { windowDays.value = next.windowDays }
  emit('status-change', next)
  return next
}

const refresh = async () => {
  try {
    const [next] = await Promise.all([loadStatus(), loadRuns()])
    if (next.running) { startPolling() }
  } catch (e) {
    const err = toApiError(e)
    // 세션 만료(401·403)는 로그인 화면으로 넘어가므로 목록 불러오기 실패 팝업을 띄우지 않는다
    if (err.status !== 401 && err.status !== 403) { alert(err.message) }
  }
}

// ===== 진행 중 폴링 =====
let pollTimer: ReturnType<typeof setInterval> | null = null
let ticking = false
const polling = ref(false)

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  polling.value = false
}

const tick = async () => {
  if (ticking) { return }
  ticking = true
  try {
    const [next] = await Promise.all([loadStatus(), loadRuns(true)])
    if (!next.running) { stopPolling() }
  } catch (e) {
    // 일시적 오류로 폴링을 멈추면 진행 상황을 놓친다 — 콘솔에만 남기고 다음 차례에 다시 읽는다
    console.error('수집 상태 새로 고침 실패:', e)
  } finally {
    ticking = false
  }
}

const startPolling = () => {
  if (pollTimer) { return }
  polling.value = true
  pollTimer = setInterval(tick, POLL_INTERVAL_MS)
}

// ===== 지금 수집 =====
const startCollect = async () => {
  const days = windowDays.value
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 90) {
    alert('수집 기간은 1~90일 사이의 정수로 입력하세요.')
    return
  }
  starting.value = true
  try {
    const next = await salesLeadService.startCollect(days)
    emit('status-change', next)
    await loadRuns(true)
    // 백그라운드 실행이라 응답 직후에는 running 이 아직 false 일 수 있다 — 일단 폴링을 시작하고 tick 에서 멈춘다
    startPolling()
  } catch (e) {
    alert(toApiError(e).message)
    // 막힌 이유가 바뀌었을 수 있으니 상태를 다시 읽는다
    loadStatus().catch(() => {})
  } finally {
    starting.value = false
  }
}

// ===== 붙여넣기 적재 후 =====
const onImported = () => {
  loadRuns(true).catch(e => console.error('수집 기록 새로 고침 실패:', e))
}

onMounted(refresh)
onBeforeUnmount(stopPolling)
</script>

<style scoped>
.unprocessed-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  padding: 0.625rem 0.875rem;
  margin-bottom: 0.75rem;
  border: 1px solid #f5d48a;
  border-radius: 6px;
  background: #fffaf0;
  font-size: 0.875rem;
}
.unprocessed-bar .fa-exclamation-triangle { color: #d97706; margin-right: 0.25rem; }

.status-panel {
  padding: 0.875rem 1rem;
  margin-bottom: 1rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}

.status-items {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  flex-wrap: wrap;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: #0f172a;
}

.item-label {
  font-weight: 600;
  font-size: 0.8125rem;
  color: #64748b;
}

.collect-action {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.form-input.window-input {
  width: 80px;
}

.collect-action {
  flex-wrap: wrap;
}

/* 상태 표시 · 지금 수집 · 과거 수집 한 줄 배치 (2026-09-30 사용자 요청) */
.status-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
}

.status-row .collect-action {
  margin-top: 0;
  padding-left: 1.5rem;
  border-left: 1px solid #e2e8f0;
}

.goods-only {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.8125rem;
  color: #475569;
  white-space: nowrap;
}

.backfill-guide {
  margin-top: 0.75rem;
}

.guide-list {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.8125rem;
  line-height: 1.6;
}

/* 모바일 — 세로로 쌓고 터치 대상 44px */
@media (max-width: 640px) {
  .status-row {
    flex-direction: column;
    align-items: stretch;
  }

  .collect-action,
  .status-row .collect-action {
    flex-direction: column;
    align-items: stretch;
    padding-left: 0;
    border-left: none;
  }

  .collect-action :deep(button),
  .collect-action .form-input.window-input {
    width: 100%;
    min-height: 44px;
  }

  .backfill-range,
  .backfill-range :deep(.sdr-picker) {
    width: 100%;
  }

  .backfill-range :deep(input) {
    min-height: 44px;
  }
}

.blocked-reason {
  margin: 0.5rem 0 0;
  font-size: 0.8125rem;
  color: #991b1b;
}

.polling-note {
  margin-left: 0.75rem;
  font-size: 0.75rem;
}

.nowrap {
  white-space: nowrap;
}

.message-cell {
  max-width: 320px;
  font-size: 0.75rem;
  color: #475569;
  white-space: pre-wrap;
  word-break: break-all;
}

/* 좁은 폭: 칸이 눌려 한두 자씩 줄바꿈되던 것 → 줄바꿈 없이 표 안에서 가로 스크롤 (메시지 칸만 줄바꿈, 2026-10-14) */
@media (max-width: 900px) {
  .runs-table th,
  .runs-table td {
    white-space: nowrap;
  }

  .runs-table .message-cell {
    min-width: 260px;
    white-space: normal;
  }
}
</style>
