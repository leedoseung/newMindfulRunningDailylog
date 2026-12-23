'use client'
// src/presentation/components/yearbook/print-button.tsx
// 브라우저 인쇄 → "PDF로 저장".
// iOS Safari 는 window.print() 가 탭(사용자 제스처) 안에서 바로 불려야만 인쇄 창을 띄움.
// await 뒤에 부르면 아무 반응 없이 무시됨 → 사진이 덜 불러와졌으면 1번째 탭은 불러오기만,
// 다 불러오면 버튼이 "준비됐어요"로 바뀌고 2번째 탭에서 동기로 print().
// iOS 홈 화면 앱(standalone)은 인쇄 자체가 막혀 있어 Safari 로 열도록 안내.
import { useState, useSyncExternalStore } from 'react'
import { paper } from './paper-theme'

const MAX_WAIT_MS = 8000

type State = { kind: 'idle' } | { kind: 'loading'; done: number; total: number } | { kind: 'ready' }

function whenLoaded(img: HTMLImageElement, onDone: () => void): Promise<void> {
  if (img.complete) return Promise.resolve()
  return new Promise(resolve => {
    const finish = () => { onDone(); resolve() }
    img.addEventListener('load', finish, { once: true })
    img.addEventListener('error', finish, { once: true })
  })
}

function isIosHomeScreenApp(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  return ios && Reflect.get(navigator, 'standalone') === true
}

const noSubscribe = () => () => {}

export function PrintButton() {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [copied, setCopied] = useState(false)

  // 서버 렌더에서는 false, 브라우저에서만 실제 값 (hydration 불일치 없음)
  const homeScreenApp = useSyncExternalStore(noSubscribe, isIosHomeScreenApp, () => false)

  function onClick() {
    if (state.kind === 'ready') {
      window.print()
      setState({ kind: 'idle' })
      return
    }
    const imgs = Array.from(document.querySelectorAll('img'))
    for (const img of imgs) img.setAttribute('loading', 'eager')
    const pending = imgs.filter(img => !img.complete)
    if (pending.length === 0) {
      window.print()
      return
    }
    let done = 0
    setState({ kind: 'loading', done, total: pending.length })
    void Promise.race([
      Promise.all(pending.map(img => whenLoaded(img, () => {
        done += 1
        setState({ kind: 'loading', done, total: pending.length })
      }))),
      new Promise(resolve => setTimeout(resolve, MAX_WAIT_MS)),
    ]).then(() => setState({ kind: 'ready' }))
  }

  const label =
    state.kind === 'loading' ? `사진 불러오는 중… ${state.done}/${state.total}`
    : state.kind === 'ready' ? '준비됐어요 · 눌러서 PDF로 저장'
    : 'PDF로 저장'

  return (
    <div data-no-print>
      <button
        type="button"
        onClick={onClick}
        disabled={state.kind === 'loading'}
        className="min-h-12 rounded-full px-6 text-base font-medium text-white disabled:opacity-60"
        style={{ background: paper.accent }}
      >
        {label}
      </button>
      {homeScreenApp && (
        <p className="m-0 mt-3 text-[13px] leading-relaxed" style={{ color: paper.sub }}>
          홈 화면 앱에서는 PDF 저장이 안 될 수 있어요. 링크를 복사해 Safari에서 열어 공유 → 프린트 → PDF로 저장해 주세요.{' '}
          <button
            type="button"
            className="underline"
            onClick={() => { void navigator.clipboard.writeText(window.location.href).then(() => setCopied(true)) }}
          >
            {copied ? '복사했어요' : '링크 복사'}
          </button>
        </p>
      )}
    </div>
  )
}
