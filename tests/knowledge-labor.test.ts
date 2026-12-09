import assert from 'node:assert/strict';import test from 'node:test';import {createElement}from'react';import{renderToStaticMarkup}from'react-dom/server';
import evidence from '../data/knowledge-policy-evidence.json';import raw from '../data/knowledge-systems.json';
import{resolveKnowledgeEvidence}from'../lib/knowledge-policy';import{resolveKnowledgeSystems}from'../lib/knowledge-systems';import{resolveRegionalInsights,selectRegionalInsights}from'../lib/knowledge-regional-insights';import{selectKnowledgePolicies}from'../lib/knowledge-browser';import{regionDisplayName,validChinaJurisdiction}from'../lib/world-regions';import KnowledgeLibrary from '../components/KnowledgeLibrary';
const asOf='2026-12-09',zone='labor-human-rights';const {policies,trends}=resolveKnowledgeEvidence(evidence,zone,asOf);const groups=resolveKnowledgeSystems(raw,zone,policies,asOf);
test('labour knowledge expands to 42 scoped references across continents without global soft-law becoming legislation',()=>{
 assert.equal(policies.length,42);assert.equal(policies.filter(p=>p.region==='全球').length,13);assert.ok(policies.every(p=>p.fresh));
 for(const id of ['global-ungp-2011','global-ilo-mne-2022','global-oecd-guidelines-2023','global-ungc-principles','global-unicef-business-principles','global-weps'])assert.equal(policies.find(p=>p.id===id)?.status,'guidance');
 for(const region of ['中国','美国','加拿大','澳大利亚','日本','韩国','印度','新加坡','欧盟','德国','法国','挪威','南非','肯尼亚','阿拉伯联合酋长国','沙特阿拉伯','巴西','智利'])assert.ok(policies.some(p=>regionDisplayName(p.region)===region),region);
});
test('reading groups have unique members and six explicitly sourced relationships; expiration fails closed',()=>{
 assert.equal(groups.length,8);assert.equal(groups.reduce((n,g)=>n+g.relationships.length,0),6);
 const ids=groups.flatMap(g=>g.sections.flatMap(s=>s.policyIds));assert.equal(ids.length,new Set(ids).size);
 for(const g of groups)for(const link of g.relationships){const p=policies.find(p=>p.sourceUrl===link.sourceUrl);assert.ok(p);assert.ok(link.evidenceLocator);assert.ok(g.sections.some(s=>s.policyIds.includes(link.from)));}
 assert.deepEqual(resolveKnowledgeSystems(raw,zone,policies,'2027-03-01'),[]);
});
test('China navigation aggregates four distinct jurisdictions while local and EU references remain separate',()=>{
 const china=selectKnowledgePolicies(policies,'中国','cn');assert.equal(china.length,5);assert.deepEqual(new Set(china.map(p=>p.region)),new Set(['中国大陆','中国香港','中国澳门','中国台湾']));
 for(const p of china)assert.ok(validChinaJurisdiction(p.region,p.countryIds));
 assert.ok(selectKnowledgePolicies(policies,'法国','fr').some(p=>p.region==='欧盟'));assert.ok(!selectKnowledgePolicies(policies,'日本','jp').some(p=>p.region==='全球'));
});
test('local interpretation evidence is bound to its own jurisdiction, and future law is never promoted by references',()=>{
 const insights=resolveRegionalInsights(evidence,zone,policies,asOf);assert.equal(selectRegionalInsights(insights,'中国').length,4);
 assert.equal(trends.length,3);for(const trend of trends)assert.ok(trend.evidenceIds.every(id=>policies.some(p=>p.id===id)));
 assert.equal(policies.find(p=>p.id==='eu-forced-labour-2024-3015')?.status,'adopted_future');assert.equal(policies.find(p=>p.id==='eu-csddd-overview-2026')?.status,'guidance');assert.equal(policies.find(p=>p.id==='ch-nufg-dispatch-2026')?.status,'proposed');
});
test('global reading begins with international systems and bounds the remaining regional list',()=>{
 const html=renderToStaticMarkup(createElement(KnowledgeLibrary,{policies,selected:'全球',systems:groups}));
 assert.ok(html.includes('system-labor-global-foundations'));assert.ok(html.includes('system-labor-global-tools'));assert.ok(html.includes('查看更多资料（23）'));
 assert.ok(html.indexOf('国际原则与尽调方法')<html.indexOf('各地区要求与官方说明'));assert.ok(!html.includes('先判断报告要求'));
});
test('supply-chain reuses relevant human-rights evidence without importing unrelated local employment laws',()=>{
 const supply=resolveKnowledgeEvidence(evidence,'sustainable-supply-chain',asOf).policies;
 assert.equal(supply.length,60);assert.equal(resolveKnowledgeSystems(raw,'sustainable-supply-chain',supply,asOf).length,7);
 for(const id of ['global-ungp-2011','de-lksg-core','fr-vigilance-plan','eu-csddd-overview-2026']){
  assert.equal(supply.find(p=>p.id===id)?.sourceUrl,policies.find(p=>p.id===id)?.sourceUrl);
 }
 assert.ok(!supply.some(p=>['cn-labor-contract-core','sg-employment-act-coverage','cl-karin-workplace'].includes(p.id)));
});
