/**
 * 납품기한 임박·경과 표시 공통 (2026-12-07)
 * daysLeft: 0 = 오늘, 양수 = 남은 일수, 음수 = 기한 경과 일수 (한국 날짜 기준, 서버 계산)
 */

/** D-day 라벨 — D-14 / D-day / 12일 경과 */
export function ddayLabel (daysLeft: number): string {
  if (daysLeft > 0) { return `D-${daysLeft}` }
  if (daysLeft === 0) { return 'D-day' }
  return `${Math.abs(daysLeft)}일 경과`
}

/** 배지 색 — 경과(빨강) · 7일 이내(주황) · 그 외 임박(노랑) */
export function ddayClass (daysLeft: number): string {
  if (daysLeft < 0) { return 'dday-overdue' }
  if (daysLeft <= 7) { return 'dday-urgent' }
  return 'dday-soon'
}

/** 납품률 표시 — 소수 둘째 자리까지, 없으면 - */
export function formatRate (rate: number | string | null | undefined): string {
  if (rate === null || rate === undefined || rate === '') { return '-' }
  const n = Number(rate)
  if (Number.isNaN(n)) { return '-' }
  return `${Number.isInteger(n) ? n : n.toFixed(2)}%`
}
