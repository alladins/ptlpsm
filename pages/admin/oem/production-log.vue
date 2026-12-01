<template>
  <div class="production-log-page">
    <PageHeader
      title="생산일지"
      description="제조사가 그날 생산 회차(범주·규격·양품·불량·원액 사용량)를 입력하고 담당 → 검토 → 확인 → 승인 순서로 결재합니다. 월 목록에서 한 달 치를 모아 보고 엑셀로 주고받습니다."
      icon="order"
      icon-color="blue"
    />

    <div v-if="noAccess" class="pl-section pl-empty">
      이 메뉴를 볼 권한이 없습니다. 시스템관리자에게 «생산일지» 조회 권한을 요청하세요.
    </div>

    <template v-else>
      <!-- 회사 선택 + 탭 -->
      <div class="top-bar">
        <label class="company-select">
          <span>제조사</span>
          <select
            :key="`company-${navKey}`"
            class="pl-in text"
            :value="companyId ?? ''"
            :disabled="isOemManager"
            @change="onCompanyChange(($event.target as HTMLSelectElement).value)"
          >
            <option value="" disabled>제조사 선택</option>
            <option v-for="c in companies" :key="c.id" :value="c.id">{{ c.companyName }}</option>
          </select>
        </label>
        <div class="tabs" role="tablist">
          <button
            v-for="t in TABS"
            :key="t.key"
            type="button"
            class="tab-btn"
            :class="{ active: tab === t.key }"
            role="tab"
            :aria-selected="tab === t.key"
            @click="changeTab(t.key)"
          >
            <i :class="t.icon" /> {{ t.label }}
          </button>
        </div>
      </div>

      <!-- 안내/결과 메시지 (window.alert 대신) -->
      <div v-if="message" class="flash" :class="`flash-${message.tone}`" role="status">
        <i class="fas" :class="message.tone === 'ok' ? 'fa-check-circle' : 'fa-exclamation-circle'" />
        <span class="flash-text">{{ message.text }}</span>
        <button type="button" class="flash-close" aria-label="닫기" @click="message = null"><i class="fas fa-times" /></button>
      </div>

      <GuideNotice
        v-if="showSetupGuide"
        class="setup-guide"
        tone="warn"
        icon="fa-route"
        summary="처음이면 [설정] 탭에서 범주·결재선부터 지정하세요."
      >
        <ol class="guide-list">
          <li><b>범주</b>: 일지 줄에서 고를 제품 종류(예: I D (몰탈심재))를 등록합니다. [월 목록 › 엑셀 올리기]로 넣으면 없는 범주는 자동으로 추가됩니다.</li>
          <li><b>결재선</b>: 검토·확인·승인할 사람을 지정합니다. 비워 둔 단계는 건너뜁니다.</li>
        </ol>
        <button type="button" class="pl-btn small" @click="changeTab('settings')">설정 탭으로 가기</button>
      </GuideNotice>

      <div v-if="!companyId && !isOemManager" class="pl-section pl-empty">제조사를 선택하세요.</div>

      <!-- ───────────── 일지 탭 ───────────── -->
      <template v-else-if="tab === 'log'">
        <div class="pl-section nav-section">
          <div class="nav-row">
            <div class="date-nav">
              <button type="button" class="pl-btn nav-arrow" aria-label="전날" @click="moveDay(-1)"><i class="fas fa-chevron-left" /></button>
              <input
                type="date"
                class="date-input"
                :key="`date-${navKey}`"
                :value="date"
                aria-label="생산일자"
                @change="onDateInput(($event.target as HTMLInputElement).value)"
              >
              <span class="weekday">({{ weekday }})</span>
              <button type="button" class="pl-btn nav-arrow" aria-label="다음날" @click="moveDay(1)"><i class="fas fa-chevron-right" /></button>
              <button v-if="date !== today" type="button" class="pl-btn small" @click="goDate(today)">오늘</button>
            </div>
          </div>
        </div>

        <div v-if="loading" class="pl-section pl-empty"><i class="fas fa-spinner fa-spin" /> 불러오는 중…</div>
        <div v-else-if="loadError" class="pl-section pl-empty err-text">{{ loadError }}</div>

        <template v-else-if="draft">
          <!-- 일지 머리: 제목·상태·결재 칸 -->
          <div class="pl-section head-section">
            <div class="head-left">
              <h2 class="doc-title">{{ LOG_TYPE_LABELS[draft.logType] }}</h2>
              <div class="meta">
                <span class="pl-badge" :class="draft.status ? `st-${draft.status}` : 'st-NEW'">
                  {{ draft.status ? LOG_STATUS_LABELS[draft.status] : '새 일지 (저장 전)' }}
                </span>
                <span>생산일자 <b>{{ draft.productionDate }}</b></span>
                <span>작성자 <b>{{ draft.writerName || '-' }}</b></span>
                <span v-if="draft.companyName" class="pl-muted">{{ draft.companyName }}</span>
                <span v-if="draft.updatedAt" class="pl-muted">최종 저장 {{ formatDateTime(draft.updatedAt) }}</span>
              </div>
              <div class="actions">
                <button
                  v-if="draft.canEdit || draft.canCreate"
                  type="button"
                  class="pl-btn primary"
                  :disabled="!!busy"
                  @click="onSave"
                >
                  <i v-if="busy === 'save'" class="fas fa-spinner fa-spin" /><i v-else class="fas fa-save" /> 저장
                </button>
                <GuardedButton
                  v-if="draft.canSubmit"
                  class="pl-btn success"
                  :blocked="lineCount === 0"
                  reason="생산 회차 줄이 하나도 없습니다. [+ 줄 추가]로 입력하고 저장한 뒤 제출하세요."
                  :disabled="!!busy"
                  @click="openAction('submit')"
                >
                  <i class="fas fa-paper-plane" /> 제출
                </GuardedButton>
                <button v-if="draft.canReview" type="button" class="pl-btn success" :disabled="!!busy" @click="openAction('review')">
                  <i class="fas fa-check" /> 검토
                </button>
                <button v-if="draft.canConfirm" type="button" class="pl-btn success" :disabled="!!busy" @click="openAction('confirm')">
                  <i class="fas fa-check-double" /> 확인
                </button>
                <button v-if="draft.canApprove" type="button" class="pl-btn success" :disabled="!!busy" @click="openAction('approve')">
                  <i class="fas fa-stamp" /> 승인
                </button>
                <button v-if="draft.canReject" type="button" class="pl-btn danger" :disabled="!!busy" @click="openAction('reject')">
                  <i class="fas fa-undo" /> 반려
                </button>
                <button v-if="draft.canCancelApproval" type="button" class="pl-btn danger" :disabled="!!busy" @click="openAction('cancel')">
                  <i class="fas fa-ban" /> 승인 취소
                </button>
                <button v-if="draft.canDelete" type="button" class="pl-btn danger" :disabled="!!busy" @click="openAction('delete')">
                  <i class="fas fa-trash-alt" /> 삭제
                </button>
                <button v-if="draft.saved && draft.logId" type="button" class="pl-btn" :disabled="!!busy" @click="onExport">
                  <i v-if="busy === 'export'" class="fas fa-spinner fa-spin" /><i v-else class="fas fa-file-excel" /> 엑셀
                </button>
                <span v-if="dirty" class="pl-badge alert"><i class="fas fa-pen" /> 저장 안 한 변경 있음</span>
                <span v-if="previewing" class="pl-muted"><i class="fas fa-spinner fa-spin" /> 계산 중</span>
                <span v-else-if="previewError" class="pl-muted err-text" :title="previewError">계산 미리보기 실패 — 저장하면 계산됩니다</span>
              </div>
            </div>
            <ProductionApprovalBoxes :boxes="draft.approvalBoxes" :history="draft.approvalHistory" />
          </div>

          <!-- 경고 -->
          <div v-if="draft.approvalWarning || warnings.length > 0" class="warn-box" role="alert">
            <div v-if="draft.approvalWarning" class="warn-line strong">
              <i class="fas fa-user-slash" /> {{ draft.approvalWarning }}
            </div>
            <div v-for="(w, i) in warnings" :key="i" class="warn-line">
              <i class="fas fa-exclamation-triangle" /> {{ w }}
            </div>
          </div>

          <!-- 본문 -->
          <div class="pl-section body-section">
            <div class="pl-section-title">
              <span>생산 회차 <span class="pl-muted">칸 순서는 제조사 «월간 생산이력» 엑셀과 같습니다</span></span>
              <div class="pl-legend">
                <span><i class="sw in" />입력</span>
                <span><i class="sw calc" />자동 계산</span>
                <span v-if="!editable" class="pl-badge muted"><i class="fas fa-lock" /> 읽기 전용</span>
              </div>
            </div>

            <!-- 12-01: 생산일지(HISTORY) 고정. 생산일보·원액투입현황 편집기는 파일만 남겨 두고 쓰지 않는다 -->
            <ProductionHistoryEditor
              v-if="draft.logType === 'HISTORY'"
              :log="draft"
              :product-names="productNames"
              :readonly="!editable"
              :narrow="narrow"
              :server-values="!dirty"
            />
            <div v-else class="pl-empty">
              이전 양식({{ LOG_TYPE_LABELS[draft.logType] }}) 일지입니다. 지금 화면은 생산일지만 보여 줍니다.
            </div>
          </div>

          <!-- 비고·특이사항 -->
          <div class="pl-section notes">
            <label class="note-field">
              <span>비고</span>
              <textarea v-model="draft.remarks" class="pl-in text note-area" rows="3" :readonly="!editable" />
            </label>
            <label class="note-field">
              <span>특이사항</span>
              <textarea v-model="draft.specialNotes" class="pl-in text note-area" rows="3" :readonly="!editable" />
            </label>
          </div>
        </template>
      </template>

      <!-- ───────────── 월 목록 탭 ───────────── -->
      <ProductionHistoryMonthTab
        v-else-if="tab === 'month'"
        :company-id="effectiveCompanyId"
        :can-write="isWriterRole"
        :narrow="narrow"
        :initial-month="monthTabMonth"
        @open-date="openDateFromMonth"
        @month-change="m => monthTabMonth = m"
        @imported="loadProductNames"
        @message="(t, tone) => flash(t, tone)"
      />

      <!-- ───────────── 설정 탭 ───────────── -->
      <ProductionSettingsTab
        v-else-if="tab === 'settings'"
        :company-id="effectiveCompanyId"
        :editable="isWriterRole"
        @saved="onSettingsSaved"
        @dirty-change="v => settingsDirty = v"
        @message="(t, tone) => flash(t, tone)"
      />
    </template>

    <!-- 확인·사유 모달 -->
    <ProductionActionModal
      :open="!!action"
      :title="action?.title || ''"
      :message="action?.message || ''"
      :confirm-label="action?.confirmLabel || '확인'"
      :require-reason="!!action?.requireReason"
      :reason-placeholder="action?.reasonPlaceholder || ''"
      :danger="!!action?.danger"
      :busy="!!busy"
      @close="closeAction"
      @confirm="runAction"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * OEM 생산일지 (2026-11-18) — 제조생산 › 생산일지
 *
 * 설계: docs/PLAN_OEM생산일지_20261117.md «3단계 상세 설계» (3-F 화면)
 * API: docs/design/production-log-api.md
 *
 * 화면 흐름
 *  - 12-01: 일지 종류는 생산일지(HISTORY) 고정 (docs/design/production-log-api.md «12-01 추가»).
 *    탭 = [일지] [월 목록] [설정]. 생산일보·원액투입현황 편집기·집계 탭은 파일만 남기고 쓰지 않는다
 *  - 날짜가 바뀌면 GET /by-date?type=HISTORY → 없으면 빈 틀(saved=false). [저장]은 처음 POST, 이후 PUT
 *  - 생산일지 계산 칸(생산수량·불량·합계·양품㎡)은 화면에서 바로 계산(서버와 같은 공식), 저장 후엔 서버 값.
 *    (옛 양식의 POST /calc/preview 디바운스 미리보기는 HISTORY 에선 부르지 않는다)
 *  - 버튼은 서버가 준 플래그(canEdit·canSubmit·canReview…)로만 보인다
 *  - PUT 은 하위 줄 «전체 교체» → 화면에 있는 줄을 매번 전부 보낸다
 *  - 알림에서 들어오면 ?logId= 로 그 일지를 연다
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import GuideNotice from '~/components/ui/GuideNotice.vue'
import GuardedButton from '~/components/ui/GuardedButton.vue'
import ProductionApprovalBoxes from '~/components/production-log/ProductionApprovalBoxes.vue'
import ProductionHistoryEditor from '~/components/production-log/ProductionHistoryEditor.vue'
import ProductionHistoryMonthTab from '~/components/production-log/ProductionHistoryMonthTab.vue'
import ProductionActionModal from '~/components/production-log/ProductionActionModal.vue'
import ProductionSettingsTab from '~/components/production-log/ProductionSettingsTab.vue'
import { companyService } from '~/services/company.service'
import {
  productionLogService, LOG_TYPE_LABELS, LOG_STATUS_LABELS, hhmm
} from '~/services/production-log.service'
import type {
  BoardFabric, BoardItem, HistoryRow, MaterialStock, ProductionLog, ProductionLogType,
  ProductName, ResinRun, TankCode, TankLevel
} from '~/services/production-log.service'
import type { CompanyInfoResponse } from '~/types/company'
import { formatDateTime, getLocalDateString } from '~/utils/format'
import { usePermission } from '~/composables/usePermission'
import { useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: 'admin',
  pageTitle: '생산일지'
})

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { canRead, initialized, isOemManager, isFullAccess } = usePermission('PRODUCTION_LOG')

/** 작성·결재·설정 쓰기 역할 — 서버 SecurityConfig 와 같다 (리드파워·조회전용은 보기만) */
const isWriterRole = computed(() => authStore.role === 'SYSTEM_ADMIN' || authStore.role === 'OEM_MANAGER')

/** 조회 권한 없음 — 쓰기 역할·전체 접근은 서버가 판정하므로 막지 않고, 조회 전용만 메뉴 «조회» 체크로 판정 */
const noAccess = computed(() => initialized.value && !canRead.value && !isWriterRole.value && !isFullAccess.value)

type TabKey = 'log' | 'month' | 'settings'
const TABS: { key: TabKey, label: string, icon: string }[] = [
  { key: 'log', label: '일지', icon: 'fas fa-clipboard-list' },
  { key: 'month', label: '월 목록', icon: 'fas fa-calendar-alt' },
  { key: 'settings', label: '설정', icon: 'fas fa-cog' }
]
/** 12-01 부터 일지 종류 고정 — 생산일보(BOARD)·원액투입현황(RESIN) 고르기는 없앰 */
const FIXED_LOG_TYPE: ProductionLogType = 'HISTORY'

const today = getLocalDateString()
const tab = ref<TabKey>('log')
const companies = ref<CompanyInfoResponse[]>([])
const companyId = ref<number | null>(null)
const date = ref(today)
const logType = ref<ProductionLogType>(FIXED_LOG_TYPE)
/** [월 목록] 탭에서 보던 달 — 탭을 오가도 유지 (처음엔 이번 달) */
const monthTabMonth = ref<string | null>(null)

/** 서버 응답 원본 */
const loaded = ref<ProductionLog | null>(null)
/** 편집용 사본 — 입력은 여기에 */
const draft = ref<ProductionLog | null>(null)
/** 계산 미리보기 응답 */
const preview = ref<ProductionLog | null>(null)
const snapshot = ref('')
const loading = ref(false)
const loadError = ref('')
const busy = ref<'' | 'save' | 'action' | 'export'>('')
const message = ref<{ text: string, tone: 'ok' | 'error' } | null>(null)
const productNames = ref<ProductName[]>([])
const productNamesLoaded = ref(false)
const narrow = ref(false)

/** 제조사 계정은 서버가 자기 회사로 고정하므로 companyId 가 없어도 된다 */
const effectiveCompanyId = computed(() => companyId.value ?? (isOemManager.value ? (authStore.user?.companyId ?? null) : null))

const editable = computed(() => !!draft.value && (!!draft.value.canEdit || !!draft.value.canCreate))
const lineCount = computed(() => {
  const d = draft.value
  if (!d) { return 0 }
  if (d.logType === 'HISTORY') { return d.historyRows?.length ?? 0 }
  return d.logType === 'BOARD' ? d.boardItems.length : d.resinRuns.length
})
const warnings = computed<string[]>(() => preview.value?.warnings ?? loaded.value?.warnings ?? [])

const weekday = computed(() => {
  const d = new Date(`${date.value}T00:00:00`)
  return Number.isNaN(d.getTime()) ? '' : ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]
})

/** 처음 쓰는 제조사 안내 — 품명이 없거나 결재선이 전부 비었을 때 (쓰기 역할에게만) */
const showSetupGuide = computed(() => {
  if (!isWriterRole.value || tab.value === 'settings' || !productNamesLoaded.value) { return false }
  const noNames = !productNames.value.some(p => p.useYn === 'Y')
  const line = draft.value?.approvalLine
  const noLine = !!line && line.reviewerUserId === null && line.confirmerUserId === null && line.approverUserId === null
  return noNames || noLine
})

/** 받침이 있으면 «을», 없으면 «를» (한글이 아니면 «을(를)») */
function objectParticle (word: string): string {
  const code = word.charCodeAt(word.length - 1)
  if (code < 0xAC00 || code > 0xD7A3) { return '을(를)' }
  return (code - 0xAC00) % 28 === 0 ? '를' : '을'
}

function flash (text: string, tone: 'ok' | 'error' = 'ok') {
  message.value = { text, tone }
  if (tone === 'ok') {
    const cur = message.value
    setTimeout(() => { if (message.value === cur) { message.value = null } }, 5000)
  }
}

// ───────────────────────── 편집 사본 만들기 / 보낼 값 만들기 ─────────────────────────

const EMPTY_FABRIC = (position: 'TOP' | 'BOTTOM'): BoardFabric => ({
  position, vendor: null, widthMm: null, lotNo: null, stockLengthM: null, nextRollStockM: null, lossStartM: null, lossEndM: null
})

/** 원료별 탱크 칸 — 양식: MDI·POL = A·B·워킹, 촉매·재생 = 단일. 탱크를 같이 쓰는 원료(심재POL)는 없음 */
function tankCodesFor (s: MaterialStock): TankCode[] {
  if (s.tankShareMaterialId) { return [] }
  if (s.materialCode === 'MDI' || s.materialCode === 'POL') { return ['A', 'B', 'WORKING'] }
  if (['CAT1', 'CAT2', 'RECYCLED_POLYOL'].includes(s.materialCode || '') || (s.tankCapacityTon !== null && s.tankCapacityTon !== undefined)) {
    return ['SINGLE']
  }
  return []
}

function normalize (dto: ProductionLog): ProductionLog {
  const d: ProductionLog = JSON.parse(JSON.stringify(dto))
  d.remarks = d.remarks ?? ''
  d.specialNotes = d.specialNotes ?? ''
  d.historyRows = (d.historyRows || []).map((r: HistoryRow) => ({ ...r, remark: r.remark ?? null }))
  d.boardItems = (d.boardItems || []).map((it: BoardItem) => {
    const top = it.fabrics?.find(f => f.position === 'TOP') ?? EMPTY_FABRIC('TOP')
    const bottom = it.fabrics?.find(f => f.position === 'BOTTOM') ?? EMPTY_FABRIC('BOTTOM')
    return { ...it, fabrics: [top, bottom] }
  })
  d.resinRuns = (d.resinRuns || []).map((r: ResinRun) => ({
    ...r,
    startTime: hhmm(r.startTime) || null,
    endTime: hhmm(r.endTime) || null
  }))
  d.materialStocks = d.materialStocks || []
  const tanks: TankLevel[] = (d.tankLevels || []).map(t => ({ ...t }))
  d.materialStocks.forEach((s) => {
    tankCodesFor(s).forEach((code) => {
      if (!tanks.some(t => t.materialId === s.materialId && t.tankCode === code)) {
        tanks.push({ materialId: s.materialId, tankCode: code, levelTon: null })
      }
    })
  })
  d.tankLevels = tanks
  return d
}

const txt = (s: string | null | undefined): string | null => {
  if (s === null || s === undefined) { return null }
  const t = String(s).trim()
  return t === '' ? null : t
}

function fabricEmpty (f: BoardFabric): boolean {
  return txt(f.vendor) === null && f.widthMm === null && txt(f.lotNo) === null && f.stockLengthM === null &&
    f.nextRollStockM === null && f.lossStartM === null && f.lossEndM === null
}

/** 서버로 보낼 입력값만 — 계산값은 보내지 않는다 */
function buildPayload (d: ProductionLog): Partial<ProductionLog> {
  const body: Partial<ProductionLog> = {
    remarks: txt(d.remarks),
    specialNotes: txt(d.specialNotes)
  }
  if (d.logType === 'HISTORY') {
    // 입력 칸만 보낸다 (불량·생산수량·합계·양품㎡ 은 서버 계산). PUT 은 전체 교체 → 화면의 모든 줄
    body.historyRows = (d.historyRows || []).map(r => ({
      foamMinutes: r.foamMinutes,
      speedRpm: r.speedRpm,
      injectionDensity: r.injectionDensity,
      productNameId: r.productNameId,
      // 목록에서 고르지 않은 줄은 저장돼 있던 범주 이름을 그대로 둔다
      productName: r.productNameId === null ? txt(r.productName) : null,
      widthMm: r.widthMm,
      lengthMm: r.lengthMm,
      thicknessMm: r.thicknessMm,
      goodQty: r.goodQty,
      defectRelease: r.defectRelease,
      defectBroken: r.defectBroken,
      defectUnfilled: r.defectUnfilled,
      defectShrink: r.defectShrink,
      defectCrack: r.defectCrack,
      defectEtc: r.defectEtc,
      remark: txt(r.remark),
      mdiKg: r.mdiKg,
      polyolKg: r.polyolKg,
      cat1Kg: r.cat1Kg,
      cat2Kg: r.cat2Kg,
      pentaneKg: r.pentaneKg,
      nitrogenM3: r.nitrogenM3,
      waterKg: r.waterKg
    }))
  } else if (d.logType === 'BOARD') {
    body.boardItems = d.boardItems.map(it => ({
      productNameId: it.productNameId,
      lengthMm: it.lengthMm,
      thicknessMm: it.thicknessMm,
      agingDays: it.agingDays,
      lossStartM: it.lossStartM,
      lossEndM: it.lossEndM,
      sampleM: it.sampleM,
      motherGood: it.motherGood,
      motherBad: it.motherBad,
      firstCutMm: it.firstCutMm,
      actualCutMm: it.actualCutMm,
      injectionDensity: it.injectionDensity,
      actualGoodQty: it.actualGoodQty,
      fabrics: it.fabrics.filter(f => !fabricEmpty(f)).map(f => ({
        position: f.position,
        vendor: txt(f.vendor),
        widthMm: f.widthMm,
        lotNo: txt(f.lotNo),
        stockLengthM: f.stockLengthM,
        nextRollStockM: f.nextRollStockM,
        lossStartM: f.lossStartM,
        lossEndM: f.lossEndM
      }))
    }))
  } else {
    body.resinRuns = d.resinRuns.map(r => ({
      runDate: r.runDate || null,
      startTime: r.startTime || null,
      endTime: r.endTime || null,
      productNameId: r.productNameId,
      widthMm: r.widthMm,
      lengthMm: r.lengthMm,
      thicknessMm: r.thicknessMm,
      code: txt(r.code),
      densityStd: r.densityStd,
      densityActual: r.densityActual,
      speedStd: r.speedStd,
      speedActual: r.speedActual,
      goodQty: r.goodQty,
      badQty: r.badQty,
      mdiKg: r.mdiKg,
      polyolKg: r.polyolKg,
      cat1Kg: r.cat1Kg,
      cat2Kg: r.cat2Kg,
      pentaneKg: r.pentaneKg,
      nitrogenBar: r.nitrogenBar,
      waterKg: r.waterKg,
      tankTempMdi: r.tankTempMdi,
      tankTempPol: r.tankTempPol,
      roomTempLaydown: r.roomTempLaydown,
      roomTempBelt: r.roomTempBelt,
      roomTempMdi: r.roomTempMdi,
      roomTempPol: r.roomTempPol,
      runType: r.runType,
      lotNo: txt(r.lotNo)
    }))
    body.materialStocks = d.materialStocks.map(s => ({
      materialId: s.materialId,
      // 전일재고는 직전 일지가 없을 때만 입력값 / 사용량은 직접 입력 원료만
      prevStockTon: s.prevStockAuto ? null : s.prevStockTon,
      inboundTon: s.inboundTon,
      usageTon: s.usageSource === 'MANUAL' ? s.usageTon : null
    }))
    body.tankLevels = d.tankLevels
      .filter(t => t.levelTon !== null && t.levelTon !== undefined)
      .map(t => ({ materialId: t.materialId, tankCode: t.tankCode, levelTon: t.levelTon }))
  }
  return body
}

const currentPayload = computed(() => (draft.value ? JSON.stringify(buildPayload(draft.value)) : ''))
const dirty = computed(() => editable.value && currentPayload.value !== snapshot.value)

function setLog (dto: ProductionLog) {
  loaded.value = dto
  draft.value = normalize(dto)
  preview.value = null
  previewError.value = ''
  snapshot.value = JSON.stringify(buildPayload(draft.value))
}

// ───────────────────────── 계산 미리보기 (디바운스) ─────────────────────────

const previewing = ref(false)
const previewError = ref('')
let previewTimer: ReturnType<typeof setTimeout> | null = null
let previewSeq = 0

watch(currentPayload, (val) => {
  if (previewTimer) { clearTimeout(previewTimer) }
  if (!editable.value || !draft.value) { return }
  // 생산일지(HISTORY)는 화면에서 바로 계산하므로 서버 미리보기를 부르지 않는다
  if (draft.value.logType === 'HISTORY') { return }
  if (val === snapshot.value) {
    // 저장된 값 그대로 — 서버 저장값을 보여 준다
    previewSeq++
    preview.value = null
    previewing.value = false
    return
  }
  previewTimer = setTimeout(runPreview, 400)
})

// 줄을 추가·삭제하면 미리보기의 줄 순서가 어긋난다 → 새 미리보기가 올 때까지 비워 둔다
// (비어 있는 동안은 각 줄이 들고 있는 저장된 계산값을 보여 준다. 진행 중이던 옛 응답도 버린다)
watch(lineCount, () => {
  previewSeq++
  preview.value = null
})

async function runPreview () {
  const d = draft.value
  if (!d || !editable.value) { return }
  const seq = ++previewSeq
  previewing.value = true
  try {
    const res = await productionLogService.preview({
      ...buildPayload(d),
      oemCompanyId: effectiveCompanyId.value,
      logType: d.logType,
      productionDate: d.productionDate
    })
    if (seq === previewSeq) { preview.value = res; previewError.value = '' }
  } catch (e) {
    if (seq === previewSeq) { previewError.value = e instanceof Error ? e.message : '계산 실패' }
  } finally {
    if (seq === previewSeq) { previewing.value = false }
  }
}

// ───────────────────────── 불러오기 ─────────────────────────

/**
 * 불러오기 요청 순번 — 날짜를 빠르게 넘기면 응답이 뒤바뀌어 도착할 수 있다.
 * 마지막 요청의 응답만 화면에 넣고, loading 도 마지막 요청만 끈다.
 */
let loadSeq = 0

async function loadByDate () {
  const seq = ++loadSeq
  if (!effectiveCompanyId.value && !isOemManager.value) { draft.value = null; loading.value = false; return }
  loading.value = true
  loadError.value = ''
  try {
    const dto = await productionLogService.getByDate(effectiveCompanyId.value, date.value, logType.value)
    if (seq !== loadSeq) { return }
    setLog(dto)
  } catch (e) {
    if (seq !== loadSeq) { return }
    draft.value = null
    loaded.value = null
    loadError.value = e instanceof Error ? e.message : '일지를 불러오지 못했습니다.'
  } finally {
    if (seq === loadSeq) { loading.value = false }
  }
}

async function loadById (id: number) {
  const seq = ++loadSeq
  loading.value = true
  loadError.value = ''
  try {
    const dto = await productionLogService.getDetail(id)
    if (seq !== loadSeq) { return }
    if (!isOemManager.value && dto.oemCompanyId) {
      if (companyId.value !== dto.oemCompanyId) {
        companyId.value = dto.oemCompanyId
        await loadProductNames()
      }
    }
    if (seq !== loadSeq) { return }
    date.value = dto.productionDate
    tab.value = 'log'
    setLog(dto)
    syncQuery()
  } catch (e) {
    if (seq !== loadSeq) { return }
    loadError.value = e instanceof Error ? e.message : '일지를 불러오지 못했습니다.'
  } finally {
    if (seq === loadSeq) { loading.value = false }
  }
}

async function loadProductNames () {
  productNamesLoaded.value = false
  if (!effectiveCompanyId.value && !isOemManager.value) { productNames.value = []; return }
  try {
    productNames.value = await productionLogService.getProductNames(effectiveCompanyId.value)
    productNamesLoaded.value = true
  } catch {
    productNames.value = []
  }
}

function syncQuery () {
  const q: Record<string, string> = { date: date.value }
  if (!isOemManager.value && companyId.value) { q.companyId = String(companyId.value) }
  router.replace({ query: q }).catch(() => { /* 같은 주소 */ })
}

// ───────────────────────── 이동 (저장 안 한 변경 확인) ─────────────────────────

let pendingNav: (() => void) | null = null
/** 이동을 취소했을 때 할 일 (라우트 이탈 Promise 를 false 로 풀기) */
let pendingCancel: (() => void) | null = null
/** 이동 취소 시 날짜 칸·제조사 칸을 원래 값으로 다시 그리기 위한 키 */
const navKey = ref(0)

/** 설정 탭 편집 중 저장 안 한 변경 (설정 탭이 알려 준다) */
const settingsDirty = ref(false)
/** 일지 또는 설정에 저장 안 한 변경이 있는지 */
const anyDirty = computed(() => dirty.value || (tab.value === 'settings' && settingsDirty.value))

function guardNav (fn: () => void) {
  if (anyDirty.value) {
    pendingNav = fn
    pendingCancel = null
    openAction('leave')
    return
  }
  fn()
}

// 다른 메뉴로 나갈 때도 저장 안 한 변경을 확인한다 (window.confirm 대신 화면 모달)
onBeforeRouteLeave(() => {
  if (!anyDirty.value) { return true }
  return new Promise<boolean>((resolve) => {
    pendingNav = () => resolve(true)
    pendingCancel = () => resolve(false)
    openAction('leave')
  })
})

// 이 화면에 있는 동안 알림으로 다른 일지(?logId=)가 열리면 그 일지로 이동
watch(() => route.query.logId, (v) => {
  const id = typeof v === 'string' ? Number(v) : NaN
  if (Number.isFinite(id) && id > 0 && id !== draft.value?.logId) {
    guardNav(() => { loadById(id) })
  }
})

function goDate (d: string) {
  if (!d || d === date.value) { return }
  guardNav(() => {
    date.value = d
    syncQuery()
    loadByDate()
  })
}

function onDateInput (v: string) {
  if (!v) { return }
  goDate(v)
}

function moveDay (delta: number) {
  const d = new Date(`${date.value}T00:00:00`)
  d.setDate(d.getDate() + delta)
  const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  goDate(s)
}

function onCompanyChange (v: string) {
  const id = v ? Number(v) : null
  if (id === companyId.value) { return }
  guardNav(async () => {
    companyId.value = id
    syncQuery()
    await loadProductNames()
    if (tab.value === 'log') { await loadByDate() }
  })
}

function changeTab (t: TabKey) {
  if (t === tab.value) { return }
  guardNav(() => {
    tab.value = t
    settingsDirty.value = false
    if (t === 'log') { loadByDate() }
  })
}

/** [월 목록]에서 날짜를 누르면 그날 [일지]로 */
function openDateFromMonth (d: string) {
  guardNav(() => {
    tab.value = 'log'
    settingsDirty.value = false
    date.value = d
    syncQuery()
    loadByDate()
  })
}

async function onSettingsSaved (what: string) {
  if (what === 'name') { await loadProductNames() }
}

// ───────────────────────── 저장·결재 ─────────────────────────

async function saveDraft (): Promise<boolean> {
  const d = draft.value
  if (!d) { return false }
  const payload = buildPayload(d)
  const res = d.saved && d.logId
    ? await productionLogService.update(d.logId, payload)
    : await productionLogService.create({
      ...payload,
      oemCompanyId: effectiveCompanyId.value,
      logType: d.logType,
      productionDate: d.productionDate
    })
  setLog(res)
  return true
}

async function onSave () {
  busy.value = 'save'
  try {
    await saveDraft()
    const n = Number(loaded.value?.recalculatedLogCount || 0)
    flash(n > 0
      ? `저장했습니다. 뒤 날짜 원액일지 ${n}건의 전일재고·누계도 다시 계산했습니다.`
      : '저장했습니다.')
  } catch (e) {
    flash(e instanceof Error ? e.message : '저장에 실패했습니다.', 'error')
  } finally {
    busy.value = ''
  }
}

async function onExport () {
  const d = draft.value
  if (!d?.logId) { return }
  busy.value = 'export'
  try {
    await productionLogService.exportExcel(d.logId, `${LOG_TYPE_LABELS[d.logType]}_${d.productionDate}.xlsx`)
  } catch (e) {
    flash(e instanceof Error ? e.message : '엑셀 내려받기에 실패했습니다.', 'error')
  } finally {
    busy.value = ''
  }
}

type ActionKind = 'submit' | 'review' | 'confirm' | 'approve' | 'reject' | 'cancel' | 'delete' | 'leave'
interface ActionDef {
  kind: ActionKind
  title: string
  message: string
  confirmLabel: string
  requireReason?: boolean
  reasonPlaceholder?: string
  danger?: boolean
}
const action = ref<ActionDef | null>(null)

function openAction (kind: ActionKind) {
  const label = draft.value ? LOG_TYPE_LABELS[draft.value.logType] : '일지'
  // 받침에 맞춰 을/를 (생산일보를 · 원액투입현황을)
  const labelObj = `${label}${objectParticle(label)}`
  const defs: Record<ActionKind, ActionDef> = {
    submit: {
      kind,
      title: '제출',
      message: `${labelObj} 제출합니다.${dirty.value ? '\n저장하지 않은 변경이 있어 먼저 저장한 뒤 제출합니다.' : ''}\n제출하면 반려되기 전까지 고칠 수 없습니다.`,
      confirmLabel: '제출'
    },
    review: { kind, title: '검토', message: `${labelObj} 검토 처리합니다.`, confirmLabel: '검토' },
    confirm: { kind, title: '확인', message: `${labelObj} 확인 처리합니다.`, confirmLabel: '확인' },
    approve: { kind, title: '승인', message: `${labelObj} 승인합니다.`, confirmLabel: '승인' },
    reject: {
      kind,
      title: '반려',
      message: '반려하면 «작성중»으로 돌아가고, 작성자가 고쳐서 다시 제출합니다.',
      confirmLabel: '반려',
      requireReason: true,
      reasonPlaceholder: '예) 3번 줄 불량 수량 확인 바랍니다',
      danger: true
    },
    cancel: {
      kind,
      title: '승인 취소',
      message: '승인을 취소하면 «작성중»으로 돌아갑니다. 결재를 처음부터 다시 받아야 합니다.',
      confirmLabel: '승인 취소',
      requireReason: true,
      reasonPlaceholder: '승인을 취소하는 이유',
      danger: true
    },
    delete: {
      kind,
      title: '삭제',
      message: `이 날짜의 ${labelObj} 삭제합니다. 되돌릴 수 없습니다.`,
      confirmLabel: '삭제',
      danger: true
    },
    leave: {
      kind,
      title: '저장하지 않은 변경',
      message: '저장하지 않은 입력이 있습니다. 저장하지 않고 이동하면 입력한 내용이 사라집니다.',
      confirmLabel: '저장하지 않고 이동',
      danger: true
    }
  }
  action.value = defs[kind]
}

function closeAction () {
  if (busy.value) { return }
  if (action.value?.kind === 'leave') {
    // 이동 취소 — 사용자가 바꿔 놓은 날짜 칸·제조사 칸을 원래 값으로 되돌린다
    navKey.value++
    pendingCancel?.()
  }
  action.value = null
  pendingNav = null
  pendingCancel = null
}

async function runAction (reason: string) {
  const a = action.value
  const d = draft.value
  if (!a) { return }
  if (a.kind === 'leave') {
    const fn = pendingNav
    pendingNav = null
    pendingCancel = null
    action.value = null
    // 이동 전 편집 사본을 저장값으로 되돌려 «변경 있음»을 지운다
    if (loaded.value) { setLog(loaded.value) }
    settingsDirty.value = false
    fn?.()
    return
  }
  if (!d?.logId && a.kind !== 'submit') { action.value = null; return }
  busy.value = 'action'
  /** 제출 전 저장 단계에서 실패했는지 — 그때는 입력을 서버 값으로 덮으면 안 된다 */
  let saveFailed = false
  try {
    let res: ProductionLog | null = null
    let okText = ''
    switch (a.kind) {
      case 'submit':
        if (dirty.value || !d?.logId) {
          try {
            await saveDraft()
          } catch (e) {
            saveFailed = true
            throw e
          }
        }
        res = await productionLogService.submit(draft.value!.logId!)
        okText = res.status === 'APPROVED' ? '제출했습니다. 결재선이 비어 있어 바로 승인완료되었습니다.' : '제출했습니다.'
        break
      case 'review':
        res = await productionLogService.review(d!.logId!)
        okText = '검토 처리했습니다.'
        break
      case 'confirm':
        res = await productionLogService.confirm(d!.logId!)
        okText = '확인 처리했습니다.'
        break
      case 'approve':
        res = await productionLogService.approve(d!.logId!)
        okText = '승인했습니다.'
        break
      case 'reject':
        res = await productionLogService.reject(d!.logId!, reason)
        okText = '반려했습니다. 작성중으로 돌아갔습니다.'
        break
      case 'cancel':
        res = await productionLogService.cancelApproval(d!.logId!, reason)
        okText = '승인을 취소했습니다. 작성중으로 돌아갔습니다.'
        break
      case 'delete':
        {
          const del = await productionLogService.remove(d!.logId!)
          okText = del?.message || '삭제했습니다.'
        }
        break
    }
    action.value = null
    if (res) {
      setLog(res)
    } else {
      await loadByDate()
    }
    flash(okText)
  } catch (e) {
    action.value = null
    flash(e instanceof Error ? e.message : '처리에 실패했습니다.', 'error')
    // 결재 API 가 실패했으면 다른 사람이 먼저 처리했을 수 있으니 최신 상태로 다시 읽는다.
    // 저장 단계 실패이거나 저장 안 한 입력이 남아 있으면 다시 읽지 않는다 (입력이 옛 값으로 덮이는 사고 방지)
    if (!saveFailed && !dirty.value && draft.value?.logId) {
      try { setLog(await productionLogService.getDetail(draft.value.logId)) } catch { /* 그대로 둔다 */ }
    }
  } finally {
    busy.value = ''
  }
}

// ───────────────────────── 화면 폭·이탈 경고 ─────────────────────────

let mq: MediaQueryList | null = null
const onMq = () => { narrow.value = !!mq?.matches }
const onBeforeUnload = (e: BeforeUnloadEvent) => {
  if (anyDirty.value) { e.preventDefault(); e.returnValue = '' }
}

onMounted(async () => {
  mq = window.matchMedia('(max-width: 767px)')
  onMq()
  mq.addEventListener('change', onMq)
  window.addEventListener('beforeunload', onBeforeUnload)

  const q = route.query
  if (typeof q.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.date)) { date.value = q.date }
  if (q.tab === 'month' || q.tab === 'settings') { tab.value = q.tab }

  try {
    companies.value = await companyService.getManufacturers()
  } catch {
    companies.value = []
  }
  if (isOemManager.value) {
    companyId.value = authStore.user?.companyId ?? null
  } else if (typeof q.companyId === 'string' && Number(q.companyId) > 0) {
    companyId.value = Number(q.companyId)
  } else if (companies.value.length === 1) {
    companyId.value = companies.value[0].id
  }

  const logId = typeof q.logId === 'string' ? Number(q.logId) : NaN
  if (Number.isFinite(logId) && logId > 0) {
    await loadById(logId)
    if (effectiveCompanyId.value && !productNamesLoaded.value) { await loadProductNames() }
    return
  }
  await loadProductNames()
  if (tab.value === 'log') { await loadByDate() }
})

onBeforeUnmount(() => {
  mq?.removeEventListener('change', onMq)
  window.removeEventListener('beforeunload', onBeforeUnload)
  if (previewTimer) { clearTimeout(previewTimer) }
})
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.production-log-page { min-width: 0; max-width: 100%; }

.top-bar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.company-select { display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: #6b7280; min-width: 220px; }
.company-select .pl-in { min-height: 40px; font-size: 0.9rem; background: #fff; border-color: #d1d5db; }
.tabs { display: inline-flex; border: 1px solid #d1d5db; border-radius: 8px; overflow: hidden; background: #fff; }
.tab-btn {
  min-height: 42px;
  padding: 0 18px;
  border: none;
  background: transparent;
  font-size: 0.9rem;
  font-weight: 600;
  color: #4b5563;
  cursor: pointer;
}
.tab-btn + .tab-btn { border-left: 1px solid #d1d5db; }
.tab-btn.active { background: #1e40af; color: #fff; }

.flash {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 8px;
  margin-bottom: 12px;
  font-size: 0.9rem;
}
.flash-ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
.flash-error { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
.flash-text { flex: 1; white-space: pre-line; }
.flash-close { background: none; border: none; cursor: pointer; color: inherit; min-width: 44px; min-height: 44px; margin: -12px -10px -12px 0; }

.setup-guide { margin-bottom: 12px; }
.guide-list { margin: 0 0 8px; padding-left: 20px; line-height: 1.8; }

.nav-section { padding: 10px 14px; }
.nav-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.date-nav { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.nav-arrow { min-width: 44px; padding: 0; }
.date-input {
  min-height: 40px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: 0 8px;
  font-size: 1rem;
  font-weight: 600;
}
.weekday { color: #6b7280; font-weight: 600; }

.head-section { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
.head-left { flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 8px; }
.doc-title { margin: 0; font-size: 1.4rem; font-weight: 800; letter-spacing: 0.35em; color: #111827; }
.meta { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; font-size: 0.85rem; color: #374151; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

.warn-box {
  border: 1px solid #fca5a5;
  background: #fef2f2;
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #991b1b;
  font-size: 0.875rem;
}
.warn-line.strong { font-weight: 700; }

.body-section { overflow: hidden; }
.notes { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.note-field { display: flex; flex-direction: column; gap: 4px; font-size: 0.85rem; font-weight: 700; color: #374151; }
.note-area { text-align: left; min-height: 80px; font-size: 0.9rem; resize: vertical; }
.err-text { color: #b91c1c; }

@media (max-width: 767px) {
  .company-select { min-width: 0; width: 100%; }
  .company-select .pl-in { min-height: 44px; }
  .tabs { width: 100%; }
  .tab-btn { flex: 1; min-height: 44px; padding: 0 8px; }
  .date-input { flex: 1; min-height: 44px; }
  .notes { grid-template-columns: 1fr; }
  .doc-title { font-size: 1.2rem; }
}
</style>
