(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./person-identity.js'):root.HoshiIdentity);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.HoshiGame=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(identity){
  'use strict';
  const TIERS=Object.freeze(['N','R','SR','SSR','UR']);
  const ODDS=Object.freeze({N:.625,R:.25,SR:.10,SSR:.02,UR:.005});
  const ODDS_LIMIT=Object.freeze({N:.55,R:.25,SR:.15,SSR:.04,UR:.01});
  const VALUE=Object.freeze({N:1,R:2,SR:5,SSR:20,UR:100});
  const COST=Object.freeze({N:20,R:50,SR:150,SSR:400,UR:1200});
  // Keep ten XP per level, but temper rare-card XP and the resulting chest loop.
  // Existing levels and partial XP remain earned; only future draws use this table.
  const EXP=Object.freeze({N:1,R:2,SR:3,SSR:5,UR:10});
  const PITY=Object.freeze({sr:10,ssr:50,urFirst:50,ur:80});
  const PACK_TYPES=Object.fromEntries([
    ['basic','基础包',1,'N',TIERS,true,false],
    ['ten','十连包',10,'N',TIERS,false,true],
    ['normal3','普通三张包',3,'N',TIERS,true,false],
    ['normal5','普通五张包',5,'N',TIERS,true,false],
    ['rare3','稀有三张包',3,'R',['R','SR','SSR','UR'],true,false],
    ['superRare','超稀有包',1,'SR',['SR','SSR','UR'],true,false],
    ['gold','黄金包',1,'SSR',['SSR'],true,false],
    ['ur','UR典藏包',1,'UR',['UR'],true,false]
  ].map(([kind,name,cards,minimum,rarities,gainExperience,tenGuarantee])=>[kind,Object.freeze({name,cards,minimum,rarities:Object.freeze(rarities),gainExperience,tenGuarantee})]));
  // Preserve the public site's chest category weights. Its normal shelf makes
  // three/five-card packs equally often; themed shelves become tier packs here.
  const CHEST_ODDS=Object.freeze([
    Object.freeze({kind:'basic',probability:.60}),
    Object.freeze({kind:'normal3',probability:.10}),
    Object.freeze({kind:'normal5',probability:.10}),
    Object.freeze({kind:'rare3',probability:.10}),
    Object.freeze({kind:'superRare',probability:.05}),
    Object.freeze({kind:'gold',probability:.05})
  ]);
  const FREE_INTERVAL=180000, FREE_PACKS=5, TEN_COST=100, MAX_PACKS=100000, SHELF_INTERVAL=480000;
  const SHOP_PACKS=Object.freeze({ten:100});
  const SHELF_WEIGHTS=Object.freeze({normal:30,blue:12,purple:6,gold:2});
  const CHEST_WEIGHTS=Object.freeze({base:60,normal:20,blue:10,purple:5,gold:5});
  const THEMES=new Map(),themeKindNames=new Set();
  const STAT_KEYS=Object.freeze(['packsOpened','duplicateDust','duplicatesDrawn','freeClaims','shelfClaims','shopPacksBought','exactExchanges','chestsOpened']);
  const copy=value=>typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
  const object=o=>o&&typeof o==='object'&&!Array.isArray(o);
  const sameId=(a,b)=>String(a)===String(b);
  function addStat(state,key,value){state.stats[key]=Math.min(1e9,state.stats[key]+value);}
  function configureThemes(themes){
    if(!Array.isArray(themes))throw new Error('主题目录无效');
    const prepared=new Map(),kinds=new Map();
    for(const entry of themes){
      if(!entry||typeof entry.id!=='string'||!/^[a-z0-9_-]{1,80}$/.test(entry.id)||prepared.has(entry.id)||typeof entry.name!=='string'||!entry.name.trim()||!Array.isArray(entry.ids)||!entry.ids.length||!object(entry.tierCounts))throw new Error('主题资料无效');
      const ids=entry.ids.map(String),tierCounts=Object.fromEntries(TIERS.map(tier=>[tier,entry.tierCounts[tier]||0]));
      if(new Set(ids).size!==ids.length||ids.some(id=>!id)||Object.values(tierCounts).some(n=>!integer(n))||Object.values(tierCounts).reduce((sum,n)=>sum+n,0)!==ids.length)throw new Error('主题人数与品级不匹配');
      const freeEligible=entry.freeEligible!==false&&!entry.paidOnly&&(tierCounts.N>0||tierCounts.R>0);
      const theme=Object.freeze({...entry,ids:Object.freeze(ids.slice().sort()),tierCounts:Object.freeze(tierCounts),freeEligible,paidOnly:!freeEligible});
      prepared.set(theme.id,theme);
      const variants=[['ten',10,'N',TIERS,false,true,null,'十连包']];
      if(freeEligible){
        variants.push(['3',3,'N',TIERS,true,false,'normal','三张包'],['5',5,'N',TIERS,true,false,'normal','五张包']);
        if(tierCounts.R)variants.push(['rare3',3,'R',TIERS.slice(1),true,false,'blue','稀有包']);
        if(tierCounts.SR)variants.push(['superRare',1,'SR',TIERS.slice(2),true,false,'purple','超稀有包']);
        if(tierCounts.SSR)variants.push(['gold',1,'SSR',['SSR'],true,false,'gold','黄金包']);
      }
      for(const [variant,cards,minimum,rarities,gainExperience,tenGuarantee,shelf,suffix] of variants){
        const kind='theme_'+theme.id+'_'+variant;
        kinds.set(kind,Object.freeze({name:theme.name+' · '+suffix,cards,minimum,rarities:Object.freeze(rarities.slice()),gainExperience,tenGuarantee,shelf,themeId:theme.id,ids:theme.ids,variant,color:theme.color,icon:theme.icon,category:theme.category}));
      }
    }
    for(const kind of themeKindNames)delete PACK_TYPES[kind];
    THEMES.clear();themeKindNames.clear();
    for(const [id,theme] of prepared)THEMES.set(id,theme);
    for(const [kind,type] of kinds){PACK_TYPES[kind]=type;themeKindNames.add(kind);}
    return [...THEMES.values()];
  }
  function packInfo(pack){return PACK_TYPES[typeof pack==='string'?pack:pack?.kind]||null;}
  function themeKinds(id){return [...themeKindNames].filter(kind=>PACK_TYPES[kind].themeId===id);}
  function isFreeKind(kind){return CHEST_ODDS.some(row=>row.kind===kind)||!!PACK_TYPES[kind]?.shelf;}
  function shelfKinds(category){
    const defaults={normal:['normal3','normal5'],blue:['rare3'],purple:['superRare'],gold:['gold']};
    return [...(defaults[category]||[]),...[...themeKindNames].filter(kind=>PACK_TYPES[kind].shelf===category)];
  }
  function weightedKey(weights,random){
    let value=randomUnit(random)*Object.values(weights).reduce((sum,n)=>sum+n,0);
    for(const [key,weight] of Object.entries(weights))if((value-=weight)<0)return key;
    return Object.keys(weights).at(-1);
  }
  function shelfKind(category,random){const kinds=shelfKinds(category);return kinds[Math.floor(randomUnit(random)*kinds.length)]||'basic';}
  function presentTiers(input){
    const counts=typeof input==='string'?THEMES.get(input)?.tierCounts:input;
    if(!counts)throw new Error('主题不存在');
    const present=Array.isArray(counts)?TIERS.map((_,i)=>!!counts[i]):TIERS.map(tier=>(counts[tier]||0)>0);
    if(!present.some(Boolean))throw new Error('主题没有可抽取的人物');return present;
  }
  function tenReturn(input){
    const present=presentTiers(input),weights=TIERS.map(tier=>ODDS_LIMIT[tier]).map((weight,index)=>present[index]?weight:0),sum=weights.reduce((a,b)=>a+b,0),q=weights.map(n=>n/sum);
    const each=q.reduce((total,p,index)=>total+p*VALUE[TIERS[index]],0);
    let floor=3;if(!present[floor]){const below=present.slice(0,floor).findLastIndex(Boolean);if(below>=0)floor=below;}
    const forced=weights.map((weight,index)=>index>=floor?weight:0),forcedSum=forced.reduce((a,b)=>a+b,0);
    const tenth=forcedSum?forced.reduce((total,weight,index)=>total+weight/forcedSum*VALUE[TIERS[index]],0):each;
    const none=Math.pow(q[0]+q[1]+q[2],9);return 9*each+none*tenth+(1-none)*each;
  }
  function effectiveThemeTiers(id,people){
    if(people===undefined)return presentTiers(id);
    const theme=THEMES.get(id);if(!theme)throw new Error('主题不存在');
    return presentTiers(Object.fromEntries(TIERS.map(tier=>[tier,people.some(person=>person.rarity===tier&&theme.ids.includes(String(person.id)))?1:0])));
  }
  function customPrice(present){const base=present[2]||present[3]||present[4]?150:30;return Math.max(base,Math.ceil(1.1*tenReturn(present)/10)*10);}
  function pickThemePrice(id,people){return customPrice(effectiveThemeTiers(id,people));}
  function safeRotatingThemes(){return [...THEMES.values()].filter(theme=>tenReturn(theme.id)<=90);}
  function rotatingThemes(random){
    const pool=safeRotatingThemes().map(theme=>theme.id),chosen=[];
    while(pool.length&&chosen.length<3)chosen.push(pool.splice(Math.floor(randomUnit(random)*pool.length),1)[0]);
    return chosen;
  }
  function safePricePool(kind,people,price,source){
    const type=PACK_TYPES[kind],pool=people.filter(person=>type.rarities.includes(person.rarity)&&(!type.ids||type.ids.includes(String(person.id))));
    if(!pool.length)return false;
    const present=TIERS.map(tier=>pool.some(person=>person.rarity===tier));
    return source==='pick'?customPrice(present)<=price:tenReturn(present)<=price*.9;
  }
  function shopOffers(state,people){
    return [{kind:'ten',cost:TEN_COST,source:'random',name:PACK_TYPES.ten.name},...(state.market?.themes||[]).filter(id=>THEMES.has(id)&&tenReturn(id)<=90).map(id=>({kind:'theme_'+id+'_ten',themeId:id,name:PACK_TYPES['theme_'+id+'_ten'].name,cost:TEN_COST,source:'shelf',slot:state.market.slot}))].filter(offer=>people===undefined||safePricePool(offer.kind,people,offer.cost,offer.source));
  }
  function canOpenPack(people,pack){
    const type=packInfo(pack);if(!type||!Array.isArray(people))return false;
    if(object(pack)&&pack.shop&&pack.paidPrice!==undefined&&!safePricePool(pack.kind,people,pack.paidPrice,pack.purchaseSource))return false;
    const pool=people.filter(person=>TIERS.includes(person.rarity)&&(!type.ids||type.ids.includes(String(person.id))));
    if(type.themeId||type.minimum==='UR')return pool.some(person=>type.rarities.includes(person.rarity));
    return pool.length>0;
  }
  const sameCap=level=>level>=100?50:level>=50?30:level>=20?20:10;
  function fresh(){
    return {version:2,counts:{},duplicateCredits:{},favorites:[],portraits:{},cardArt:{},bestEleven:Array(11).fill(null),total:0,dust:0,pity:0,pitySR:0,pityUR:0,urSeen:false,
      dark:false,sound:false,mode:1,revealMode:'single',currentPackKind:'basic',pending:[],exchanges:0,
      packs:Array.from({length:10},(_,i)=>({id:i+1,kind:'basic',held:false})),packSeq:10,
      xp:0,level:1,chests:0,lastChestReward:null,giftAt:0,marketClaimAt:0,level50URClaimed:false,
      achievementClaims:[],stats:Object.fromEntries(STAT_KEYS.map(key=>[key,0])),
      market:{slot:0,offers:[],claimed:[],goldClaimLevel:0,themes:[],themeSlot:0,intervalMs:SHELF_INTERVAL}};
  }
  // Fill new fields once; an existing empty inventory stays empty on reload.
  function normalize(state,people=[]){
    if(!object(state))return fresh();
    const next={...fresh(),...copy(state)};
    // Historical copies have not earned automatic dust. Keep them untouched and
    // redeemable once; newly drawn duplicates are recorded separately forever.
    if(state.duplicateCredits===undefined)next.duplicateCredits={};
    if(state.achievementClaims===undefined)next.achievementClaims=[];
    if(state.stats===undefined)next.stats=Object.fromEntries(STAT_KEYS.map(key=>[key,0]));
    else if(object(state.stats))next.stats={...fresh().stats,...copy(state.stats)};
    if(object(state.market))next.market={...fresh().market,...copy(state.market)};
    if(object(state.market)&&(state.market.intervalMs===undefined||state.market.intervalMs===300000)){
      // Keep claimed positions and carry the old expiry forward to the next
      // new boundary. Reinterpreting a five-minute slot as eight minutes would
      // otherwise freeze the shelf for years, or reset claimed rewards.
      const convert=slot=>integer(slot)&&slot>0?Math.ceil((slot+1)*300000/SHELF_INTERVAL)-1:slot;
      next.market.slot=convert(next.market.slot);
      next.market.themeSlot=convert(next.market.themeSlot);
      next.market.intervalMs=SHELF_INTERVAL;
    }
    if(state.version===1){
      next.version=2;
      next.pending=(Array.isArray(state.pending)?state.pending:[]).map((id,index)=>({id,revealed:index<(state.revealed||0)}));
      delete next.revealed;
    }
    if(state.packSeq===undefined&&Array.isArray(state.packs))next.packSeq=Math.max(0,...state.packs.map(pack=>Number(pack.id)||0));
    if(state.urSeen===undefined)next.urSeen=people.some(person=>(person.rarity==='UR'||person.legacyRating?.rarity==='UR')&&next.counts?.[person.id]>0);
    const migrated=identity?.migrateSave(next,people)||next;
    migrated.bestEleven=normalizeEleven(migrated.bestEleven,migrated.counts,people);
    return migrated;
  }
  function normalizeEleven(slots,counts,people=[]){
    const seen=new Set(),known=new Set(people.map(p=>String(p.id)));
    return Array.from({length:11},(_,i)=>{
      const raw=Array.isArray(slots)?slots[i]:null;
      if(typeof raw!=='string')return null;
      const id=identity?.canonicalId(raw)||raw;
      if(!counts?.[id]||known.size&&!known.has(id)||seen.has(id))return null;
      seen.add(id);return id;
    });
  }
  function setEleven(state,slot,id,people){
    if(!Number.isInteger(slot)||slot<0||slot>10)throw Error('请选择有效位置');
    const next=normalize(state,people);
    if(id!==null&&(!people.some(p=>p.id===id)||!next.counts[id]))throw Error('只能选择已获得的卡牌');
    next.bestEleven=next.bestEleven.map(current=>id&&current===id?null:current);
    next.bestEleven[slot]=id;return next;
  }
  function valid(raw,people){
    try{
      if(!object(raw)||raw.version!==2||!Array.isArray(people))return false;
      const s=normalize(raw,people),ids=new Set(people.map(p=>String(p.id))),known=id=>ids.has(String(id));
      const timestamp=n=>Number.isSafeInteger(n)&&n>=0;
      return !!(s.version===2&&['total','dust','pity','pitySR','pityUR','exchanges','packSeq','xp','level','chests'].every(k=>integer(s[k]))
        &&s.pity<50&&s.pitySR<10&&s.pityUR<(s.urSeen?80:50)&&typeof s.urSeen==='boolean'
        &&s.xp<10&&s.level>=1&&timestamp(s.giftAt)&&timestamp(s.marketClaimAt)
        &&typeof s.level50URClaimed==='boolean'&&(!s.level50URClaimed||s.level>=50)
        &&[1,10].includes(s.mode)&&['single','all'].includes(s.revealMode)&&Object.hasOwn(PACK_TYPES,s.currentPackKind)&&typeof s.dark==='boolean'&&typeof s.sound==='boolean'
        &&object(s.counts)&&Object.entries(s.counts).every(([id,n])=>known(id)&&integer(n)&&n>0)
        &&object(s.duplicateCredits)&&Object.entries(s.duplicateCredits).every(([id,n])=>known(id)&&integer(n)&&n<=Math.max(0,(s.counts[id]||0)-1))
        &&object(s.stats)&&STAT_KEYS.every(key=>integer(s.stats[key]))
        &&Array.isArray(s.achievementClaims)&&s.achievementClaims.every(key=>typeof key==='string'&&/^[a-zA-Z0-9:_-]{1,160}$/.test(key))&&new Set(s.achievementClaims).size===s.achievementClaims.length
        &&Array.isArray(s.favorites)&&s.favorites.every(id=>known(id)&&s.counts[id])&&new Set(s.favorites.map(String)).size===s.favorites.length
        &&Array.isArray(s.pending)&&s.pending.length<=5000&&s.pending.every(c=>c&&known(c.id)&&typeof c.revealed==='boolean'&&(c.entranceSeen===undefined||typeof c.entranceSeen==='boolean')&&s.counts[c.id])
        &&object(s.portraits)&&Object.entries(s.portraits).every(([id,url])=>known(id)&&typeof url==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)&&url.length<500000)
        &&object(s.cardArt)&&Object.entries(s.cardArt).every(([id,art])=>known(id)&&object(art)&&typeof art.source==='string'&&/^[\w.-]{1,100}$/.test(art.source)&&['cover','contain'].includes(art.fit)&&Number.isFinite(art.position)&&art.position>=0&&art.position<=100)
        &&Array.isArray(s.packs)&&s.packs.length<=MAX_PACKS&&s.packs.every(pack=>pack&&integer(pack.id)&&pack.id>0&&pack.id<=s.packSeq&&Object.hasOwn(PACK_TYPES,pack.kind)&&typeof pack.held==='boolean'&&(pack.shop===undefined||typeof pack.shop==='boolean')&&(pack.paidPrice===undefined||pack.shop===true&&integer(pack.paidPrice)&&pack.paidPrice>0&&['random','shelf','pick'].includes(pack.purchaseSource)))
        &&new Set(s.packs.map(pack=>pack.id)).size===s.packs.length
        &&object(s.market)&&s.market.intervalMs===SHELF_INTERVAL&&integer(s.market.slot)&&integer(s.market.goldClaimLevel)&&s.market.goldClaimLevel<=s.level
        &&Array.isArray(s.market.offers)&&[0,6].includes(s.market.offers.length)&&s.market.offers.every(k=>isFreeKind(k))
        &&integer(s.market.themeSlot)&&s.market.themeSlot<=s.market.slot&&Array.isArray(s.market.themes)&&s.market.themes.length<=3&&new Set(s.market.themes).size===s.market.themes.length&&s.market.themes.every(id=>THEMES.has(id))
        &&Array.isArray(s.market.claimed)&&s.market.claimed.every(i=>Number.isInteger(i)&&i>=0&&i<s.market.offers.length)&&new Set(s.market.claimed).size===s.market.claimed.length
        &&(s.lastChestReward===null||(object(s.lastChestReward)&&isFreeKind(s.lastChestReward.kind)
          &&s.lastChestReward.name===PACK_TYPES[s.lastChestReward.kind].name&&s.lastChestReward.cards===PACK_TYPES[s.lastChestReward.kind].cards
          &&integer(s.lastChestReward.packId)&&s.lastChestReward.packId>0&&s.lastChestReward.packId<=s.packSeq)));
    }catch{return false;}
  }
  function levelOdds(level=1){
    const lv=Number.isFinite(level)&&level>1?level:1,factor=-Math.expm1(-.0246*(lv-1)),result={};
    TIERS.forEach(rarity=>{result[rarity]=rarity==='R'?ODDS.R:ODDS[rarity]+(ODDS_LIMIT[rarity]-ODDS[rarity])*factor;});
    result.N=1-result.R-result.SR-result.SSR-result.UR;
    return result;
  }
  function odds(people,level=1){
    const present=new Set(people.map(p=>p.rarity)),weights=levelOdds(level);
    const entries=Object.entries(weights).filter(([rarity])=>present.has(rarity)),sum=entries.reduce((n,[,value])=>n+value,0);
    return entries.map(([rarity,value])=>({rarity,probability:value/sum}));
  }
  function pityLeft(state){
    return {sr:Math.max(1,PITY.sr-(state.pitySR||0)),ssr:Math.max(1,PITY.ssr-(state.pity||0)),ur:Math.max(1,(state.urSeen?PITY.ur:PITY.urFirst)-(state.pityUR||0))};
  }
  function randomUnit(random){
    const number=random();
    if(typeof number!=='number'||!Number.isFinite(number)||number<0||number>=1)throw new Error('随机数必须位于 0（含）至 1（不含）之间');
    return number;
  }
  // A missing tier defers its pity instead of promoting it to a rarer tier.
  function roll(people,pity,random=Math.random,minimum='N'){
    const state=typeof pity==='number'?{pity,pitySR:0,pityUR:0,urSeen:false,level:1}:(pity||{}),table=odds(people,state.level||1);
    if(!table.length)throw new Error('没有可评级的卡池');
    const present=new Set(table.map(row=>row.rarity));
    let floor=TIERS.indexOf(minimum);if(floor<0)floor=0;
    if(floor>0&&!present.has(TIERS[floor])){
      const below=TIERS.slice(0,floor).map((rarity,index)=>present.has(rarity)?index:-1).filter(index=>index>=0);
      if(below.length)floor=below[below.length-1];
    }
    if((state.pityUR||0)>=(state.urSeen?79:49)&&present.has('UR'))floor=4;
    else if((state.pity||0)>=49&&present.has('SSR'))floor=Math.max(floor,3);
    else if((state.pitySR||0)>=9&&present.has('SR'))floor=Math.max(floor,2);
    let eligible=table.filter(row=>TIERS.indexOf(row.rarity)>=floor);if(!eligible.length)eligible=table.slice(-1);
    const sum=eligible.reduce((n,row)=>n+row.probability,0),value=randomUnit(random)*sum;
    let cumulative=0,rarity=eligible[eligible.length-1].rarity;
    for(const row of eligible){cumulative+=row.probability;if(value<cumulative){rarity=row.rarity;break;}}
    const pool=people.filter(person=>person.rarity===rarity);
    return pool[Math.floor(randomUnit(random)*pool.length)];
  }
  function advance(next,person,gainExperience){
    const tier=TIERS.indexOf(person.rarity);
    next.pitySR=tier>=2?0:Math.min(9,next.pitySR+1);next.pity=tier>=3?0:Math.min(49,next.pity+1);
    if(tier===4){next.pityUR=0;next.urSeen=true;}else next.pityUR=Math.min(next.urSeen?79:49,next.pityUR+1);
    const owned=next.counts[person.id]||0;
    if(owned){
      const gain=VALUE[person.rarity];
      if(!integer(next.dust+gain))throw new Error('星尘数量超出存档上限');
      next.dust+=gain;next.duplicateCredits[person.id]=(next.duplicateCredits[person.id]||0)+1;
      addStat(next,'duplicateDust',gain);addStat(next,'duplicatesDrawn',1);
    }
    if(!integer(owned+1)||!integer(next.total+1))throw new Error('收藏数量超出存档上限');
    next.counts[person.id]=owned+1;next.total++;
    if(gainExperience){const experience=next.xp+EXP[person.rarity],levels=Math.floor(experience/10);next.level+=levels;next.chests+=levels;next.xp=experience%10;}
  }
  function awardLevel50(next){
    // Full inventories retain the entitlement until a pack has been opened.
    if(next.level>=50&&next.level50URClaimed===false&&next.packs.length<MAX_PACKS&&next.packSeq<1e9){
      next.packs.push({id:++next.packSeq,kind:'ur',held:false});next.level50URClaimed=true;
    }
    return next;
  }
  function grantLevelReward(state){return awardLevel50(normalize(state));}
  // Compatibility core; the UI consumes packs through openInventoryPack.
  function draw(state,people,count,random=Math.random,options={}){
    if(![1,3,5,10].includes(count))throw new Error('抽卡数量无效');
    // A draw pool can be a single grade or theme, not the complete catalog.
    // Never use it to discard already-owned lineup members.
    const next=normalize(state);if(next.pending.some(card=>!card.revealed))throw new Error('还有未揭晓的卡片');
    next.pending=[];let best=-1;
    for(let index=0;index<count;index++){
      const minimum=options.tenGuarantee&&index===9&&best<3?'SSR':'N',person=roll(people,next,random,minimum);
      best=Math.max(best,TIERS.indexOf(person.rarity));advance(next,person,options.gainExperience!==false);
      next.pending.push({id:person.id,revealed:false});
    }
    return awardLevel50(next);
  }
  function addPacks(state,kind='basic',count=1){
    if(!Object.hasOwn(PACK_TYPES,kind)||!integer(count)||count<1||count>MAX_PACKS)throw new Error('卡包类型或数量无效');
    const next=normalize(state);if(next.packs.length+count>MAX_PACKS||next.packSeq+count>1e9)throw new Error('仓库已满，请先打开一些卡包');
    for(let index=0;index<count;index++)next.packs.push({id:++next.packSeq,kind,held:false});return next;
  }
  function holdPack(state,id){
    const next=normalize(state),pack=next.packs.find(item=>sameId(item.id,id));if(!pack)throw new Error('这个卡包已不在仓库中');
    pack.held=!pack.held;return next;
  }
  function claimFree(state,now=Date.now()){
    if(!Number.isSafeInteger(now)||now<=0)throw new Error('领取时间无效');const next=normalize(state);
    if(next.giftAt&&now-next.giftAt<FREE_INTERVAL)throw new Error('免费卡包尚未刷新，请稍后再来');
    const result=addPacks(next,'basic',FREE_PACKS);result.giftAt=now;result.marketClaimAt=now;addStat(result,'freeClaims',1);return result;
  }
  function refreshMarket(state,now=Date.now(),random=Math.random){
    if(!Number.isSafeInteger(now)||now<=0)throw new Error('货架时间无效');
    const next=normalize(state),slot=Math.floor(now/SHELF_INTERVAL);
    // A clock rollback cannot recreate previously claimed offers.
    if(next.market.offers.length!==6||next.market.slot<slot){
      const offers=[];
      while(offers.length<6)offers.push(shelfKind(weightedKey(SHELF_WEIGHTS,random),random));
      next.market={...next.market,slot,offers,claimed:[]};
    }
    if(next.market.themeSlot<next.market.slot){next.market.themes=rotatingThemes(random);next.market.themeSlot=next.market.slot;}
    return next;
  }
  function claimShelf(state,index,slot,now=Date.now()){
    const next=refreshMarket(state,now);
    if(next.market.slot!==slot)throw new Error('货架已刷新，请重新选择');
    if(!Number.isInteger(index)||index<0||index>=6)throw new Error('卡包位置无效');
    if(next.market.claimed.includes(index))throw new Error('这包已经领取');
    const result=addPacks(next,next.market.offers[index],1);result.market.claimed.push(index);addStat(result,'shelfClaims',1);return result;
  }
  function goldNeed(state){
    const last=state.market?.goldClaimLevel||0;
    if(last<10)return 10;
    if(last<100)return Math.min(100,20*(Math.floor(last/20)+1));
    if(last<250)return Math.min(250,100+30*(Math.floor((last-100)/30)+1));
    if(last<500)return Math.min(500,250+50*(Math.floor((last-250)/50)+1));
    return 500+100*(Math.floor((last-500)/100)+1);
  }
  function claimGold(state){
    const next=normalize(state);if(next.level<goldNeed(next))throw new Error('尚未达到领取等级');
    const result=addPacks(next,'gold',1);result.market.goldClaimLevel=next.level;return result;
  }
  function openInventoryPack(state,people,packId,random=Math.random){
    const next=normalize(state),index=next.packs.findIndex(item=>sameId(item.id,packId));if(index<0)throw new Error('这个卡包已被打开或不存在');
    const pack=next.packs[index],type=PACK_TYPES[pack.kind];if(!type)throw new Error('卡包类型无效');
    if(pack.shop&&pack.paidPrice!==undefined&&!safePricePool(pack.kind,people,pack.paidPrice,pack.purchaseSource))throw new Error('当前卡池已变化，暂无法按原兑换条件开包，卡包已保留');
    let pool=people.filter(person=>type.rarities.includes(person.rarity)&&(!type.ids||type.ids.includes(String(person.id))));
    if(type.themeId&&!pool.length)throw new Error('当前主题没有可抽取的人物，卡包已保留');
    if(pack.kind==='ur'&&!pool.length)throw new Error('当前卡池没有可抽取的 UR，卡包已保留');
    if(!pool.length){
      const highest=TIERS.indexOf(type.rarities[type.rarities.length-1]);
      const available=TIERS.map((rarity,index)=>people.some(person=>person.rarity===rarity)?index:-1).filter(index=>index>=0);
      const below=available.filter(index=>index<=highest),fallback=below.length?below[below.length-1]:available[available.length-1];
      pool=people.filter(person=>person.rarity===TIERS[fallback]);
    }
    // Explicitly selecting a held pack opens it; bulk UI filters held packs out.
    const result=draw(next,pool,type.cards,random,{tenGuarantee:type.tenGuarantee,gainExperience:type.gainExperience&&!pack.shop});
    result.packs.splice(index,1);addStat(result,'packsOpened',1);return awardLevel50(result);
  }
  function chestKind(random){
    if(THEMES.size){const category=weightedKey(CHEST_WEIGHTS,random);return category==='base'?'basic':shelfKind(category,random);}
    const value=randomUnit(random);let cumulative=0,kind=CHEST_ODDS[CHEST_ODDS.length-1].kind;
    for(const row of CHEST_ODDS){cumulative+=row.probability;if(value<cumulative){kind=row.kind;break;}}
    return kind;
  }
  function openChest(state,random=Math.random){
    const next=normalize(state);if(!integer(next.chests)||next.chests<1)throw new Error('暂时没有可领取的升级宝箱');
    const kind=chestKind(random);
    const result=addPacks(next,kind,1),type=PACK_TYPES[kind];
    result.chests--;addStat(result,'chestsOpened',1);result.lastChestReward={kind,name:type.name,cards:type.cards,packId:result.packSeq};
    return result;
  }
  function openAllChests(state,random=Math.random){
    const next=normalize(state);if(!integer(next.chests)||next.chests<1)throw new Error('暂时没有可领取的升级宝箱');
    const claimed=Math.max(0,Math.min(next.chests,MAX_PACKS-next.packs.length,1e9-next.packSeq)),counts={};
    // Build the complete batch on a copy before the caller commits it. Capacity
    // and exhausted pack IDs leave the unclaimed chests available for later.
    for(let index=0;index<claimed;index++){
      const kind=chestKind(random),type=PACK_TYPES[kind],packId=++next.packSeq;
      next.packs.push({id:packId,kind,held:false});counts[kind]=(counts[kind]||0)+1;
      next.lastChestReward={kind,name:type.name,cards:type.cards,packId};
    }
    next.chests-=claimed;addStat(next,'chestsOpened',claimed);
    const rewards=Object.keys(PACK_TYPES).filter(kind=>counts[kind]).map(kind=>({kind,name:PACK_TYPES[kind].name,cards:PACK_TYPES[kind].cards,count:counts[kind]}));
    return {state:next,claimed,remaining:next.chests,rewards};
  }
  function recyclePlan(state,people){
    const next=normalize(state,people),entries=people.filter(person=>!next.favorites.some(id=>sameId(id,person.id))&&VALUE[person.rarity])
      .map(person=>{const count=Math.max(0,(next.counts[person.id]||0)-1-(next.duplicateCredits[person.id]||0));return {id:person.id,count,value:count*VALUE[person.rarity]};}).filter(entry=>entry.count>0);
    return {entries,count:entries.reduce((n,person)=>n+person.count,0),value:entries.reduce((n,person)=>n+person.value,0)};
  }
  function recycle(state,people){
    const next=normalize(state,people),plan=recyclePlan(next,people);if(!integer(next.dust+plan.value))throw new Error('星尘数量超出存档上限');
    plan.entries.forEach(person=>{next.counts[person.id]-=person.count;});next.dust+=plan.value;return next;
  }
  function buy(state,person){
    if(!person||!person.id)throw new Error('人物资料无效');
    if(state.counts?.[person.id])throw new Error('已经获得这位人物');
    const cost=COST[person.rarity];if(!cost||state.dust<cost)throw new Error('星尘不足');
    const next=normalize(state);next.dust-=cost;next.counts[person.id]=1;next.exchanges++;addStat(next,'exactExchanges',1);return next;
  }
  function buyPack(state,kind='ten',count=1,options={}){
    const type=PACK_TYPES[kind];
    if(!Object.hasOwn(SHOP_PACKS,kind)&&(!type?.themeId||type.variant!=='ten'))throw new Error('暂不提供这种卡包兑换');
    if(!Number.isSafeInteger(count)||count<1||count>999)throw new Error('每次可兑换 1–999 包');
    let price=SHOP_PACKS[kind];
    if(type.themeId){
      price=pickThemePrice(type.themeId,options.people);
      if(options.source==='shelf'){
        const now=options.now??Date.now(),slot=Math.floor(now/SHELF_INTERVAL);
        if(!Number.isSafeInteger(now)||now<=0||options.slot!==state.market?.slot||slot>state.market.slot||!state.market.themes.includes(type.themeId)||tenReturn(type.themeId)>90)throw new Error('主题货架已刷新，请重新选择');
        price=TEN_COST;
      }
    }
    if(options.people&&!canOpenPack(options.people,kind))throw new Error('当前卡池没有可抽取的人物');
    const source=type.themeId?(options.source==='shelf'?'shelf':'pick'):'random';
    if(options.people&&!safePricePool(kind,options.people,price,source))throw new Error('当前卡池已变化，请重新选择主题');
    const cost=price*count;if(state.dust<cost)throw new Error('星尘不足');
    const next=addPacks(state,kind,count);next.dust-=cost;next.exchanges+=count;
    for(const pack of next.packs.slice(-count)){pack.shop=true;pack.paidPrice=price;pack.purchaseSource=source;}
    addStat(next,'shopPacksBought',count);
    return next;
  }
  const metadata=Object.freeze({
    odds:'1级 N 62.5% / R 25% / SR 10% / SSR 2% / UR 0.5%；随等级渐近 N 55% / R 25% / SR 15% / SSR 4% / UR 1%。这是保底触发前的基础概率；缺失的档位剔除后按剩余权重归一化。',
    pity:'10 抽内 SR 或以上、50 抽内 SSR 或以上；首张 UR 50 抽内，此后每 80 抽内。高档重置自身及所有低档计数。卡池缺少对应档位时，该档保底等待可兑现的卡池。',
    ten:'星尘兑换的十连包含 10 张，若前 9 张没有 SSR 或以上，第 10 张保证 SSR 或以上；缺少 SSR 时回退至卡池最高的较低档，不把缺失的 SSR 直接升级为必得 UR。基础包连开不享独立十连包保证。',
    inventory:'初始 10 个基础包，每 3 分钟可领 5 个；市场货架每 8 分钟刷新。保留的是未开卡包，明确选择保留包仍可开启；全部开跳过保留包。',
    experience:'非星尘兑换卡包按每张卡计经验：N 1、R 2、SR 3、SSR 5、UR 10，重复卡相同。每 10 经验升一级并获得 1 个宝箱。领取卡包、打开宝箱、达成成就本身不加经验；奖励包在开出卡片时计入。星尘兑换的卡包和单卡不加经验。已有等级、经验和宝箱保留，新抽卡使用当前规则。',
    chests:'每箱掉落1包，基础/普通/蓝/紫/金分组60/20/10/5/5。主题包只出对应人物，普通3或5张、蓝3张、紫与金1张；荣誉类纯高品级主题只提供星尘兑换。开箱本身不加经验。',
    duplicates:'新抽到重复卡自动获得1/2/5/20/100星尘，同时保留收藏副本数量；已结算副本不可再次回收赚取星尘。旧存档未结算的重复副本仍可手动回收，收藏人物受保护。',
    economy:'随机十连100星尘；三种轮换主题十连100，仅使用预期重复回报不超过90的主题。自选主题十连150，只有N/R的30；高价值主题按预期回报的110%向上取整至10定价。单卡20/50/150/400/1200，仅可兑换未获得人物。全部兑换不加经验。免费货架每8分钟刷新6包，普通/蓝/紫/金权重30/12/6/2。',
    level50:'首次达到 Lv.50 自动发放 1 个 UR 典藏包，必得 1 张 UR，整份存档只发放一次；已有 Lv.50 及以上存档补发一次。仓库满时保留奖励资格，腾出位置后发放。当前卡池没有 UR 时不消耗该包，不降级出卡。'
  });
  return {ODDS,ODDS_LIMIT,VALUE,COST,EXP,PITY,PACK_TYPES,CHEST_ODDS,CHEST_WEIGHTS,SHELF_WEIGHTS,FREE_INTERVAL,FREE_PACKS,TEN_COST,SHELF_INTERVAL,SHOP_PACKS,metadata,configureThemes,themeKinds,packInfo,canOpenPack,tenReturn,pickThemePrice,shopOffers,shelfKinds,sameCap,fresh,normalize,normalizeEleven,setEleven,valid,levelOdds,odds,pityLeft,roll,draw,grantLevelReward,addPacks,holdPack,claimFree,refreshMarket,claimShelf,goldNeed,claimGold,openInventoryPack,openChest,openAllChests,recyclePlan,recycle,buy,buyPack};
});
