// tests/unit/presentation/capture-png.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

type Opts = { ignoreElements?: (n: Element) => boolean; scale?: number }
const h2c = vi.fn<(el: HTMLElement, opts: Opts) => Promise<HTMLCanvasElement>>()
vi.mock('html2canvas', () => ({ default: (el: HTMLElement, opts: Opts) => h2c(el, opts) }))

const { capturePng, skipOutside } = await import('@/presentation/lib/capture-png')

function canvasWithBlob(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  Object.defineProperty(c, 'toBlob', { value: (cb: (b: Blob | null) => void) => cb(new Blob(['x'])) })
  return c
}

beforeEach(() => { h2c.mockReset() })

describe('skipOutside', () => {
  it('skips images/videos/iframes outside the card so html2canvas does not reload the whole page', () => {
    document.body.innerHTML = '<img id="page"><div id="card"><img id="inside"><p id="txt"></p></div><iframe id="f"></iframe>'
    const byId = (id: string): HTMLElement => {
      const el = document.getElementById(id)
      if (!el) throw new Error(`no #${id}`)
      return el
    }
    const skip = skipOutside(byId('card'))
    expect(skip(byId('page'))).toBe(true)
    expect(skip(byId('f'))).toBe(true)
    expect(skip(byId('inside'))).toBe(false)
    expect(skip(byId('txt'))).toBe(false)
  })
})

describe('capturePng', () => {
  it('passes the skip filter and scale to html2canvas', async () => {
    h2c.mockResolvedValue(canvasWithBlob())
    const el = document.createElement('div')
    await capturePng(el, 3)
    const opts = h2c.mock.calls[0]?.[1]
    expect(opts?.scale).toBe(3)
    expect(typeof opts?.ignoreElements).toBe('function')
  })

  it('gives up after the timeout instead of hanging', async () => {
    vi.useFakeTimers()
    h2c.mockReturnValue(new Promise(() => {}))
    const p = capturePng(document.createElement('div'), 3)
    const assertion = expect(p).rejects.toThrow(/timeout/)
    await vi.advanceTimersByTimeAsync(30_000)
    await assertion
    vi.useRealTimers()
  })
})
