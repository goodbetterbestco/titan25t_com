import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const repo = 'goodbetterbestco/titan25t_com';
const [, , , url] = process.argv;
const target = url?.replace(/\.git$/, '');
if (![`https://github.com/${repo}`, `git@github.com:${repo}`].includes(target)) process.exit(0);

const updates = readFileSync(0, 'utf8').trim().split('\n');
const deployBranch = /^refs\/heads\/titan25t_com_(development|staging|production)$/;
if (!updates.some(line => {
  const [, sha, ref] = line.split(' ');
  return deployBranch.test(ref) && !/^0+$/.test(sha);
})) process.exit(0);

const readEnv = path => existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
const env = {
  ...process.env,
  ...readEnv(join(homedir(), 'Projects', '_DevOps', '.env.local')),
  ...readEnv('.env.local'),
};
const names = ['CF_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'];
// The staging-only Access credential may be held exclusively in GitHub on other machines.
if (env.CF_ACCESS_CLIENT_ID || env.CF_ACCESS_CLIENT_SECRET) {
  names.push('CF_ACCESS_CLIENT_ID', 'CF_ACCESS_CLIENT_SECRET');
}
const missing = names.filter(name => !env[name]);
if (missing.length) throw new Error('Missing deployment credentials ' + missing.join(', '));
for (const name of names) {
  execFileSync('gh', ['secret', 'set', name, '--repo', repo], {
    input: env[name], stdio: ['pipe', 'ignore', 'inherit'],
  });
}
console.log('Synced Titan GitHub Actions secrets — ' + names.join(', '));
