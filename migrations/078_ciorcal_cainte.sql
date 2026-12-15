BEGIN;

/* Ciorcal cainte: a conversation circle that runs itself.
   ------------------------------------------------------------------
   The teacher sets a time, two videos and the questions. At that time
   everybody who has come in watches the first video together, is put into
   pairs for a number of timed chats (a three where the count is odd), watches
   a closing video and answers a short survey. Nobody has to be there to run
   it: the whole evening follows from starts_at and the lengths kept here. */
CREATE TABLE IF NOT EXISTS ciorcal_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Ciorcal Cainte',
  -- When the first video starts. The waiting room is open before it.
  starts_at timestamptz NOT NULL,
  -- { src, seconds, name }: a file uploaded here or a link, and how long it runs.
  intro jsonb NOT NULL DEFAULT '{}'::jsonb,
  outro jsonb NOT NULL DEFAULT '{}'::jsonb,
  rounds integer NOT NULL DEFAULT 3 CHECK (rounds BETWEEN 1 AND 12),
  round_seconds integer NOT NULL DEFAULT 480 CHECK (round_seconds BETWEEN 30 AND 3600),
  -- The countdown once a chat's time is up, before people are moved on.
  wrap_seconds integer NOT NULL DEFAULT 30 CHECK (wrap_seconds BETWEEN 0 AND 300),
  -- One list per chat: [[{ q, lines: [...] }, ...], ...]
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  /* Who is talking to whom right now, and who has already met, written down
     as it changes so a restart in the middle of an evening loses nobody's
     partner. */
  live jsonb,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ciorcal_sessions_when ON ciorcal_sessions(starts_at);

/* Somebody who came in through the link: a name, an email, and the private
   token their page carries from then on. No portal account is needed. */
CREATE TABLE IF NOT EXISTS ciorcal_people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES ciorcal_sessions(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  token text NOT NULL UNIQUE,
  student_id uuid REFERENCES users(id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  chats integer NOT NULL DEFAULT 0,
  survey jsonb,
  survey_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS ciorcal_people_once ON ciorcal_people(session_id, lower(email));

COMMIT;
