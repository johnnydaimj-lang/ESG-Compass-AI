import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import evidence from '../data/knowledge-policy-evidence.json';
import raw from '../data/knowledge-systems.json';
import {resolveKnowledgeEvidence} from '../lib/knowledge-policy';
import {resolveKnowledgeSystems} from '../lib/knowledge-systems';
import {selectKnowledgePolicies} from '../lib/knowledge-browser';
import KnowledgeLibrary from '../components/KnowledgeLibrary';
const zone='sustainable-supply-chain',asOf='2026-12-09';
const {policies,trends}=resolveKnowledgeEvidence(evidence,zone,asOf);
const groups=resolveKnowledgeSystems(raw,zone,policies,asOf);
const ref=(id:string)=>{const p=policies.find(p=>p.id===id);assert.ok(p,id);return p;};
test('selected supply-chain sources resolve without inventing laws from customer or industry tools',()=>{
 assert.equal(policies.length,60);assert.equal(policies.filter(p=>p.region==='全球').length,40);assert.ok(policies.every(p=>p.fresh));
 for(const id of ['ecovadis-methodology-2026','psci-principles-2023','rba-code-8','sedex-saq-esaq','apple-supplier-requirements','microsoft-supplier-conduct','unilever-rpp-2022','nestle-core-2024','pri-supply-private-2025','ifc-ps2-primary-suppliers']){
  assert.equal(ref(id).status,'guidance');assert.equal(ref(id).region,'全球');assert.deepEqual(ref(id).countryIds,[]);assert.ok(ref(id).limitation);
 }
 assert.equal(ref('eu-csddd-amendment-2026').status,'adopted_future');assert.equal(ref('eu-csddd-amendment-2026').applicationStartsOn,'2029-07-26');
 assert.equal(ref('eu-conflict-minerals-2017').status,'current');assert.ok(ref('eu-conflict-minerals-2017').appliesTo.includes('门槛'));
 assert.equal(resolveKnowledgeEvidence(evidence,zone,'2030-01-01').policies.find(p=>p.id==='eu-csddd-amendment-2026')?.fresh,false);
});
test('mineral tools distinguish scope, submission and evidence limits',()=>{
 assert.match(ref('rmi-cmrt').summary,/锡、钽、钨及金/);
 assert.match(ref('rmi-emrt').summary,/钴、铜、天然石墨、锂、天然云母及镍/);
 assert.match(ref('rmi-amrt').summary,/未覆盖.*最多十种/);
 for(const id of ['rmi-cmrt','rmi-emrt','rmi-amrt']){assert.match(ref(id).limitation,/RMI不收集/);assert.match(ref(id).limitation,/不是尽调或合规认证/);assert.equal(ref(id).attachments?.length,0);}
 assert.match(ref('oecd-minerals-dd-2016').limitation,/五步.*六步/);
 assert.match(ref('sedex-saq-esaq').limitation,/成员平台/);assert.match(ref('psci-audit-saq').limitation,/登录/);assert.match(ref('ecovadis-methodology-2026').limitation,/不是.*完整问卷/);
});
test('purpose groups are unique, source-backed and preserve jurisdiction boundaries',()=>{
 assert.equal(groups.length,7);assert.equal(groups.filter(g=>g.region==='全球').length,5);
 const ids=groups.flatMap(g=>g.sections.flatMap(s=>s.policyIds));assert.equal(ids.length,new Set(ids).size);
 for(const g of groups){for(const id of g.sections.flatMap(s=>s.policyIds))assert.equal(ref(id).region,g.region);for(const r of g.relationships)assert.ok([ref(r.from).sourceUrl,ref(r.to).sourceUrl].includes(r.sourceUrl));}
 assert.equal(groups.find(g=>g.id==='supply-industry-tools')?.relationships.length,2);
 assert.equal(groups.find(g=>g.id==='supply-customer-examples')?.relationships.length,1);
 const germany=selectKnowledgePolicies(policies,'德国','de');assert.ok(germany.some(p=>p.id==='eu-csddd-amendment-2026'));assert.ok(!germany.some(p=>p.id==='ecovadis-methodology-2026'));
 assert.equal(trends.length,3);for(const t of trends)assert.ok(t.evidenceIds.every(id=>policies.some(p=>p.id===id)));
});
test('global view starts with five compact purpose groups and paginates regional references',()=>{
 const html=renderToStaticMarkup(createElement(KnowledgeLibrary,{policies,selected:'全球',systems:groups}));
 for(const id of ['supply-global-foundations','supply-industry-tools','supply-minerals','supply-customer-examples','supply-investor-guidance'])assert.ok(html.includes('system-'+id));
 assert.ok(html.includes('问卷、评级与审核各有用途'));assert.ok(html.includes('查看更多资料（14）'));assert.ok(!html.includes('system-supply-eu-csddd-overview-2026-system'));
 assert.ok(!html.includes('name="knowledge-institution" open'));
});
