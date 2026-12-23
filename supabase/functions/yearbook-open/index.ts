// supabase/functions/yearbook-open/index.ts
// 연말 러닝 일지 공개일(12월 마지막 주 월요일) 아침, 그 해 기록이 있는 멤버에게 Web Push.
// 1회성 cron(20261218_cron_yearbook_open.sql)이 호출 후 스스로 unschedule.
import { createServiceRoleClient } from '../_shared/supabase-client.ts'
import { kstToday } from '../_shared/kst.ts'
import webpush from 'npm:web-push@3'

const YEAR = 2026
// 일지는 12/23 공개, 알림은 다음 날 아침에 1회 (cron 20261223_cron_yearbook_push.sql 과 같은 날)
const PUSH_ON_KST = '2026-12-24'

const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com'

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE)
}

type MemberRow = { member_id: string; name: string; run_count: number }

function isMemberRow(v: unknown): v is MemberRow {
  return typeof v === 'object' && v !== null
    && 'member_id' in v && typeof v.member_id === 'string'
    && 'name' in v && typeof v.name === 'string'
    && 'run_count' in v && typeof v.run_count === 'number'
}

Deno.serve(async (req: Request) => {
  // 전체 멤버에게 가는 알림 — 공개 anon 키(이것도 유효한 JWT)로는 호출 못 하게 service role 만 허용.
  const auth = req.headers.get('authorization') ?? ''
  if (!SERVICE_ROLE_KEY || auth !== `Bearer ${SERVICE_ROLE_KEY}`) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
  }
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    return new Response(JSON.stringify({ error: 'VAPID keys not configured' }), { status: 500 })
  }

  const today = kstToday()
  // 공개일 당일에만 발송 — 공개 전엔 "봉인" 화면이 뜨고, 이후 재호출로 중복 발송되지 않게.
  if (today !== PUSH_ON_KST) {
    return new Response(JSON.stringify({ ok: false, reason: 'only on push date', today }), { status: 200 })
  }

  const supabase = createServiceRoleClient()
  const { data: rows, error } = await supabase.rpc('yearbook_progress', { p_year: YEAR })
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  }
  const members = (Array.isArray(rows) ? rows : []).filter(isMemberRow)
  const byId = new Map(members.map(m => [m.member_id, m]))

  // 구독은 한 번에 조회 (멤버마다 쿼리하지 않음)
  const { data: subs } = await supabase
    .from('push_subscriptions')
    .select('member_id, endpoint, p256dh, auth')
    .in('member_id', [...byId.keys()])

  const results = await Promise.allSettled((subs ?? []).map(async s => {
    const m = byId.get(s.member_id)
    if (!m) return
    const payload = JSON.stringify({
      title: `${YEAR} 러닝 일지가 도착했어요`,
      body: `${m.name}님이 쓴 ${m.run_count}편의 기록이 한 권의 일지가 되었어요. 마지막 장에 1년을 돌아보는 한마디를 남겨주세요`,
      url: `/yearbook/${YEAR}`,
    })
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)
    } catch (e) {
      const statusCode = typeof e === 'object' && e !== null && 'statusCode' in e ? e.statusCode : undefined
      if (statusCode === 410 || statusCode === 404) {
        await supabase.from('push_subscriptions').delete().eq('member_id', s.member_id).eq('endpoint', s.endpoint)
      }
      throw e
    }
  }))
  const sent = results.filter(r => r.status === 'fulfilled').length
  const failed = results.length - sent

  return new Response(
    JSON.stringify({ ok: true, today, members: members.length, sent, failed }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )
})
