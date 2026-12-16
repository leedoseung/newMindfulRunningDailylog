-- supabase/migrations/20261216_yearbook.sql
-- 연말 러닝 일지: 운영자 개별 편지 + 월별 "이 달의 한 문장"(직접 고른 것만 저장, 없으면 자동).
-- RLS 활성 + 정책 없음 → anon/authenticated 접근 불가, service_role(서버 admin client)만 읽기/쓰기.

CREATE TABLE IF NOT EXISTS yearbook_letters (
  member_id  uuid        NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  year       int         NOT NULL CHECK (year BETWEEN 2024 AND 2100),
  body       text        NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, year)
);

CREATE TABLE IF NOT EXISTS yearbook_month_quotes (
  member_id  uuid        NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  year       int         NOT NULL CHECK (year BETWEEN 2024 AND 2100),
  month      smallint    NOT NULL CHECK (month BETWEEN 1 AND 12),
  run_log_id uuid        NULL REFERENCES run_logs(id) ON DELETE SET NULL,
  quote      text        NOT NULL CHECK (length(btrim(quote)) > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, year, month)
);

-- 멤버별·기간별 일지 조회(연간 일지, 진행 현황 집계)용. 이미 있으면 건너뜀.
CREATE INDEX IF NOT EXISTS idx_run_logs_member_date ON run_logs (member_id, date);

ALTER TABLE yearbook_letters      ENABLE ROW LEVEL SECURITY;
ALTER TABLE yearbook_month_quotes ENABLE ROW LEVEL SECURITY;

-- 관리자 진행 현황: 그 해 기록을 1개 이상 쓴 멤버 + 편지 작성 여부 + 직접 고른 달 수.
CREATE OR REPLACE FUNCTION yearbook_progress(p_year int)
RETURNS TABLE (
  member_id          uuid,
  name               text,
  run_count          int,
  has_letter         boolean,
  manual_quote_count int
)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT
    m.id,
    m.name,
    r.cnt::int,
    EXISTS (
      SELECT 1 FROM yearbook_letters l
      WHERE l.member_id = m.id AND l.year = p_year AND length(btrim(l.body)) > 0
    ),
    (SELECT count(*)::int FROM yearbook_month_quotes q
      WHERE q.member_id = m.id AND q.year = p_year)
  FROM members m
  JOIN (
    SELECT rl.member_id, count(*) AS cnt
    FROM run_logs rl
    WHERE rl.date BETWEEN make_date(p_year, 1, 1) AND make_date(p_year, 12, 31)
    GROUP BY rl.member_id
  ) r ON r.member_id = m.id
  ORDER BY r.cnt DESC, m.name ASC;
$$;

REVOKE ALL ON FUNCTION yearbook_progress(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION yearbook_progress(int) TO service_role;
