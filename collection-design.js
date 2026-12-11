(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.HoshiCollection=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const TIERS=Object.freeze(['N','R','SR','SSR','UR']);
  const MIN_POOL=8;
  const categories=Object.freeze([
    ['label','厂牌','#517bcc','▧'],['name','名字','#a071ce','文'],
    ['era','年代','#b18a57','◷'],['height','身高','#4d9f9b','↟'],
    ['cup','罩杯','#bb7999','◇'],['award','荣誉','#c59a43','♕'],
    ['group','团体','#c16ca4','♫'],['career','跨界','#6571ba','✦'],
    ['ranking','榜单','#9a7951','♜']
  ].map(([id,label,color,icon])=>Object.freeze({id,label,color,icon})));
  const categoryMap=new Map(categories.map(x=>[x.id,x]));
  const romanWords=new Set(['aoi','asakura','hasegawa','hoshino','kawai','minami','misaki','mizuki','sakura','sakurai','sato','shiraishi','suzuki','tachibana','uehara','yuki']);
  const nameCharacters=['星','月','花','桜','愛','美','空','雪'];
  const normalize=value=>String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ');
  const keyOf=value=>normalize(value).toLowerCase();
  const compare=(a,b)=>a<b?-1:a>b?1:0;
  const sourced=x=>!!x&&typeof x.sourceUrl==='string'&&/^https?:\/\/[^\s<>"']+$/.test(x.sourceUrl);
  const knownText=x=>typeof x==='string'&&!!normalize(x)&&! /^(?:unknown|n\/?a|null|undefined|不明|未知[？?]?|未記載|未记载|-+)$/i.test(normalize(x));
  const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
  function hash(value,seed){let h=seed;for(const ch of value)h=Math.imul(h^ch.codePointAt(0),16777619)>>>0;return h.toString(16).padStart(8,'0');}
  function stableId(category,key){const value=category+':'+keyOf(key);return category+'-'+hash(value,2166136261)+hash(value,2246822507);}
  function peopleRows(people){
    const found=new Map(),conflicts=new Set();
    for(const p of Array.isArray(people)?people:[]){
      if(!p||typeof p.id!=='string'||!p.id.trim()||p.eligible===false||!TIERS.includes(p.rarity))continue;
      const prior=found.get(p.id);
      if(prior&&JSON.stringify(prior)!==JSON.stringify(p)){conflicts.add(p.id);continue;}
      found.set(p.id,p);
    }
    return [...found.values()].filter(p=>!conflicts.has(p.id)).sort((a,b)=>compare(a.id,b.id));
  }
  function definitions(p){return new Set((p.specialAttributes||[]).map(x=>x.definitionId||x.id).filter(knownText));}
  function createCatalog(people){
    const rows=peopleRows(people),groups=new Map();
    function add(p,category,key,name,description,basis,icon){
      const normalized=keyOf(key),groupKey=category+':'+normalized;
      if(!groups.has(groupKey))groups.set(groupKey,{category,key:normalized,name,description,basis,icon,people:new Map()});
      const group=groups.get(groupKey);
      // Canonical display spelling is deterministic even if source casing differs.
      if(compare(name,group.name)<0){group.name=name;group.description=description;}
      group.people.set(p.id,p);
    }
    for(const p of rows){
      const attributes=definitions(p),hasAny=ids=>ids.some(id=>attributes.has(id));
      for(const label of p.biography?.labels||[]){
        if(!sourced(label)||!knownText(label.value))continue;
        const value=normalize(label.value);
        add(p,'label',value,value+' 包','历经 '+value+' 的人物','sourced-historical-label');
      }
      const roman=p.portrait?.sourceRomanName;
      if(sourced(p.portrait)&&typeof roman==='string'&&/^[A-Za-z][A-Za-z .’\u0027-]*$/.test(normalize(roman))){
        const first=keyOf(roman).split(/\s+/)[0];
        if(romanWords.has(first)){
          const display=first[0].toUpperCase()+first.slice(1);
          add(p,'name','roman-word:'+first,display+' 名字包','罗马字艺名首词为 '+display,'literal-source-roman-first-token-not-inferred-surname','Aa');
        }
      }
      if(typeof p.en==='string'&&/^[A-Za-z][A-Za-z .’\u0027-]*$/.test(normalize(p.en))){
        const initial=normalize(p.en)[0].toUpperCase();
        add(p,'name','latin-initial:'+initial,initial+' 字母包','英文艺名以 '+initial+' 开头','literal-catalog-latin-display-initial',initial);
      }
      if(typeof p.jp==='string')for(const ch of nameCharacters){
        if(normalize(p.jp).includes(ch))add(p,'name','jp-character:'+ch,ch+' 字同缘','日文艺名含「'+ch+'」','literal-japanese-stage-name-character-not-inferred-surname',ch);
      }
      const start=p.biography?.careerStart;
      if(sourced(start)&&typeof start.value==='string'&&/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(start.value)){
        const year=Number(start.value.slice(0,4));
        if(year>=1900&&year<=2099){const decade=Math.floor(year/10)*10;add(p,'era','debut:'+decade,decade+' 年代包',decade+'—'+(decade+9)+' 年入行','sourced-career-start-decade','◷');}
      }
      const height=p.publicFacts?.height;
      if(sourced(height)&&height.unit==='cm'&&Number.isFinite(height.value)&&height.value>=120&&height.value<=220){
        const n=height.value,band=n<150?'under150':n>=170?'170plus':String(Math.floor(n/5)*5);
        const label=band==='under150'?'150 cm 以下':band==='170plus'?'170 cm 及以上':band+'—'+(Number(band)+4)+' cm';
        add(p,'height',band,label+' 包','档案身高 '+label,'sourced-centimetre-height-band','↟');
      }
      // Cup sizes require explicit source records. Bust measurements and images never substitute.
      const cups=new Set((p.profile?.specialFacts||[]).filter(f=>f?.type==='cup-size'&&f.status==='verified'&&sourced(f)&&(f.personId==null||f.personId===p.id)&&f.system==='JP'&&validDate(f.asOf)&&/^[A-Z]$/.test(f.value)).map(f=>f.value));
      if(cups.size===1){const cup=[...cups][0];add(p,'cup',cup,cup+' 罩杯包','档案明确记录 '+cup+' 罩杯','verified-explicit-jp-cup-size','◇');}
      if(hasAny(['fanza-best','fanza-new','fanza-other','fanza-nominee','broadcast-award-actress']))add(p,'award','award-recognition','星光奖坛','拥有获奖或正式提名属性','earned-award-or-nomination-attribute','♕');
      if(hasAny(['fanza-best','fanza-new','fanza-other']))add(p,'award','fanza-winners','荣誉时刻','获得过 FANZA／DMM 个人奖项','earned-fanza-personal-winner-attribute','♕');
      if(attributes.has('fanza-nominee'))add(p,'award','fanza-nominees','提名之星','拥有 FANZA／DMM 正式提名','earned-fanza-nomination-attribute','☆');
      const generations=new Set();
      for(const a of p.specialAttributes||[]){const match=/^muscats-(?:leader|deputy|member)-(\d+)-\d+$/.exec(a.id||'');if(match)generations.add(Number(match[1]));}
      for(const generation of generations)if(generation>0)add(p,'group','muscats:'+generation,'麝香葡萄·第'+generation+'代','第 '+generation+' 代团体的成员与队长','earned-muscats-role-group-generation','♫');
      const careerIds=['crossover-actor','screen-actor','screen-appearance','album-singer','director','published-author','prolific-author','literary-award-nominee','screen-adaptation','former-idol','youtube','international-cultural-jury'];
      if(hasAny(careerIds))add(p,'career','crossover','跨界星光','拥有影视、音乐、写作等跨界属性','earned-career-attribute','✦');
      if(hasAny(['crossover-actor','screen-actor','director']))add(p,'career','screen','银幕相逢','拥有电影、电视剧或导演属性','earned-film-tv-director-attribute','▣');
      if(hasAny(['published-author','prolific-author','literary-award-nominee','screen-adaptation']))add(p,'career','writing','纸上星光','拥有出版、文学或改编属性','earned-publishing-literature-attribute','▤');
      if(attributes.has('album-singer'))add(p,'career','music','声之轨迹','发行过个人音乐专辑','earned-album-singer-attribute','♪');
      if(hasAny(['halfyear-sales-1','halfyear-sales-10','halfyear-sales-50','halfyear-sales-100']))add(p,'ranking','halfyear-listed','半年榜之星','曾进入通贩女优半年榜 TOP100','earned-halfyear-mailorder-rank-attribute','♜');
      if(hasAny(['halfyear-sales-1','halfyear-sales-10','halfyear-sales-50']))add(p,'ranking','halfyear-top50','半年榜·前五十','曾进入通贩女优半年榜 TOP50','earned-halfyear-mailorder-rank-attribute','♜');
      if(hasAny(['halfyear-sales-1','halfyear-sales-10']))add(p,'ranking','halfyear-top10','半年榜·前十','曾进入通贩女优半年榜 TOP10','earned-halfyear-mailorder-rank-attribute','♜');
      if(hasAny(['halfyear-career-three-years','halfyear-career-longrun']))add(p,'ranking','halfyear-multiyear','岁月留名','至少三个不同年份进入半年榜','earned-distinct-year-chart-attribute','◷');
      if(hasAny(['javdb-top20','javdb-top50','javdb-top100','javdb-top250']))add(p,'ranking','javdb-collection','JavDB 典藏','拥有 JavDB 系列卡牌属性','earned-javdb-badge-user-designations-retain-game-status','◆');
    }
    const themes=[];
    for(const group of groups.values()){
      const members=[...group.people.values()],tierCounts=Object.fromEntries(TIERS.map(t=>[t,0]));
      for(const p of members)tierCounts[p.rarity]++;
      const tiers=TIERS.filter(t=>tierCounts[t]>0);
      // Avoid singleton-tier jackpots and small pools, including all-UR user lists.
      if(members.length<MIN_POOL||tiers.length<2)continue;
      const spec=categoryMap.get(group.category),freeEligible=tierCounts.N+tierCounts.R>0;
      themes.push({id:stableId(group.category,group.key),name:group.name,category:group.category,categoryLabel:spec.label,description:group.description,
        ids:members.map(p=>p.id).sort(compare),tierCounts,color:spec.color,icon:group.icon||spec.icon,
        freeEligible,paidOnly:!freeEligible,minTier:tiers[0],basis:group.basis,key:group.key});
    }
    themes.sort((a,b)=>categories.findIndex(c=>c.id===a.category)-categories.findIndex(c=>c.id===b.category)||compare(a.key,b.key));
    if(new Set(themes.map(t=>t.id)).size!==themes.length)throw Error('Theme ID collision');
    return themes;
  }
  function themeFor(people,id){if(typeof id!=='string')return null;return createCatalog(people).find(t=>t.id===id)||null;}
  return {categories,CATEGORIES:categories,TIERS,MIN_POOL,createCatalog,themeFor};
});
