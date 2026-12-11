import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, openSync, closeSync, readFileSync, writeFileSync, appendFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const onlineOnly = process.argv.includes('--verify-online-only');
const verifyOnly = onlineOnly || process.argv.includes('--verify-only');
const resumeAfterCollection = process.argv.includes('--resume-after-collection');
const root = mkdtempSync(join(tmpdir(), 'esg-daily-'));
const logFile = join(root, 'run.log');
const lock = join(tmpdir(), 'esg-compass-daily-update.lock');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const log = message => { const line = `${new Date().toISOString()} ${message}`; console.log(line); appendFileSync(logFile, `${line}\n`); };
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const read = name => JSON.parse(readFileSync(`data/publication/${name}.json`, 'utf8'));

async function run(command, args, { attempts = 2, timeout = 30 * 60_000 } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    log(`START ${command} ${args.join(' ')} attempt=${attempt}`);
    try {
      await new Promise((resolve, reject) => {
        // Only fixed npm arguments below use cmd; no source content enters shell commands.
        const child = command === 'npm.cmd' && process.platform === 'win32'
          ? spawn('cmd.exe', ['/d', '/s', '/c', [command, ...args].join(' ')], { windowsHide: true })
          : spawn(command, args, { windowsHide: true });
        const timer = setTimeout(() => {
          try {
            if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F']);
            else child.kill('SIGTERM');
          } catch (error) { log(`timeout termination: ${error.message}`); }
        }, timeout);
        const progress = setInterval(() => log(`RUNNING ${command} ${args.join(' ')} pid=${child.pid}`), 30_000);
        for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { process.stdout.write(chunk); appendFileSync(logFile, chunk); });
        child.on('error', error => { clearTimeout(timer); clearInterval(progress); reject(error); });
        child.on('close', (code, signal) => { clearTimeout(timer); clearInterval(progress); code === 0 ? resolve() : reject(new Error(`exit=${code} signal=${signal}`)); });
      });
      log(`PASS ${command} ${args.join(' ')}`); return;
    } catch (error) {
      log(`FAIL ${error.message}`);
      if (attempt === attempts) throw error;
      await delay(5000);
    }
  }
}
const npm = (...args) => run('npm.cmd', args);

async function verifyOnline() {
  const expected = read('status');
  const contents = read('contents');
  const visibleMetrics = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '-e',
    'const {isFeedEligible}=require("./lib/feed-policy.ts"); const c=require("./data/publication/contents.json").filter(isFeedEligible); console.log(JSON.stringify({visible:c.length,curated:c.filter(x=>x.recommended).length}));'
  ], { encoding: 'utf8' }));
  const daily = read('daily');
  const base = 'https://esg-compass-ai.vercel.app';
  const zones = JSON.parse(readFileSync('data/zones.json', 'utf8')).zones;
  const knowledgePaths = ['/zones', '/api/v1/public/zones', ...zones.map(zone => `/zones/${encodeURIComponent(zone.id)}`)];
  for (let attempt = 1; attempt <= 12; attempt++) {
    try {
      const results = await Promise.all(['/', '/daily', '/api/v1/public/status', '/api/v1/public/daily'].map(async path => {
        const response = await fetch(`${base}${path}?verify=${Date.now()}`, { signal: AbortSignal.timeout(30_000) });
        if (!response.ok) throw new Error(`${path} HTTP ${response.status}`);
        return response.text();
      }));
      if (results.slice(0, 2).some(html => /Application error|Internal Server Error/.test(html))) throw new Error('page error');
      const status = JSON.parse(results[2]).status;
      const liveDaily = JSON.parse(results[3]).daily;
      if (status.generatedAt !== expected.finishedAt || status.totalPublished !== contents.length
        || status.totalVisible !== visibleMetrics.visible || status.curated !== visibleMetrics.curated || liveDaily.date !== daily.date
        || liveDaily.generatedAt !== daily.generatedAt) throw new Error('deployment still serves another publication');
      for (const path of knowledgePaths) {
        const response = await fetch(`${base}${path}?verify=${Date.now()}`, { signal: AbortSignal.timeout(30_000) });
        const body = await response.text();
        if (!response.ok || /Application error|Internal Server Error/.test(body)) throw new Error(`knowledge ${path} HTTP ${response.status}`);
        if (path === '/api/v1/public/zones' && !Array.isArray(JSON.parse(body).zones)) throw new Error('invalid zones API');
      }
      log(`KNOWLEDGE ONLINE CHECKED zones=${zones.length}; availability only, not proof of newly reviewed references`);
      log(`ONLINE CONFIRMED ${JSON.stringify(status)}`); return;
    } catch (error) {
      log(`ONLINE WAIT attempt=${attempt}: ${error.message}`);
      if (attempt === 12) throw new Error('线上站点未确认同步');
      await delay(30_000);
    }
  }
}

let locked = false;
let knowledgeScanError = null;
try {
  try { closeSync(openSync(lock, 'wx')); locked = true; writeFileSync(lock, String(process.pid)); }
  catch { throw new Error(`Another run or stale lock exists: ${lock}; inspect owning PID before removing`); }
  log(`LOG ${logFile}`);
  if (git('branch', '--show-current') !== 'v2') throw new Error('Expected branch v2');
  log(git('status', '--short'));
  if (!verifyOnly) {
    if (git('diff', '--cached', '--name-only')) throw new Error('Existing staged changes require review');
    cpSync('data/publication', join(root, 'publication-before'), { recursive: true });
    await run('git', ['fetch', 'origin']);
    git('merge-base', '--is-ancestor', 'origin/v2', 'HEAD');
    git('merge-base', '--is-ancestor', 'origin/main', 'HEAD');
    for (const task of (resumeAfterCollection ? ['daily:rebuild'] : ['trace:upstream', 'pipeline', 'backfill:zh', 'fix:summaries', 'daily:rebuild'])) {
      await npm('run', task, ...(task === 'pipeline' ? ['--', '--mode=llm'] : []));
    }
    try { await npm('run', 'knowledge:updates'); }
    catch (error) { knowledgeScanError = error; log(`KNOWLEDGE SCAN FAILED ${error.message}; continue news publication, whole-site run remains incomplete`); }
    try { await npm('run', 'knowledge:activity-documents'); }
    catch (error) { knowledgeScanError = error; log(`ACTIVITY DOCUMENT CHECK FAILED ${error.message}; retain fail-closed checks and continue news publication`); }
  }
  try { await run('npm.cmd', ['exec', '--', 'tsx', 'scripts/publication-qa.ts'], { attempts: 1 }); }
  catch (error) {
    if (verifyOnly) throw error;
    // Repair once, then fail closed: never lower the publication gate.
    await npm('run', 'backfill:zh'); await npm('run', 'fix:summaries'); await npm('run', 'daily:rebuild');
    await run('npm.cmd', ['exec', '--', 'tsx', 'scripts/publication-qa.ts'], { attempts: 1 });
  }
  if (!onlineOnly) { await npm('test'); await npm('run', 'build'); }
  if (!verifyOnly) {
    if (git('diff', '--cached', '--name-only')) throw new Error('Staging changed during run');
    const activityChecksPath = 'data/knowledge-monitor/activity-document-checks.json';
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
    for (const [path, message] of [
      ['data/publication', `content: refresh publication data ${today}`],
      [activityChecksPath, `knowledge: refresh activity document checks ${today}`],
    ]) {
      if (!git('status', '--porcelain', '--', path)) continue;
      if (git('diff', '--cached', '--name-only')) throw new Error('Staging changed before scoped commit');
      git('add', '--', path);
      if (git('diff', '--cached', '--name-only').split('\n').some(file => path === 'data/publication' ? !file.startsWith('data/publication/') : file !== path)) throw new Error('Unexpected staged path');
      git('diff', '--cached', '--check');
      git('commit', '-m', message);
    }
    // Also finishes a prior partial push without creating another commit.
    await run('git', ['push', 'origin', 'v2']); await run('git', ['push', 'origin', 'v2:main']);
  }
  await verifyOnline();
  if (knowledgeScanError) throw new Error('新闻发布已完成，但知识扫描失败：全站更新未完成');
  log(`SUCCESS commit=${git('rev-parse', 'HEAD')}`);
} catch (error) { log(`STOP ${error.message}; diagnostics=${root}`); process.exitCode = 1; }
finally { if (locked) unlinkSync(lock); }
