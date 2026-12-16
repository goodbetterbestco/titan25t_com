import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const target = process.argv[2];
assert(['staging', 'production'].includes(target), 'Choose staging or production');
const staging = target === 'staging';
const origin = staging ? 'https://staging.titan25t.com' : 'https://titan25t.com';
const headers = {};
const get = path => fetch(origin + path, {
  redirect: 'manual', headers, signal: AbortSignal.timeout(15000),
});

if (staging) {
  const anonymous = await get('/');
  assert.equal(anonymous.status, 302, 'Staging must require Cloudflare Access');
  const login = new URL(anonymous.headers.get('location'));
  assert.equal(login.origin, 'https://goodbetterbestco.cloudflareaccess.com');
  assert(login.pathname.startsWith('/cdn-cgi/access/login/staging.titan25t.com'));
  const { CF_ACCESS_CLIENT_ID: id, CF_ACCESS_CLIENT_SECRET: secret } = process.env;
  assert(id && secret, 'Missing Titan staging service credentials');
  headers['CF-Access-Client-Id'] = id;
  headers['CF-Access-Client-Secret'] = secret;
}

const page = await get('/');
assert.equal(page.status, 200, 'Planner unavailable');
assert.match(page.headers.get('content-type') || '', /^text\/html/);
assert.equal(page.headers.get('x-frame-options'), 'DENY');
const html = Buffer.from(await page.arrayBuffer());
assert(html.equals(readFileSync('Titan25T_Part_Review.html')), 'Published HTML differs from this commit');
const guide = await get('/Fusion_Sheet_Metal.pdf');
assert.equal(guide.status, 200, 'Modeling PDF unavailable');
assert.match(guide.headers.get('content-type') || '', /^application\/pdf/);
assert(Buffer.from(await guide.arrayBuffer()).equals(readFileSync('Fusion_Sheet_Metal.pdf')), 'Modeling guide differs from this commit');
assert.equal((await get('/documents/BOX-01_draft.json')).status, 404, 'Unexpected project document response');
console.log(origin, 'verified planner, access and document isolation');
