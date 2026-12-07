ALTER TABLE attempts ADD COLUMN track TEXT NOT NULL DEFAULT '';
ALTER TABLE attempts ADD COLUMN kind TEXT;
DROP INDEX one_open_attempt;
CREATE UNIQUE INDEX one_open_track ON attempts(owner, subject, mode, track) WHERE finished IS NULL;
CREATE INDEX attempts_completed ON attempts(owner, finished DESC) WHERE finished IS NOT NULL;

CREATE TABLE student_profiles (
  owner TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL
);
CREATE TABLE student_sessions (
  token_hash TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES student_profiles(owner),
  expires INTEGER NOT NULL
);
CREATE INDEX student_sessions_expiry ON student_sessions(expires);
CREATE TABLE bookmarks (
  owner TEXT NOT NULL,
  question_id TEXT NOT NULL REFERENCES questions(id),
  created INTEGER NOT NULL,
  PRIMARY KEY (owner, question_id)
);
CREATE TABLE card_reviews (
  owner TEXT NOT NULL,
  card_id TEXT NOT NULL,
  level INTEGER NOT NULL,
  due INTEGER NOT NULL,
  PRIMARY KEY (owner, card_id)
);
CREATE TABLE study_plans (
  owner TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  daily_target INTEGER NOT NULL,
  exam_date TEXT
);
CREATE TABLE question_reports (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  attempt_id TEXT NOT NULL REFERENCES attempts(id),
  question_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'resolved')),
  created INTEGER NOT NULL,
  UNIQUE (owner, attempt_id, question_id)
);
CREATE INDEX reports_queue ON question_reports(state, created);
CREATE TABLE editorial_log (
  id INTEGER PRIMARY KEY,
  item TEXT NOT NULL,
  action TEXT NOT NULL,
  version INTEGER NOT NULL,
  created INTEGER NOT NULL
);
CREATE TRIGGER questions_insert_log AFTER INSERT ON questions WHEN new.status = 'draft'
BEGIN
  INSERT INTO editorial_log (item, action, version, created) VALUES (new.id, 'draft', new.version, new.updated);
END;
CREATE TRIGGER questions_update_log AFTER UPDATE ON questions
BEGIN
  INSERT INTO editorial_log (item, action, version, created) VALUES (new.id, new.status, new.version, new.updated);
END;
CREATE TRIGGER reports_update_log AFTER UPDATE OF state ON question_reports WHEN old.state != new.state
BEGIN
  INSERT INTO editorial_log (item, action, version, created) VALUES (new.id, new.state, 1, unixepoch()*1000);
END;
