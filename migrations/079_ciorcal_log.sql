-- Ciorcal cainte: what happened in each one, kept for the summary afterwards.
--
-- Two kinds of row. A 'groups' row is the whole set of groups at a moment in
-- a chat, written each time they change; who talked to whom, and for how
-- long, is read off the gaps between them. Every other kind is something
-- that went wrong for one person: a camera that would not start, a dropped
-- connection, a call that was lost.

CREATE TABLE ciorcal_log (
  id          bigserial PRIMARY KEY,
  session_id  uuid NOT NULL REFERENCES ciorcal_sessions(id) ON DELETE CASCADE,
  at          timestamptz NOT NULL DEFAULT now(),
  round       integer NOT NULL DEFAULT 0,
  kind        text NOT NULL,
  person_id   uuid REFERENCES ciorcal_people(id) ON DELETE CASCADE,
  data        jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX ciorcal_log_session ON ciorcal_log (session_id, at);

-- The summary is emailed once, when the evening is over.
ALTER TABLE ciorcal_sessions ADD COLUMN report_sent_at timestamptz;
