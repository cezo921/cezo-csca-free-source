import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readdir, readFile, mkdir, stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker.mjs';
import { campusPhotos } from '../public/scholarships.mjs';

const campusPhotoOrigins = [...new Set(Object.values(campusPhotos).map(({ image }) => new URL(image).origin))].join(' ');

export function adapter(sqlite) {
  return {
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((statement) => statement.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      const bind = (...parameters) => {
        const execute = () => ({ meta: statement.run(...parameters) });
        return { first: async () => statement.get(...parameters) ?? null,
          all: async () => ({ results: statement.all(...parameters) }), run: async () => execute(), execute };
      };
      return { ...bind(), bind };
    },
  };
}

export async function applyMigrations(sqlite) {
  sqlite.exec('CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)');
  const folder = new URL('../migrations/', import.meta.url);
  const seen = sqlite.prepare('SELECT name FROM local_migrations WHERE name = ?');
  const record = sqlite.prepare('INSERT INTO local_migrations (name) VALUES (?)');
  for (const name of (await readdir(folder)).filter((file) => file.endsWith('.sql')).sort()) {
    if (seen.get(name)) continue;
    const sql = await readFile(new URL(name, folder), 'utf8');
    sqlite.exec('BEGIN');
    try {
      sqlite.exec(sql);
      record.run(name);
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  }
}

const assetTypes = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/favicon.svg': ['favicon.svg', 'image/svg+xml'],

  '/app.mjs': ['app.mjs', 'text/javascript'],
  '/account-entry.mjs': ['account-entry.mjs', 'text/javascript'],
  '/privacy-policy.mjs': ['privacy-policy.mjs', 'text/javascript'],
  '/privacy-ui.mjs': ['privacy-ui.mjs', 'text/javascript'],

  '/appearance.mjs': ['appearance.mjs', 'text/javascript'],
  '/i18n.mjs': ['i18n.mjs', 'text/javascript'],
  '/messages.mjs': ['messages.mjs', 'text/javascript'],
  '/catalog.mjs': ['catalog.mjs', 'text/javascript'],
  '/scholarships.mjs': ['scholarships.mjs', 'text/javascript'],
  '/library.mjs': ['library.mjs', 'text/javascript'],
  '/curriculum.mjs': ['curriculum.mjs', 'text/javascript'],
  '/curriculum-ui.mjs': ['curriculum-ui.mjs', 'text/javascript'],
  '/attempt-insights.mjs': ['attempt-insights.mjs', 'text/javascript'],
  '/learning-ui.mjs': ['learning-ui.mjs', 'text/javascript'],
  '/flashcards.mjs': ['flashcards.mjs', 'text/javascript'],
  '/feedback.mjs': ['feedback.mjs', 'text/javascript'],
  '/review-ui.mjs': ['review-ui.mjs', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
};

async function asset(request) {
  const entry = assetTypes[new URL(request.url).pathname];
  if (!entry || !['GET', 'HEAD'].includes(request.method)) return new Response('Not found', { status: 404 });
  const [filename, type] = entry;
  const path = new URL('../public/' + filename, import.meta.url);
  const { size } = await stat(path);
  return new Response(request.method === 'HEAD' ? null : Readable.toWeb(createReadStream(path)), { headers: {
    'Content-Type': type + '; charset=utf-8', 'Content-Length': size,
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
    'Content-Security-Policy': `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: ${campusPhotoOrigins}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`,
  } });
}

async function launch() {
  const location = new URL('../.local/', import.meta.url);
  await mkdir(location, { recursive: true });
  const sqlite = new DatabaseSync(fileURLToPath(new URL('cezo.sqlite', location)));
  await applyMigrations(sqlite);
  let adminToken = process.env.ADMIN_TOKEN;
  if (!adminToken) {
    try { adminToken = (await readFile(new URL('admin-key.txt',location),'utf8')).trim(); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const env = { DB: adapter(sqlite), ADMIN_TOKEN:adminToken, ASSETS: { fetch: asset }, CEZO_REQUIRE_ACCOUNT:'true', CEZO_PRIVACY_ENFORCE:'true',
    GOOGLE_CLIENT_ID:process.env.GOOGLE_CLIENT_ID,GOOGLE_CLIENT_SECRET:process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI:process.env.GOOGLE_REDIRECT_URI };
  const port = Number(process.env.PORT ?? 8787);
  const server = createServer(async (incoming, outgoing) => {
    try {
      const hasBody = !['HEAD', 'GET'].includes(incoming.method);
      const host = incoming.headers.host;
      if (host !== '127.0.0.1:'+port && host !== 'localhost:'+port) {
        outgoing.writeHead(400).end();
        return;
      }
      const requestUrl = new URL('http://'+host);
      const resource = incoming.url.split('?');
      requestUrl.pathname = resource.shift();
      requestUrl.search = resource.join('?');
      const request = new Request(requestUrl, {
        method: incoming.method, headers: incoming.headers,
        ...(hasBody && { body: Readable.toWeb(incoming), duplex: 'half' }),
      });
      const response = await worker.fetch(request, env);
      const headers = Object.fromEntries(response.headers);
      const cookies = response.headers.getSetCookie();
      if (cookies.length) headers['set-cookie'] = cookies;
      outgoing.writeHead(response.status, headers);
      if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
      else outgoing.end();
    } catch (error) {
      console.error(error);
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end();
    }
  });
  server.listen(port, '127.0.0.1', () => {
    console.log('CEZO CSCA FREE · http://127.0.0.1:' + port);
    const sync = () => worker.scheduled(null,env).catch(console.error);
    void sync();
    setInterval(sync,5*60_000).unref();
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await launch();
