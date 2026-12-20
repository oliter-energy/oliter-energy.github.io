#!/usr/bin/env node
/**
 * Publish oliter-site to GitHub Pages through the GitHub REST API (api.github.com).
 *
 * Why not `git push`? The site holds binary assets (images / PDFs) and the build environment may
 * only reach api.github.com (not github.com's git endpoint). The Git Data API uploads every file
 * as a base64 blob — binary-safe — then commits a tree and moves the branch ref.
 *
 *   main      <- tracked source files (git ls-files, secrets excluded by .gitignore)
 *   gh-pages  <- dist/ build output (run `npm run build` first; must contain .nojekyll)
 *
 * Usage:
 *   GH_TOKEN=ghp_xxx npm run publish:gh
 *   GH_TOKEN=ghp_xxx npm run publish:gh -- --main-only     # source only
 *   GH_TOKEN=ghp_xxx npm run publish:gh -- --pages-only    # build output only
 *   GH_TOKEN=ghp_xxx npm run publish:gh -- --token-file=.gh-token
 *
 * Token: classic PAT with `repo` scope (Settings > Developer settings > Personal access tokens).
 * The repository must already exist on GitHub (empty is fine — the script seeds the first commit).
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, relative, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.github.com';
// Owner/repo default to the <owner>.github.io site origin configured in astro.config.mjs.
function defaultTarget() {
  try {
    const cfg = readFileSync(resolve(ROOT, 'astro.config.mjs'), 'utf8');
    const m = cfg.match(/site:\s*['"]https?:\/\/([^/'"]+)['"]/);
    const host = m ? m[1].toLowerCase() : '';
    if (host.endsWith('.github.io')) return { owner: host.split('.')[0], repo: host };
  } catch {}
  return { owner: '', repo: '' };
}
const fallback = defaultTarget();
const OWNER = process.env.GH_OWNER || fallback.owner;
const REPO = process.env.GH_REPO || fallback.repo;
if (!OWNER || !REPO) {
  console.error('Missing repository target. Set GH_OWNER and GH_REPO, or configure a *.github.io site in astro.config.mjs.');
  process.exit(2);
}

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (name) => {
  const p = argv.find((a) => a.startsWith(name + '='));
  return p ? p.slice(name.length + 1) : '';
};
const mainOnly = has('--main-only');
const pagesOnly = has('--pages-only');
const noPagesConfig = has('--no-pages-config');
if (mainOnly && pagesOnly) { console.error('use either --main-only or --pages-only'); process.exit(2); }

const tokenFile = opt('--token-file') || '.gh-token';
const TOKEN = (process.env.GH_TOKEN || (existsSync(resolve(ROOT, tokenFile)) ? readFileSync(resolve(ROOT, tokenFile), 'utf8') : '')).trim();
if (!TOKEN) {
  console.error('Missing GitHub token. Set GH_TOKEN=ghp_xxx or pass --token-file=<path>.');
  process.exit(2);
}

// Commit identity for every commit created by this script. GitHub falls back to the token
// owner's personal account + primary email when `author` is omitted, which would expose the
// maintainer's private account on the public repository. Always send an explicit neutral identity.
const COMMIT_IDENTITY = {
  name: process.env.GH_COMMIT_NAME || 'OLITER ENERGY',
  email: process.env.GH_COMMIT_EMAIL || `${OWNER.toLowerCase()}@users.noreply.github.com`,
};

// Content leak guard: refuse to publish credentials or local machine paths.
const LEAK_PATTERNS = [
  { re: /ghp_[A-Za-z0-9]{20,}/, what: 'GitHub classic token' },
  { re: /github_pat_[A-Za-z0-9_]{20,}/, what: 'GitHub fine-grained token' },
  { re: /[?&]key=[A-Za-z0-9-]{16,}/i, what: 'API/webhook key in a URL' },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, what: 'private key block' },
  { re: /[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s'"]+/i, what: 'local Windows user path' },
  { re: /\/Users\/[^/\s'"]+\/(?:Desktop|Documents|Downloads)/, what: 'local macOS user path' },
];
const TEXT_EXT = /\.(mjs|cjs|js|jsx|ts|tsx|json|md|txt|ya?ml|toml|html|css|svg|xml|astro|example)$/i;
const SKIP_LEAK_SCAN = /(^|\/)(package-lock\.json|\.env\.example)$/;
function assertNoLeaks(files, label) {
  const hits = [];
  for (const f of files) {
    if (!TEXT_EXT.test(f.path) || SKIP_LEAK_SCAN.test(f.path)) continue;
    const text = readFileSync(f.abs, 'utf8');
    for (const { re, what } of LEAK_PATTERNS) {
      const m = text.match(re);
      if (m) hits.push(`${f.path}: ${what} -> ${m[0].slice(0, 70)}`);
    }
  }
  if (hits.length) {
    console.error(`FAILED: leak guard blocked ${label}; remove the following before publishing:`);
    for (const h of hits) console.error('  - ' + h);
    process.exit(1);
  }
  console.log(`leak guard passed for ${label} (${files.length} files scanned)`);
}

async function api(method, path, body, attempt = 0) {
  const MAX = 6;
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'oliter-publish-gh',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if (attempt >= MAX) throw e;
    const wait = 1500 * (attempt + 1);
    console.log(`  network error on ${method} ${path} (${e.cause?.code || e.message}), retry in ${wait}ms…`);
    await new Promise((r) => setTimeout(r, wait));
    return api(method, path, body, attempt + 1);
  }
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  const retryable = res.status === 429 || (res.status === 403 && /rate limit|abuse/i.test(text)) || res.status >= 500;
  if (retryable && attempt < MAX) {
    const ra = Number(res.headers.get('retry-after') || 0);
    const wait = ra ? Math.min(ra, 60) * 1000 : 8000 * (attempt + 1);
    console.log(`  ${res.status} on ${method} ${path}, waiting ${wait}ms (try ${attempt + 1})…`);
    await new Promise((r) => setTimeout(r, wait));
    return api(method, path, body, attempt + 1);
  }
  return { status: res.status, body: json };
}

function fail(msg, res) {
  console.error(`FAILED: ${msg}${res ? ' -> ' + res.status + ' ' + JSON.stringify(res.body).slice(0, 300) : ''}`);
  process.exit(1);
}

// 0) identity + repo (create if missing) + seed first commit on empty repos
const me = await api('GET', '/user');
if (me.status !== 200) fail('token check (GH_TOKEN invalid or expired?)', me);
if (me.body.login.toLowerCase() !== OWNER.toLowerCase()) {
  console.warn(`warning: token belongs to ${me.body.login}, expected ${OWNER}`);
}
console.log(`authenticated as ${me.body.login}; target ${OWNER}/${REPO}`);

let repo = await api('GET', `/repos/${OWNER}/${REPO}`);
if (repo.status === 404) {
  const createPath = OWNER.toLowerCase() === me.body.login.toLowerCase() ? '/user/repos' : `/orgs/${OWNER}/repos`;
  repo = await api('POST', createPath, {
    name: REPO,
    description: 'OLITER ENERGY official website — Astro static site (English)',
    homepage: `https://${OWNER.toLowerCase()}.github.io/`,
    private: false,
    has_issues: false,
    has_projects: false,
    has_wiki: false,
    auto_init: false,
  });
  if (![201, 422].includes(repo.status)) fail('create repo', repo);
  console.log('created repository', repo.body.full_name);
} else if (repo.status !== 200) {
  fail('resolve repo', repo);
}

const probe = await api('GET', `/repos/${OWNER}/${REPO}/commits?per_page=1`);
const isEmpty = probe.status !== 200 || (Array.isArray(probe.body) && probe.body.length === 0);
if (isEmpty) {
  const seed = await api('PUT', `/repos/${OWNER}/${REPO}/contents/README.md`, {
    message: 'chore: initialize repository',
    content: Buffer.from('# OLITER official site\n\nInitializing repository…\n', 'utf8').toString('base64'),
    author: COMMIT_IDENTITY,
    committer: COMMIT_IDENTITY,
  });
  if (![200, 201].includes(seed.status)) fail('seed initial commit', seed);
  console.log('seeded initial commit', String(seed.body?.commit?.sha || '').slice(0, 10));
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx], idx); }
  }));
  return out;
}

async function publishBranch(branch, files, message, onProgress) {
  let done = 0;
  const entries = await mapLimit(files, 2, async (f) => {
    const content = readFileSync(f.abs);
    const b = await api('POST', `/repos/${OWNER}/${REPO}/git/blobs`, { content: content.toString('base64'), encoding: 'base64' });
    if (b.status !== 201) fail(`blob ${f.path}`, b);
    done++;
    if (onProgress && (done % 25 === 0 || done === files.length)) onProgress(done, files.length);
    return { path: f.path, mode: f.mode || '100644', type: 'blob', sha: b.body.sha };
  });
  const tree = await api('POST', `/repos/${OWNER}/${REPO}/git/trees`, { tree: entries });
  if (tree.status !== 201) fail(`tree for ${branch}`, tree);
  const ref = await api('GET', `/repos/${OWNER}/${REPO}/git/ref/heads/${branch}`);
  const parents = ref.status === 200 ? [ref.body.object.sha] : [];
  const commit = await api('POST', `/repos/${OWNER}/${REPO}/git/commits`, {
    message,
    tree: tree.body.sha,
    parents,
    author: COMMIT_IDENTITY,
    committer: COMMIT_IDENTITY,
  });
  if (commit.status !== 201) fail(`commit for ${branch}`, commit);
  const refRes = parents.length
    ? await api('PATCH', `/repos/${OWNER}/${REPO}/git/refs/heads/${branch}`, { sha: commit.body.sha, force: true })
    : await api('POST', `/repos/${OWNER}/${REPO}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.body.sha });
  if (![200, 201, 422].includes(refRes.status)) fail(`update ref ${branch}`, refRes);
  console.log(`branch ${branch}: ${files.length} files, tree ${tree.body.sha.slice(0, 10)}, commit ${commit.body.sha.slice(0, 10)} (parent: ${parents.length ? parents[0].slice(0, 10) : 'none'})`);
  return commit.body.sha;
}

// 1) main <- tracked source files from the git index
if (!pagesOnly) {
  const ls = execFileSync('git', ['ls-files', '-s'], { cwd: ROOT, encoding: 'utf8' });
  const tracked = [];
  for (const line of ls.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = line.match(/^(\d+) ([0-9a-f]+) (\d)\t(.+)$/);
    if (!m) continue;
    const [, mode, , stage, p] = m;
    if (stage !== '0') continue;
    if (/(^|\/)(\.env|\.vercel-token|\.gh-token)$|^\.vercel\//.test(p)) fail(`refusing to publish secret-like file: ${p}`);
    tracked.push({ path: p, abs: join(ROOT, p), mode: mode === '100755' ? '100755' : '100644' });
  }
  console.log(`tracked files for main: ${tracked.length}`);
  assertNoLeaks(tracked, 'main');
  // Keep the public commit log generic: never reuse local commit messages (they may describe internal work).
  const mainMsg = process.env.GH_COMMIT_MESSAGE || 'chore: publish site source';
  await publishBranch('main', tracked, mainMsg, (d, t) => console.log(`  main blobs ${d}/${t}`));
}

// 2) gh-pages <- dist/ build output, then point GitHub Pages at it
if (!mainOnly) {
  const distDir = join(ROOT, 'dist');
  if (!existsSync(distDir)) fail('dist/ not found — run `npm run build` first');
  const distFiles = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else distFiles.push({ path: relative(distDir, p).split('\\').join('/'), abs: p, mode: statSync(p).mode & 0o111 ? '100755' : '100644' });
    }
  })(distDir);
  if (!distFiles.find((f) => f.path === '.nojekyll')) fail('dist/.nojekyll missing — keep public/.nojekyll so GitHub Pages serves _astro assets');
  console.log(`dist files for gh-pages: ${distFiles.length}`);
  assertNoLeaks(distFiles, 'gh-pages');
  await publishBranch('gh-pages', distFiles, 'chore: publish GitHub Pages build (dist)', (d, t) => console.log(`  gh-pages blobs ${d}/${t}`));

  if (!noPagesConfig) {
    let pages = await api('POST', `/repos/${OWNER}/${REPO}/pages`, { source: { branch: 'gh-pages', path: '/' } });
    if ([409, 422].includes(pages.status)) {
      pages = await api('PUT', `/repos/${OWNER}/${REPO}/pages`, { source: { branch: 'gh-pages', path: '/' } });
      console.log('pages config updated ->', pages.status);
    } else if (pages.status === 201) {
      console.log('pages enabled ->', pages.body?.html_url || '');
    } else {
      fail('configure pages', pages);
    }
    const info = await api('GET', `/repos/${OWNER}/${REPO}/pages`);
    if (info.status === 200) console.log('pages:', info.body.html_url, '| source:', info.body.source?.branch, '| status:', info.body.status);
  }
}

console.log('DONE — https://' + OWNER.toLowerCase() + '.github.io/');
