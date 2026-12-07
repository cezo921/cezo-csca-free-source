CREATE TABLE student_google_accounts (
  subject TEXT PRIMARY KEY,
  owner TEXT NOT NULL UNIQUE REFERENCES student_profiles(owner),
  email TEXT NOT NULL
);

ALTER TABLE student_sessions ADD COLUMN auth_method TEXT NOT NULL DEFAULT 'recovery'
  CHECK (auth_method IN ('recovery','google'));
