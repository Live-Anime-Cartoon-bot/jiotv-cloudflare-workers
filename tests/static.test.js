import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const root = new URL('../', import.meta.url);
test('D1 migration defines required persistent security tables', () => {
  const sql = read('../migrations/0001_initial.sql');
  for (const name of ['admin_credentials','verification_tokens','issued_token_hashes','browser_sessions','access_records','shortlink_settings','admin_sessions','rate_limits']) assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${name}`));
});
test('verification implementation binds, hashes and consumes tokens once', () => {
  const code = read('../src/verification/index.js');
  assert.match(code, /randomToken\(\)/);
  assert.match(code, /sha256\(token\)/);
  assert.match(code, /browser_hash=\?/);
  assert.match(code, /consumed_at IS NULL/);
  assert.match(code, /t\+3600/);
});
test('Worker has a scheduled cleanup handler and explicit PHP route mappings', () => {
  const code = read('../src/index.js');
  assert.match(code, /async scheduled\(/);
  assert.match(code, /\/verify\/create\.php/);
  assert.match(code, /\/app\/live\.php/);
  assert.match(code, /\/app\/catchup\/cpapi\.php/);
});
test('sensitive source data is not deployed as static assets', () => {
  for (const p of ['public/assets/data/admin-security/secret.key','public/assets/data/admin-security/admin-password.hash','public/assets/data/admin-security/shortlink.json']) assert.equal(fs.existsSync(new URL(`../${p}`, import.meta.url)), false);
});
