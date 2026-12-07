ALTER TABLE student_profiles ADD COLUMN role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member','admin'));
ALTER TABLE student_sessions ADD COLUMN password_session INTEGER NOT NULL DEFAULT 0 CHECK (password_session IN (0,1));

CREATE TABLE member_credentials (
  username TEXT PRIMARY KEY,
  owner TEXT NOT NULL UNIQUE REFERENCES student_profiles(owner),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL
);

CREATE TABLE member_auth_limits (
  bucket TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  uses INTEGER NOT NULL
);
CREATE INDEX member_auth_limits_expiry ON member_auth_limits(expires);
