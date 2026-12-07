CREATE TABLE privacy_events (
  id INTEGER PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES student_profiles(owner),
  version TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('account','learning')),
  action TEXT NOT NULL CHECK (action IN ('accepted','withdrawn')),
  source TEXT NOT NULL CHECK (source IN ('password','google','settings')),
  locale TEXT NOT NULL CHECK (locale IN ('vi','en','zh-Hans')),
  created INTEGER NOT NULL
);
CREATE INDEX privacy_events_owner_purpose ON privacy_events(owner,purpose,id DESC);

CREATE TABLE privacy_requests (
  id TEXT PRIMARY KEY,
  owner TEXT REFERENCES student_profiles(owner),
  kind TEXT NOT NULL CHECK (kind IN ('access','correction','deletion','withdrawal','restriction','objection','protection')),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','acknowledged','closed')),
  created INTEGER NOT NULL,
  acknowledged INTEGER,
  closed INTEGER,
  erasure_marker TEXT
);
CREATE INDEX privacy_requests_queue ON privacy_requests(status,created);
CREATE INDEX privacy_requests_owner ON privacy_requests(owner,created DESC);
CREATE UNIQUE INDEX privacy_requests_pending ON privacy_requests(owner,kind) WHERE status <> 'closed';

CREATE TABLE privacy_replies (
  id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES privacy_requests(id),
  actor TEXT REFERENCES student_profiles(owner) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('acknowledged','closed')),
  message TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX privacy_replies_request ON privacy_replies(request_id,id DESC);
