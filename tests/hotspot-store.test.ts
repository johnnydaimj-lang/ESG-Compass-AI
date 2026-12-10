import assert from "node:assert/strict";
import test from "node:test";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import type {ContentItem} from "../lib/contracts/content";
const shanghaiDay=(value:string)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai"}).format(new Date(value));

test("public store rejects stale hot JSON and rechecks a historical daily at its own date", async()=>{
  const dir=mkdtempSync(join(tmpdir(),"esg-hot-store-")),cwd=process.cwd();
  try {
    const pub=join(dir,"data","publication");mkdirSync(pub,{recursive:true});
    const at=new Date(),date=at.toISOString();
    const a:ContentItem={id:"a",title:"Regulator issues new corporate climate reporting requirements",titleZh:"监管机构公布企业气候报告新规",
      summary:"Original report",summaryZh:"适用公司需要按照新的核算边界准备排放数据，明确内部责任与报告期间，并核对原始文件中的具体实施节点。",
      contentType:"政策",region:"全球",esgTopic:"气候风险",importanceLevel:"高",sourceName:"A",sourceUrl:"https://example.com/",articleUrl:"https://example.com/report/a",publishedAt:date,recommended:true,
      pipeline:{score:80,scorePass:true,sourceTier:"T2",scoreThreshold:75,storyId:"s",heat:99,tags:[],pipelineVersion:"test"}};
    const b={...a,id:"b",title:"Climate disclosure rules change the reporting timetable for listed businesses",sourceName:"B",articleUrl:"https://another.org/report/b"};
    const story={id:"s",rootId:"a",title:"old",digest:"old",latest:"old",memberIds:["a","b"],facts:[],participants:["channels-a","channels-b"],firstPublishedAt:date,latestPublishedAt:date,heat:999,relations:[{memberId:"a",relation:"SAME_OCCURRENCE",confidence:1},{memberId:"b",relation:"SAME_OCCURRENCE",confidence:0.98}]};
    writeFileSync(join(pub,"contents.json"),JSON.stringify([a,b]));
    writeFileSync(join(pub,"stories.json"),JSON.stringify([story]));
    writeFileSync(join(pub,"hotspots.json"),JSON.stringify([{...story,id:"fake-hotspot"}]));
    writeFileSync(join(pub,"daily.json"),JSON.stringify({date:shanghaiDay(date),generatedAt:date,highlights:[],sections:[],stories:[{id:"s",title:"old",summary:"old"},{id:"fake-hotspot",title:"fake"}]}));
    process.chdir(dir);const store=await import("../lib/publication-store");process.chdir(cwd);
    assert.deepEqual(store.readHotspots().map(s=>s.id),["s"]);
    assert.equal(store.readDaily()!.stories.length,1);
    assert.equal(store.readDaily()!.stories[0].title,a.titleZh);
    const expired=[a,b].map(i=>({...i,publishedAt:new Date(at.getTime()-72*3600000).toISOString()}));
    writeFileSync(join(pub,"contents.json"),JSON.stringify(expired));
    assert.deepEqual(store.readHotspots(),[],"stored heat cannot keep expired items public");
    const historicalDate=expired[0].publishedAt;
    writeFileSync(join(pub,"daily.json"),JSON.stringify({date:shanghaiDay(historicalDate),generatedAt:historicalDate,highlights:[],sections:[],stories:[{id:"s",title:"old",summary:"old"}]}));
    assert.equal(store.readDaily()!.stories.length,1,"historical edition is not filtered by today's window");
  } finally {process.chdir(cwd);rmSync(dir,{recursive:true,force:true});}
});
