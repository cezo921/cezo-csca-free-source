ALTER TABLE attempts ADD COLUMN marked TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(marked));
