'use client'
// src/presentation/components/yearbook/print-button.tsx
// 브라우저 인쇄 → "PDF로 저장". lazy 이미지는 인쇄에 안 찍히므로 먼저 전부 불러온 뒤 인쇄.
import { useState } from 'react'
import { paper } from './paper-theme'

const MAX_WAIT_MS = 8000

function whenLoaded(img: HTMLImageElement): Promise<void> {
  if (img.complete) return Promise.resolve()
  return new Promise(resolve => {
    img.addEventListener('load', () => resolve(), { once: true })
    img.addEventListener('error', () => resolve(), { once: true })
  })
}

export function PrintButton() {
  const [busy, setBusy] = useState(false)

  async function onClick() {
    setBusy(true)
    const imgs = Array.from(document.querySelectorAll('img'))
    for (const img of imgs) img.setAttribute('loading', 'eager')
    await Promise.race([
      Promise.all(imgs.map(whenLoaded)),
      new Promise(resolve => setTimeout(resolve, MAX_WAIT_MS)),
    ])
    setBusy(false)
    window.print()
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      data-no-print
      className="min-h-12 rounded-full px-6 text-base font-medium text-white disabled:opacity-60"
      style={{ background: paper.accent }}
    >
      {busy ? '사진 불러오는 중…' : 'PDF로 저장'}
    </button>
  )
}
