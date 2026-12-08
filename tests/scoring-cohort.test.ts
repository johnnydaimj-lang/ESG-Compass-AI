import assert from "node:assert/strict";
import test from "node:test";
import type {ContentItem} from "../lib/contracts/content";
import {assignScoringCohort,createScoringBaseline,firstCollectionTime} from "../lib/pipeline/scoring-cohort";
const cutoff="2026-12-18T10:00:00+08:00",now="2026-12-18T10:10:00+08:00";
const old={id:"old",articleUrl:"https://example.com/old",contentType:"政策",publishedAt:"2026-12-01T10:00:00+08:00"} as ContentItem;
const fresh={...old,id:"fresh",articleUrl:"https://example.com/fresh",publishedAt:"2026-12-18T10:01:00+08:00",firstCollectedAt:"2026-12-18T10:02:00+08:00"};
const options={candidateVersion:"candidate-frozen-test",activationAt:cutoff,baseline:createScoringBaseline([old],cutoff),now};

test("legacy IDs and canonical URL aliases keep old scoring after body/date changes",()=>{
 assert.equal(assignScoringCohort({...old,body:"new body",publishedAt:fresh.publishedAt,firstCollectedAt:now},options).cohort,"legacy");
 assert.equal(assignScoringCohort({...fresh,articleUrl:"https://example.com/old?utm_source=search"},options).cohort,"legacy");
 const sourceOnly={...old,articleUrl:undefined,sourceUrl:"https://example.com/old"};
 assert.equal(assignScoringCohort({...fresh,articleUrl:sourceOnly.sourceUrl},{...options,baseline:createScoringBaseline([sourceOnly],cutoff)}).cohort,"legacy");
 assert.equal(firstCollectionTime({...fresh,articleUrl:sourceOnly.sourceUrl},[sourceOnly],now),undefined);
});
test("only post-activation new policy publications with first collection times are candidates",()=>{
 assert.equal(assignScoringCohort(fresh,options).cohort,"candidate");
 assert.equal(assignScoringCohort({...fresh,publishedAt:old.publishedAt},options).cohort,"legacy");
 assert.equal(assignScoringCohort({...fresh,firstCollectedAt:old.publishedAt},options).cohort,"legacy");
 assert.equal(assignScoringCohort({...fresh,contentType:"行业"},options).cohort,"legacy");
});
test("target dates alone do not activate; baseline is required and tampering fails closed",()=>{
 assert.equal(assignScoringCohort(fresh,{...options,activationAt:undefined}).cohort,"legacy");
 assert.equal(assignScoringCohort(fresh,{...options,now:"2026-12-18T09:59:00+08:00"}).cohort,"legacy");
 assert.equal(assignScoringCohort(fresh,{...options,baseline:undefined}).cohort,"hold");
 assert.equal(assignScoringCohort(fresh,{...options,now:"invalid"}).cohort,"hold");
 assert.equal(assignScoringCohort(fresh,{...options,baseline:{...options.baseline,contentIds:[]}}).cohort,"hold");
 assert.throws(()=>createScoringBaseline([old],"2026-12-18"));
});
test("missing or future dates and discovery-only URLs are held",()=>{
 for(const patch of [{firstCollectedAt:undefined},{publishedAt:"invalid"},{publishedAt:"2026-12-19T10:00:00+08:00"},{articleUrl:"https://news.google.com/rss/articles/abc"}])
  assert.equal(assignScoringCohort({...fresh,...patch},options).cohort,"hold");
});
test("first collection time is immutable across ID aliases and retries; legacy timestamps are not fabricated",()=>{
 assert.equal(firstCollectionTime(fresh,[],now),now);
 assert.equal(firstCollectionTime({...fresh,id:"alias"},[fresh],now),fresh.firstCollectedAt);
 assert.equal(firstCollectionTime({...old,firstCollectedAt:now},[old],now),undefined);
 const unchanged=JSON.stringify([fresh,old]);firstCollectionTime(fresh,[fresh,old],now);assert.equal(JSON.stringify([fresh,old]),unchanged);
});
test("persisted model assignments survive prompt changes and retry; identity changes are held",()=>{
 const previous=assignScoringCohort(fresh,options);
 assert.deepEqual(assignScoringCohort(fresh,{...options,candidateVersion:"later-version",previous}),previous);
 assert.deepEqual(assignScoringCohort(fresh,{...options,activationAt:undefined,previous}),previous);
 assert.equal(assignScoringCohort({...fresh,articleUrl:"https://example.org/unrelated"},{...options,previous}).cohort,"hold");
});
