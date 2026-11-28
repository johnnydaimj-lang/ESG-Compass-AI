import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

if (process.argv.slice(2).some((arg) => arg !== '--online' && !/^--release=v\d+\.\d+\.\d+$/.test(arg))) throw new Error('Supported: --online --release=vX.Y.Z');
const releaseArg = process.argv.slice(2).find((arg) => arg.startsWith('--release='))?.slice('--release='.length);
let runtime;
try {
  const code = 'import sys,importlib.util,json; print(json.dumps({"pythonVersion":list(sys.version_info[:3]),"climadaInstalled":importlib.util.find_spec("climada") is not None}))';
  runtime = { available: true, ...JSON.parse(execFileSync(process.platform === 'win32' ? 'py' : 'python3', ['-c', code], { encoding: 'utf8', windowsHide: true, timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'] })) };
} catch { runtime = { available: false, reason: 'No usable Python launcher/runtime found by this check; no package installation attempted.' }; }
const report = { checkedAt: new Date().toISOString(), mode: 'readiness_only', runtime, engineExecuted: false, impactResults: null,
  sourceReview: null, officialRequests: 0, missing: ['Usable isolated Python/CLIMADA environment', 'Downloaded and hash-verified hazard input', 'Dataset-specific redistribution/use license review', 'Validated exposure and impact-function pairing', 'Frequency semantics and independent calculation check'] };
if (process.argv.includes('--online')) {
  const get = async (url) => {
    report.officialRequests++;
    const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'ESG-Compass-climate-readiness' } });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.text();
  };
  try {
    const release = releaseArg ? { tag_name: releaseArg, html_url: `https://github.com/CLIMADA-project/climada_python/releases/tag/${releaseArg}`, published_at: null }
      : JSON.parse(await get('https://api.github.com/repos/CLIMADA-project/climada_python/releases/latest'));
    if (!/^v\d+\.\d+\.\d+$/.test(release.tag_name)) throw new Error('Unexpected release version');
    const tag = release.tag_name;
    report.officialRequests++;
    const refs = execFileSync('git', ['ls-remote', 'https://github.com/CLIMADA-project/climada_python.git', `refs/tags/${tag}`, `refs/tags/${tag}^{}`],
      { encoding: 'utf8', timeout: 30000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim().split('\n');
    const commit = (refs.find((line) => line.trim().endsWith('^{}')) || refs[0]).split(/\s+/)[0];
    if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error('Cannot pin release commit');
    const files = {};
    for (const path of ['pyproject.toml', 'climada/util/constants.py', 'climada/entity/impact_funcs/trop_cyclone.py']) {
      const url = `https://raw.githubusercontent.com/CLIMADA-project/climada_python/${commit}/${path}`;
      const body = await get(url);
      files[path] = { url, hash: createHash('sha256').update(body).digest('hex'), body };
    }
    const pythonRequirement = files['pyproject.toml'].body.match(/requires-python\s*=\s*"([^"]+)"/)?.[1] || null;
    if (!pythonRequirement || !files['climada/entity/impact_funcs/trop_cyclone.py'].body.includes('from_emanuel_usa')) throw new Error('Required metadata/function not found');
    if (runtime.available) {
      const current = runtime.pythonVersion[0] * 100 + runtime.pythonVersion[1];
      const matches = pythonRequirement.split(',').map((part) => part.trim().match(/^(>=|<=|>|<|==)(\d+)\.(\d+)$/));
      runtime.compatibleWithRelease = matches.every(Boolean) ? matches.every((match) => {
        const expected = Number(match[2]) * 100 + Number(match[3]);
        return match[1] === '>=' ? current >= expected : match[1] === '<=' ? current <= expected : match[1] === '>' ? current > expected : match[1] === '<' ? current < expected : current === expected;
      }) : null;
    }
    report.sourceReview = { release: tag, commit, publishedAt: release.published_at, releaseUrl: release.html_url,
      pythonRequirement, codeLicense: 'GPL-3.0 (engine code; not a blanket data license)',
      files: Object.fromEntries(Object.entries(files).map(([key, value]) => [key, { url: value.url, sha256: value.hash }])),
      proposedBenchmark: { hazardType: 'TC', region: 'Florida/USA demonstration only', hazardConstant: 'HAZ_DEMO_H5', filename: 'tc_fl_1990_2004.h5',
        sourceDescription: 'Bundled demo identifier describes historical IBTrACS 1990–2004 Florida events; the binary has not been inspected or downloaded by this check.',
        intensityUnit: 'm/s', exposure: 'Explicitly virtual point assets in USD on matching hazard centroids; no inference of real factory values',
        impactFunction: 'ImpfTropCyclone.from_emanuel_usa', spatialApplicability: 'A US demonstration does not validate non-US locations or a factory-specific loss curve',
        outputStage: 'Single-event impact first; annual expected impact withheld until frequency semantics are verified',
        scenarioCoverage: 'Historical demo only; no IPCC/NGFS/IEA quantitative scenario mapping',
        tutorial: `https://github.com/CLIMADA-project/climada_python/blob/${commit}/doc/user-guide/climada_engine_Impact.ipynb` } };
  } catch (error) { report.sourceReview = { error: error.message }; }
}
report.readyToCompute = false;
report.note = 'This record establishes prerequisites only. No hazard data download, model execution, loss estimate or public capability is claimed.';
mkdirSync('data/evaluation/climada-readiness', { recursive: true });
const id = report.checkedAt.replace(/[:.]/g, '-');
writeFileSync(`data/evaluation/climada-readiness/${id}.json`, JSON.stringify(report, null, 2) + '\n');
writeFileSync('data/evaluation/climada-readiness-latest.json', JSON.stringify({ report: `data/evaluation/climada-readiness/${id}.json` }, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (process.argv.includes('--online') && report.sourceReview?.error) process.exitCode = 1;
