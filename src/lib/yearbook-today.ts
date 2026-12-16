// src/lib/yearbook-today.ts
// 연말 일지가 쓰는 "오늘"(KST). 로컬에서 공개일 이후 화면을 확인할 수 있도록
// production 이 아닐 때만 YEARBOOK_TODAY_OVERRIDE=YYYY-MM-DD 를 따름.
import { kstToday } from './kst'

export function yearbookToday(): string {
  const override = process.env.YEARBOOK_TODAY_OVERRIDE
  if (process.env.NODE_ENV !== 'production' && override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override
  return kstToday()
}
