// src/presentation/lib/capture-png.ts
// html2canvas 로 DOM 요소를 PNG 로 찍기 (공유 카드용).
// Safari 는 html-to-image(SVG foreignObject) 안의 <img> 를 거부 → html2canvas 사용.

/** html2canvas v1.4.1 은 oklch() 를 못 읽음 → 상속되는 CSS 변수에 hex 대체값 주입 */
export const HTML2CANVAS_COLOR_FALLBACK_CSS = `:root{
  --background:#f5f5f5;--foreground:#202020;
  --card:#ffffff;--card-foreground:#202020;
  --popover:#ffffff;--popover-foreground:#202020;
  --primary:#202020;--primary-foreground:#fafafa;
  --secondary:#f5f5f5;--secondary-foreground:#202020;
  --muted:#f5f5f5;--muted-foreground:#737373;
  --accent:#f5f5f5;--accent-foreground:#202020;
  --destructive:#e53935;
  --border:#e8e8e8;--input:#e8e8e8;--ring:#aaaaaa;
  --chart-1:#202020;--chart-2:#737373;--chart-3:#595959;
  --chart-4:#474747;--chart-5:#313131;
  --sidebar:#fafafa;--sidebar-foreground:#202020;
  --sidebar-primary:#202020;--sidebar-primary-foreground:#fafafa;
  --sidebar-accent:#f5f5f5;--sidebar-accent-foreground:#202020;
  --sidebar-border:#e8e8e8;--sidebar-ring:#aaaaaa;
}`

export function injectColorFallback(doc: Document): void {
  const s = doc.createElement('style')
  s.textContent = HTML2CANVAS_COLOR_FALLBACK_CSS
  doc.head.appendChild(s)
}

const CAPTURE_TIMEOUT_MS = 20_000
const PHOTO_TIMEOUT_MS = 8_000
const HEAVY_TAGS: ReadonlySet<string> = new Set(['IMG', 'VIDEO', 'IFRAME', 'PICTURE', 'SOURCE'])

/**
 * html2canvas 는 문서 전체를 iframe 에 복제하고 그 안의 모든 이미지가 다 불러와질 때까지 기다림.
 * 일지처럼 사진이 수백 장인 페이지에서는 iPhone 에서 사실상 멈춤 → 캡처 대상 밖의 무거운 요소는 복제하지 않음.
 */
export function skipOutside(target: HTMLElement): (node: Element) => boolean {
  return node => HEAVY_TAGS.has(node.tagName) && !target.contains(node)
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('capture timeout')), ms)
    p.then(v => { clearTimeout(t); resolve(v) }, e => { clearTimeout(t); reject(e) })
  })
}

export async function capturePng(el: HTMLElement, scale: number): Promise<Blob> {
  const html2canvas = (await import('html2canvas')).default
  const canvas = await withTimeout(html2canvas(el, {
    scale,
    useCORS: true,
    allowTaint: false,
    logging: false,
    backgroundColor: null,
    onclone: injectColorFallback,
    ignoreElements: skipOutside(el),
  }), CAPTURE_TIMEOUT_MS)
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png')
  })
}

/** 사진을 CORS 로 받아 w×h 로 cover 크롭한 data URL (html2canvas 는 object-fit 을 무시). */
export async function coverCropDataUrl(url: string, w: number, h: number): Promise<string> {
  const res = await withTimeout(fetch(url, { mode: 'cors', cache: 'no-store' }), PHOTO_TIMEOUT_MS)
  if (!res.ok) throw new Error(`photo ${res.status}`)
  const bitmap = await createImageBitmap(await res.blob())
  const src = bitmap.width / bitmap.height
  const tgt = w / h
  const sw = src > tgt ? bitmap.height * tgt : bitmap.width
  const sh = src > tgt ? bitmap.height : bitmap.width / tgt
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')?.drawImage(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, 0, 0, w, h)
  return c.toDataURL('image/jpeg', 0.92)
}
