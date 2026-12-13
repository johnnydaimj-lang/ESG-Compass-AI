import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import rawSnapshot from '../data/knowledge-activities.json';
import checkSnapshot from '../data/knowledge-monitor/activity-document-checks.json';
import { resolveKnowledgeActivities, publicActivityUrl, groupActivityConferences } from '../lib/knowledge-activities';
import { checkActivityDocument } from '../lib/activity-document-check';
import KnowledgeActivities from '../components/KnowledgeActivities';
import { createRegulationLookup } from '../lib/regulations';
import { getAllContents } from '../lib/esg-data';
const day='2026-12-10';
const raw={...rawSnapshot,sources:rawSnapshot.sources.filter(x=>x.reviewedOn<=day),entries:rawSnapshot.entries.filter(x=>x.reviewedOn<=day)};
// Historical contract fixtures must remain independent of daily network refresh dates.
const checks={version:1,checks:checkSnapshot.checks.filter(x=>x.url.includes('WEF_Chief_Sustainability')).map(x=>({...x,checkedOn:day}))};
const clone=()=>structuredClone(raw) as any;
const resolve=(data:unknown=raw, documents:unknown=checks, at=day)=>resolveKnowledgeActivities(data,documents,at);

test('only four reviewed substantive activities are selected, grouped once and dated without inventing publication dates',()=>{
 const items=resolve();assert.equal(items.length,4);assert.deepEqual(items.map(x=>x.kind),['discussion','discussion','insight','report']);
 assert.equal(items.filter(x=>x.kind==='award').length,0);assert.ok(items.every(x=>x.significance&&x.boundary&&x.sources.length));
 assert.equal(items[1].dateKind,'outcome');assert.equal(items[1].date,'2026-10-31');assert.equal(items[3].eventDate,'2026-09-24');assert.equal(items[3].report!.publishedOn,'2026-09-15');assert.equal(items[3].report!.context,'discussed');
 const d=clone();d.entries.push({...d.entries[0],id:'duplicate-topic'});assert.equal(resolve(d).length,4);
 assert.deepEqual(resolve(raw,checks,'2027-03-01'),[]);assert.deepEqual(resolve(raw,checks,'invalid'),[]);
 assert.deepEqual(createRegulationLookup(getAllContents())('esg-events',100,'recent-updates'),[]);
});

test('a report needs a recent successful anonymous complete PDF check, not an extension or a download-labelled page',()=>{
 const source=checks.checks[0];
 for(const patch of[{httpStatus:403},{anonymous:false},{contentType:'text/html'},{pdfSignature:false},{sha256:null},{bytes:10},{checkedOn:'2026-11-01'},{checkedOn:'2026-12-11'},{error:'timeout'},{finalUrl:'https://unreviewed.example/report.pdf'}]){
  const items=resolve(raw,{version:1,checks:[{...source,...patch}]});assert.equal(items.filter(x=>x.kind==='report').length,0,JSON.stringify(patch));assert.equal(items.length,3);
 }
 assert.equal(resolve(raw,{version:1,checks:[]}).length,3);
 assert.equal(resolve(raw,{version:1,checks:[source,{...source,error:'latest access failed'}]}).length,3);
 const d=clone();d.entries.find((x:any)=>x.kind==='report').report.fullText=false;assert.equal(resolve(d).length,3);
 d.entries.find((x:any)=>x.kind==='report').report.fullText=true;d.entries.find((x:any)=>x.kind==='report').report.contextSourceId='missing';assert.equal(resolve(d).length,3);
});

test('generic speeches, agendas or report payloads disguised as a discussion cannot pass the curated contract',()=>{
 const d=clone(),v=d.entries.find((x:any)=>x.kind==='insight');delete v.insight.reasoning;assert.equal(resolve(d).length,3);
 v.insight.reasoning=v.insight.argument;assert.equal(resolve(d).length,3);
 const ordinary=clone();delete ordinary.entries[0].discussion.nextWatch;assert.equal(resolve(ordinary).length,3);
 const bypass=clone();bypass.entries[0].report=bypass.entries.find((x:any)=>x.kind==='report').report;assert.equal(resolve(bypass).length,3);
 const unknown=clone();unknown.entries[0].sourceIds=['unverified-source'];assert.equal(resolve(unknown).length,3);
});

test('awards require same-cycle application, explained scoring and public winners; partial or cross-year evidence stays hidden',()=>{
 const d=clone(),ids=d.sources.slice(0,3).map((s:any)=>s.id);
 const award={...d.entries[0],id:'award-fixture',kind:'award',sourceIds:ids,event:'Award fixture',topic:'透明评审',discussion:undefined,award:{cycle:'2026',application:{sourceId:ids[0],cycle:'2026'},criteria:{sourceId:ids[1],cycle:'2026',explanation:'明确评价维度、权重及评审阶段，仅供本测试验证结构。'},winners:{sourceId:ids[2],cycle:'2026'},eligibility:'按本届资格判断。',participation:'本届已结束，未核对下一届开放时间。'}};
 d.entries.push(award);assert.equal(resolve(d).filter(x=>x.kind==='award').length,1);
 for(const key of ['application','criteria','winners']){const bad=structuredClone(d);delete bad.entries.at(-1).award[key];assert.equal(resolve(bad).filter(x=>x.kind==='award').length,0);}
 const cross=structuredClone(d);cross.entries.at(-1).award.criteria.cycle='2027';assert.equal(resolve(cross).filter(x=>x.kind==='award').length,0);
 const vague=structuredClone(d);vague.entries.at(-1).award.criteria.explanation='';assert.equal(resolve(vague).filter(x=>x.kind==='award').length,0);
});

test('source integrity rejects conflicting IDs, unreviewed hosts, invalid URLs and stale reviews',()=>{
 for(const url of['http://example.org/a.pdf','https://localhost/a.pdf','https://127.0.0.1/a.pdf','https://[::1]/a.pdf','https://user:secret@example.org/a.pdf'])assert.equal(publicActivityUrl(url),false);
 const d=clone();d.sources.push({...d.sources[0],url:'https://conflicting.example/article'});assert.equal(resolve(d).some(x=>x.id==='cop31-substance-2026'),false);
 const stale=clone();stale.sources[0].reviewedOn='2026-01-01';assert.equal(resolve(stale).length,3);
 const hosts=clone();hosts.documentHosts=[];assert.equal(resolve(hosts).length,3);
});

const pdf=Buffer.from('%PDF-1.7\n'+'x'.repeat(2048)+'\n%%EOF');
const response=(body:BodyInit,headers={'content-type':'application/pdf'})=>new Response(body,{status:200,headers});
test('document checker verifies actual bytes and rejects HTML, truncated bodies, oversize and failed HTTP',async()=>{
 const run=(fn:typeof fetch)=>checkActivityDocument('https://publisher.example/full.pdf',['publisher.example'],day,fn);
 const pass=await run((async()=>response(pdf))as typeof fetch);assert.equal(pass.pdfSignature,true);assert.equal(pass.bytes,pdf.length);assert.match(pass.sha256!,/^[a-f0-9]{64}$/);assert.equal(pass.error,undefined);
 for(const fn of[(async()=>response('<html>login</html>')), (async()=>response(pdf,{'content-type':'text/html'})), (async()=>response(pdf.subarray(0,-5))), (async()=>new Response('denied',{status:403})),(async()=>response(Buffer.alloc(20*1024*1024+1)))])assert.ok((await run(fn as typeof fetch)).error);
});

test('document checker restricts redirects to reviewed public publishers and performs bounded GETs',async()=>{
 let calls=0;const fn=(async(_url:unknown,init?:RequestInit)=>{calls++;assert.equal(init?.redirect,'manual');return new Response(null,{status:302,headers:{location:'https://unreviewed.example/a.pdf'}});})as typeof fetch;
 const bad=await checkActivityDocument('https://publisher.example/a.pdf',['publisher.example'],day,fn);assert.ok(bad.error);assert.equal(calls,1);
 let deadline:AbortSignal|undefined;calls=0;const okay=(async(_url:unknown,init?:RequestInit)=>{calls++;if(calls===1)deadline=init?.signal as AbortSignal;else assert.equal(init?.signal,deadline,'redirects must share one transfer deadline');assert.ok(deadline instanceof AbortSignal);return calls===1?new Response(null,{status:302,headers:{location:'/new.pdf'}}):response(pdf);})as typeof fetch;
 const good=await checkActivityDocument('https://publisher.example/a.pdf',['publisher.example'],day,okay);assert.equal(good.finalUrl,'https://publisher.example/new.pdf');assert.equal(good.error,undefined);
});

test('interrupted downloads retain transfer progress without accepting a partial PDF',async()=>{
 let pulls=0;
 const stream=new ReadableStream<Uint8Array>({pull(controller){if(pulls++===0)controller.enqueue(pdf.subarray(0,1024));else controller.error(new Error('transfer interrupted'));}});
 const result=await checkActivityDocument('https://publisher.example/full.pdf',['publisher.example'],day,(async()=>response(stream))as typeof fetch);
 assert.equal(result.bytes,1024);assert.equal(result.sha256,null);assert.match(result.error!,/transfer interrupted/);
 assert.equal(resolve(raw,{version:1,checks:[result]}).some(x=>x.kind==='report'),false);
});

test('activity UI foregrounds the issue and editorial reason with one report action and optional evidence',()=>{
 const html=renderToStaticMarkup(createElement(KnowledgeActivities,{entries:resolve()}));assert.ok(html.includes('值得关注'));assert.ok(html.includes('下载报告全文'));assert.ok(html.includes('成果类型'));assert.ok(html.includes('活动议题'));assert.ok(html.includes('来源与阅读提示'));assert.ok(!html.includes('国家 / 地区'));assert.ok(!html.includes('评分规则公开的奖项已获认证'));assert.equal((html.match(/下载报告全文/g)||[]).length,1);
});

test('conference timeline uses activity dates, keeps one conference together and separates annual editions',()=>{
 const base=resolve()[0];
 const entries=[
  {...base,id:'late-publication',event:'大会A',eventDate:'2026-10-10',date:'2026-12-01'},
  {...base,id:'recent-conference',event:'大会B',eventDate:'2026-11-10',date:'2026-11-11'},
  {...base,id:'same-conference',event:'大会A',eventDate:'2026-10-11',date:'2026-10-12'},
  {...base,id:'previous-edition',event:'大会A',eventDate:'2025-12-10',date:'2026-01-01'},
 ];
 const original=entries.map(x=>x.id), groups=groupActivityConferences(entries);
 assert.deepEqual(groups.map(g=>g.id),['2026:大会B','2026:大会A','2025:大会A']);
 assert.equal(groups[1].date,'2026-10-11');
 assert.deepEqual(groups[1].items.map(x=>x.id),['late-publication','same-conference']);
 assert.deepEqual(entries.map(x=>x.id),original);
 const html=renderToStaticMarkup(createElement(KnowledgeActivities,{entries}));
 assert.equal((html.match(/data-activity-conference=/g)||[]).length,3);
 assert.ok(html.indexOf('2026:大会B')<html.indexOf('2026:大会A'));
 assert.ok(html.includes('按活动时间由近到远'));
});
