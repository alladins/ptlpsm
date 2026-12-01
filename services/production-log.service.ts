/**
 * OEM 생산일지 서비스 (2026-11-18) — 제조생산 › 생산일지
 *
 * 생산일보(BOARD)·원액투입현황(RESIN) 일지 등록·결재·집계·설정
 * 설계: docs/PLAN_OEM생산일지_20261117.md «3단계 상세 설계»
 * API 계약: docs/design/production-log-api.md
 *
 * ⚠ 숫자 필드는 «빈칸 = null, 0 = 0» 을 지킨다. 서버는 null 과 0 을 다르게 다루는 칸이 있다
 *   (actualGoodQty·stockLengthM·levelTon 은 null 이면 비교·계산을 하지 않음).
 * ⚠ 시각(submittedAt 등)은 UTC 문자열 — 화면에서 utils/format 으로 KST 변환할 것.
 */
import { getApiBaseUrl } from './api/config'
import { getAuthHeaders } from './api'
import { httpError, readErrorMessage } from '~/utils/apiError'

// ───────────────────────── 상수·라벨 ─────────────────────────

/**
 * 일지 종류 — 12-01 부터 화면은 HISTORY(생산일지) 고정.
 * BOARD·RESIN 은 코드·데이터 보존용으로 남겨 둔다 (화면에서만 숨김).
 */
export type ProductionLogType = 'BOARD' | 'RESIN' | 'HISTORY'
export const LOG_TYPE_LABELS: Record<ProductionLogType, string> = {
  BOARD: '생산일보',
  RESIN: '원액투입현황',
  HISTORY: '생산일지'
}

export type ProductionLogStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PENDING_CONFIRM' | 'PENDING_APPROVE' | 'APPROVED'
export const LOG_STATUS_LABELS: Record<ProductionLogStatus, string> = {
  DRAFT: '작성중',
  PENDING_REVIEW: '검토대기',
  PENDING_CONFIRM: '확인대기',
  PENDING_APPROVE: '승인대기',
  APPROVED: '승인완료'
}

export type ApprovalStep = 'SUBMIT' | 'REVIEW' | 'CONFIRM' | 'APPROVE' | 'REJECT' | 'CANCEL'
export const APPROVAL_STEP_LABELS: Record<ApprovalStep, string> = {
  SUBMIT: '제출',
  REVIEW: '검토',
  CONFIRM: '확인',
  APPROVE: '승인',
  REJECT: '반려',
  CANCEL: '승인 취소'
}

export type UsageSource = 'MDI_KG' | 'POL_FORMULA' | 'CAT1_KG' | 'CAT2_KG' | 'PENTANE_KG' | 'MANUAL'
export const USAGE_SOURCE_LABELS: Record<UsageSource, string> = {
  MDI_KG: 'MDI kg 합 ÷ 1000 (자동)',
  POL_FORMULA: '폴리올 양식 수식 (자동)',
  CAT1_KG: '촉매1 kg 합 ÷ 1000 (자동)',
  CAT2_KG: '촉매2 kg 합 ÷ 1000 (자동)',
  PENTANE_KG: '펜탄 kg 합 ÷ 1000 (자동)',
  MANUAL: '직접 입력'
}

export type TankCode = 'A' | 'B' | 'WORKING' | 'SINGLE'
export const TANK_CODE_LABELS: Record<TankCode, string> = {
  A: 'A 탱크',
  B: 'B 탱크',
  WORKING: '워킹탱크',
  SINGLE: '탱크'
}

export type RunType = 'MASS' | 'TEST'
export const RUN_TYPE_LABELS: Record<RunType, string> = {
  MASS: '양산',
  TEST: '테스트'
}

// ───────────────────────── 타입 ─────────────────────────

export interface BoardFabric {
  fabricId?: number | null
  boardItemId?: number | null
  logId?: number | null
  position: 'TOP' | 'BOTTOM'
  vendor: string | null
  widthMm: number | null
  lotNo: string | null
  stockLengthM: number | null
  nextRollStockM: number | null
  lossStartM: number | null
  lossEndM: number | null
  // 계산
  lossMidM?: number | null
  lossSumM?: number | null
  usageM?: number | null
  remainM?: number | null
  carryOverM?: number | null
}

export interface BoardItem {
  itemId?: number | null
  logId?: number | null
  lineNo?: number | null
  productNameId: number | null
  productName?: string | null
  lengthMm: number | null
  thicknessMm: number | null
  agingDays: number | null
  lossStartM: number | null
  lossEndM: number | null
  sampleM: number | null
  motherGood: number | null
  motherBad: number | null
  firstCutMm: number | null
  actualCutMm: number | null
  injectionDensity: number | null
  actualGoodQty: number | null
  // 계산
  cutCount?: number | null
  marginMm?: number | null
  motherQty?: number | null
  goodQty?: number | null
  badQty?: number | null
  totalQty?: number | null
  lossMidM?: number | null
  lossSumM?: number | null
  lossRate?: number | null
  totalM2?: number | null
  actualM2?: number | null
  fixedLossM2?: number | null
  badM2?: number | null
  badRate?: number | null
  warehouseDiff?: number | null
  warehouseWarning?: boolean
  fabrics: BoardFabric[]
}

export interface ResinRun {
  runId?: number | null
  logId?: number | null
  lineNo?: number | null
  runDate: string | null
  startTime: string | null
  endTime: string | null
  productNameId: number | null
  productName?: string | null
  widthMm: number | null
  lengthMm: number | null
  thicknessMm: number | null
  code: string | null
  densityStd: number | null
  densityActual: number | null
  speedStd: number | null
  speedActual: number | null
  goodQty: number | null
  badQty: number | null
  mdiKg: number | null
  polyolKg: number | null
  cat1Kg: number | null
  cat2Kg: number | null
  pentaneKg: number | null
  nitrogenBar: number | null
  waterKg: number | null
  tankTempMdi: number | null
  tankTempPol: number | null
  roomTempLaydown: number | null
  roomTempBelt: number | null
  roomTempMdi: number | null
  roomTempPol: number | null
  runType: RunType | null
  lotNo: string | null
  // 계산
  runMinutes?: number | null
  totalQty?: number | null
  totalKg?: number | null
  densityRate?: number | null
  speedRate?: number | null
}

export interface MaterialStock {
  stockId?: number | null
  logId?: number | null
  materialId: number
  materialName?: string | null
  materialCode?: string | null
  usageSource?: UsageSource | null
  sortOrder?: number | null
  tankCapacityTon?: number | null
  /** % 값 (45 = 45%) */
  reorderRate?: number | null
  tankShareMaterialId?: number | null
  prevStockTon: number | null
  prevStockAuto?: boolean
  inboundTon: number | null
  inboundCumTon?: number | null
  usageTon: number | null
  usageCumTon?: number | null
  closingTon?: number | null
  tankLevelSumTon?: number | null
  tankDiffTon?: number | null
  /** 0~1 비율 */
  tankRate?: number | null
  reorderAlert?: boolean
  prevInboundCumTon?: number | null
  prevUsageCumTon?: number | null
}

export interface TankLevel {
  tankLevelId?: number | null
  logId?: number | null
  materialId: number
  tankCode: TankCode
  levelTon: number | null
}

export interface BoardTotals {
  lossStartM: number | null
  lossMidM: number | null
  lossEndM: number | null
  lossSumM: number | null
  goodQty: number | null
  badQty: number | null
  totalQty: number | null
  totalM2: number | null
  actualM2: number | null
  fixedLossM2: number | null
  badM2: number | null
  badRate: number | null
  fabricUsageM: number | null
  fabricLossStartM: number | null
  fabricLossMidM: number | null
  fabricLossEndM: number | null
  fabricLossSumM: number | null
}

export interface ResinTotals {
  runMinutes: number | null
  goodQty: number | null
  badQty: number | null
  totalQty: number | null
  mdiKg: number | null
  polyolKg: number | null
  cat1Kg: number | null
  cat2Kg: number | null
  pentaneKg: number | null
  waterKg: number | null
  totalKg: number | null
}

/**
 * 생산일지(HISTORY) 한 줄 = 생산 1회차 — 제조사 «월간 생산이력» 엑셀 칸 그대로
 * (docs/design/production-log-api.md «12-01 추가 — 생산일지(HISTORY)»)
 */
export interface HistoryRow {
  rowId?: number | null
  logId?: number | null
  lineNo?: number | null
  /** 발포시간 */
  foamMinutes: number | null
  /** 속도RPM */
  speedRpm: number | null
  /** 주입밀도(kg/㎥) */
  injectionDensity: number | null
  /** 범주 (생산 품명 목록 재사용) */
  productNameId: number | null
  /** 저장 시점 범주 이름 */
  productName?: string | null
  widthMm: number | null
  lengthMm: number | null
  thicknessMm: number | null
  /** 양품수량 */
  goodQty: number | null
  /** 불량 유형 6칸 — 출고·깨짐·미충진·수축·크랙·기타 */
  defectRelease: number | null
  defectBroken: number | null
  defectUnfilled: number | null
  defectShrink: number | null
  defectCrack: number | null
  defectEtc: number | null
  /** 특이사항 */
  remark: string | null
  /** 원액 사용량 */
  mdiKg: number | null
  polyolKg: number | null
  cat1Kg: number | null
  cat2Kg: number | null
  pentaneKg: number | null
  /** 질소(m3) */
  nitrogenM3: number | null
  waterKg: number | null
  // 계산 (서버 ProductionCalc)
  /** 불량 = 유형 6칸 합 */
  badQty?: number | null
  /** 생산수량 = 양품 + 불량 */
  totalQty?: number | null
  /** 원액 합계 = 7칸 합 (질소 포함) */
  materialTotal?: number | null
  /** 양품㎡ (화면 전용) */
  goodM2?: number | null
}

export interface HistoryTotals {
  rowCount: number | null
  foamMinutes: number | null
  totalQty: number | null
  goodQty: number | null
  badQty: number | null
  defectRelease: number | null
  defectBroken: number | null
  defectUnfilled: number | null
  defectShrink: number | null
  defectCrack: number | null
  defectEtc: number | null
  mdiKg: number | null
  polyolKg: number | null
  cat1Kg: number | null
  cat2Kg: number | null
  pentaneKg: number | null
  nitrogenM3: number | null
  waterKg: number | null
  materialTotal: number | null
  goodM2: number | null
}

/** 월 목록 한 줄 = HistoryRow + 그 일지의 날짜·상태 */
export interface HistoryMonthRow extends HistoryRow {
  productionDate: string
  status: ProductionLogStatus | null
}

export interface HistoryMonthResponse {
  oemCompanyId: number | null
  companyName: string | null
  /** yyyy-MM */
  month: string
  logCount: number | null
  rows: HistoryMonthRow[]
  totals: HistoryTotals | null
}

export type HistoryImportAction = 'CREATE' | 'SKIP_EXISTS'

export interface HistoryImportDay {
  date: string
  rowCount: number | null
  existingLogId: number | null
  existingStatus: ProductionLogStatus | null
  action: HistoryImportAction
}

export interface HistoryImportResponse {
  dryRun: boolean
  days: HistoryImportDay[]
  newProductNames: string[]
  warnings: string[]
  totals: HistoryTotals | null
  createdLogIds: number[]
}

export interface SummaryRow {
  periodType: 'DAY' | 'WEEK' | 'MONTH' | 'TOTAL'
  fromDate: string
  toDate: string
  boardLogCount: number | null
  goodQty: number | null
  badQty: number | null
  totalM2: number | null
  actualM2: number | null
  badM2: number | null
  badRate: number | null
  badAmount: number | null
  unpricedBadM2: number | null
  /** 원료 이름 → 사용량(ton) */
  materialUsageTon: Record<string, number>
}

export interface DefectSummary {
  day: SummaryRow | null
  week: SummaryRow | null
  month: SummaryRow | null
}

export interface SummaryResponse {
  oemCompanyId: number
  fromDate: string
  toDate: string
  days: SummaryRow[]
  weeks: SummaryRow[]
  months: SummaryRow[]
  total: SummaryRow | null
}

export interface ApprovalHistory {
  approvalId: number
  logId: number
  step: ApprovalStep
  fromStatus: ProductionLogStatus | null
  toStatus: ProductionLogStatus | null
  userId: number | null
  userName: string | null
  onBehalf: boolean
  reason: string | null
  actedAt: string | null
}

export interface ApprovalBox {
  role: 'WRITER' | 'REVIEWER' | 'CONFIRMER' | 'APPROVER'
  label: string
  assignedUserId: number | null
  assignedUserName: string | null
  skipped: boolean
  actedUserName: string | null
  actedAt: string | null
  onBehalf: boolean
}

export interface ApprovalLine {
  approvalLineId?: number | null
  oemCompanyId?: number | null
  logType: ProductionLogType
  reviewerUserId: number | null
  reviewerName?: string | null
  confirmerUserId: number | null
  confirmerName?: string | null
  approverUserId: number | null
  approverName?: string | null
}

export interface ProductionLog {
  logId: number | null
  oemCompanyId: number | null
  companyName?: string | null
  logType: ProductionLogType
  productionDate: string
  writerUserId?: number | null
  writerName?: string | null
  status: ProductionLogStatus | null
  remarks: string | null
  specialNotes: string | null
  submittedAt?: string | null
  approvedAt?: string | null
  createdAt?: string | null
  createdBy?: string | null
  updatedAt?: string | null
  updatedBy?: string | null
  boardItems: BoardItem[]
  resinRuns: ResinRun[]
  materialStocks: MaterialStock[]
  tankLevels: TankLevel[]
  /** 생산일지(HISTORY) 회차 줄 — PUT 은 전체 교체 */
  historyRows?: HistoryRow[]
  boardTotals?: BoardTotals | null
  resinTotals?: ResinTotals | null
  historyTotals?: HistoryTotals | null
  defectSummary?: DefectSummary | null
  approvalHistory?: ApprovalHistory[]
  approvalBoxes?: ApprovalBox[]
  approvalLine?: ApprovalLine | null
  warnings?: string[]
  /** 결재 진행 중인데 현재 단계 담당자가 결재선에 없을 때의 경고 */
  approvalWarning?: string | null
  /** 저장 응답 전용 — 이 원액일지 저장으로 다시 계산된 뒤 날짜 원액일지 수 */
  recalculatedLogCount?: number | null
  saved?: boolean
  canCreate?: boolean
  canEdit?: boolean
  canSubmit?: boolean
  canDelete?: boolean
  canReview?: boolean
  canConfirm?: boolean
  canApprove?: boolean
  canReject?: boolean
  canCancelApproval?: boolean
}

export interface ProductionLogListItem {
  logId: number
  oemCompanyId: number
  companyName: string | null
  logType: ProductionLogType
  productionDate: string
  writerUserId: number | null
  writerName: string | null
  status: ProductionLogStatus
  submittedAt: string | null
  approvedAt: string | null
  updatedAt: string | null
  lineCount: number | null
  totalM2: number | null
  badM2: number | null
  badRate: number | null
  goodQty: number | null
  badQty: number | null
  totalKg: number | null
  reorderAlertCount: number | null
}

export interface ProductionPage<T> {
  content: T[]
  totalElements: number
  totalPages: number
  page: number
  size: number
  first: boolean
  last: boolean
  empty: boolean
}

export interface ProductionLogSearch {
  companyId?: number | null
  from?: string
  to?: string
  logType?: ProductionLogType | ''
  status?: ProductionLogStatus | ''
  page?: number
  size?: number
}

export interface SplitRowInput {
  quantity: number | null
  productNameId: number | null
  widthMm: number | null
  lengthMm: number | null
  thicknessMm: number | null
  code: string | null
}

export interface SplitRequest {
  startTime: string | null
  endTime: string | null
  runMinutes: number | null
  mdiKg: number | null
  polyolKg: number | null
  cat1Kg: number | null
  cat2Kg: number | null
  pentaneKg: number | null
  nitrogenBar: number | null
  waterKg: number | null
  rows: SplitRowInput[]
}

export interface SplitRowResult extends SplitRowInput {
  ratio: number | null
  startTime: string | null
  endTime: string | null
  runMinutes: number | null
  mdiKg: number | null
  polyolKg: number | null
  cat1Kg: number | null
  cat2Kg: number | null
  pentaneKg: number | null
  nitrogenBar: number | null
  waterKg: number | null
  totalKg: number | null
}

export interface SplitResponse {
  totalQuantity: number | null
  totalMinutes: number | null
  rows: SplitRowResult[]
}

export interface ProductionMaterial {
  materialId: number | null
  oemCompanyId?: number | null
  /** 기본 8종 코드(읽기 전용). 추가 원료는 null */
  materialCode: string | null
  name: string
  usageSource: UsageSource
  tankCapacityTon: number | null
  /** % 값 (45 = 45%) */
  reorderRate: number | null
  tankShareMaterialId: number | null
  sortOrder: number | null
  useYn: 'Y' | 'N'
}

export interface ProductName {
  productNameId: number | null
  oemCompanyId?: number | null
  name: string
  sortOrder: number | null
  useYn: 'Y' | 'N'
}

export interface DefectPrice {
  defectPriceId: number | null
  oemCompanyId?: number | null
  productNameId: number | null
  productName?: string | null
  /** null = 전 두께 */
  thicknessMm: number | null
  pricePerM2: number | null
  validFrom: string | null
  validTo: string | null
}

export interface UserOption {
  userId: number
  loginId: string
  userName: string
  position: string | null
  department: string | null
}

// ───────────────────────── 내부 도우미 ─────────────────────────

const base = () => `${getApiBaseUrl()}/admin/production-logs`

function qs (params: Record<string, string | number | null | undefined>): string {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== '') { p.set(k, String(v)) }
  })
  const s = p.toString()
  return s ? `?${s}` : ''
}

/** 실패 응답이면 서버 안내 문구(message)를 담아 던진다 — 업무 오류는 400 + message */
async function ensureOk (res: Response, what: string): Promise<void> {
  if (res.ok) { return }
  if (res.status === 400 || res.status === 409) {
    throw new Error(await readErrorMessage(res, what))
  }
  throw httpError(res.status, what)
}

async function getJson<T> (url: string, what: string): Promise<T> {
  const res = await fetch(url, { headers: getAuthHeaders() })
  await ensureOk(res, what)
  return res.json()
}

async function sendJson<T> (method: 'POST' | 'PUT' | 'DELETE', url: string, body: unknown, what: string): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  await ensureOk(res, what)
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

/** Content-Disposition 의 filename*=UTF-8''… 또는 filename="…" 에서 파일명 꺼내기 */
function fileNameFrom (res: Response, fallback: string): string {
  const cd = res.headers.get('Content-Disposition') || ''
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd)
  if (star) {
    try { return decodeURIComponent(star[1].trim()) } catch { /* 디코딩 실패 — 아래로 */ }
  }
  const plain = /filename="?([^";]+)"?/i.exec(cd)
  if (plain) {
    try { return decodeURIComponent(plain[1].trim()) } catch { return plain[1].trim() }
  }
  return fallback
}

/** 응답 blob 을 파일로 저장 (a[download] 클릭) */
async function saveBlob (res: Response, fallbackName: string): Promise<void> {
  const blob = await res.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileNameFrom(res, fallbackName)
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => window.URL.revokeObjectURL(url), 1000)
}

/** multipart 전송용 — getAuthHeaders 의 Content-Type 을 빼야 브라우저가 boundary 를 붙인다 */
function multipartHeaders (): Record<string, string> {
  const auth = getAuthHeaders() as Record<string, string>
  const headers: Record<string, string> = {}
  Object.keys(auth).forEach((k) => {
    if (k.toLowerCase() !== 'content-type') { headers[k] = auth[k] }
  })
  return headers
}

// ───────────────────────── 일지 ─────────────────────────

export const productionLogService = {
  /** 목록 (생산일자 내림차순, page 0부터) */
  getList (q: ProductionLogSearch): Promise<ProductionPage<ProductionLogListItem>> {
    return getJson(`${base()}${qs({
      companyId: q.companyId ?? undefined,
      from: q.from,
      to: q.to,
      logType: q.logType || undefined,
      status: q.status || undefined,
      page: q.page ?? 0,
      size: q.size ?? 20
    })}`, '생산일지 목록 조회')
  },

  /** 그날 일지 — 없으면 빈 틀(saved=false) */
  getByDate (companyId: number | null, date: string, type: ProductionLogType): Promise<ProductionLog> {
    return getJson(`${base()}/by-date${qs({ companyId, date, type })}`, '생산일지 조회')
  },

  getDetail (id: number): Promise<ProductionLog> {
    return getJson(`${base()}/${id}`, '생산일지 조회')
  },

  create (body: Partial<ProductionLog>): Promise<ProductionLog> {
    return sendJson('POST', base(), body, '생산일지 저장')
  },

  /** 저장 — 하위 줄 전체 교체이므로 화면의 모든 줄을 보낼 것 */
  update (id: number, body: Partial<ProductionLog>): Promise<ProductionLog> {
    return sendJson('PUT', `${base()}/${id}`, body, '생산일지 저장')
  },

  /** 삭제 — 작성중만. 원액일지면 message 에 뒤 날짜 재계산 건수 문구가 붙는다 */
  remove (id: number): Promise<{ message?: string } | null> {
    return sendJson('DELETE', `${base()}/${id}`, undefined, '생산일지 삭제')
  },

  submit (id: number): Promise<ProductionLog> {
    return sendJson('POST', `${base()}/${id}/submit`, undefined, '제출')
  },

  review (id: number): Promise<ProductionLog> {
    return sendJson('POST', `${base()}/${id}/review`, undefined, '검토')
  },

  confirm (id: number): Promise<ProductionLog> {
    return sendJson('POST', `${base()}/${id}/confirm`, undefined, '확인')
  },

  approve (id: number): Promise<ProductionLog> {
    return sendJson('POST', `${base()}/${id}/approve`, undefined, '승인')
  },

  reject (id: number, reason: string): Promise<ProductionLog> {
    return sendJson('POST', `${base()}/${id}/reject`, { reason }, '반려')
  },

  cancelApproval (id: number, reason: string): Promise<ProductionLog> {
    return sendJson('POST', `${base()}/${id}/cancel-approval`, { reason }, '승인 취소')
  },

  /** 저장 없이 계산값 미리보기 (쓰기 권한 역할만 — 리드파워·조회전용은 부르지 말 것) */
  preview (body: Partial<ProductionLog>): Promise<ProductionLog> {
    return sendJson('POST', `${base()}/calc/preview`, body, '계산 미리보기')
  },

  /** 회차 배분 도우미 */
  split (body: SplitRequest): Promise<SplitResponse> {
    return sendJson('POST', `${base()}/calc/split`, body, '회차 배분 계산')
  },

  /** 일·주·월 집계 */
  getSummary (companyId: number | null, from: string, to: string): Promise<SummaryResponse> {
    return getJson(`${base()}/summary${qs({ companyId, from, to })}`, '생산일지 집계 조회')
  },

  /** 원래 양식 모양 엑셀 내려받기 */
  async exportExcel (id: number, fallbackName = '생산일지.xlsx'): Promise<void> {
    const res = await fetch(`${base()}/${id}/export`, { headers: getAuthHeaders() })
    if (!res.ok) { throw new Error(await readErrorMessage(res, '엑셀 내려받기')) }
    await saveBlob(res, fallbackName)
  },

  // ───────── 생산일지(HISTORY) 월 목록·엑셀 ─────────

  /** 그 달 생산일지 줄 (날짜 → line_no 순) + 월 합계. month = 'yyyy-MM' */
  getHistoryMonthly (companyId: number | null, month: string): Promise<HistoryMonthResponse> {
    return getJson(`${base()}/history/monthly${qs({ companyId, month })}`, '월 생산이력 조회')
  },

  /** 월 생산이력 엑셀 (제조사 샘플 모양) 내려받기 */
  async exportHistoryMonthly (companyId: number | null, month: string): Promise<void> {
    const res = await fetch(`${base()}/history/monthly/export${qs({ companyId, month })}`, { headers: getAuthHeaders() })
    if (!res.ok) { throw new Error(await readErrorMessage(res, '엑셀 내려받기')) }
    await saveBlob(res, `생산이력_${month}.xlsx`)
  },

  /**
   * 월 생산이력 엑셀 올리기 — dryRun=true 면 미리보기만, false 면 날짜별 일지(DRAFT) 생성.
   * 그날 생산일지가 이미 있으면 건너뛴다(덮어쓰지 않음).
   */
  async importHistory (companyId: number | null, file: File, dryRun: boolean): Promise<HistoryImportResponse> {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch(`${base()}/history/import${qs({ companyId, dryRun: String(dryRun) })}`, {
      method: 'POST',
      headers: multipartHeaders(),
      body: form
    })
    await ensureOk(res, dryRun ? '엑셀 미리보기' : '엑셀 올리기')
    return res.json()
  },

  // ───────── 설정 ─────────

  getMaterials (companyId: number | null): Promise<ProductionMaterial[]> {
    return getJson(`${base()}/settings/materials${qs({ companyId })}`, '원료 설정 조회')
  },
  saveMaterials (companyId: number | null, list: ProductionMaterial[]): Promise<ProductionMaterial[]> {
    return sendJson('PUT', `${base()}/settings/materials${qs({ companyId })}`, list, '원료 설정 저장')
  },

  getProductNames (companyId: number | null): Promise<ProductName[]> {
    return getJson(`${base()}/settings/product-names${qs({ companyId })}`, '생산 품명 조회')
  },
  saveProductNames (companyId: number | null, list: ProductName[]): Promise<ProductName[]> {
    return sendJson('PUT', `${base()}/settings/product-names${qs({ companyId })}`, list, '생산 품명 저장')
  },

  getDefectPrices (companyId: number | null): Promise<DefectPrice[]> {
    return getJson(`${base()}/settings/defect-prices${qs({ companyId })}`, '불량 단가표 조회')
  },
  /** 단가표 통째 교체 */
  saveDefectPrices (companyId: number | null, list: DefectPrice[]): Promise<DefectPrice[]> {
    return sendJson('PUT', `${base()}/settings/defect-prices${qs({ companyId })}`, list, '불량 단가표 저장')
  },

  getApprovalLines (companyId: number | null): Promise<ApprovalLine[]> {
    return getJson(`${base()}/settings/approval-lines${qs({ companyId })}`, '결재선 조회')
  },
  saveApprovalLines (companyId: number | null, list: ApprovalLine[]): Promise<ApprovalLine[]> {
    return sendJson('PUT', `${base()}/settings/approval-lines${qs({ companyId })}`, list, '결재선 저장')
  },

  getUsers (companyId: number | null): Promise<UserOption[]> {
    return getJson(`${base()}/settings/users${qs({ companyId })}`, '결재선 후보 조회')
  }
}

// ───────────────────────── 생산일지(HISTORY) 칸·계산 ─────────────────────────

type HistoryNumKey = {
  [K in keyof HistoryRow]-?: HistoryRow[K] extends number | null | undefined ? K : never
}[keyof HistoryRow]

/** 불량 유형 6칸 — 샘플 엑셀 순서 (출고·깨짐·미충진·수축·크랙·기타) */
export const HISTORY_DEFECT_FIELDS: { key: HistoryNumKey & keyof HistoryTotals, label: string }[] = [
  { key: 'defectRelease', label: '출고' },
  { key: 'defectBroken', label: '깨짐' },
  { key: 'defectUnfilled', label: '미충진' },
  { key: 'defectShrink', label: '수축' },
  { key: 'defectCrack', label: '크랙' },
  { key: 'defectEtc', label: '기타' }
]

/** 원액 사용량 7칸 — 샘플 엑셀 순서·단위 */
export const HISTORY_MATERIAL_FIELDS: { key: HistoryNumKey & keyof HistoryTotals, label: string }[] = [
  { key: 'mdiKg', label: 'MDI(kg)' },
  { key: 'polyolKg', label: '폴리올(kg)' },
  { key: 'cat1Kg', label: '촉매1(kg)' },
  { key: 'cat2Kg', label: '촉매2(kg)' },
  { key: 'pentaneKg', label: '펜탄(kg)' },
  { key: 'nitrogenM3', label: '질소(m3)' },
  { key: 'waterKg', label: '물(kg)' }
]

const n0 = (v: number | null | undefined): number => (v === null || v === undefined || Number.isNaN(Number(v)) ? 0 : Number(v))
const round = (v: number, d: number): number => {
  const p = 10 ** d
  return Math.round(v * p) / p
}

/**
 * 생산일지 한 줄 계산 — 서버 ProductionCalc 와 같은 공식 (입력 중 즉시 표시용, 저장하면 서버 값이 우선)
 *  - 불량 = 유형 6칸 합 (빈칸 = 0)
 *  - 생산수량 = 양품 + 불량
 *  - 합계 = 원액 7칸 합 (질소 포함 — 샘플과 같게)
 *  - 양품㎡ = 양품 × 폭 × 길이 ÷ 1,000,000 (폭·길이 비면 null)
 */
export function calcHistoryRow (r: HistoryRow): Required<Pick<HistoryRow, 'badQty' | 'totalQty' | 'materialTotal' | 'goodM2'>> {
  const badQty = HISTORY_DEFECT_FIELDS.reduce((s, f) => s + n0(r[f.key]), 0)
  const totalQty = n0(r.goodQty) + badQty
  const materialTotal = round(HISTORY_MATERIAL_FIELDS.reduce((s, f) => s + n0(r[f.key]), 0), 3)
  const hasSize = r.widthMm !== null && r.widthMm !== undefined && r.lengthMm !== null && r.lengthMm !== undefined
  const goodM2 = hasSize ? round(n0(r.goodQty) * n0(r.widthMm) * n0(r.lengthMm) / 1_000_000, 4) : null
  return { badQty, totalQty, materialTotal, goodM2 }
}

/** 줄 목록 합계 (하루·월) — 속도·밀도·규격은 합계 내지 않음, 발포시간은 합계 냄 */
export function sumHistoryRows (rows: HistoryRow[]): HistoryTotals {
  const sum = (fn: (r: HistoryRow) => number | null | undefined, d = 3) => round(rows.reduce((s, r) => s + n0(fn(r)), 0), d)
  const t: HistoryTotals = {
    rowCount: rows.length,
    foamMinutes: sum(r => r.foamMinutes, 2),
    totalQty: 0,
    goodQty: sum(r => r.goodQty, 0),
    badQty: 0,
    defectRelease: 0,
    defectBroken: 0,
    defectUnfilled: 0,
    defectShrink: 0,
    defectCrack: 0,
    defectEtc: 0,
    mdiKg: 0,
    polyolKg: 0,
    cat1Kg: 0,
    cat2Kg: 0,
    pentaneKg: 0,
    nitrogenM3: 0,
    waterKg: 0,
    materialTotal: 0,
    goodM2: null
  }
  HISTORY_DEFECT_FIELDS.forEach((f) => { t[f.key] = sum(r => r[f.key], 0) })
  HISTORY_MATERIAL_FIELDS.forEach((f) => { t[f.key] = sum(r => r[f.key], 3) })
  const calcs = rows.map(calcHistoryRow)
  t.badQty = calcs.reduce((s, c) => s + c.badQty, 0)
  t.totalQty = calcs.reduce((s, c) => s + c.totalQty, 0)
  t.materialTotal = round(calcs.reduce((s, c) => s + c.materialTotal, 0), 3)
  t.goodM2 = calcs.some(c => c.goodM2 !== null) ? round(calcs.reduce((s, c) => s + n0(c.goodM2), 0), 4) : null
  return t
}

// ───────────────────────── 화면 공통 도우미 ─────────────────────────

/** 숫자 표시 — null/undefined 는 «-», 소수 자릿수 고정 후 뒤 0 제거 */
export function fmtNum (v: number | null | undefined, decimals = 2): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) { return '-' }
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: decimals }).format(Number(v))
}

/** 0~1 비율 → «12.3%», null 은 «-» */
export function fmtRate (v: number | null | undefined, decimals = 1): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) { return '-' }
  return `${(Number(v) * 100).toFixed(decimals)}%`
}

/** 원 단위 금액 */
export function fmtWon (v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) { return '-' }
  return `${new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 }).format(Math.round(Number(v)))}원`
}

/** "HH:mm:ss" / "HH:mm" → "HH:mm" */
export function hhmm (t: string | null | undefined): string {
  if (!t) { return '' }
  return t.length >= 5 ? t.slice(0, 5) : t
}
