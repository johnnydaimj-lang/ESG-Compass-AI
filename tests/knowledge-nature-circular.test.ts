import assert from 'node:assert/strict';import test from 'node:test';import{createElement}from'react';import{renderToStaticMarkup}from'react-dom/server';
import raw from '../data/knowledge-policy-evidence.json';import systems from '../data/knowledge-systems.json';import learning from '../data/knowledge-learning.json';
import{resolveKnowledgeEvidence}from'../lib/knowledge-policy';import{resolveKnowledgeSystems}from'../lib/knowledge-systems';import{resolveKnowledgeLearning,selectKnowledgeLearning}from'../lib/knowledge-learning';import{resolveRegionalInsights,selectRegionalInsights}from'../lib/knowledge-regional-insights';import{selectKnowledgePolicies}from'../lib/knowledge-browser';import KnowledgeLibrary from'../components/KnowledgeLibrary';
const day='2026-12-09',get=(z:string)=>{const p=resolveKnowledgeEvidence(raw,z,day);return{...p,groups:resolveKnowledgeSystems(systems,z,p.policies,day),cases:resolveKnowledgeLearning(learning,z,p.policies,day)};};
test('nature and circular references expand with explicit sources and bounded global grouping',()=>{
 for(const[z,count,global,groupCount,globalGroups]of[['biodiversity',21,9,6,4],['circular-economy',27,5,5,3]]as const){const r=get(z);assert.equal(r.policies.length,count);assert.ok(r.policies.every(p=>p.fresh));assert.equal(r.policies.filter(p=>p.region==='全球').length,global);assert.equal(r.groups.length,groupCount);assert.equal(r.groups.filter(g=>g.region==='全球').length,globalGroups);assert.equal(r.cases.length,3);assert.equal(r.trends.length,3);
  const ids=r.groups.flatMap(g=>g.sections.flatMap(s=>s.policyIds));assert.equal(ids.length,new Set(ids).size);for(const g of r.groups)for(const id of g.sections.flatMap(s=>s.policyIds))assert.equal(r.policies.find(p=>p.id===id)?.region,g.region);
  assert.deepEqual(resolveKnowledgeSystems(systems,z,r.policies,'2027-03-01'),[]);assert.deepEqual(resolveKnowledgeLearning(learning,z,r.policies,'2027-03-01'),[]);
 }
});
test('international nature methods retain versions, differing roles and licensing boundaries',()=>{
 const r=get('biodiversity'),ref=(id:string)=>r.policies.find(p=>p.id===id)!;
 assert.match(ref('tnfd-leap-v2-2026').documentVersion,/v2.0/);assert.match(ref('gri101-biodiversity-2024').timing,/2026年1月1日/);assert.match(ref('sbtn-nature-targets-2026').limitation,/SBTi.*SBTN/);
 assert.match(ref('encore-nature-screening').limitation,/不是厂址实测/);assert.match(ref('ibat-biodiversity-data').limitation,/许可|再利用限制/);assert.match(ref('ifc-ps6-biodiversity').limitation,/不是所有企业/);
 assert.equal(r.groups.find(g=>g.id==='nature-assessment')?.relationships[0].sourceUrl,ref('tnfd-leap-v2-2026').sourceUrl);
 assert.equal(ref('cn-mof-biodiversity-consultation-2026').status,'proposed');assert.equal(ref('uk-england-bng').region,'英国');assert.match(ref('uk-england-bng').limitation,/不覆盖英国所有地区/);
});
test('product phases and actual legal bans do not become a universal passport or reuse requirement',()=>{
 const r=get('circular-economy'),ref=(id:string)=>r.policies.find(p=>p.id===id)!;
 assert.equal(ref('cn-battery-recycling-order73').effectiveOn,'2026-04-01');assert.equal(ref('cn-battery-recycling-order73').status,'current');assert.match(ref('cn-battery-recycling-order73').summary,/不得.*电动自行车/);
 assert.match(ref('eu-battery-passport-2027').timing,/2027-02-18/);assert.match(ref('eu-battery-passport-2027').limitation,/不意味着.*同时/);assert.equal(ref('eu-battery-dd-delay-2025').applicationStartsOn,'2027-08-18');
 assert.match(ref('eu-unsold-textiles-2026').limitation,/不是所有企业/);assert.match(ref('iso59004-circular-2024').limitation,/全文受许可/);assert.match(ref('ca-federal-plastics-register').limitation,/维护不代表.*撤销/);
 assert.ok(r.groups.find(g=>g.id==='circular-china-system')?.relationships.some(r=>r.from==='cn-battery-cascade-policy-2026'&&r.to==='cn-battery-recycling-order73'));
});
test('case evidence separates actual penalties, financing tranches, buying back and future benefits',()=>{
 const bio=get('biodiversity'),circ=get('circular-economy');
 const bond=bio.cases.find(c=>c.id==='bbva-bond-nature-finance')!;assert.match(bond.summary,/1500万美元首期/);assert.match(bond.boundary,/7000万美元不是首期/);assert.match(bond.boundary,/成效已实现/);
 const esi=bio.cases.find(c=>c.id==='esi-eagles-ecosystem-risk')!;assert.match(esi.stage,/历史判决/);assert.match(esi.boundary,/未来计划投入分列/);
 const clorox=circ.cases.find(c=>c.id==='clorox-ocean-plastic-claims')!;assert.match(clorox.summary,/825万澳元/);assert.match(clorox.boundary,/罚款.*非企业全部损失/);
 const ingka=circ.cases.find(c=>c.id==='ingka-buyback-service')!;assert.match(ingka.boundary,/回购来源量.*不是全部再售出/);assert.match(ingka.boundary,/利润或减排量/);
 assert.equal(selectKnowledgeLearning(circ.cases,'中国','cn').length,1);assert.equal(selectKnowledgeLearning(circ.cases,'日本','jp').length,0);
});
test('China remains one navigation choice with mainland-only scope for this batch; EU is not imported into Japan',()=>{
 for(const z of['biodiversity','circular-economy']){const r=get(z),cn=selectKnowledgePolicies(r.policies,'中国','cn');assert.ok(cn.length);assert.ok(cn.every(p=>p.region==='中国大陆'));assert.ok(!selectKnowledgePolicies(r.policies,'日本','jp').some(p=>p.region==='欧盟'));}
 const b=get('biodiversity'),ins=resolveRegionalInsights(raw,'biodiversity',b.policies,day);assert.match(selectRegionalInsights(ins,'英国')[0].summary,/英格兰/);assert.match(selectRegionalInsights(ins,'中国')[0].summary,/草案/);
});
test('existing global layouts paginate regional references and use purpose-specific concise intros',()=>{
 for(const[z,count,text]of[['biodiversity',6,'从地点和业务活动'],['circular-economy',16,'沿设计、使用、回收']]as const){const r=get(z);const html=renderToStaticMarkup(createElement(KnowledgeLibrary,{policies:r.policies,selected:'全球',systems:r.groups,learning:r.cases}));assert.ok(html.includes(text));assert.ok(html.includes(`查看更多资料（${count}）`));assert.ok(!html.includes('先读国际原则与尽调方法'));}
});
