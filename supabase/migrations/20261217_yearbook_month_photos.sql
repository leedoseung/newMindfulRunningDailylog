-- supabase/migrations/20261217_yearbook_month_photos.sql
-- 연말 일지 "이 달의 사진" — 운영자가 직접 고른 것만 저장. 행이 없으면 자동 선택.
-- 고른 일지가 삭제되면 행도 삭제 → 자동으로 돌아감.

CREATE TABLE IF NOT EXISTS yearbook_month_photos (
  member_id  uuid        NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  year       int         NOT NULL CHECK (year BETWEEN 2024 AND 2100),
  month      smallint    NOT NULL CHECK (month BETWEEN 1 AND 12),
  run_log_id uuid        NOT NULL REFERENCES run_logs(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, year, month)
);

-- 정책 없음 → service_role(서버 admin client)만 접근.
ALTER TABLE yearbook_month_photos ENABLE ROW LEVEL SECURITY;
