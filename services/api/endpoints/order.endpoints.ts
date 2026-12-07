/**
 * 발주 관리 API 엔드포인트 (납품요구서)
 *
 * MIGRATED FROM: order.service.ts
 * MIGRATED DATE: 2025-01-25
 * UPDATED DATE: 2025-11-05 - 권한 주석 추가
 *
 * 권한: 시스템관리자 (전체), 리드파워담당자 (전체)
 *       OEM생산자 (본인 담당 건만 조회), 조회전용 (조회만)
 *
 * NOTE: 백엔드에서 /delivery-requests로 변경 예정
 *
 * API 패턴:
 * - Base: ${baseUrl}/admin/orders
 * - List: GET ${base}?params
 * - Search: GET ${base}/search?params
 * - Detail: GET ${base}/{id}
 * - Create: POST ${base}
 * - Update: PUT ${base}/{id}
 * - Delete: DELETE ${base}/{id}
 * - UploadPdf: POST ${base}/upload-pdf
 */

import { getApiBaseUrl } from '../config'

export const ORDER_ENDPOINTS = {
  /**
   * 발주 목록 조회
   * @returns Base URL for query parameters
   * @example
   * const queryParams = new URLSearchParams()
   * queryParams.append('page', '1')
   * queryParams.append('size', '10')
   * fetch(`${ORDER_ENDPOINTS.list()}?${queryParams}`)
   */
  list: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders`
  },

  /**
   * 발주 검색
   * @returns Base URL for search query parameters
   * @example
   * const queryParams = new URLSearchParams()
   * queryParams.append('client', '고객명')
   * fetch(`${ORDER_ENDPOINTS.search()}?${queryParams}`)
   */
  search: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/search`
  },

  /**
   * 발주 상세 조회
   * @param orderId - 발주 ID
   * @returns GET /admin/orders/{orderId}
   */
  detail: (orderId: number) => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/${orderId}`
  },

  /**
   * 원본 조달청 발주서 PDF 다운로드/미리보기
   * @param orderId - 발주 ID
   * @returns GET /admin/orders/{orderId}/original-pdf
   */
  originalPdf: (orderId: number) => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/${orderId}/original-pdf`
  },

  /**
   * 발주 등록
   * @returns POST /admin/orders
   */
  create: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders`
  },

  /**
   * 발주 수정
   * @param orderId - 발주 ID
   * @returns PUT /admin/orders/{orderId}
   */
  update: (orderId: number) => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/${orderId}`
  },

  /**
   * 발주 삭제
   * @param orderId - 발주 ID
   * @returns DELETE /admin/orders/{orderId}
   */
  delete: (orderId: number) => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/${orderId}`
  },

  /**
   * PDF 파일 업로드 및 텍스트 추출
   * @returns POST /admin/orders/upload-pdf
   */
  uploadPdf: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/upload-pdf`
  },

  /**
   * 변경계약/추가계약 생성
   * @param orderId - 원 발주 ID
   * @returns POST /admin/orders/{orderId}/amendment
   */
  createAmendment: (orderId: number) => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/${orderId}/amendment`
  },

  /**
   * 납품요구 금액 합계 조회
   * @returns GET /admin/orders/summary?params
   */
  summary: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/summary`
  },

  /**
   * 기준번호 family 목록 조회 (본계약-변경계약 트리 보강용)
   * @returns GET /admin/orders/families?bases=A,B,C
   */
  families: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/families`
  },

  /**
   * 납품요구 목록 엑셀 다운로드
   * @returns GET /admin/orders/export?params
   */
  exportExcel: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/export`
  },

  /**
   * 출하 임박 사업 현황 목록
   * @returns GET /admin/orders/low-remaining?params
   */
  lowRemaining: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/low-remaining`
  },

  /**
   * 출하 임박 사업 건수 (대시보드 요약 카드)
   * @returns GET /admin/orders/low-remaining/count?threshold=500
   */
  lowRemainingCount: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/low-remaining/count`
  },

  /**
   * 납품기한 임박·경과 목록 (2026-12-07)
   * @returns GET /admin/orders/deadline-imminent?days=30&type=&page=&size=
   */
  deadlineImminent: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/deadline-imminent`
  },

  /**
   * 납품기한 임박·경과 건수 {imminent, overdue}
   * @returns GET /admin/orders/deadline-imminent/summary?days=30
   */
  deadlineImminentSummary: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/deadline-imminent/summary`
  },

  /**
   * 영업 담당자 후보 (SALES_MANAGER 활성 사용자) — 시스템관리자·리드파워 담당자 전용
   * @returns GET /admin/orders/sales-manager-candidates?orderId=
   */
  salesManagerCandidates: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/sales-manager-candidates`
  },

  /**
   * 영업 담당자 지정·해제 (계약 묶음 단위) — 발주 전체수정과 분리된 전용 API
   * @returns PATCH /admin/orders/sales-manager  body { orderIds, salesId|null }
   */
  salesManager: () => {
    const baseUrl = getApiBaseUrl()
    return `${baseUrl}/admin/orders/sales-manager`
  }
} as const
