/**
 * 계약별 수익 현황 서비스 (2026-11-09) — 커미션관리 › 계약별 수익 현황
 *
 * 납품완료 계약별: 출하 금액 ÷ 1.1 − 원가 − 운임 − 수수료(출하 금액 × 커미션율 설정) − 입력 비용 = 이익
 * 받은 돈은 수금 상태(수금완료·일부 수금·미수금)로만 표시 (2026-11-10)
 * 설계: docs/PLAN_계약별수익현황_20261109.md
 */
import { getApiBaseUrl } from './api/config'
import { getAuthHeaders } from './api'
import { httpError } from '~/utils/apiError'

export type ContractProfitFlag = 'SHIPPED_DIFF' | 'OVER_RECEIVED'

/** 수금 상태 — 계약금액(청구 금액) 대비 받은 돈 */
export type CollectionStatus = 'PAID' | 'PARTIAL' | 'UNPAID'
export const COLLECTION_STATUS_LABELS: Record<CollectionStatus, string> = {
  PAID: '수금완료',
  PARTIAL: '일부 수금',
  UNPAID: '미수금'
}

export interface ContractProfitRow {
  orderId: number
  fundId: number | null
  deliveryRequestNo: string
  projectName: string | null
  client: string | null
  salesName: string | null
  partialDelivery: string | null
  lastShipmentDate: string | null
  lastPaymentDate: string | null
  shipmentCount: number
  contractAmount: number
  /** 출하 금액(부가세 포함) — 이익 계산 기준 */
  shippedAmount: number
  receivedAmount: number
  unreceivedAmount: number
  collectionStatus: CollectionStatus
  baseAmount: number
  advanceGuaranteeFee: number
  goodsCost: number
  zeroCostQuantity: number | null
  shippingCost: number
  salesFee: number
  lpFee: number
  lpFeeExcluded: boolean
  certificationFee: number
  maintenanceFee: number
  warrantyFee: number
  otherCost: number
  otherCostMemo: string | null
  totalDeduction: number
  profit: number
  profitRate: number | null
  salesRate: number
  ceoRate: number
  certificationRate: number
  maintenanceRate: number
  tierName: string | null
  flags: ContractProfitFlag[]
  memo: string | null
}

export interface ContractProfitList {
  contractCount: number
  contractAmount: number
  /** 출하 금액(부가세 포함) — 이익 계산 기준 */
  shippedAmount: number
  receivedAmount: number
  unreceivedAmount: number
  unpaidCount: number
  baseAmount: number
  totalDeduction: number
  profit: number
  profitRate: number | null
  lossCount: number
  flaggedCount: number
  rows: ContractProfitRow[]
}

export interface ContractProfitPayment {
  paymentType: 'ADVANCE' | 'PROGRESS' | 'BALANCE'
  seq: number | null
  requestAmount: number | null
  deductionAmount: number | null
  receivedAmount: number
  status: string
  paymentDate: string | null
  paid: boolean
}

export interface ContractProfitSale {
  itemName: string | null
  specification: string | null
  unit: string | null
  quantity: number | null
  unitPrice: number | null
  amount: number | null
}

export interface ContractProfitLot {
  skuId: string
  skuName: string | null
  producerName: string | null
  poNo: string | null
  quantity: number
  unitCost: number
  amount: number
}

export interface ContractProfitShipment {
  shipmentId: number
  shipmentNo: string | null
  shipmentDate: string | null
  oemName: string | null
  shipmentAmount: number
  goodsCost: number
  shippingCost: number
  shippingCostType: string | null
  lots: ContractProfitLot[]
}

export interface ContractProfitDetail {
  summary: ContractProfitRow
  payments: ContractProfitPayment[]
  sales: ContractProfitSale[]
  shipments: ContractProfitShipment[]
  updatedBy: string | null
  updatedAt: string | null
}

export interface ContractProfitAdjustment {
  advanceGuaranteeFee: number
  warrantyFee: number
  otherCost: number
  otherCostMemo: string | null
  lpFeeExcluded: boolean
  memo: string | null
}

export interface ContractProfitQuery {
  fromDate?: string
  toDate?: string
  keyword?: string
}

const base = () => `${getApiBaseUrl()}/admin/commission/contract-profit`

function query (q: ContractProfitQuery): string {
  const p = new URLSearchParams()
  if (q.fromDate) { p.set('fromDate', q.fromDate) }
  if (q.toDate) { p.set('toDate', q.toDate) }
  if (q.keyword && q.keyword.trim()) { p.set('keyword', q.keyword.trim()) }
  const s = p.toString()
  return s ? `?${s}` : ''
}

export async function getContractProfitList (q: ContractProfitQuery): Promise<ContractProfitList> {
  const res = await fetch(`${base()}${query(q)}`, { headers: getAuthHeaders() })
  if (!res.ok) { throw httpError(res.status, '계약별 수익 조회') }
  return res.json()
}

export async function getContractProfitDetail (orderId: number): Promise<ContractProfitDetail> {
  const res = await fetch(`${base()}/${orderId}`, { headers: getAuthHeaders() })
  if (!res.ok) { throw httpError(res.status, '계약별 수익 상세 조회') }
  return res.json()
}

export async function saveContractProfitAdjustment (orderId: number, body: ContractProfitAdjustment): Promise<ContractProfitDetail> {
  const res = await fetch(`${base()}/${orderId}/adjustment`, {
    method: 'PUT',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    let msg = ''
    try { msg = (await res.json())?.message || '' } catch { /* 본문 없음 */ }
    throw new Error(msg || `입력값 저장에 실패했습니다. (${res.status})`)
  }
  return res.json()
}

export async function exportContractProfitExcel (q: ContractProfitQuery): Promise<void> {
  const res = await fetch(`${base()}/export${query(q)}`, { headers: getAuthHeaders() })
  if (!res.ok) { throw httpError(res.status, '계약별 수익 엑셀') }
  const blob = await res.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `계약별수익현황_${new Date().toISOString().slice(0, 10)}.xlsx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => window.URL.revokeObjectURL(url), 1000)
}
