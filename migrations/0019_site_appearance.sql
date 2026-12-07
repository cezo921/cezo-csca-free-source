CREATE TABLE site_appearance (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  display_name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  accent TEXT NOT NULL CHECK (accent IN ('forest','ocean','violet')),
  logo TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1
);

INSERT INTO site_appearance (id,display_name,tagline,accent) VALUES (1,'CEZO','CSCA FREE','forest');
