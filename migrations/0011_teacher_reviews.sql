ALTER TABLE questions ADD COLUMN content_revision INTEGER NOT NULL DEFAULT 1;

CREATE TABLE reviewers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  revoked INTEGER
);
CREATE TABLE teacher_reviews (
  question_id TEXT NOT NULL REFERENCES questions(id),
  content_revision INTEGER NOT NULL,
  reviewer_id TEXT NOT NULL REFERENCES reviewers(id),
  verdict TEXT NOT NULL CHECK(verdict IN ('approve','revise')),
  note TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(question_id,content_revision,reviewer_id)
);
CREATE INDEX teacher_reviews_recent ON teacher_reviews(created DESC);
CREATE INDEX reviewer_catalog ON questions(subject,id,status);
