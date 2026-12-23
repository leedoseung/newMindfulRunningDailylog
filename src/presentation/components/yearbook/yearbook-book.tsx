// src/presentation/components/yearbook/yearbook-book.tsx
// 멤버 연말 일지 — "종이 다이어리" 한 권. 모바일 390px 기준, 인쇄(A5) 시 월마다 새 페이지.
import { Fragment } from 'react'
import type { Yearbook, YearbookEntry, YearbookMonth } from '@/domain/yearbook/build-yearbook'
import type { YearbookRun } from '@/domain/yearbook/types'
import { formatDay, shortDay } from './format'
import { monthCountLabel, monthSpanLabel, noteStyle, paper, pen, polaroidStyle, ruledLines, serif } from './paper-theme'
import { YEARBOOK_MONTHS } from '@/domain/yearbook/open-date'
import { quoteCandidates } from '@/domain/yearbook/month-quote'
import type { Reflection } from '@/domain/yearbook/reflection'
import { PrintButton } from './print-button'
import { ReflectionSection } from './reflection-section'
import { MonthEntries } from './month-entries'
import { buildShareBase } from '@/domain/yearbook/share-summary'

type Props = {
  yearbook: Yearbook
  year: number
  previewOf: string | null
  reflection: Reflection | null
  canWriteReflection: boolean
}

const PRINT_CSS = `
@media print {
  @page { size: A5; margin: 12mm; }
  body { padding-bottom: 0 !important; background: ${paper.bg}; }
  [data-no-print] { display: none !important; }
  .yb-page { break-before: page; }
  .yb-month { content-visibility: visible !important; }
  .yb-entry { break-inside: avoid; }
}
.yb-month { content-visibility: auto; contain-intrinsic-size: auto 1200px; }
@media screen { .yb-entries[data-folded] { display: none; } }
`

export function YearbookBook({ yearbook: y, year, previewOf, reflection, canWriteReflection }: Props) {
  return (
    <main className="mx-auto max-w-xl pb-16" style={{ background: paper.bg, color: paper.ink, minHeight: '100dvh' }}>
      <style>{PRINT_CSS}</style>

      {previewOf && (
        <p data-no-print className="m-0 bg-amber-100 px-4 py-2 text-center text-xs text-amber-900">
          관리자 미리보기 · {previewOf}님에게 보일 모습이에요
        </p>
      )}

      {/* 1. 표지 */}
      <section className="flex min-h-[80dvh] flex-col justify-center px-8 py-16" style={{ borderBottom: `1px dashed ${paper.line}` }}>
        <p className={`${pen.className} m-0 text-[28px]`} style={{ color: paper.accent }}>나의 1년, 달리기로 쓴 일기</p>
        <h1 className={`${serif.className} m-0 mt-3 text-[40px] font-bold leading-tight`}>{year}<br />{y.name}의<br />러닝 일지</h1>
        <p className="m-0 mt-5 text-[15px]" style={{ color: paper.sub }}>{monthSpanLabel(YEARBOOK_MONTHS)} · {y.totalRuns}편의 기록</p>
        <div className="mt-10"><PrintButton /></div>
      </section>

      {/* 2. 첫 마음 */}
      {y.opening && <Opening run={y.opening} />}

      {/* 3. 목차 */}
      <nav aria-label="목차" className="yb-page px-8 py-12">
        <p className={`${pen.className} m-0 text-[26px]`} style={{ color: paper.accent }}>{monthCountLabel(YEARBOOK_MONTHS)}의 이야기</p>
        <ol className="m-0 mt-4 list-none p-0">
          {y.months.map(m => (
            <li key={m.month}>
              {/* Next Link 는 pushState 라 hashchange 가 안 생김 → 네이티브 a (그 달이 펼쳐지도록) */}
              <a
                href={`#m${m.month}`}
                className={`${serif.className} flex min-h-11 items-center justify-between text-[17px]`}
                style={{ borderBottom: `1px dotted ${paper.line}` }}
              >
                <span>{m.month}월</span>
                <span className="text-sm" style={{ color: paper.faint }}>{m.runs.length > 0 ? `${m.runs.length}편` : '쉼'}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {/* 4. 월별 */}
      {y.months.map(m => <MonthChapter key={m.month} month={m} />)}

      {/* 5. 함께 달려준 사람들 */}
      {y.supporters.length > 0 && (
        <section aria-labelledby="yb-supporters" className="yb-page px-8 py-14 text-center">
          <h2 id="yb-supporters" className={`${pen.className} m-0 text-[28px] font-normal`} style={{ color: paper.accent }}>함께 달려준 사람들</h2>
          <p className="m-0 mt-2 text-sm" style={{ color: paper.sub }}>올해 {y.name}님의 일지에 응원을 남겨준 이름들</p>
          <ul className={`${serif.className} m-0 mt-6 flex list-none flex-wrap justify-center gap-x-5 gap-y-3 p-0`}>
            {y.supporters.map(s => (
              <li key={s.name} className="text-[18px]">
                {s.name} <span className="text-xs" style={{ color: paper.faint }}>♥{s.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 6. 처음과 지금 */}
      {y.bookends && (
        <section aria-labelledby="yb-bookends" className="yb-page space-y-8 px-8 py-14">
          <h2 id="yb-bookends" className={`${pen.className} m-0 text-center text-[28px] font-normal`} style={{ color: paper.accent }}>처음과 지금</h2>
          <Bookend label={`${shortDay(y.bookends.first.date)}, 처음 달리기 전`} text={y.bookends.first.text} tilt={-1.5} />
          <Bookend label={`${shortDay(y.bookends.last.date)}, 가장 최근 달린 후`} text={y.bookends.last.text} tilt={1.5} />
        </section>
      )}

      {/* 7. 나의 회고 — 멤버가 직접 쓰는 마지막 장 */}
      <ReflectionSection
        name={y.name}
        year={year}
        initial={reflection}
        canWrite={canWriteReflection}
        share={previewOf ? null : buildShareBase(y, year)}
      />

      <div className="flex justify-center px-8 pt-6"><PrintButton /></div>
    </main>
  )
}

function Opening({ run }: { run: YearbookRun }) {
  const lines = quoteCandidates(run).map(c => c.text)
  return (
    <section aria-labelledby="yb-opening" className="yb-page px-8 py-14">
      <h2 id="yb-opening" className={`${pen.className} m-0 text-[28px] font-normal`} style={{ color: paper.accent }}>
        {shortDay(run.date)}, 이렇게 시작했어요
      </h2>
      {run.photoUrl && (
        <div className="mx-auto mt-6 w-[220px] bg-white px-2.5 pb-8 pt-2.5" style={polaroidStyle(1.5)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={run.photoUrl} alt="첫 기록 사진" loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
        </div>
      )}
      <div className={`${serif.className} mt-6 space-y-3 text-[18px] leading-relaxed`}>
        {lines.map((t, i) => <p key={i} className="m-0 whitespace-pre-line">{t}</p>)}
      </div>
      <p className="m-0 mt-4 text-sm" style={{ color: paper.faint }}>— {run.title}</p>
    </section>
  )
}

function MonthChapter({ month: m }: { month: YearbookMonth }) {
  const labelId = `yb-month-${m.month}`
  const photoRun = m.photo
  return (
    <section id={`m${m.month}`} aria-labelledby={labelId} className="yb-page yb-month px-4 pb-10 pt-12" style={{ borderTop: `1px dashed ${paper.line}` }}>
      <div className="flex flex-col items-center gap-5">
        <h2 id={labelId} className={`${serif.className} m-0 text-[52px] font-bold`} style={{ color: paper.accent }}>{m.month}월</h2>
        {photoRun && (
          <div className="w-[270px] bg-white px-3 pb-11 pt-3" style={polaroidStyle(-2)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoRun.photoUrl} alt={`${m.month}월 표지 사진`} loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
            <p className={`${pen.className} m-0 mt-3 text-center text-[22px]`} style={{ color: paper.sub }}>{shortDay(photoRun.date)}{photoRun.location ? `, ${photoRun.location}` : ''}</p>
          </div>
        )}
        {!photoRun && m.quote && <NoteCover month={m} quote={m.quote.quote} />}
        {m.quote === null && (
          <p className={`${serif.className} m-0 text-center text-[17px] leading-relaxed`} style={{ color: paper.sub }}>쉬어간 달.<br />그래도, 다시 돌아왔죠.</p>
        )}
        {photoRun && m.quote && <p className={`${serif.className} m-0 px-4 text-center text-[21px] leading-relaxed`}>“{m.quote.quote}”</p>}
        {photoRun && <p className="m-0 text-xs" style={{ color: paper.faint }}>이 달의 한 문장 · {m.runs.length}편의 기록</p>}
      </div>

      {m.runs.length > 0 && (
        <MonthEntries month={m.month} count={m.runs.length}>
          {m.runs.map(r => <Entry key={r.id} run={r} />)}
        </MonthEntries>
      )}
    </section>
  )
}

/** 사진이 없는 달의 표지 — 폴라로이드 자리에 같은 크기의 손글씨 쪽지. */
function NoteCover({ month: m, quote }: { month: YearbookMonth; quote: string }) {
  return (
    <figure aria-label={`${m.month}월 쪽지`} className="relative m-0 w-[270px] px-6 pb-6 pt-9" style={{ ...noteStyle, ...polaroidStyle(1.5) }}>
      {/* 쪽지를 붙인 마스킹 테이프 */}
      <span aria-hidden className="absolute left-1/2 top-[-10px] h-6 w-24 -translate-x-1/2 rotate-[-3deg]" style={{ background: 'rgba(160,82,45,0.18)' }} />
      <blockquote className={`${pen.className} m-0 min-h-[160px] whitespace-pre-line text-[25px] leading-[32px]`} style={{ backgroundImage: ruledLines }}>
        {quote}
      </blockquote>
      <figcaption className={`${serif.className} mt-4 text-center text-[12px] leading-relaxed`} style={{ color: paper.sub }}>
        이 달 {m.runs.length}번 달렸어요
        {m.topPlace && <><br />자주 달린 곳 {m.topPlace}</>}
      </figcaption>
    </figure>
  )
}

const THOUGHT_LABELS = [['thoughtBefore', '전'], ['thoughtDuring', '중'], ['thoughtAfter', '후']] as const

function Entry({ run: r }: { run: YearbookEntry }) {
  const meta = [r.runTime, r.durationMin > 0 ? `${r.durationMin}분` : '', r.location.trim()].filter(Boolean).join(' · ')
  return (
    <article aria-labelledby={`yb-run-${r.id}`} className="yb-entry px-5 pb-5 pt-5" style={{ background: paper.sheet, border: `1px solid ${paper.line}`, borderRadius: 4 }}>
      <div className="flex items-baseline justify-between gap-3">
        <p className={`${pen.className} m-0 text-[24px]`} style={{ color: paper.accent }}>{formatDay(r.date)}</p>
        {meta && <p className="m-0 shrink-0 text-xs" style={{ color: paper.faint }}>{meta}</p>}
      </div>
      <h3 id={`yb-run-${r.id}`} className={`${serif.className} m-0 mt-2 text-[17px] font-bold`}>{r.title}</h3>
      {r.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={r.photoUrl} alt="" loading="lazy" decoding="async" className="mt-3 aspect-[4/3] w-full rounded-sm object-cover" />
      )}
      {/* 라벨 | 본문 2열 — 줄이 바뀌어도 본문 첫 글자 위치에 맞춰 이어짐 */}
      <dl
        className="m-0 mt-3 grid grid-cols-[auto_1fr] gap-x-2.5 text-[15px] leading-8"
        style={{ backgroundImage: ruledLines }}
      >
        {THOUGHT_LABELS.map(([key, label]) => {
          const t = r[key].trim()
          return t ? (
            <Fragment key={key}>
              <dt className="flex h-8 items-center">
                <span
                  className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[12px] font-semibold leading-none"
                  style={{ background: paper.rule, color: paper.accent }}
                >
                  {label}
                </span>
              </dt>
              <dd className="m-0 whitespace-pre-line break-keep">{t}</dd>
            </Fragment>
          ) : null
        })}
      </dl>
      {(r.likeCount > 0 || r.commentCount > 0) && (
        <p className="m-0 mt-2 text-xs" style={{ color: paper.faint }}>♥ {r.likeCount} · 댓글 {r.commentCount}</p>
      )}
      {r.comments.length > 0 && (
        <ul className="m-0 mt-3 list-none space-y-1.5 p-0 pl-3" style={{ borderLeft: `2px solid ${paper.rule}` }}>
          {r.comments.map((c, i) => (
            <li key={i} className="text-[13px] leading-relaxed">
              <span className="font-medium" style={{ color: paper.sub }}>{c.memberName}</span> {c.body}
            </li>
          ))}
          {r.moreComments > 0 && <li className="text-xs" style={{ color: paper.faint }}>외 {r.moreComments}개의 응원</li>}
        </ul>
      )}
    </article>
  )
}

function Bookend({ label, text, tilt }: { label: string; text: string; tilt: number }) {
  return (
    <figure className="m-0 px-5 py-6" style={{ background: paper.sheet, border: `1px solid ${paper.line}`, transform: `rotate(${tilt}deg)` }}>
      <blockquote className={`${serif.className} m-0 text-[19px] leading-relaxed`}>“{text}”</blockquote>
      <figcaption className={`${pen.className} mt-3 text-right text-[20px]`} style={{ color: paper.faint }}>{label}</figcaption>
    </figure>
  )
}
