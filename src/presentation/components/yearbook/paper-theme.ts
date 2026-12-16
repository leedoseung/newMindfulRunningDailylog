// src/presentation/components/yearbook/paper-theme.ts
// 연말 일지 "종이 다이어리" 톤 — 관리자 미리보기와 멤버 일지 페이지(2단계)가 공유.
import { Gowun_Batang, Nanum_Pen_Script } from 'next/font/google'

export const serif = Gowun_Batang({ weight: ['400', '700'], subsets: ['latin'], display: 'swap', preload: false })
export const pen = Nanum_Pen_Script({ weight: '400', subsets: ['latin'], display: 'swap', preload: false })

export const paper = {
  bg: '#f6f0e4',
  sheet: '#fffdf7',
  line: '#e4d8c2',
  rule: '#efe5d3',
  ink: '#2e2924',
  sub: '#6b6055',
  faint: '#8a7d6e',
  photoBg: '#e3d9c6',
  accent: '#a0522d',
} as const

/** sticky 헤더용 반투명 종이색 (paper.bg 와 같은 색) */
export const paperBgTranslucent = 'rgba(246,240,228,0.94)'

/** 줄 노트 배경 (32px 줄 간격) */
export const ruledLines = `repeating-linear-gradient(to bottom, transparent 0, transparent 31px, ${paper.rule} 31px, ${paper.rule} 32px)`

/** 편지지 한 장 */
export const letterSheetStyle = {
  background: paper.sheet,
  border: `1px solid ${paper.line}`,
  boxShadow: '0 6px 18px rgba(60,40,20,0.10)',
} as const

/** 사진 없는 달의 손글씨 쪽지 (폴라로이드와 같은 자리·크기) */
export const noteStyle = { background: '#fffbea', border: `1px solid ${paper.line}` } as const

/** 폴라로이드 틀 그림자 + 기울기 */
export function polaroidStyle(tiltDeg: number) {
  return { transform: `rotate(${tiltDeg}deg)`, boxShadow: '0 10px 24px rgba(60,40,20,0.18)' } as const
}

/** 표지 문구용 "2월 – 12월", "열한 달" */
const KO_COUNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두']
export function monthSpanLabel(months: readonly number[]): string {
  return `${months[0] ?? ''}월 – ${months.at(-1) ?? ''}월`
}
export function monthCountLabel(months: readonly number[]): string {
  return `${KO_COUNT[months.length] ?? months.length} 달`
}
