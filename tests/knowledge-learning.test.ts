import assert from 'node:assert/strict';
import test from 'node:test';
import{createElement}from'react';import{renderToStaticMarkup}from'react-dom/server';
import raw from '../data/knowledge-learning.json';import evidence from '../data/knowledge-policy-evidence.json';import systems from '../data/knowledge-systems.json';
import{resolveKnowledgeLearning,selectKnowledgeLearning}from'../lib/knowledge-learning';import{resolveKnowledgeEvidence}from'../lib/knowledge-policy';import{resolveKnowledgeSystems}from'../lib/knowledge-systems';
import KnowledgeLearningCases from '../components/KnowledgeLearningCases';import KnowledgeSystemLibrary from '../components/KnowledgeSystemLibrary';
const day='2026-12-09',zone='sustainable-supply-chain',policies=resolveKnowledgeEvidence(evidence,zone,day).policies;
const entries=resolveKnowledgeLearning(raw,zone,policies,day),groups=resolveKnowledgeSystems(systems,zone,policies,day);
test('learning requires reviewed, fresh, explicit primary references and never derives evidence from a topic',()=>{
 assert.equal(entries.length,6);assert.equal(resolveKnowledgeLearning(raw,'labor-human-rights',resolveKnowledgeEvidence(evidence,'labor-human-rights',day).policies,day).length,2);
 for(const patch of [{evidenceIds:['same-topic-without-evidence']},{reviewedOn:'2026-12-10'},{reviewedOn:'2026-12-00'},{reviewMethod:'keyword_match'},{sourceDate:'2026-02-30'},{sourceDate:'2027'},{kind:'confirmed_penalty'},{boundary:''},{countryIds:['China']}]){
  assert.equal(resolveKnowledgeLearning({version:1,entries:[{...raw.entries[0],...patch}]},zone,policies,day).length,0);
 }
 assert.deepEqual(resolveKnowledgeLearning(raw,zone,policies,'2027-03-01'),[]);
 assert.deepEqual(resolveKnowledgeLearning(raw,zone,policies.map(p=>({...p,fresh:false})),day),[]);
 assert.equal(resolveKnowledgeLearning({version:1,entries:[raw.entries[0],raw.entries[0]]},zone,policies,day).length,1);
 assert.ok(entries.every(e=>e.sources.every(s=>policies.some(p=>p.id===s.id&&p.sourceUrl===s.href))));
});
test('customer thresholds, litigation allegations and potential opportunities retain their actual scope',()=>{
 const d=entries.find(e=>e.id==='deloitte-be-silver-contract')!;assert.match(d.summary,/12个月/);assert.match(d.scope,/比利时/);assert.match(d.boundary,/不是.*先获银牌/);
 const bio=entries.find(e=>e.id==='biomerieux-medal-version')!;assert.match(bio.boundary,/前25%/);assert.match(bio.summary,/现行规则不同/);
 const court=entries.find(e=>e.id==='auto-child-labour-litigation')!;assert.match(court.boundary,/不是终审/);assert.match(court.stage,/2024年/);
 const opportunity=entries.find(e=>e.kind==='practice')!;assert.match(opportunity.boundary,/未据此确认.*收入/);
 assert.equal(selectKnowledgeLearning(entries,'中国','cn').length,1);assert.equal(selectKnowledgeLearning(entries,'比利时','be').length,1);assert.equal(selectKnowledgeLearning(entries,'日本','jp').length,0);
});
test('RBA warning binds the Chinese primary countermeasure order and is visible beside relevant tool groups',()=>{
 const r=entries.find(e=>e.id==='rba-china-countermeasure')!;assert.equal(r.sources[0].href,'https://www.mofcom.gov.cn/zwgk/zcfb/art/2026/art_bd62c275eb144ba7bc6a50716ab823b6.html');
 assert.match(r.boundary,/不能混称不可靠实体清单/);assert.match(r.boundary,/免费模板当然豁免/);
 const html=renderToStaticMarkup(createElement(KnowledgeSystemLibrary,{systems:groups.filter(g=>g.region==='全球'),policies,learning:entries}));
 assert.equal((html.match(/中国商务部原文/g)||[]).length,2);assert.ok(html.includes('knowledge-customer-industry'));assert.ok(html.includes('汽车 · 交通运输'));assert.ok(html.includes('生物医药 · 医疗健康'));
});
test('case list is bounded and details retain actions, sources and limitations; empty lists render nothing',()=>{
 const html=renderToStaticMarkup(createElement(KnowledgeLearningCases,{entries}));assert.equal((html.match(/id="learning-/g)||[]).length,3);assert.ok(html.includes('查看更多案例（3）'));assert.ok(html.includes('管理启发与来源'));assert.ok(html.includes('判断边界'));
 assert.equal(renderToStaticMarkup(createElement(KnowledgeLearningCases,{entries:[]})),'');
});
test('industry navigation covers 15 companies in eight editorial SICS sector groups without claiming complete coverage',()=>{
 const chain=groups.find(g=>g.id==='supply-customer-examples')!;assert.equal(chain.sections.length,8);assert.equal(chain.sections.flatMap(s=>s.policyIds).length,16);
 assert.match(chain.summary,/不是SASB.*官方归类/);
 for(const id of ['tesla-sourcing-policies','bmw-supplier-saq-2025','vw-resc-srating-2025','vestas-supplier-code','longi-supplier-code','siemens-supplier-code','schneider-supplier-code-2026','novartis-third-party-v4','roche-supplier-sustainability','biomerieux-purchasing-2024','deloitte-be-supplier-v3'])assert.equal(policies.find(p=>p.id===id)?.status,'guidance');
 assert.equal(policies.find(p=>p.id==='eu-battery-dd-delay-2025')?.applicationStartsOn,'2027-08-18');
});
