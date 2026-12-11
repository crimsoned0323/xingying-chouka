(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.HoshiPersonTags=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const CATEGORIES=Object.freeze({career:'职业路线',group:'团体身份',awards:'代表成就',era:'出道年代',measurements:'三围档案分组'});
  const MEASUREMENT_BANDS=Object.freeze({bust:{label:'胸围',cuts:[85,95]},waist:{label:'腰围',cuts:[60,65]},hips:{label:'臀围',cuts:[85,95]}});
  const DEFINITIONS=Object.freeze({
    ...Object.fromEntries(Object.entries(MEASUREMENT_BANDS).flatMap(([key,{label,cuts:[a,b]}])=>[
      [key+'-low',{label:label+' < '+a+' cm',category:'measurements',priority:0,summary:false}],
      [key+'-mid',{label:label+' '+a+'–<'+b+' cm',category:'measurements',priority:0,summary:false}],
      [key+'-high',{label:label+' ≥ '+b+' cm',category:'measurements',priority:0,summary:false}]
    ])),
    'novelist-credit':{label:'小说创作',category:'career',priority:96},
    'author-credit':{label:'写作出版',category:'career',priority:86},
    'comic-author-credit':{label:'漫画创作',category:'career',priority:92},
    'journalism-credit':{label:'记者经历',category:'career',priority:92},
    'photography-credit':{label:'摄影创作',category:'career',priority:88},
    'wrestling-credit':{label:'职业摔角经历',category:'career',priority:95},
    'former-idol':{label:'曾任偶像',category:'career',priority:94},
    'idol-credit':{label:'偶像经历',category:'career',priority:83},
    'music-credit':{label:'歌手经历',category:'career',priority:84},
    'acting-credit':{label:'影视演员经历',category:'career',priority:78},
    'hosting-credit':{label:'主持经历',category:'career',priority:87},
    'voice-credit':{label:'配音经历',category:'career',priority:88},
    'dancing-credit':{label:'舞蹈经历',category:'career',priority:80},
    'youtuber-credit':{label:'视频创作者',category:'career',priority:75},
    'business-credit':{label:'商业经营',category:'career',priority:82},
    'designer-credit':{label:'服饰设计',category:'career',priority:89},
    'director-credit':{label:'导演经历',category:'career',priority:85},
    'career-returned':{label:'复出经历',category:'career',priority:74},
    'career-retired':{label:'公开引退经历',category:'career',priority:40},
    'group-member':{label:'麝香葡萄成员经历',category:'group',priority:90},
    'group-leader':{label:'麝香葡萄队长经历',category:'group',priority:100},
    'group-founding-member':{label:'麝香葡萄创始成员',category:'group',priority:99},
    'group-ske48':{label:'SKE48 成员经历',category:'group',priority:98},
    'group-honey-popcorn':{label:'HONEY POPCORN 成员经历',category:'group',priority:91},
    'group-brw108':{label:'BRW108 成员经历',category:'group',priority:88},
    'group-sexy-j':{label:'SEXY-J 成员经历',category:'group',priority:88},
    'group-million-girls':{label:'Million Girls 成员经历',category:'group',priority:88},
    'award-dmm-best-actress':{label:'DMM 最优秀女优',category:'awards',priority:99},
    'award-fanza-best-actress':{label:'FANZA 最优秀女优',category:'awards',priority:99},
    'award-moodyz-best-actress':{label:'MOODYZ 最优秀女优',category:'awards',priority:99},
    'award-dmm-newcomer':{label:'DMM 最佳新人女优',category:'awards',priority:97},
    'award-broadcast-best-actress':{label:'放送大赏女优奖',category:'awards',priority:99},
    'award-broadcast-contribution':{label:'频道功劳奖',category:'awards',priority:97},
    'award-broadcast-most-appearances':{label:'最多出演女优奖',category:'awards',priority:97},
    'major-award':{label:'个人主奖得主',category:'awards',priority:97},
    'award-winner':{label:'行业获奖经历',category:'awards',priority:85},
    'award-nominee':{label:'行业奖项提名',category:'awards',priority:62}
  });
  // Exact curated QID/source pairs, never keyword matches over unreviewed biographies.
  const CURATED_AWARDS=Object.freeze({
    Q35429:['award-moodyz-best-actress','publisher-2020',2007,'最优秀女优'],
    Q22128111:['award-dmm-best-actress','dmm-history',2017,'最优秀女优'],
    Q9187572:['award-dmm-best-actress','award-2016',2016,'最优秀女优'],
    Q27150331:['award-dmm-best-actress','award-2018',2018,'最优秀女优'],
    Q11358559:['award-dmm-best-actress','dmm-history',2014,'最优秀女优'],
    Q17213630:['award-dmm-best-actress','dmm-history',2015,'最优秀女优'],
    Q43431475:['award-fanza-best-actress','profile-2020',2019,'最优秀女优'],
    Q24514420:['award-dmm-newcomer','dmm-history',2017,'最优秀新人女优'],
    Q8965460:['award-broadcast-best-actress','broadcast-2009',2009,'女演员奖'],
    Q3285138:['award-broadcast-best-actress','broadcast-2015',2015,'女演员奖'],
    Q9305078:['award-broadcast-best-actress','broadcast-2014',2014,'女演员奖'],
    Q287027:['award-broadcast-contribution','broadcast-2005',2005,'频道功劳奖'],
    Q937359:['award-broadcast-most-appearances','broadcast-2008',2008,'最多出演女优奖']
  });
  const FACT_MAP=Object.freeze({acting:'acting-credit',music:'music-credit',hosting:'hosting-credit',author:'author-credit',novelist:'novelist-credit','comic-author':'comic-author-credit',journalism:'journalism-credit',photography:'photography-credit',wrestling:'wrestling-credit',idol:'idol-credit','former-idol':'former-idol',voice:'voice-credit',dancing:'dancing-credit',youtuber:'youtuber-credit',business:'business-credit',designer:'designer-credit',director:'director-credit',retired:'career-retired',returned:'career-returned','award-winner':'award-winner','award-nominee':'award-nominee'});
  const unique=items=>[...new Set(items.filter(Boolean))];
  const url=value=>typeof value==='string'&&/^https?:\/\/[^\s<>"']+$/i.test(value)?value:null;
  const sort=(a,b)=>b.priority-a.priority||a.id.localeCompare(b.id,'en');
  const cleanEvidence=(evidence,sources)=> (Array.isArray(evidence)?evidence:[]).map(item=>{
    const linked=sources.get(item.sourceId),sourceUrl=url(item.sourceUrl)||url(linked?.url);
    const text=item.text||item.claim;
    return typeof text==='string'&&text.trim()&&sourceUrl?{sourceId:item.sourceId||null,sourceUrl,text:text.trim(),...(item.method?{method:item.method}:{})}:null;
  }).filter(Boolean);
  function build(person={},profile={}){
    const sources=new Map((profile.sources||[]).map(source=>[source.id,source]));
    const tags=new Map(),accepted=[];
    function add(id,evidence,status='source-stated',definition){
      const spec=DEFINITIONS[id]||definition;
      if(!spec||!evidence.length)return;
      const prior=tags.get(id),all=[...(prior?.evidence||[]),...evidence];
      const deduped=[...new Map(all.map(e=>[e.sourceUrl+'\n'+e.text,e])).values()];
      const sourceUrls=unique(deduped.map(e=>e.sourceUrl));
      tags.set(id,{id,...spec,status:prior?.status==='verified'||status==='verified'?'verified':'source-stated',sourceIds:unique(deduped.map(e=>e.sourceId)),sourceUrls,sourceUrl:sourceUrls[0],evidence:deduped});
    }
    const facts=[...(Array.isArray(person.tagFacts)?person.tagFacts:[]),...(Array.isArray(profile.facts)?profile.facts:[])];
    for(const fact of facts){
      if(!['verified','source-stated'].includes(fact.status))continue;
      const evidence=cleanEvidence(fact.evidence,sources);
      if(!evidence.length)continue;
      let id=FACT_MAP[fact.type]||fact.tagId||(DEFINITIONS[fact.type]?fact.type:null);
      // A controlled vocabulary is required; arbitrary article keywords cannot become tags.
      if(id&&DEFINITIONS[id]){add(id,evidence,fact.status);accepted.push({...fact,evidence});}
      if(fact.type==='debut'&&Number.isInteger(fact.year)&&fact.year>=1900&&fact.year<=2100){
        const decade=Math.floor(fact.year/10)*10;
        add('debut-'+decade,evidence,fact.status,{label:decade+'年代出道',category:'era',priority:30});accepted.push({...fact,evidence});
      }
    }
    const dimensions=person.evidenceRating?.dimensions;
    const group=profile.group;
    if(group?.status==='verified'&&['Ebisu Muscats','恵比寿マスカッツ','惠比寿麝香葡萄'].includes(group.name)){
      const evidence=cleanEvidence(group.evidence,sources);
      add('group-member',evidence,'verified');
      if(group.role==='leader')add('group-leader',evidence,'verified');
      if(group.role==='founding-member')add('group-founding-member',evidence,'verified');
    }
    if(dimensions?.awards?.status==='verified'&&dimensions.awards.min>0){
      const evidence=cleanEvidence(profile.awards?.evidence,sources);
      add(dimensions.awards.level==='nominee'?'award-nominee':'award-winner',evidence,'verified');
      if(dimensions.awards.min>=24)add('major-award',evidence,'verified');
      const curated=CURATED_AWARDS[person.id];
      if(curated&&profile.awards?.status==='verified'){
        const [tagId,sourceId,year,phrase]=curated;
        const exact=evidence.filter(item=>item.sourceId===sourceId&&item.text.includes(String(year))&&item.text.includes(phrase));
        if(exact.length){
          add(tagId,exact,'verified');Object.assign(tags.get(tagId),{years:[year],eraContext:profile.awards.eraContext||null});
          tags.delete('major-award');tags.delete('award-winner');
        }
      }
    }
    // A stated start of an activity period is not automatically an actual debut date.
    const career=person.careerOriginalText,year=person.careerStart,sourceUrl=url(person.careerSource);
    if(Number.isInteger(year)&&year>=1900&&year<=2100&&sourceUrl&&career?.value){
      const decade=Math.floor(year/10)*10,evidence=[{sourceUrl,sourceId:null,text:career.field+'：'+career.value,method:'stated-period-start'}];
      if(career.field==='デビュー'&&![...tags.keys()].some(id=>id.startsWith('debut-')))add('debut-'+decade,evidence,'source-stated',{label:decade+'年代出道',category:'era',priority:30});
      else if(![...tags.keys()].some(id=>id.startsWith('debut-'))&&career.field==='AV出演期間')add('industry-era-'+decade,evidence,'source-stated',{label:decade+'年代入行',category:'era',priority:25});
    }
    // Stronger, more specific labels replace their redundant counterparts on the card.
    if(tags.has('former-idol'))tags.delete('idol-credit');
    if(tags.has('novelist-credit'))tags.delete('author-credit');
    if(tags.has('major-award'))tags.delete('award-winner');
    if(tags.has('group-leader')||tags.has('group-founding-member')){
      // Keep group-member for compatible collection filters, but hide it from card summaries.
      if(tags.has('group-member'))tags.get('group-member').summary=false;
    }
    const profileTags=[],height=person.publicFacts?.height;
    const measurements=person.biography?.measurements;
    if(measurements?.unit==='cm'&&measurements.status==='source-stated'&&url(measurements.sourceUrl)){
      for(const [key,{label,cuts:[a,b]}] of Object.entries(MEASUREMENT_BANDS)){
        const value=measurements.value?.[key];
        if(!Number.isFinite(value)||value<35||value>180)continue;
        add(key+(value<a?'-low':value<b?'-mid':'-high'),[{sourceId:null,sourceUrl:measurements.sourceUrl,text:label+'：'+value+' cm；'+(measurements.asOf||'记录时间未注明')+'。来源历史档案值，不代表当前测量。',method:'explicit-measurement-band'}],'source-stated');
      }
    }
    if(height?.unit==='cm'&&Number.isFinite(height.value)&&height.value>=120&&height.value<=220&&url(height.sourceUrl)){
      const band=height.value<=155?'short':height.value<165?'mid':'tall';
      profileTags.push({id:'height-'+band,label:{short:'155 cm 及以下',mid:'大于155、低于165 cm',tall:'165 cm 及以上'}[band],category:'height',value:height.value,unit:'cm',status:'source-stated',priority:0,sourceIds:[],sourceUrls:[height.sourceUrl],sourceUrl:height.sourceUrl});
    }
    return {tags:[...tags.values()].sort(sort),profileTags,tagFacts:accepted};
  }
  function summary(tags,limit=3){
    const count=Number.isSafeInteger(limit)?Math.max(0,limit):3;
    return (Array.isArray(tags)?tags:[]).filter(tag=>tag.summary!==false).slice().sort(sort).slice(0,count);
  }
  const metadata=Object.freeze({version:'2.1',categories:CATEGORIES,definitions:DEFINITIONS,
    note:'人物标签呈现来源明确支持的职业路线、团体身份、成就、出道年代，以及公开三围的数值分组。三围是来源记载时的档案值，不代表当前测量，不推断外貌评价、性化角色或性偏好。百科自动抽取标为来源记载，精选核对证据另标已核验；二者均不参与品级评分。生日月份、资料完整度、图片状态不属于人物标签。缺失标签不表示没有该经历。'});
  return Object.freeze({build,summary,CATEGORIES,DEFINITIONS,FACT_MAP,metadata});
});
