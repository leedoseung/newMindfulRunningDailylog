-- supabase/migrations/20261218_cron_yearbook_open.sql
-- 연말 러닝 일지 공개 알림: 2026-12-28(월) 08:00 KST = 2026-12-27 23:00 UTC, 1회만.
-- pg_cron 은 연도 필드가 없으므로 실행하면서 스스로 unschedule (내년 같은 날 재실행 방지).

SELECT cron.unschedule('yearbook-open')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'yearbook-open');

SELECT cron.schedule(
  'yearbook-open',
  '0 23 27 12 *',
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
