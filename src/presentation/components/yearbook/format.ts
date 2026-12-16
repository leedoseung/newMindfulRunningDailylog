// src/presentation/components/yearbook/format.ts — 일지 날짜 표기 (관리자 편집 화면과 멤버 일지가 공유)
const DOW = ['일', '월', '화', '수', '목', '금', '토']

/** '2026-03-02' → '3월 2일 월요일' */
export function formatDay(date: string): string {
  const d = new Date(`${date}T00:00:00`)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()] ?? ''}요일`
}

/** '2026-03-02' → '3월 2일' */
export function shortDay(date: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`
}
