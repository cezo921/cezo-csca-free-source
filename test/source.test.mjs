import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readdir, readFile, stat } from 'node:fs/promises';
import { adapter, applyMigrations } from '../tools/local.mjs';
import worker from '../src/worker.mjs';

test('browser entry points can resolve every relative module',async ()=>{
  const dir = new URL('../public/',import.meta.url);
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.mjs')) continue;
    const text = await readFile(new URL(name,dir),'utf8');
    for (const [,path] of text.matchAll(/from ['"](\.\/.+?\.mjs)['"]/g)) {
      assert.ok((await stat(new URL(path,dir))).isFile(),name+' imports '+path);
    }
  }
});

test('source-only distribution creates empty data tables and the API starts',async ()=>{
  const db = new DatabaseSync(':memory:');
  try {
    await applyMigrations(db);
    for (const table of ['questions','attempts','student_profiles','privacy_events','official_updates']) {
      const row = db.prepare('SELECT count(*) AS size FROM '+table).get();
      assert.equal(row.size,0,table);
    }
    const url = 'https://example.test/api/catalog';
    const response = await worker.fetch(new Request(url),{DB:adapter(db)});
    assert.equal(response.status,200);
    assert.deepEqual((await response.json()).counts,{});
  } finally { db.close(); }
});
