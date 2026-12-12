(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.HoshiAchievements=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const TIERS=['N','R','SR','SSR','UR'];
  const GROUPS=Object.freeze([
    {id:'collection',title:'收藏足迹'}, {id:'activity',title:'相遇旅程'},
    {id:'labels',title:'厂牌巡礼'}, {id:'eras',title:'时代回声'},
    {id:'honors',title:'荣誉殿堂'}, {id:'careers',title:'另一面'}, {id:'themes',title:'主题拼图'}
  ].map(Object.freeze));
  // Every milestone gives one card. Higher badges keep an SR+ reward without
  // feeding guaranteed SSR packs back into the achievement/level reward loop.
  const REWARD_KINDS=['basic','basic','basic','superRare','superRare'];
  const EMPTY=[],cache=new WeakMap();
  const copy=value=>typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  const count=value=>Number.isSafeInteger(value)&&value>0?value:0;
  const strings=values=>[...new Set((Array.isArray(values)?values:[]).filter(v=>typeof v==='string'&&v.trim()).map(v=>v.trim()))];
  const normalizeLabel=value=>String(value||'').normalize('NFKC').replace(/[\s.・_-]+/g,'').toUpperCase();
  const labelOf=p=>strings((p.biography?.labels||[]).filter(x=>x&&typeof x.value==='string'&&/^https?:\/\//.test(x.sourceUrl||'')&&!/conflict|unknown|rejected/.test(x.status||'')).map(x=>normalizeLabel(x.value)));
  function yearOf(p){
    const entry=p.biography?.careerStart;
    if(!entry||!/^https?:\/\//.test(entry.sourceUrl||'')||/conflict|unknown|rejected/.test(entry.status||''))return null;
    const match=String(entry.value??'').match(/^(\d{4})(?:-\d{2}(?:-\d{2})?)?$/);
    const year=match?Number(match[1]):null;return year>=1900&&year<=2100?year:null;
  }
  const attributesOf=p=>(Array.isArray(p.specialAttributes)?p.specialAttributes:[]).filter(a=>a&&typeof a.id==='string'&&TIERS.includes(a.rarity));
  const attrFamily=a=>a.definitionId||a.id;
  // Fixed thresholds keep their claim keys when the pool grows. A variable
  // completion target always uses the same :complete key and pays only once.
  function stages(id,targets,maximum,startGrade=0){
    const goals=[...new Set(targets)].filter(n=>Number.isSafeInteger(n)&&n>0&&(maximum===null||n<=maximum)).sort((a,b)=>a-b);
    const rows=goals.map(target=>({target,key:`${id}:${target}`}));
    if(maximum!==null&&maximum>0&&!goals.includes(maximum))rows.push({target:maximum,key:`${id}:complete`,completion:true});
    // Keep old receipt keys while raising goals. Capped goals share one reward.
    const harder=[];
    rows.forEach((row,index)=>{
      const target=row.completion?row.target:Math.min(maximum===null?Infinity:maximum,row.target*3);
      const grade=Math.min(4,startGrade+index),prior=harder.find(stage=>stage.target===target);
      if(prior){prior.claimKeys.push(row.key);prior.grade=Math.max(prior.grade,grade);if(row.completion){prior.key=row.key;prior.completion=true;}}
      else harder.push({...row,target,grade,claimKeys:[row.key]});
    });
    return harder.map(({grade,...row},index)=>Object.freeze({...row,index,claimKeys:Object.freeze(row.claimKeys),rarity:TIERS[grade],reward:Object.freeze({kind:REWARD_KINDS[grade],count:1})}));
  }
  function compile(peopleInput,themesInput){
    const source=Array.isArray(peopleInput)?peopleInput:EMPTY;
    const themeSource=Array.isArray(themesInput)?themesInput:EMPTY;
    let byThemes=cache.get(source);if(!byThemes){byThemes=new WeakMap();cache.set(source,byThemes);}
    if(byThemes.has(themeSource))return byThemes.get(themeSource);
    const byId=new Map();
    for(const p of source){if(p?.id!=null&&p.eligible!==false&&TIERS.includes(p.rarity)&&!byId.has(String(p.id)))byId.set(String(p.id),p);}
    const people=[...byId.values()],facts=new Map(people.map(p=>[String(p.id),{rarity:p.rarity,labels:labelOf(p),year:yearOf(p),attrs:attributesOf(p)}]));
    const tracks=[],evaluators=new Map();
    const add=(id,group,title,description,unit,total,targets,evaluate,startGrade=0)=>{
      if(total!==null&&total<=0)return;
      const ladder=stages(id,targets,total,startGrade);if(!ladder.length)return;
      tracks.push(Object.freeze({id,group,title,name:title,description,unit,total,stages:Object.freeze(ladder)}));evaluators.set(id,evaluate);
    };
    const persons=(id,group,title,description,predicate,targets=[1,5,15,40],startGrade=0)=>{
      const ids=people.filter(p=>predicate(facts.get(String(p.id)),p)).map(p=>String(p.id));
      add(id,group,title,description,'位',ids.length,targets,s=>ids.reduce((n,key)=>n+Number(s.owned.has(key)),0),startGrade);
    };
    const attrPersons=(id,group,title,description,test,targets,startGrade=0)=>persons(id,group,title,description,f=>f.attrs.some(a=>test(attrFamily(a),a)),targets,startGrade);
    add('collection','collection','星图渐满','获得不同人物','位',people.length,[1,10,30,100,300,800,1600,3000],s=>s.owned.size);
    add('favorites','collection','心有所属','收藏已获得的人物','位',people.length,[1,5,20,50,100],s=>s.favorites.size);
    const tierGoals={N:[10,50,150,400,1000],R:[5,20,75,200,500],SR:[1,5,20,60,150],SSR:[1,3,10,25,50],UR:[1,3,6,12,20]};
    for(const rarity of TIERS)persons('rarity-'+rarity,'collection',`${rarity} 图鉴`,`获得不同 ${rarity} 人物`,f=>f.rarity===rarity,tierGoals[rarity]);
    const tierCount=new Set(people.map(p=>p.rarity)).size;
    add('rarity-spectrum','collection','五色相遇','收集不同品级','种',tierCount,[2,3,5],s=>s.tiers.size);
    add('draws','activity','星光长旅','累计获得卡片，重复也计入','张',null,[10,50,200,1000,5000],s=>count(s.state.total));
    add('level','activity','步步星阶','达到等级','级',null,[10,30,50,100,200],s=>count(s.state.level));
    for(const [id,title,description,field,targets] of [
      ['packs-opened','拆封时刻','累计打开卡包','packsOpened',[10,50,200,500,1500]],
      ['chests-opened','宝箱回响','累计领取宝箱','chestsOpened',[5,20,50,100,200]],
      ['free-claims','常来看看','领取免费补给','freeClaims',[3,10,30,60]],
      ['shelf-claims','货架寻宝','领取货架卡包','shelfClaims',[5,20,60,150]]
    ])add(id,'activity',title,description,'次',null,targets,s=>count(s.state.stats?.[field]));
    const allLabels=new Set([...facts.values()].flatMap(f=>f.labels));
    add('label-variety','labels','百家灯火','收集不同厂牌的公开记录','家',allLabels.size,[3,8,15,25],s=>s.labels.size);
    persons('label-traveler','labels','多方相逢','收集有至少五家厂牌记录的人物',f=>f.labels.length>=5,[5,20,60,150,400]);
    for(const [name,title] of [
      ['S1 NO.1 STYLE','S1 星光'],['MOODYZ','MOODYZ 聚场'],['SOD','SOD 相册'],['PRESTIGE','PRESTIGE 收藏'],
      ['IdeaPocket','IdeaPocket 印记'],['Madonna','Madonna 相遇'],['ATTACKERS','ATTACKERS 阵容'],
      ['E-BODY','E-BODY 画册'],['OPPAI','OPPAI 巡礼'],['Alice JAPAN','Alice JAPAN 时光']
    ])persons('label-'+normalizeLabel(name).toLowerCase(),'labels',title,`获得有 ${name} 厂牌记录的人物`,f=>f.labels.includes(normalizeLabel(name)),[5,20,60,150]);
    const years=new Set([...facts.values()].map(f=>f.year).filter(y=>y!==null));
    const decades=[...new Set([...years].map(y=>Math.floor(y/10)*10))].sort((a,b)=>a-b);
    add('debut-years','eras','星影编年','收集不同入行年份的公开记录','年',years.size,[5,10,20,35],s=>s.years.size);
    add('debut-decades','eras','穿越年代','收集不同入行年代','个',decades.length,[2,3,5],s=>s.decades.size);
    for(const decade of decades)persons('debut-'+decade,'eras',`${decade}年代`,`获得档案入行年份在 ${decade}–${decade+9} 年的人物`,f=>f.year!==null&&Math.floor(f.year/10)*10===decade,[5,20,60,150]);
    attrPersons('muscats','honors','麝香葡萄同台','收集已核实的团体成员与队长',id=>/^muscats-/.test(id),[1,5,15,30]);
    attrPersons('muscats-captains','honors','领队集结','收集团体队长或副队长',id=>/^muscats-(leader|deputy)$/.test(id),[1,3]);
    attrPersons('award-winners','honors','颁奖之夜','收集已获个人奖项的人物',id=>/^fanza-(best|new|other)$/.test(id)||id==='broadcast-award-actress',[1,5,15,30]);
    attrPersons('best-actresses','honors','荣光之巅','收集 FANZA 最佳女优得主',id=>id==='fanza-best',[1,3]);
    attrPersons('best-rookies','honors','初绽即闪耀','收集 FANZA 最佳新人得主',id=>id==='fanza-new',[1,3]);
    attrPersons('award-nominees','honors','星光提名','收集有正式 FANZA 提名属性的人物',id=>id==='fanza-nominee',[5,15,30]);
    attrPersons('ranking-stars','honors','榜上相逢','收集有半年榜或 JavDB 榜单属性的人物',id=>/^halfyear-sales-|^javdb-top/.test(id),[5,15,40,80]);
    attrPersons('lasting-stars','honors','长红印记','收集有三年上榜或三年长红属性的人物',id=>/^halfyear-career-/.test(id),[1,5,15]);
    persons('three-badges','honors','三枚勋章','收集至少三项不同属性的人物',f=>new Set(f.attrs.map(a=>a.id)).size>=3,[5,15,40]);
    const allAttributes=new Set([...facts.values()].flatMap(f=>f.attrs.map(attrFamily)));
    add('attribute-variety','honors','徽章博物馆','收集不同属性种类，同系列榜单按规则合并','种',allAttributes.size,[5,15,30],s=>s.attributes.size);
    for(const [id,title,description,families] of [
      ['screen','银幕之外','收集有正式跨界或荧屏演员属性的人物',['crossover-actor','screen-actor']],
      ['music','唱片一角','收集发行过个人专辑的人物',['album-singer']],
      ['literature','字里行间','收集已有作家、文学入围或作品影视化属性的人物',['writer','published-author','prolific-author','literary-award-nominee','screen-adaptation']],
      ['idols','舞台往事','收集前一流偶像团成员',['former-idol']],
      ['creators','镜头后面','收集导演或国际文化评审',['director','international-cultural-jury']],
      ['social','屏幕相连','收集已核实的社交关注里程碑人物',['youtube','social-1000000','social-500000']]
    ])attrPersons('career-'+id,'careers',title,description,key=>families.includes(key),[1,3,5,10]);
    const themes=[],themeIds=new Set();
    for(const t of themeSource){
      if(!t||typeof t.id!=='string'||themeIds.has(t.id))continue;
      const ids=strings(t.ids||t.personIds||t.members).filter(id=>byId.has(id));if(!ids.length)continue;
      themes.push({id:t.id,name:t.name||t.id,category:t.category||'other',categoryLabel:t.categoryLabel||t.category||'主题',ids});themeIds.add(t.id);
    }
    if(themes.length){
      add('theme-discovery','themes','主题初见','在不同主题中各获得至少一位人物','个',themes.length,[5,15,30,60],s=>s.themesTouched.size);
      add('theme-completion','themes','拼图成篇','集齐主题中的全部人物','个',themes.length,[1,3,10,25],s=>s.themesCompleted.size);
      const categoryLabels={label:'厂牌拼图',name:'名字回声',era:'年代拼图',height:'身高光谱',cup:'档案一角',award:'荣誉拼图',group:'同台相逢',career:'跨界拼图',ranking:'榜单拼图'};
      for(const category of [...new Set(themes.map(t=>t.category))].sort()){
        // Categories are module-owned ASCII names, never arbitrary external labels in save keys.
        if(!/^[a-z][a-z0-9_-]{0,40}$/.test(category))continue;
        const groupThemes=themes.filter(t=>t.category===category),keys=groupThemes.map(t=>t.id);
        add('theme-category-'+category,'themes',categoryLabels[category]||`${groupThemes[0].categoryLabel}拼图`,`涉足不同${groupThemes[0].categoryLabel}主题`,'个',keys.length,[2,5,12],s=>keys.reduce((n,id)=>n+Number(s.themesTouched.has(id)),0));
      }
    }
    const result={definitions:Object.freeze(tracks),evaluators,facts,themes,byId};byThemes.set(themeSource,result);return result;
  }
  function createCatalog(people,themes){return compile(people,themes).definitions;}
  function snapshot(state,compiled){
    const owned=new Set([...compiled.byId.keys()].filter(id=>count(state?.counts?.[id])>0));
    const favorites=new Set(strings(state?.favorites).filter(id=>owned.has(id)));
    const labels=new Set(),years=new Set(),decades=new Set(),tiers=new Set(),attributes=new Set();
    for(const id of owned){const f=compiled.facts.get(id);tiers.add(f.rarity);f.labels.forEach(x=>labels.add(x));f.attrs.forEach(a=>attributes.add(attrFamily(a)));if(f.year!==null){years.add(f.year);decades.add(Math.floor(f.year/10)*10);}}
    const themesTouched=new Set(),themesCompleted=new Set();
    for(const t of compiled.themes){const n=t.ids.reduce((n,id)=>n+Number(owned.has(id)),0);if(n)themesTouched.add(t.id);if(n===t.ids.length)themesCompleted.add(t.id);}
    return {state:state||{},owned,favorites,labels,years,decades,tiers,attributes,themesTouched,themesCompleted};
  }
  function progress(state,people,themes){
    const compiled=compile(people,themes),stats=snapshot(state,compiled),claims=new Set(strings(state?.achievementClaims));
    const achievements=compiled.definitions.map(def=>{
      const value=compiled.evaluators.get(def.id)(stats);
      const rows=def.stages.map(stage=>{
        const claimed=(stage.claimKeys||[stage.key]).some(key=>claims.has(key)),achieved=claimed||value>=stage.target;
        return {...stage,achieved,claimed,claimable:achieved&&!claimed};
      });
      const nextStage=rows.find(s=>!s.claimed)||rows[rows.length-1];
      return {...def,value,stages:rows,achieved:rows.filter(s=>s.achieved).length,claimed:rows.filter(s=>s.claimed).length,claimable:rows.filter(s=>s.claimable).length,done:rows.every(s=>s.claimed),target:nextStage.target,ratio:Math.min(1,value/nextStage.target)};
    });
    const groups=GROUPS.map(group=>({...group,achievements:achievements.filter(a=>a.group===group.id)})).filter(g=>g.achievements.length);
    const summary=achievements.reduce((s,a)=>({series:s.series+1,stages:s.stages+a.stages.length,achieved:s.achieved+a.achieved,claimed:s.claimed+a.claimed,claimable:s.claimable+a.claimable}),{series:0,stages:0,achieved:0,claimed:0,claimable:0});
    return {groups,achievements,summary};
  }
  function claim(state,achievementId,stageIndex,people,themes,game){
    if(!state||typeof state!=='object'||!game||typeof game.addPacks!=='function')throw new Error('成就奖励暂不可用');
    if(!Number.isSafeInteger(stageIndex)||stageIndex<0)throw new Error('成就阶段不存在');
    const achievement=progress(state,people,themes).achievements.find(a=>a.id===achievementId),stage=achievement?.stages[stageIndex];
    if(!stage)throw new Error('成就阶段不存在');
    if(stage.claimed)throw new Error('这个成就奖励已经领取');
    if(!stage.achieved)throw new Error('还未达成这个成就');
    // A throwing inventory operation sees only the clone. Claim state is written
    // after the complete reward has been delivered, never before capacity checks.
    const before=copy(state),oldCount=Array.isArray(before.packs)?before.packs.length:0;
    const next=game.addPacks(before,stage.reward.kind,stage.reward.count);
    if(!next||!Array.isArray(next.packs)||next.packs.length!==oldCount+stage.reward.count)throw new Error('卡包未成功入库，请重试');
    const added=next.packs.slice(oldCount);
    if(added.some(p=>p.kind!==stage.reward.kind))throw new Error('卡包未成功入库，请重试');
    next.achievementClaims=[...new Set([...strings(state.achievementClaims),...(stage.claimKeys||[stage.key])])];
    return next;
  }
  return {GROUPS,createCatalog,definitions:createCatalog,progress,claim};
});
