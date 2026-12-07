CREATE TABLE questions (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  content TEXT NOT NULL CHECK (json_valid(content)),
  updated INTEGER NOT NULL
);
CREATE INDEX questions_catalog ON questions(status, subject);
CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  subject TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('practice', 'timed')),
  created INTEGER NOT NULL,
  deadline INTEGER,
  finished INTEGER,
  score INTEGER,
  total INTEGER NOT NULL,
  items TEXT NOT NULL CHECK (json_valid(items)),
  answers TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(answers)),
  UNIQUE(owner, id)
);
CREATE INDEX attempts_history ON attempts(owner, created DESC);
CREATE UNIQUE INDEX one_open_attempt ON attempts(owner, subject, mode) WHERE finished IS NULL;
