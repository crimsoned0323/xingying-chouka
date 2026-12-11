(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.HoshiEvidenceRating=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const TIERS=Object.freeze(['N','R','SR','SSR','UR']);
  const WEIGHTS=Object.freeze({history:35,awards:30,releases:25,group:10});
  const HISTORY=Object.freeze({none:0,documented:5,recognized:15,landmark:25,enduring:35});
  const AWARDS=Object.freeze({none:0,nominee:6,'category-winner':14,'major-winner':24,'top-honor':30});
  const GROUP=Object.freeze({none:0,member:6,'founding-member':8,leader:10});
  const THRESHOLDS=Object.freeze({N:0,R:25,SR:45,SSR:65,UR:85});
  const RELEASE_BANDS=Object.freeze([{count:0,points:0},{count:1,points:3},{count:25,points:8},{count:75,points:13},{count:150,points:19},{count:300,points:25}].map(Object.freeze));
  const GROUP_NAMES=new Set(['Ebisu Muscats','恵比寿マスカッツ','惠比寿麝香葡萄']);
  const HISTORY_KINDS=new Set(['historical-retrospective','industry-milestone']);
  const SOURCE_TYPES=new Set(['primary','editorial','reference','database']);
  const FACT_TAGS=Object.freeze({
    retired:['career-retired','有公开引退经历','career'],returned:['career-returned','有公开复出经历','career'],
    'acting-credit':['acting-credit','有影视表演经历','career'],
    'music-credit':['music-credit','有音乐活动经历','career'],
    'hosting-credit':['hosting-credit','有主持经历','career'],
    'award-winner':['award-winner','有获奖记录','awards'],
    'award-nominee':['award-nominee','有提名记录','awards'],
    'group-member':['group-member','麝香葡萄成员经历','group'],
    'group-leader':['group-leader','麝香葡萄队长经历','group']
  });
  const TAG_VOCABULARY=Object.freeze({
    ...Object.fromEntries(Object.values(FACT_TAGS).map(([id,label,category])=>[id,Object.freeze({label,category})])),
    'group-founding-member':Object.freeze({label:'麝香葡萄创始成员经历',category:'group'}),
    'major-award':Object.freeze({label:'有重要奖项记录',category:'awards'}),
    'historical-distinction':Object.freeze({label:'历史典藏证据达标',category:'history'}),
    'releases-deduped':Object.freeze({label:'有去重原创作品统计',category:'data'}),
    'releases-lower-bound':Object.freeze({label:'原创作品数量仅为已核验下界',category:'data'}),
    'catalog-count-only':Object.freeze({label:'仅有网站收录量，未作发片量计分',category:'data'}),
    'evidence-incomplete':Object.freeze({label:'评级证据待补充',category:'data'}),
    'evidence-complete':Object.freeze({label:'四维评级证据齐备',category:'data'}),
    'rating-formal':Object.freeze({label:'证据规则已定档',category:'data'}),
    'rating-provisional':Object.freeze({label:'品级暂定',category:'data'}),
    'rating-unrated':Object.freeze({label:'待证据评级',category:'data'}),
    'portrait-reviewed':Object.freeze({label:'有已审核肖像',category:'image'}),
    'portrait-missing':Object.freeze({label:'暂无已审核肖像',category:'image'})
  });
  const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
  const text=value=>typeof value==='string'&&value.trim().length>0;
  const count=value=>Number.isSafeInteger(value)&&value>=0;
  const unique=values=>[...new Set(values)].sort();
  function validUrl(value){try{return ['https:','http:'].includes(new URL(value).protocol);}catch{return false;}}
  function sourceIndex(profile){
    const input=Array.isArray(profile?.sources)?profile.sources:[],occurrences=new Map(),sources=new Map();
    input.forEach(source=>{if(object(source)&&text(source.id))occurrences.set(source.id,(occurrences.get(source.id)||0)+1);});
    input.forEach(source=>{
      if(object(source)&&occurrences.get(source.id)===1&&text(source.title)&&text(source.publisher)&&validUrl(source.url)
        &&typeof source.accessedAt==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(source.accessedAt))sources.set(source.id,source);
    });
    return sources;
  }
  function evidenceFor(entry,sources){
    if(!object(entry)||entry.status!=='verified'||!Array.isArray(entry.evidence))return [];
    return entry.evidence.filter(item=>object(item)&&text(item.claim)&&sources.has(item.sourceId))
      .map(item=>({sourceId:item.sourceId,claim:item.claim,...(text(item.kind)?{kind:item.kind}:{})}));
  }
  function independentHistoricalEvidence(evidence,sources){
    const groups=new Set();
    for(const item of evidence){
      const source=sources.get(item.sourceId);
      if(HISTORY_KINDS.has(item.kind)&&['primary','editorial'].includes(source?.type))
        groups.add(String(source.independentGroup||source.publisher).trim().toLowerCase());
    }
    return [...groups].sort();
  }
  function unknown(key,reason){return {status:'unknown',weight:WEIGHTS[key],points:null,min:0,max:WEIGHTS[key],evidence:[],sourceIds:[],reason};}
  function assessed(key,points,evidence,extra={}){
    return {status:'verified',weight:WEIGHTS[key],points,min:points,max:points,evidence,sourceIds:unique(evidence.map(item=>item.sourceId)),...extra};
  }
  function historyDimension(profile,sources){
    const entry=profile.history,evidence=evidenceFor(entry,sources);
    if(!evidence.length||!Object.hasOwn(HISTORY,entry.level)||!text(entry.rationale))return unknown('history','缺少经复核的历史评价、理由或可追溯来源。');
    const independentGroups=independentHistoricalEvidence(evidence,sources);
    if(entry.level==='enduring'&&independentGroups.length<2)return unknown('history','持续历史认可需要至少两家独立可靠来源明确支持历史回顾或行业里程碑。');
    if(entry.level==='landmark'&&!independentGroups.length)return unknown('history','标志性里程碑需要可靠原始来源或编辑报道明确支持，普通履历不足以代替。');
    if(entry.level==='none'&&!text(entry.scope))return unknown('history','未发现历史认可的结论需要明确检索范围，缺资料不能记零。');
    return assessed('history',HISTORY[entry.level],evidence,{level:entry.level,rationale:entry.rationale,independentGroups});
  }
  function awardsDimension(profile,sources){
    const entry=profile.awards,evidence=evidenceFor(entry,sources);
    if(!evidence.length||!Object.hasOwn(AWARDS,entry.level)||!text(entry.eraContext)||!text(entry.rationale))return unknown('awards','奖项需要来源、评审说明与主办方／年代／类别语境；不按奖项数量累加。');
    if(entry.level==='none'&&!text(entry.scope))return unknown('awards','未获符合标准奖项的结论需要明确检索范围，缺资料不能记零。');
    return assessed('awards',AWARDS[entry.level],evidence,{level:entry.level,eraContext:entry.eraContext,rationale:entry.rationale});
  }
  function releasesDimension(profile,sources){
    const entry=profile.releases,evidence=evidenceFor(entry,sources);
    const observedCounts={originalUniqueCount:null,compilationCount:null,rereleaseCount:null,catalogEntryCount:null};
    if(object(entry))for(const key of Object.keys(observedCounts))if(count(entry[key]))observedCounts[key]=entry[key];
    if(!evidence.length||!count(entry.originalUniqueCount)||!text(entry.dedupeMethod)||typeof entry.complete!=='boolean')
      return {...unknown('releases','需核验去重的原创作品数及去重口径；合集、再发行、网站收录量不计入原创发片量。'),observedCounts};
    const points=RELEASE_BANDS.filter(band=>entry.originalUniqueCount>=band.count).at(-1).points;
    if(entry.originalUniqueCount===0&&!entry.complete)return {...unknown('releases','未收集到作品不等于没有作品，零条下界不足以计分。'),observedCounts};
    const upper=entry.complete?points:WEIGHTS.releases;
    return assessed('releases',points,evidence,{points:points===upper?points:null,min:points,max:upper,
      exact:points===upper,complete:entry.complete,dedupeMethod:entry.dedupeMethod,observedCounts});
  }
  function groupDimension(profile,sources){
    const entry=profile.group,evidence=evidenceFor(entry,sources);
    if(!evidence.length||!Object.hasOwn(GROUP,entry.role)||!GROUP_NAMES.has(entry.name))return unknown('group','惠比寿麝香葡萄任职需要明确团体、角色和来源。');
    if(entry.role==='none'&&!text(entry.scope))return unknown('group','未任职需要明确核验范围，未知不记零。');
    return assessed('group',GROUP[entry.role],evidence,{role:entry.role,name:'Ebisu Muscats',tenures:Array.isArray(entry.tenures)?entry.tenures.filter(object).map(({from,to})=>({from:from??null,to:to??null})):[]});
  }
  function tierFor(score){return TIERS.filter(tier=>score>=THRESHOLDS[tier]).at(-1);}
  function evaluate(profile={}){
    if(!object(profile))profile={};
    const sources=sourceIndex(profile),dimensions={history:historyDimension(profile,sources),awards:awardsDimension(profile,sources),releases:releasesDimension(profile,sources),group:groupDimension(profile,sources)};
    const list=Object.values(dimensions),min=list.reduce((sum,item)=>sum+item.min,0),max=list.reduce((sum,item)=>sum+item.max,0);
    const coverage=list.reduce((sum,item)=>sum+(item.status==='verified'?item.weight:0),0)/100;
    const completeCoverage=list.reduce((sum,item)=>sum+(item.status==='verified'&&item.min===item.max?item.weight:0),0)/100;
    const {history,awards}=dimensions;
    const historical=history.level==='enduring'&&history.independentGroups.length>=2&&awards.min>=24;
    const modern=min>=THRESHOLDS.UR&&history.min>=25&&awards.min>=24;
    // Unknown dimensions retain their full possible contribution. Known values
    // stay on the fixed 100-point scale; missing weights are never redistributed.
    const possibleModern=max>=THRESHOLDS.UR&&history.max>=25&&awards.max>=24;
    let lower=tierFor(min),upper=tierFor(max);
    if(lower==='UR'&&!modern)lower='SSR';
    if(upper==='UR'&&!possibleModern)upper='SSR';
    const coreKnown=['history','awards','releases'].filter(key=>dimensions[key].status==='verified').length;
    let rarity=null,provisionalRarity=null,path=null;
    if(historical){rarity='UR';path='historical-distinction';}
    else if(modern){rarity='UR';path='score';}
    else if(lower===upper&&coreKnown===3){rarity=lower;path='score';}
    else if(coreKnown>=2&&min>=THRESHOLDS.R)provisionalRarity=lower;
    const status=rarity?'formal':provisionalRarity?'provisional':'unrated';
    const reasons=[];
    if(historical)reasons.push('历史典藏路线：两家以上独立可靠来源支持持续历史认可，并有经年代语境核验的重要荣誉；不要求精确原创发片量或团体任职。');
    else if(modern)reasons.push('综合成就路线：固定权重分数下界达到85，且历史地位至少25分、奖项至少24分；团体不是必要条件。');
    else if(rarity)reasons.push('当前已核验三项核心维度，并且未确定信息的可能分值不会改变档位。');
    else reasons.push('现有证据不足以确定正式品级；暂定档仅表示已支持的分数下界，不把缺失资料按零计分。');
    if(coverage<1)reasons.push('缺失维度保留未知区间，固定权重不重新分配。');
    if(dimensions.releases.status==='verified'&&!dimensions.releases.complete)reasons.push('原创作品数仅为已核验下界；更多作品仍可能提高产出分。');
    return {version:1,status,rarity,provisionalRarity,path,score:min===max?min:null,scoreRange:{min,max},
      coverage,completeCoverage,dimensions,reasons,sourceIds:unique(list.flatMap(item=>item.sourceIds))};
  }
  function deriveTags(person={},profile={},rating=evaluate(profile)){
    const sources=sourceIndex(profile),tags=new Map();
    function add(id,sourceIds=[],dynamic){
      const definition=TAG_VOCABULARY[id]||dynamic;if(!definition)return;
      const previous=tags.get(id);tags.set(id,{id,label:definition.label,category:definition.category,sourceIds:unique([...(previous?.sourceIds||[]),...sourceIds])});
    }
    for(const fact of Array.isArray(profile?.facts)?profile.facts:[]){
      const evidence=evidenceFor(fact,sources);if(!evidence.length)continue;
      const ids=evidence.map(item=>item.sourceId);
      if(fact.type==='debut'&&Number.isSafeInteger(fact.year)&&fact.year>=1900&&fact.year<=2100){
        const decade=Math.floor(fact.year/10)*10;add('debut-'+decade,ids,{label:decade+'年代出道',category:'era'});
      }else if(Object.hasOwn(FACT_TAGS,fact.type)){
        if(['group-member','group-leader'].includes(fact.type)&&!GROUP_NAMES.has(fact.group))continue;
        add(FACT_TAGS[fact.type][0],ids);
      }
    }
    const {awards,releases,group}=rating.dimensions;
    if(awards.status==='verified'&&awards.min>0){add(awards.level==='nominee'?'award-nominee':'award-winner',awards.sourceIds);if(awards.min>=24)add('major-award',awards.sourceIds);}
    if(group.status==='verified'&&group.min>0){add('group-member',group.sourceIds);if(group.role==='leader')add('group-leader',group.sourceIds);if(group.role==='founding-member')add('group-founding-member',group.sourceIds);}
    if(rating.path==='historical-distinction')add('historical-distinction',rating.sourceIds);
    if(releases.status==='verified'){add('releases-deduped',releases.sourceIds);if(!releases.complete)add('releases-lower-bound',releases.sourceIds);}
    else if(releases.observedCounts?.catalogEntryCount!==null&&releases.observedCounts?.catalogEntryCount!==undefined){
      const ids=evidenceFor(profile.releases,sources).map(item=>item.sourceId);if(ids.length)add('catalog-count-only',ids);
    }
    add(rating.completeCoverage===1?'evidence-complete':'evidence-incomplete');
    add('rating-'+rating.status);
    add(person?.portrait?.reviewed===true?'portrait-reviewed':'portrait-missing');
    return [...tags.values()].sort((a,b)=>a.id.localeCompare(b.id,'en'));
  }
  function profileIndex(profiles){
    if(Array.isArray(profiles))return new Map(profiles.filter(object).filter(profile=>text(profile.id)).map(profile=>[profile.id,profile]));
    if(object(profiles)&&Array.isArray(profiles.profiles))return profileIndex(profiles.profiles);
    if(object(profiles))return new Map(Object.entries(profiles).filter(([,profile])=>object(profile)));
    return new Map();
  }
  function rate(people,profiles=[]){
    if(!Array.isArray(people))throw new TypeError('人物列表必须为数组');
    const index=profileIndex(profiles);
    return people.map(person=>{const profile=index.get(person.id)||{},evidenceRating=evaluate(profile);return {...person,evidenceRating,tags:deriveTags(person,profile,evidenceRating)};});
  }
  function selectGameRarity(legacyPerson,evidenceRating){
    if(evidenceRating?.status==='formal'&&TIERS.includes(evidenceRating.rarity))return {rarity:evidenceRating.rarity,status:'formal',eligible:true};
    if(legacyPerson?.eligible!==false&&TIERS.includes(legacyPerson?.rarity))return {rarity:legacyPerson.rarity==='UR'?'SSR':legacyPerson.rarity,status:'provisional',eligible:true};
    return {rarity:'UNRATED',status:'unrated',eligible:false};
  }
  const metadata=Object.freeze({
    version:1,title:'可追溯职业证据评级',weights:WEIGHTS,thresholds:THRESHOLDS,
    historyLevels:HISTORY,awardLevels:AWARDS,groupLevels:GROUP,releaseBands:RELEASE_BANDS,
    history:'历史地位35分：明确职业记录5、行业认可15、标志性里程碑25、持续历史认可35。里程碑需可靠原始或编辑来源；持续认可需至少两家独立来源明确支持历史回顾或行业里程碑。百科版本数、照片和纯职业年限不作为历史地位证据。',
    awards:'奖项30分：提名6、专业类别获奖14、重要类别主奖24、顶级综合奖或职业荣誉30。仅取人工按当时主办方、评选范围、类别地位核验后的最高层级，不累计奖项数量，不声称不同年代奖项本来等价。',
    releases:'原创产出25分：去重原创作品0/1/25/75/150/300部对应0/3/8/13/19/25分。统一为本产品的产出分档，不表示跨年代生产条件相同；它不是历史典藏UR的必要条件。合集、重复发行和网站总收录量分别记录，不加入原创数量。非完整清单仅提供评分下界。',
    group:'惠比寿麝香葡萄任职10分：经核验成员6、创始成员8、队长10；取最高角色，不累计任职次数。无资料未知，明确核验无任职才为0；团体非UR必要条件。',
    tiers:'N 0–24：基础职业记录；R 25–44：有可追溯认可；SR 45–64：多项职业成就；SSR 65–84：显著职业成就；UR 85起且满足核心证据门槛，或通过独立历史典藏路线。N仅可在足够完整证据使区间明确落档时正式授予，资料不足不会批量降N。',
    ur:'两条独立路线：①历史典藏：持续历史认可35分，两家独立primary/editorial来源明确历史回顾/里程碑，重要奖项≥24分；②综合成就：固定总分下界≥85、历史≥25、奖项≥24。两条均无需团体任职，历史路线无需原创发片精确数量。',
    missing:'固定100分权重；未知维度显示0至该权重的可能区间，不当作观察到的零，也不重分配权重。score仅在所有分值确定时提供。coverage表示有经复核证据的权重占比，completeCoverage表示分值完全确定的权重占比，均不是事实正确性的概率。',
    provisional:'正式非UR需要三项核心维度均有已核验证据且分数区间不跨档。其他只输出暂定下界或待评级。展示层可另用旧评级暂定展示，但旧UR必须封顶SSR，旧分数须明确归属旧算法。',
    trust:'引擎检查证据结构、来源引用与规则，不能自动证明网页内容支持结论。status=verified、层级、独立来源组、去重口径均由采证复核者负责；本模块不代表全行业资料已完成核验。',
    tags:'仅派生经复核的职业事实、出道年代、奖项、团体、职业经历及资料/图片状态。未列入受控词表的事实不派生标签；不推断外貌、身材、性偏好、私生活或照片身份。',
    sourceTypes:Object.freeze([...SOURCE_TYPES]),factTypes:Object.freeze(['debut',...Object.keys(FACT_TAGS)]),
    disclaimer:'这是收藏游戏的透明分档规则，不是人物价值、颜值、性吸引力或全行业客观排名。'
  });
  return Object.freeze({evaluate,rate,deriveTags,selectGameRarity,metadata,TAG_VOCABULARY,WEIGHTS,THRESHOLDS});
});
