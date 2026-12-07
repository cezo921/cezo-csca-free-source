CREATE UNIQUE INDEX questions_unique_prompt ON questions(subject, lower(trim(json_extract(content, '$.prompt'))));
CREATE TABLE question_inventory (
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  count INTEGER NOT NULL,
  zh INTEGER NOT NULL,
  PRIMARY KEY (subject, topic)
);
INSERT INTO question_inventory (subject,topic,count,zh)
SELECT subject,json_extract(content,'$.topic'),count(*),
  sum(json_type(content,'$.zh') IS 'text')
FROM questions WHERE status='published' GROUP BY subject,json_extract(content,'$.topic');

CREATE TRIGGER inventory_insert AFTER INSERT ON questions WHEN new.status='published'
BEGIN
  INSERT INTO question_inventory (subject,topic,count,zh)
  VALUES (new.subject,json_extract(new.content,'$.topic'),1,json_type(new.content,'$.zh') IS 'text')
  ON CONFLICT(subject,topic) DO UPDATE SET count=count+1,zh=zh+excluded.zh;
END;
CREATE TRIGGER inventory_update AFTER UPDATE ON questions
BEGIN
  UPDATE question_inventory SET count=count-1,zh=zh-(json_type(old.content,'$.zh') IS 'text')
  WHERE old.status='published' AND subject=old.subject AND topic=json_extract(old.content,'$.topic');
  INSERT INTO question_inventory (subject,topic,count,zh)
  SELECT new.subject,json_extract(new.content,'$.topic'),1,json_type(new.content,'$.zh') IS 'text'
  WHERE new.status='published'
  ON CONFLICT(subject,topic) DO UPDATE SET count=count+1,zh=zh+excluded.zh;
  DELETE FROM question_inventory WHERE count=0 AND subject=old.subject AND topic=json_extract(old.content,'$.topic');
END;
