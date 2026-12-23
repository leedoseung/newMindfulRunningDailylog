-- 연말 일지 공개를 12/23로 앞당기면서 알림 예약 변경:
-- 2026-12-24(목) 09:00 KST = 2026-12-24 00:00 UTC, 1회만. 실행하면서 스스로 unschedule.
-- (20261218_cron_yearbook_open.sql 의 12/28 08:00 예약을 대체)

SELECT cron.unschedule('yearbook-open')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'yearbook-open');

SELECT cron.schedule(
  'yearbook-open',
  '0 0 24 12 *',
  $$
  SELECT net.http_post(
    url := 'https://hirljfwzignkehulchpj.supabase.co/functions/v1/yearbook-open',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key' LIMIT 1)
    ),
    body := '{}'::jsonb
  );
  SELECT cron.unschedule('yearbook-open');
  $$
);
