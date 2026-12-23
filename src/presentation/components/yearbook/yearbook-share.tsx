'use client'
// src/presentation/components/yearbook/yearbook-share.tsx
// 인스타 스토리(1080×1920) 결산 카드: 1년 숫자 + 회고 후기 + 내 러닝 사진 한 장.
// iOS 는 navigator.share 가 탭 안에서 바로 불려야 함 → 1번째 탭에서 이미지를 만들고, 2번째 탭에서 공유.
import { forwardRef, useEffect, useRef, useState } from 'react'
import { shareQuote, type ShareBase } from '@/domain/yearbook/share-summary'
import type { Reflection } from '@/domain/yearbook/reflection'
import { capturePng, coverCropDataUrl } from '@/presentation/lib/capture-png'
import { paper, pen, ruledLines, serif } from './paper-theme'

const CARD_W = 360
const CARD_H = 640
const SCALE = 3 // 360×640 → 1080×1920
const PHOTO_W = 312
const PHOTO_H = 250
const BAR_MAX_H = 48

type Props = { base: ShareBase; reflection: Reflection | null }

type MakeState =
  | { kind: 'idle' }
  | { kind: 'making'; photoDataUrl: string | null }
  | { kind: 'ready'; file: File; url: string; canShare: boolean }
  | { kind: 'error' }

function nextFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()))
}

export function YearbookShare({ base, reflection }: Props) {
  // photos 뒤의 한 칸 = 사진 없이
  const [photoIdx, setPhotoIdx] = useState(0)
  const [state, setState] = useState<MakeState>({ kind: 'idle' })
  const captureRef = useRef<HTMLDivElement>(null)
  const quote = shareQuote(reflection)
  const photo = base.photos[photoIdx] ?? null
  const fileName = `running-${base.year}.png`

  // 카드 내용이 바뀌면 만든 이미지는 버림
  const readyUrl = state.kind === 'ready' ? state.url : null
  useEffect(() => () => { if (readyUrl) URL.revokeObjectURL(readyUrl) }, [readyUrl])

  function changePhoto() {
    setPhotoIdx(i => (i + 1) % (base.photos.length + 1))
    setState({ kind: 'idle' })
  }

  const makingRef = useRef(false)

  async function make() {
    if (makingRef.current) return
    makingRef.current = true
    setState({ kind: 'making', photoDataUrl: null })
    try {
      // 사진을 못 받아도(CORS 등) 사진 없이 카드는 만듦
      const photoDataUrl = photo
        ? await coverCropDataUrl(photo, PHOTO_W * SCALE, PHOTO_H * SCALE).catch(() => null)
        : null
      setState({ kind: 'making', photoDataUrl })
      await nextFrame()
      const el = captureRef.current
      if (!el) throw new Error('capture card missing')
      const blob = await capturePng(el, SCALE)
      const file = new File([blob], fileName, { type: 'image/png' })
      const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
      setState({ kind: 'ready', file, url: URL.createObjectURL(blob), canShare })
    } catch {
      setState({ kind: 'error' })
    } finally {
      makingRef.current = false
    }
  }

  function share(file: File) {
    // 탭 안에서 동기 호출 (iOS). 사용자가 공유 창을 닫으면 AbortError → 무시.
    navigator.share({ files: [file] }).catch(() => {})
  }

  const btn = 'min-h-12 w-full rounded-full px-6 text-base font-medium'

  return (
    <section data-no-print aria-labelledby="yb-share" className="px-6 py-12">
      <h2 id="yb-share" className={`${pen.className} m-0 text-center text-[28px] font-normal`} style={{ color: paper.accent }}>
        인스타에 공유하기
      </h2>
      <p className="m-0 mt-2 text-center text-[13px]" style={{ color: paper.sub }}>
        {quote ? '1년 결산과 내 회고가 스토리 카드로 만들어져요.' : '회고를 남기면 카드에 후기가 들어가요.'}
      </p>

      {/* 미리보기: 실제 카드(360×640)를 0.75배로 */}
      <div className="mx-auto mt-6 overflow-hidden rounded-xl" style={{ width: CARD_W * 0.75, height: CARD_H * 0.75, boxShadow: '0 10px 24px rgba(60,40,20,0.18)' }}>
        <div style={{ transform: 'scale(0.75)', transformOrigin: 'top left' }}>
          <StoryCard base={base} quote={quote} photoSrc={photo} />
        </div>
      </div>

      <div className="mx-auto mt-5 flex max-w-xs flex-col gap-3">
        {base.photos.length > 0 && (
          <button type="button" onClick={changePhoto} className="min-h-11 text-[15px] underline" style={{ color: paper.sub }}>
            다른 사진
          </button>
        )}

        {state.kind === 'ready' ? (
          state.canShare ? (
            <button type="button" onClick={() => share(state.file)} className={`${btn} text-white`} style={{ background: paper.accent }}>
              인스타·카톡으로 공유
            </button>
          ) : (
            <a href={state.url} download={fileName} className={`${btn} flex items-center justify-center text-white`} style={{ background: paper.accent }}>
              이미지 저장
            </a>
          )
        ) : (
          <button
            type="button"
            onClick={() => { void make() }}
            disabled={state.kind === 'making'}
            className={`${btn} text-white disabled:opacity-60`}
            style={{ background: paper.accent }}
          >
            {state.kind === 'making' ? '이미지 만드는 중…' : '공유 이미지 만들기'}
          </button>
        )}
        {state.kind === 'ready' && state.canShare && (
          <p className="m-0 text-center text-[12px]" style={{ color: paper.faint }}>공유 창에서 Instagram을 고르면 스토리로 올릴 수 있어요.</p>
        )}
        {state.kind === 'error' && (
          <p role="alert" className="m-0 text-center text-[13px]" style={{ color: paper.accent }}>이미지를 만들지 못했어요. 다시 시도해 주세요.</p>
        )}
      </div>

      {/* 캡처 전용 원본 크기 카드 (사진은 크롭한 data URL — html2canvas 는 object-fit 무시) */}
      {state.kind === 'making' && (
        <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
          <StoryCard ref={captureRef} base={base} quote={quote} photoSrc={state.photoDataUrl} />
        </div>
      )}
    </section>
  )
}

const StoryCard = forwardRef<HTMLDivElement, { base: ShareBase; quote: string | null; photoSrc: string | null }>(
  function StoryCard({ base, quote, photoSrc }, ref) {
    const max = Math.max(1, ...base.monthCounts.map(m => m.count))
    return (
      <div
        ref={ref}
        role="img"
        aria-label={`${base.year} 러닝 결산 카드`}
        style={{ width: CARD_W, height: CARD_H, background: paper.bg, color: paper.ink, padding: '28px 24px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}
      >
        <p className={pen.className} style={{ margin: 0, fontSize: 24, color: paper.accent }}>{base.year} 러닝 일지</p>
        <p className={serif.className} style={{ margin: '2px 0 0', fontSize: 26, fontWeight: 700 }}>{base.name}의 1년</p>

        {photoSrc && (
          <div style={{ marginTop: 14, background: '#fff', padding: 6, boxShadow: '0 6px 14px rgba(60,40,20,0.16)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-testid="share-photo" src={photoSrc} alt="" style={{ display: 'block', width: PHOTO_W - 12, height: PHOTO_H - 12, objectFit: 'cover' }} />
          </div>
        )}

        <div className={serif.className} style={{ marginTop: 16, display: 'flex', gap: 16, alignItems: 'baseline' }}>
          <span style={{ fontSize: 30, fontWeight: 700 }}>{base.totalRuns}번</span>
          <span style={{ fontSize: 18, color: paper.sub }}>{base.totalHours}시간</span>
          {base.topMonth && <span style={{ fontSize: 14, color: paper.faint }}>가장 많이 달린 달 {base.topMonth.month}월</span>}
        </div>

        <div style={{ marginTop: 10, display: 'flex', alignItems: 'flex-end', gap: 6, height: BAR_MAX_H + 16 }}>
          {base.monthCounts.map(m => (
            <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <div style={{ width: '100%', height: Math.max(2, Math.round((m.count / max) * BAR_MAX_H)), background: base.topMonth?.month === m.month ? paper.accent : paper.line, borderRadius: 2 }} />
              <span style={{ fontSize: 9, color: paper.faint }}>{m.month}</span>
            </div>
          ))}
        </div>

        {quote && (
          <p className={pen.className} style={{ margin: '14px 0 0', fontSize: 22, lineHeight: '32px', backgroundImage: ruledLines, flex: 1, overflow: 'hidden' }}>
            “{quote}”
          </p>
        )}

        <p style={{ margin: 'auto 0 0', paddingTop: 10, fontSize: 11, color: paper.faint, textAlign: 'right' }}>마인드풀러닝</p>
      </div>
    )
  },
)
