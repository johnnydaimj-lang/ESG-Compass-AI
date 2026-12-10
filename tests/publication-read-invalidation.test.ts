import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

test("file-backed daily reads invalidate on content/story/report writes and never expose cached mutable objects", () => {
  const root = process.cwd(), temporary = mkdtempSync(resolve(tmpdir(), "esg-read-model-"));
  const script = `
    import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
    const root=${JSON.stringify(root)};
    const store=await import(${JSON.stringify(pathToFileURL(resolve(root, "lib/publication-store.ts")).href)});
    const {buildDailyReport}=await import(${JSON.stringify(pathToFileURL(resolve(root, "lib/pipeline/daily.ts")).href)});
    const {isFeedEligible}=await import(${JSON.stringify(pathToFileURL(resolve(root, "lib/feed-policy.ts")).href)});
    const seed=JSON.parse(fs.readFileSync(path.join(root,'data/publication/contents.json'),'utf8')).find(x=>isFeedEligible(x)&&x.recommended&&x.recommendReason&&x.pipeline.scorePass);
    const a={...structuredClone(seed),id:'a',publishedAt:'2026-12-10T02:00:00Z',articleUrl:'https://example.org/a'};
    const b={...structuredClone(a),id:'b',articleUrl:'https://example.org/b',recommended:false};
    const fixed=new Date('2026-12-10T10:00:00Z'), inputs=[a,b];
    store.writePublishedContents(inputs);store.writeStories([]);
    const report=buildDailyReport(inputs,[],fixed);store.writeDaily(report);
    const ids=()=>new Set([...store.readDaily().highlights,...store.readDaily().sections.flatMap(s=>s.items)].map(x=>x.id));
    assert.equal(ids().size,2);
    const first=store.readDaily();first.highlights[0].title='mutated by caller';
    assert.notEqual(store.readDaily().highlights[0].title,'mutated by caller');
    a.pipeline.score=0;store.writePublishedContents(inputs);
    assert.ok(!ids().has('a'));
    const restored=structuredClone(inputs);restored[0].pipeline.score=seed.pipeline.score;
    store.writePublishedContents(restored);assert.equal(ids().size,2);
    store.writeStories([{id:'s',rootId:'a',memberIds:['a','b'],relations:[{memberId:'b',relation:'SAME_OCCURRENCE',confidence:0.99}],facts:[],participants:[],title:'s',digest:'s',latest:'s',heat:0,firstPublishedAt:a.publishedAt,latestPublishedAt:a.publishedAt}]);
    assert.equal(ids().size,1);
    store.writeStories([]);assert.equal(ids().size,2);
    store.writeDaily({...report,highlights:[],sections:[],stories:[]});assert.equal(ids().size,0);
    fs.unlinkSync('data/publication/daily.json');assert.equal(store.readDaily(),null);
    store.writeDaily(report);assert.equal(ids().size,2);
    fs.writeFileSync('data/publication/daily.json','invalid JSON');assert.equal(store.readDaily(),null);
    store.writeDaily(report);assert.equal(ids().size,2);
  `;
  try {
    execFileSync(process.execPath, ["--import", pathToFileURL(resolve(root, "node_modules/tsx/dist/loader.mjs")).href, "--input-type=module", "-e", script], {
      cwd: temporary, env: { ...process.env, TSX_TSCONFIG_PATH: resolve(root, "tsconfig.json") }, encoding: "utf8", timeout: 30000,
    });
  } finally {
    assert.ok(resolve(temporary).startsWith(resolve(tmpdir()) + sep) && temporary.includes("esg-read-model-"));
    rmSync(temporary, { recursive: true, force: true });
  }
});
