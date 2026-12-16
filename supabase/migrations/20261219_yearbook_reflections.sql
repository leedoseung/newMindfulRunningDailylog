-- supabase/migrations/20261219_yearbook_reflections.sql
-- 연말 일지 방향 수정: 운영자 편지/직접 선택 → 멤버가 일지 마지막 장에서 쓰는 1년 회고 + 운영자에게 한마디.
-- 1) 쓰지 않게 된 테이블 정리 (적용 전 0건 확인)
-- 2) yearbook_reflections 생성 (RLS on, 정책 없음 — 서버가 본인 확인 후 service role 로만 접근)
-- 3) yearbook_progress RPC 반환 형태 교체 (edge function 이 쓰는 member_id/name/run_count 는 유지)

DROP FUNCTION IF EXISTS yearbook_progress(int);
DROP TABLE IF EXISTS yearbook_month_photos;
DROP TABLE IF EXISTS yearbook_month_quotes;
DROP TABLE IF EXISTS yearbook_letters;

CREATE TABLE IF NOT EXISTS yearbook_reflections (
  member_id     uuid        NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  year          int         NOT NULL,
  answers       jsonb       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(answers) = 'object'),
  note_to_admin text        CHECK (note_to_admin IS NULL OR length(note_to_admin) <= 300),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, year)
);

ALTER TABLE yearbook_reflections ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION yearbook_progress(p_year int)
RETURNS TABLE (
  member_id      uuid,
  name           text,
  run_count      int,
  note_to_admin  text,
  reflected_at   timestamptz
)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT
    m.id,
    m.name,
    r.cnt::int,
    NULLIF(btrim(y.note_to_admin), ''),
    y.updated_at
  FROM members m
  JOIN (
    SELECT rl.member_id, count(*) AS cnt
    FROM run_logs rl
    WHERE rl.date BETWEEN make_date(p_year, 1, 1) AND make_date(p_year, 12, 31)
    GROUP BY rl.member_id
  ) r ON r.member_id = m.id
  LEFT JOIN yearbook_reflections y ON y.member_id = m.id AND y.year = p_year
  ORDER BY r.cnt DESC, m.name ASC;
$$;

REVOKE ALL ON FUNCTION yearbook_progress(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION yearbook_progress(int) TO service_role;
