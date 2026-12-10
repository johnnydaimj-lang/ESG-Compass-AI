import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { extractWebpageMaterials, collectWebpageSource, type SourceConfig } from '../lib/pipeline/collect';
import { collectKnowledgeReviewCandidates } from '../lib/knowledge-monitor';
import { resolveKnowledgeEvidence } from '../lib/knowledge-policy';
import { resolveKnowledgeSystems } from '../lib/knowledge-systems';
import type { ContentItem } from '../lib/contracts/content';
import { sourceFingerprint, latestFocusedCheck } from '../lib/source-checks';
import { createRegulationLookup } from '../lib/regulations';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import KnowledgeTopicBrowser from '../components/KnowledgeTopicBrowser';

const evidence=JSON.parse(readFileSync('data/knowledge-policy-evidence.json','utf8'));
const day='2026-12-10';
const base:ContentItem={id:'lead',title:'IFRS S2 implementation meeting summary',titleZh:'IFRS S2实施会议摘要公布',
  summary:'会议讨论排放核算方法与金融行业的实施问题；议程讨论不构成正式修改准则或改变法定适用安排。',
  sourceName:'Source',sourceUrl:'https://example.org/',articleUrl:'https://example.org/news/one',publishedAt:'2026-12-09T01:00:00Z',
  contentType:'政策',region:'全球',esgTopic:'气候风险',importanceLevel:'中',
  pipeline:{score:60,scoreThreshold:75,scorePass:false,sourceTier:'T2',storyId:'s',heat:0,tags:[],pipelineVersion:'test'}};

test('knowledge leads do not attach unrelated global standards and preserve review history',()=>{
  const [first]=collectKnowledgeReviewCandidates([base],evidence.policies,[],day);
  assert.ok(first.reviewTargets.includes('global-ifrs-s2-2023'));
  assert.ok(!first.reviewTargets.includes('global-issa5000-assurance'));
  assert.ok(!first.reviewTargets.includes('global-gri-universal-2021'));
  const next=collectKnowledgeReviewCandidates([{...base,summary:base.summary+'补充会议材料。'}],evidence.policies,[first],day);
  assert.equal(next.filter(x=>x.status==='pending_primary_review').length,1);
  assert.equal(next.find(x=>x.id===first.id)?.status,'superseded');
  assert.equal(next.find(x=>x.id===first.id)?.supersededBy,next.find(x=>x.status==='pending_primary_review')?.id);
  const reviewed={...first,status:'reviewed' as const};
  assert.equal(collectKnowledgeReviewCandidates([{...base,summary:base.summary+'新修订。'}],evidence.policies,[reviewed],day)
    .find(x=>x.id===first.id)?.status,'reviewed');
});

const eco:SourceConfig={id:'eco-test',name:'EcoVadis',url:'https://resources.ecovadis.com/news-press',type:'webpage',contentType:'评级',region:'全球',
  limit:5,linkPatterns:['^https://resources\\.ecovadis\\.com/news-press/[^/?#]+$'],
  selectors:{item:'.tile.blogpost',title:'h3',link:'a.item-link',date:'abbr.timeago',summary:'h4 p'}};
const html='<div class="tile blogpost"><abbr class="timeago" title="2026-12-02T01:11:43"></abbr><h3>Supplier sustainability risk assessment framework</h3><h4><p>A framework for supplier climate risk management.</p></h4><a class="item-link" href="https://resources.ecovadis.com/news-press/framework">Read Article</a></div>';
test('official resource cards bind hidden timestamp to their own article without date invention',()=>{
  const items=extractWebpageMaterials(html,eco);
  assert.equal(items.length,1);assert.match(items[0].publishedAt,/^2026-12-02/);
  assert.equal(extractWebpageMaterials(html.replace(' title="2026-12-02T01:11:43"',''),eco).length,0);
  assert.equal(extractWebpageMaterials(html.replace('</div>','<a href="https://resources.ecovadis.com/news-press/other">Other report</a></div>'),eco).length,0);
});
test('network retry is bounded and never repeats HTTP rate limit responses',async()=>{
  const original=globalThis.fetch;let requests=0;
  try {
    globalThis.fetch=async()=>{requests++;if(requests===1)throw new TypeError('network reset');return new Response(html);};
    assert.equal((await collectWebpageSource({...eco,maxFetchAttempts:2})).length,1);assert.equal(requests,2);
    requests=0;globalThis.fetch=async()=>{requests++;return new Response('',{status:429});};
    await assert.rejects(collectWebpageSource({...eco,maxFetchAttempts:2}),/HTTP 429/);assert.equal(requests,1);
    requests=0;globalThis.fetch=async()=>{requests++;throw new TypeError('network reset');};
    await assert.rejects(collectWebpageSource({...eco,maxFetchAttempts:99}));assert.equal(requests,1);
  }finally{globalThis.fetch=original;}
});
test('climate knowledge separates tools, reporting, financial management and future application',()=>{
  const {policies,trends}=resolveKnowledgeEvidence(evidence,'climate-risk',day);
  assert.equal(policies.length,24);assert.equal(trends.length,3);
  const groups=resolveKnowledgeSystems(JSON.parse(readFileSync('data/knowledge-systems.json','utf8')),'climate-risk',policies,day);
  assert.equal(groups.length,5);
  const eba=policies.find(p=>p.id==='eu-eba-environmental-scenarios-2025')!;
  assert.equal(eba.status,'adopted_future');assert.equal(eba.applicationStartsOn,'2027-01-01');
  assert.match(eba.timing,/2026-03-16/);
  assert.equal(policies.find(p=>p.id==='ipcc-ar6-wgi-pathways')!.reviewedOn,'2026-11-18');
  assert.match(policies.find(p=>p.id==='ngfs-phase-v-notice-2026')!.limitation,/Kotz/);
  assert.ok(!resolveKnowledgeEvidence(evidence,'climate-risk','2026-12-08').policies.some(p=>p.id==='ipcc-ar6-wgi-pathways'));
});

test('focused source checks cannot mask newer pipeline failures, config changes or later failed rechecks',()=>{
  const source={id:'s',url:'https://example.org/news'},now=Date.parse('2026-12-10T04:00:00Z');
  const pass={sourceId:'s',fingerprint:sourceFingerprint(source),checkedAt:'2026-12-10T03:00:00Z',state:'ok',count:1,rawCount:1,error:''};
  assert.equal(latestFocusedCheck([pass],source,'2026-12-10T02:00:00Z',now)?.state,'ok');
  assert.equal(latestFocusedCheck([pass],source,'2026-12-10T03:30:00Z',now),undefined);
  assert.equal(latestFocusedCheck([pass],{...source,url:'https://example.org/new'},undefined,now),undefined);
  assert.equal(latestFocusedCheck([{...pass,checkedAt:'2026-12-01T03:00:00Z'}],source,undefined,now),undefined);
  assert.equal(latestFocusedCheck([pass,{...pass,checkedAt:'2026-12-10T03:30:00Z',state:'failed',count:0,rawCount:0,error:'timeout'}],source,undefined,now)?.state,'failed');
});

test('climate recent updates exclude generic financial misconduct and energy notices without rewriting the feed',()=>{
  for(const title of ['市场失当行为审裁处罚内幕交易与财务披露违规','关于新型电力系统调节能力奖励项目目录的通知']){
    const item={...base,title,titleZh:title,summary:'公告涉及一般企业经营和财务治理安排；报告后文提及气候信息，但不是本次政策实质主题。'};
    assert.equal(createRegulationLookup([item])('climate-risk',8,'recent-updates').length,0);
  }
  const item={...base,title:'企业气候压力测试及洪水风险管理指引',titleZh:'企业气候压力测试及洪水风险管理指引'};
  assert.equal(createRegulationLookup([item])('climate-risk',8,'recent-updates').length,1);
});
test('topic navigation is inline and does not create a second floating bar',()=>{
  const {policies,trends}=resolveKnowledgeEvidence(evidence,'climate-risk',day);
  const html=renderToStaticMarkup(createElement(KnowledgeTopicBrowser,{regions:[],zoneId:'climate-risk',zoneName:'气候风险',policies,trends,insights:[]}));
  const navigation=html.match(/<nav[^>]+aria-label="议题阅读路径"[^>]*>/)?.[0];
  assert.ok(navigation);assert.doesNotMatch(navigation,/sticky|fixed|backdrop-blur/);
});
