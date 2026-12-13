import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readStoredContents,readStories,readHotspots,readPipelineStatus,writePublicationBundle} from '../../lib/publication-store';
import {isWithinSourceScope} from '../../lib/pipeline/source-scope';
import {prefilterMaterial} from '../../lib/pipeline/prefilter';
import {scoreMaterialWithLlm} from '../../lib/pipeline/llm';
import {decideSelection} from '../../lib/pipeline/score';
import {understandMaterial} from '../../lib/pipeline/understand';
import {structureMaterial} from '../../lib/pipeline/structure';
import {emptyClusterFor,toPublishedItem} from '../../lib/pipeline/publication';
import {promptVersion} from '../../lib/pipeline/prompt';
import {isFeedEligible} from '../../lib/feed-policy';
import {sourceKey} from '../../lib/policy-context';
import type {ContentItem} from '../../lib/contracts/content';
import type {RawMaterial} from '../../lib/contracts/pipeline';
import type {SourceConfig} from '../../lib/pipeline/collect';
const dir='data/research/corporate-blogs-2026-12-14';
const copies=[
{slug:'energy-efficiency-reduce-emissions-intensity',title:'英伟达称提前完成两项减排目标，并宣布退出SBTi',topic:'温室气体排放',summary:'英伟达12月3日在官方博客表示，已提前达到两项原定于FY2030完成的科学碳目标，将退出SBTi，同时继续改善能效。公司称，相较FY2023，FY2026范围一及范围二市场法排放下降近85%；已售GPU使用阶段每单位算力排放强度从0.749降至0.185吨二氧化碳当量，超过75%的强度降幅目标。后者是范围三中特定类别的强度指标，不能据此判断范围三绝对排放总量下降；上述达标结论为公司自述。',lead:'英伟达宣布退出SBTi，称已提前达到两项减排目标。需要区分其范围一、二绝对排放与GPU使用阶段的排放强度，不能将强度下降理解为总排放下降。',reason:'退出目标验证机制与宣布提前达标同时发生，为审视企业后续目标更新、验证安排及绝对排放与强度指标的差异提供了具体案例。'},
{slug:'how-investment-in-rare-earth-recycling',title:'微软披露稀土回收投资进展：Cyclic商业化设施投运',topic:'废弃物管理',summary:'微软11月17日披露气候创新基金投资企业Cyclic Materials的进展：其位于美国亚利桑那州梅萨的首个商业规模稀土磁体回收设施开业，将从报废产品中回收稀土及其他关键材料。公司另计划在南卡罗来纳州建设回收与处理园区，预计2028年运营并创造90多个技术岗位。文章体现关键材料循环供应链的投资路径；项目计划和就业预期尚不是已实现成果，披露来自投资方。',reason:'商业化回收设施将关键矿产供应链与循环经济连接起来，可用于研究报废设备回收、供应链韧性及回收材料采购路径。'},
{slug:'ai-planet-accelerator-demo-day-2026',title:'谷歌披露AI气候与自然项目试点成果，涉及农业、碳移除与生态监测',topic:'气候风险',summary:'谷歌12月10日公布AI for the Planet加速项目进展，称16家亚太地区初创企业、非营利组织及研究团队的方案已进入现场测试或生产使用。案例涉及减少化肥、避免秸秆焚烧、土地覆盖制图、生物炭及红树林和物种监测。谷歌列举了小农田间试点、农村就业及监测设备部署数据；这些是项目参与方披露的结果，不能直接视为独立核证的减排量或普遍适用的效果。',reason:'具体部署案例有助于区分AI气候应用的实际试点与宣传，并为农业适应、生态监测和碳移除项目选择评估指标。'},
{slug:'granular-certificates-clean-energy-2026',title:'谷歌披露按小时清洁能源证书交易、登记系统与储能试点进展',topic:'温室气体排放',summary:'谷歌11月19日介绍按小时和地点追踪清洁电力的Granular Certificates进展。公司称，其持续参与美国PJM区域月度交易；支持的登记系统加速基金已向五家登记机构提供资助，其中一家完成可转移、核验和注销证书的技术里程碑，余下四家预计2027年初完成。谷歌还与储能及交易服务伙伴测试将太阳能电量转移至目标需求时段。相关证书有助于研究逐时匹配，但不能自动等同于企业已实现24小时无碳用电。',reason:'逐时交易、登记及储能案例为企业理解清洁电力匹配和避免重复计算提供了实施线索，需结合适用核算规则判断。'},
{slug:'new-water-stewardship-commitments',title:'谷歌公布数据中心水资源管理承诺，涉及水补给、基础设施和信息公开',topic:'水资源管理',summary:'谷歌11月19日公布五项水资源管理承诺，包括2030年前场址补给水量超过消耗量、协助更新社区供排水设施、在高风险流域采用风冷或回用水、公开年度用水及寻找替代水源。公司称，2025年已补给超过70亿加仑水，165个项目分布于97个流域，并累计承诺超过5亿美元支持水务基础设施。项目全面实施后的预计补给量属于未来预期；公司披露不等于所有项目已完工或当地水风险已消除。',reason:'场址用水、流域风险与社区水务承诺相结合，为数据中心水风险识别、替代水源和项目绩效披露提供了管理参照。'}];
async function main(){
 const input=JSON.parse(readFileSync(`${dir}/input.json`,'utf8'));
 const sources:SourceConfig[]=JSON.parse(readFileSync('data/sources.json','utf8')).sources;
 const contents=readStoredContents(),stories=readStories(),status=readPipelineStatus();if(!status)throw Error('Missing status');
 const added:ContentItem[]=[],results:any[]=[];
 for(const row of input.rows){const m:RawMaterial=row.material,source=sources.find(x=>x.id===row.sourceId&&x.enabled!==false),copy=copies.find(x=>m.articleUrl?.includes(x.slug));if(!source||!copy)throw Error('Unregistered material');
  if(contents.some(x=>sourceKey(x.articleUrl||x.sourceUrl)===sourceKey(m.articleUrl!))){results.push({id:m.id,status:'already_collected'});continue;}
  if(!isWithinSourceScope(m,source.scope))throw Error('Source scope rejected '+m.id);
  const prefilter=prefilterMaterial(m);if(prefilter.label==='BLOCK'){results.push({id:m.id,status:'blocked',prefilter});continue;}
  const evidence=row.metadataEvidence;if(evidence.rssDate!==m.publishedAt||Date.parse(evidence.articleDate)!==Date.parse(m.publishedAt)&&evidence.articleDate!==m.publishedAt.slice(0,10))throw Error('Original dates differ');
  m.esgTopic=copy.topic;m.content={...m.content,titleZh:copy.title,summaryZh:copy.summary,leadZh:copy.lead,body:m.body,firstCollectedAt:input.checkedAt,esgTopic:copy.topic};
  const path=`${dir}/${m.id}-scoring.json`;
  const hash=createHash('sha256').update(JSON.stringify(m)).digest('hex');
  let record:any;
  if(existsSync(path)){record=JSON.parse(readFileSync(path,'utf8'));if(record.materialHash!==hash)throw Error('Scored material changed');}
  else{const runs=await scoreMaterialWithLlm(m),decision=decideSelection(runs,row.sourceTier);record={materialHash:hash,sourceId:source.id,url:m.articleUrl,publishedAt:m.publishedAt,prefilter,scope:true,runs,decision,scoredAt:new Date().toISOString(),promptVersion:promptVersion(['selection-score'])};writeFileSync(path,JSON.stringify(record,null,2)+'\n');}
  if(record.runs.some((x:any)=>x.method!=='llm'))throw Error('Both production scores required; do not retry for a higher score');
  const understanding=understandMaterial(m,row.sourceTier);understanding.editorialJudgment=record.decision.selected?copy.reason:'';
  const story=emptyClusterFor(m,source.id),item=toPublishedItem({material:m,sourceTier:row.sourceTier,prefilter,decision:record.decision,understanding,fact:structureMaterial(m),legacySelected:false},story,{promptVersion:promptVersion(['content-understanding','structure','selection-score','recommend-reason'])});
  added.push(item);stories.push(story);results.push({id:item.id,url:item.articleUrl,title:item.titleZh,publishedAt:item.publishedAt,score:item.pipeline?.score,scores:record.runs.map((x:any)=>x.score),selected:item.recommended,public:isFeedEligible(item)});console.log(JSON.stringify(results.at(-1)));
 }
 if(!added.length)throw Error('No new material; no publication mutation');
 const updated=[...contents,...added].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));const finishedAt=new Date().toISOString();
 const sourceRuns=[...status.sourceRuns];for(const source of sources.filter(x=>input.rows.some((r:any)=>r.sourceId===x.id))){const rows=input.rows.filter((r:any)=>r.sourceId===source.id);sourceRuns.push({id:source.id,name:source.name,type:source.type,lastFetchAt:input.checkedAt,state:'ok',count:rows.length,rawCount:rows.length,error:'',warning:'分类RSS；原文日期/正文已核对；30天及篇数预算保留',channel:'rss',fallbackUsed:false});}
 writePublicationBundle({version:status.pipelineVersion,generatedAt:finishedAt,contents:updated,stories,hotspots:readHotspots(),status:{...status,finishedAt,rawCount:status.rawCount+added.length,passedPrefilter:status.passedPrefilter+added.length,scoredCount:status.scoredCount+added.length,selectedCount:updated.filter(x=>x.recommended).length,storyCount:stories.length,sourceCount:sourceRuns.length,sourceRuns,warnings:[...status.warnings,'用户授权接入NVIDIA/Microsoft/Google可持续分类RSS并补采近30天遗漏；公司自述保留归属，旧模型双评，无日期提新、分数覆盖或门槛变动。']}});
 writeFileSync(`${dir}/results.json`,JSON.stringify({checkedAt:input.checkedAt,scope:'三个官方分类RSS近30天的有限抽查，不代表全部企业全球覆盖',results,excluded:[{url:'https://blog.google/innovation-and-ai/infrastructure-and-cloud/global-network/american-farm-bureau-federation-partnership/',reason:'分类RSS含一般连通性合作，未通过ESG关键词入口，不采入'},{url:'https://sustainability.aboutamazon.com/news',reason:'入口HTTP404，不启用'}]},null,2)+'\n');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
