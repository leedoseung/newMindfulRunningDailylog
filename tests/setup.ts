// tests/setup.ts
import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// next/font 는 Next 컴파일러가 변환해야 동작 → 테스트에선 className 만 주는 가짜로 대체.
// 새 Google 폰트를 쓰면 여기에 한 줄 추가 (없으면 import 시 undefined 로 테스트가 깨짐).
const fakeFont = (name: string) => () => ({ className: `font-${name}`, style: { fontFamily: name } })
vi.mock('next/font/google', () => ({
  Gowun_Batang: fakeFont('Gowun_Batang'),
  Nanum_Pen_Script: fakeFont('Nanum_Pen_Script'),
}))
