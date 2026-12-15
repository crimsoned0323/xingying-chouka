'use strict';
const DATA=window.HOSHI_DATA||{people:[],meta:{}};
const RATED_PEOPLE=DATA.precomputed===1?DATA.people:typeof HoshiCatalog!=='undefined'?HoshiCatalog.rate(DATA.people,DATA.profiles||[]):HoshiRating.rate(DATA.people);
const PEOPLE=(DATA.precomputed===1?RATED_PEOPLE:typeof HoshiIdentity!=='undefined'?HoshiIdentity.mergePeople(RATED_PEOPLE):[...new Map(RATED_PEOPLE.map(p=>[p.id,p])).values()]).map((p,i)=>({...p,hue:(i*31+247)%360}));
const BY_ID=new Map(PEOPLE.map(p=>[p.id,p])),POOL=PEOPLE.filter(p=>p.eligible);
const TIERS=['N','R','SR','SSR','UR'];
const THEMES=DATA.precomputed===1?DATA.themes:typeof HoshiCollection!=='undefined'?HoshiCollection.createCatalog(PEOPLE):[];
const THEME_BY_ID=new Map(THEMES.map(theme=>[theme.id,theme]));
HoshiGame.configureThemes?.(THEMES);
const HAS_PAGEVIEWS=PEOPLE.some(p=>Number.isFinite(p.metrics?.pageviews365));
const KEY='hoshi-cards-v2',OLD_KEY='hoshi-cards-v1';
const OLD_NAMES=['三上悠亚','苍井空','波多野结衣','明日花绮罗','桥本有菜','吉泽明步','石川澪','河北彩花','桃乃木香奈','天使萌','樱空桃','小仓由菜','筱田优','大槻响','筱田步美','莲实克蕾儿','北野未奈','本庄铃','筱宫友里','佐山爱','冲田杏梨','麻美由真','小岛南','纱仓真菜'];
const OLD_JP=['三上悠亜','蒼井そら','波多野結衣','明日花キララ','橋本ありな','吉沢明歩','石川澪','河北彩花','桃乃木かな','天使もえ','桜空もも','小倉由菜','篠田ゆう','大槻ひびき','篠田あゆみ','蓮実クレア','北野未奈','本庄鈴','篠宮ゆり','佐山愛','沖田杏梨','麻美ゆま','小島みなみ','紗倉まな'];
const app=document.querySelector('#app'),modal=document.querySelector('#modal'),entrance=document.querySelector('#ur-entrance');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number.isFinite(n)?Math.round(n).toLocaleString('zh-CN'):'暂无';
const url=s=>{try{const u=new URL(s);return u.protocol==='https:'&&/(^|\.)(wikipedia\.org|wikidata\.org|wikimedia\.org|creativecommons\.org)$/.test(u.hostname)?esc(u.href):'';}catch{return '';}};
let state=HoshiGame.fresh(),startup='',page='home',busy=false,focus=-1,query='',filter='owned',tier='all',selectedTags=[],catalogPage=1,toastTimer,revealEffect='',recoveryWriteBlocked=false;
try{
 const raw=localStorage.getItem(KEY);
 if(raw){const saved=JSON.parse(raw);const next=saved?.version===2?HoshiGame.normalize(saved,PEOPLE):saved;if(HoshiGame.valid(next,PEOPLE))state=next;else{localStorage.setItem(KEY+'-unmatched-backup',raw);startup='已有存档与当前卡池不匹配，已保留原始备份，可在设置中导出。';}}
 else{const rawOld=localStorage.getItem(OLD_KEY);if(rawOld){const old=JSON.parse(rawOld),map={};OLD_NAMES.forEach((name,i)=>{const p=PEOPLE.find(p=>{const names=[p.name,p.jp,...(p.aliases||[])];return names.includes(name)||names.includes(OLD_JP[i]);});if(p)map[i]=p.id;});if(old.version===1&&old.counts){for(const [id,n] of Object.entries(old.counts))if(map[id]&&Number.isSafeInteger(n)&&n>0)state.counts[map[id]]=n;state.favorites=[...new Set((old.favorites||[]).map(id=>map[id]).filter(id=>id&&state.counts[id]))];for(const [id,pic] of Object.entries(old.portraits||{}))if(map[id]&&typeof pic==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(pic)&&pic.length<500000)state.portraits[map[id]]=pic;state.total=Number.isSafeInteger(old.total)&&old.total>0?old.total:0;state.dust=Number.isSafeInteger(old.dust)&&old.dust>0?old.dust:0;state.urSeen=[0,1].some(id=>Number.isSafeInteger(old.counts[id])&&old.counts[id]>0);state.dark=!!old.dark;state.sound=!!old.sound;startup='可匹配的旧版收藏已迁移，旧版原始存档仍保留。';}}}
}catch{
 let preserved=false;recoveryWriteBlocked=true;
 try{const raw=localStorage.getItem(KEY);if(raw){localStorage.setItem(KEY+'-unmatched-backup',raw);preserved=true;}recoveryWriteBlocked=false;}catch{}
 startup=preserved?'存档读取失败，原始记录已备份，可在设置中导出。':'存档读取失败，请先在设置中导出原始记录。';
}
if(state.pending.length)page='results';
function toast(s){const el=document.querySelector('#toast');el.textContent=s;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3800);}
function persistState(next){
 const previous=localStorage.getItem(KEY);
 localStorage.setItem(KEY,JSON.stringify(next));
 // Keep lineup history separately from the main save, including before removal.
 try{
  const key=KEY+'-lineup-history',parsed=JSON.parse(localStorage.getItem(key)||'[]'),history=Array.isArray(parsed)?parsed:[];
  for(const save of [previous?JSON.parse(previous):null,next]){
   const slots=HoshiGame.normalizeEleven(save?.bestEleven,save?.counts||{});
   if(!slots.some(Boolean)||JSON.stringify(history[0]?.slots)===JSON.stringify(slots))continue;
   history.unshift({savedAt:Date.now(),slots});
  }
  localStorage.setItem(key,JSON.stringify(history.slice(0,10)));
 }catch{}
}
function commit(next=state){state=next;if(recoveryWriteBlocked){toast('原始存档尚未成功备份，新进度暂存于内存，请导出存档');return false;}try{persistState(state);return true;}catch{toast('当前进度仅暂存于内存，请导出备份');return false;}}
function artGallery(p){return [p.portrait,...(p.gallery||[])].filter((x,i,a)=>x?.reviewed&&/^assets\/portraits\/[\w.-]+$/.test(x.localPath)&&a.findIndex(y=>y?.localPath===x.localPath)===i);}
function reviewedPhoto(p){return artGallery(p)[0]?.localPath||null;}
const PORTRAIT_POOL=POOL.filter(reviewedPhoto);
let poolMode=PORTRAIT_POOL.length?'portrait':'all';
const activePool=()=>poolMode==='portrait'?PORTRAIT_POOL:POOL;
function selectedArt(p){const choice=state.cardArt?.[p.id]?.source,items=artGallery(p);if((!choice||choice==='custom')&&state.portraits[p.id])return {custom:true,localPath:state.portraits[p.id]};const chosen=choice&&items.find(x=>x.sha256===choice),rareDefault=items.find(x=>x.preferred)||(p.rarity==='UR'?(p.gallery||[]).find(x=>items.includes(x)):null);return chosen||rareDefault||items[0]||null;}
function photo(p){return selectedArt(p)?.localPath||null;}
function portraitImage(picture,large,alt,style=''){
 const variants=window.HOSHI_IMAGE_VARIANTS?.[picture.localPath],variant=variants?.[large?'display':'thumb'];
 return `<img src="${esc(variant?.path||picture.localPath)}" ${variant?`data-original="${esc(picture.localPath)}" width="${variant.width}" height="${variant.height}"`:''} ${style?`style="${style}"`:''} alt="${alt}" decoding="async" ${large?'fetchpriority="high"':'loading="lazy"'}>`;
}
function art(p,large=false,{fill=false}={}){const pref=state.cardArt?.[p.id],picture=selectedArt(p),horizontal=Number.isFinite(picture?.horizontalPosition)?Math.max(0,Math.min(100,picture.horizontalPosition)):50;return `<div class="art ${large?'landscape':''}" style="--hue:${p.hue}">${picture?.localPath?portraitImage(picture,large,esc(p.name)+'的普通肖像',`object-fit:${fill?'cover':pref?.fit||(large?'contain':'cover')};object-position:${horizontal}% ${Number.isFinite(pref?.position)?pref.position:(picture?.verticalPosition??(fill?0:30))}%`):`<span class="initial">${esc(p.name.slice(0,2))}</span><span class="photo-missing">暂无已审核肖像</span>`}<span class="art-number">${esc(p.id)}</span></div>`;}
const badge=p=>`<span class="rarity ${p.rarity}">${p.rarity==='UNRATED'?'待评级':p.rarity}${p.ratingStatus==='provisional'?'<small> 暂定</small>':''}</span>`;
function card(p,reveal=false,{concealed=false,batchCount=null}={}){return `<button class="card ${p.rarity} ${reveal?'reveal':''} ${concealed?'undiscovered':''}" data-action="${concealed?'catalog-detail':'detail'}" data-id="${p.id}" aria-label="查看${esc(p.name)}${concealed?'，未获得':''}">${art(p)}${badge(p)}<span class="count">${state.favorites.includes(p.id)?'♥ ':''}${batchCount!==null?'本次 ×'+batchCount:state.counts[p.id]?'×'+state.counts[p.id]:'未获得'}</span><h3>${esc(p.name)}</h3><p>${esc(p.jp||p.en||'')}</p>${batchCount!==null?'<p class="result-owned">共持有 '+state.counts[p.id]+' 张</p>':''}${concealed?'':cardTags(p)}</button>`;}
function tone(rare=false){if(!state.sound)return;try{const C=window.AudioContext||window.webkitAudioContext,c=new C(),g=c.createGain();g.connect(c.destination);g.gain.setValueAtTime(.035,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.6);[0,.09,.18].forEach((t,i)=>{const o=c.createOscillator();o.frequency.value=(rare?660:440)*[1,1.25,1.5][i];o.connect(g);o.start(c.currentTime+t);o.stop(c.currentTime+.55);});setTimeout(()=>c.close(),700);}catch{}}
function header(){return `<header><span class="header-spacer" aria-hidden="true"></span><div class="brand"><h1><em>星影</em>图鉴</h1><p>把喜欢的人物，珍藏成卡片</p></div><button class="round" data-action="sound" aria-label="${state.sound?'关闭':'开启'}音效">${state.sound?'♫':'♩'}</button></header>`;}
function nav(){return `<nav class="nav" aria-label="主导航">${[['home','⌂ 主页'],['collection','▦ 图鉴'],['trophies','♧ 奖杯'],['market','✧ 市场']].map(([id,label])=>`<button data-action="nav" data-page="${id}" class="${page===id||page==='results'&&id==='home'||page==='lineup'&&id==='collection'?'active':''}">${label}</button>`).join('')}</nav>`;}
const packName=pack=>HoshiGame.PACK_TYPES?.[pack.kind]?.name||(pack.kind==='ten'?'十连包':'基础包');
const PACK_ART={basic:{name:'星影包',symbol:'✦',line:'N · R · SR · SSR · UR',design:'comet'},normal3:{name:'三重星轨',symbol:'✧',line:'3 CARDS',design:'orbit'},normal5:{name:'五星相逢',symbol:'✶',line:'5 CARDS',design:'bloom'},rare3:{name:'蓝晶秘藏',symbol:'◇',line:'3 CARDS · R+',design:'crystal'},superRare:{name:'棱镜之约',symbol:'✧',line:'1 CARD · SR+',design:'prism'},gold:{name:'鎏金典藏',symbol:'☀',line:'1 CARD · SSR',design:'crown'},ten:{name:'虹光十连',symbol:'▱',line:'10 CARDS · SSR+',design:'fan'},ur:{name:'UR 典藏',symbol:'✵',line:'LV.50 · GUARANTEED UR',design:'aurora'}};
const PACK_DESIGNS={
 comet:{colors:['#39265e','#7960b3','#d8c9f1','#ffc9b0'],edition:'STAR ARCHIVE'},orbit:{colors:['#124a50','#278b89','#b6ece0','#e9da82'],edition:'ORBIT 03'},bloom:{colors:['#8c365e','#d4789c','#ffe1df','#ffeaa1'],edition:'FIVE BLOOMS'},
 crystal:{colors:['#123e78','#2b7ebe','#c3ecff','#a4f7ee'],edition:'BLUE CRYSTAL'},prism:{colors:['#402173','#8851bf','#e4c7ff','#9be5f3'],edition:'PRISM EDITION'},crown:{colors:['#584015','#b58b37','#fff1b9','#fff8e5'],edition:'GOLD RESERVE'},
 fan:{colors:['#252941','#5a6597','#d9e7ff','#ffc5dd'],edition:'SPECTRUM 10'},aurora:{colors:['#231235','#6a3c83','#ead0ff','#f8d899'],edition:'ULTRA RARE'},
 label:{colors:['#492e2c','#af694e','#f2d3b7','#ffedb9'],edition:'STUDIO ARCHIVE'},name:{colors:['#243959','#587698','#dbe7ed','#e5e8a5'],edition:'NAME INDEX'},era:{colors:['#55402e','#a17b4e','#efdfba','#fff2d1'],edition:'TIME CAPSULE'},
 height:{colors:['#1f4c43','#5c9273','#d7ecce','#e9df92'],edition:'VERTICAL STUDY'},cup:{colors:['#633e5c','#a5799c','#eed8e6','#eedfad'],edition:'PROFILE ARCHIVE'},award:{colors:['#5d2537','#a45355','#f1d4b1','#ffe396'],edition:'HONORS COLLECTION'},
 group:{colors:['#522444','#ad5485','#ffd4e7','#d4d9ff'],edition:'ON THE STAGE'},career:{colors:['#17464f','#3b8c99','#d5f2e9','#f0cf8b'],edition:'BEYOND THE FRAME'},ranking:{colors:['#6c292b','#c7584d','#ffdcc7','#ffe7a0'],edition:'CHART COLLECTION'}
};
for(const [kind,type] of Object.entries(HoshiGame.PACK_TYPES)){
 const theme=THEME_BY_ID.get(type.themeId);if(!theme)continue;
 PACK_ART[kind]={name:theme.name,symbol:theme.icon||'✧',line:`${type.cards} CARDS · ${type.minimum==='N'?'THEME COLLECTION':type.minimum+'+'}`,design:PACK_DESIGNS[theme.category]?theme.category:'comet'};
}
function packPalette(kind){const art=PACK_ART[kind]||PACK_ART.basic,[dark,accent,light,spot]=PACK_DESIGNS[art.design].colors;return `--pack-dark:${dark};--pack-accent:${accent};--pack-light:${light};--pack-spot:${spot};--pack-foil:linear-gradient(112deg,${dark},${accent} 26%,${light} 43%,${accent} 61%,${dark} 100%);`;}
function themeAttributes(kind,extraStyle=''){
 const theme=THEME_BY_ID.get(HoshiGame.PACK_TYPES[kind]?.themeId),design=(PACK_ART[kind]||PACK_ART.basic).design;
 return `${theme?`data-theme-category="${esc(theme.category)}" `:''}data-pack-design="${design}" style="${packPalette(kind)}${esc(extraStyle)}"`;
}
function packDescription(kind){
 const type=HoshiGame.PACK_TYPES[kind],theme=THEME_BY_ID.get(type?.themeId);if(!type)return '';
 if(theme)return `${type.cards} 张 · ${theme.ids.length} 位人物${type.minimum==='N'?'':' · '+type.minimum+'+'}`;
 return `${type.cards} 张 · ${kind==='gold'?'SSR':type.minimum==='N'?'全品级':type.minimum+'+'}`;
}
const BULK_OPEN_COST=5,BULK_OPEN_LIMIT=500;
function bulkPacks(){return (state.packs||[]).filter(p=>!p.held).slice(0,BULK_OPEN_LIMIT);}
function canOpenAll(){const packs=bulkPacks(),pool=activePool();return !busy&&page==='home'&&!state.pending.some(c=>!c.revealed)&&state.dust>=BULK_OPEN_COST&&packs.length>0&&pool.length>0&&packs.every(p=>HoshiGame.canOpenPack?HoshiGame.canOpenPack(pool,p):HoshiGame.PACK_TYPES[p.kind]&&(p.kind!=='ur'||pool.some(person=>person.rarity==='UR')));}
function currentPackKind(){const ready=state.packs.filter(p=>!p.held);return ready.some(p=>p.kind===state.currentPackKind)?state.currentPackKind:ready[0]?.kind||state.currentPackKind||'basic';}
function packIllustration(design){
 const pictures={
  comet:'<path class="ink-faint" d="M9 25L116 49 72 87 14 132 58 65Z"/><path d="M22 127L104 65M14 101L84 57M34 139L119 82"/><path class="ink-solid" d="M111 23L121 50 148 60 121 70 111 97 101 70 74 60 101 50Z"/><path d="M32 34v15m-7-7h14M129 113v11m-5-6h11"/>',
  orbit:'<g transform="rotate(-28 80 80)"><ellipse cx="80" cy="80" rx="66" ry="21"/><ellipse cx="80" cy="80" rx="49" ry="49"/><ellipse cx="80" cy="80" rx="21" ry="66"/></g><circle class="ink-solid" cx="80" cy="80" r="17"/><circle class="ink-spot" cx="37" cy="43" r="7"/><circle class="ink-spot" cx="131" cy="105" r="5"/>',
  bloom:'<g class="ink-solid"><path d="M80 79C31 20 98-9 93 42Z"/><path d="M80 79C121 13 169 69 119 78Z"/><path d="M80 79C155 96 115 156 92 112Z"/><path d="M80 79C87 156 18 139 51 103Z"/><path d="M80 79C7 108 3 38 47 57Z"/></g><path class="ink-spot" d="M80 58L86 73 102 75 90 86 93 102 80 94 66 102 69 86 58 75 74 73Z"/>',
  crystal:'<path class="ink-faint" d="M38 37L104 18 139 76 92 141 25 99Z"/><path d="M38 37L104 18 139 76 92 141 25 99ZM38 37L70 73 104 18M25 99L70 73 92 141M139 76L70 73 110 106M38 37L25 99"/><path class="ink-spot" d="M70 73L104 18 109 60Z"/><path d="M17 30v12m-6-6h12M137 124v13m-6-6h12"/>',
  prism:'<path class="ink-faint" d="M80 22L141 126H19Z"/><path d="M80 22L141 126H19ZM80 22V94L19 126M80 94L141 126M9 80L56 80"/><path class="ink-spot" d="M99 73L154 54V66L105 85Z"/><path class="ink-solid" d="M105 86L154 81V94L112 97Z"/><path class="ink-faint" d="M113 99L154 109V123L120 111Z"/>',
  crown:'<path class="ink-faint" d="M29 48L55 73 80 32 106 73 132 48 120 107H40Z"/><path d="M29 48L55 73 80 32 106 73 132 48 120 107H40ZM43 120H117M50 130H110"/><path class="ink-spot" d="M80 70L91 86 80 101 69 86Z"/><path d="M22 80Q8 111 33 132M138 80Q152 111 127 132M17 103L28 100M21 117L33 113M143 103L132 100M139 117L127 113"/>',
  fan:'<g class="ink-faint"><path d="M28 44L71 24 118 120 75 140Z"/><path d="M48 26L95 20 111 130 64 136Z"/><path d="M77 21L124 32 100 139 53 128Z"/></g><rect x="74" y="43" width="48" height="99" rx="3" transform="rotate(24 98 92)"/><path class="ink-spot" d="M95 64L101 81 119 88 101 94 95 113 89 95 71 88 89 81Z"/>',
  aurora:'<path class="ink-solid" d="M76 107C32 101 13 69 19 27 33 48 45 54 63 56L46 38C83 55 91 74 76 107ZM84 107C128 101 147 69 141 27 127 48 115 54 97 56L114 38C77 55 69 74 84 107Z"/><path class="ink-spot" d="M80 69L89 99 118 111 89 119 80 146 71 119 42 111 71 99Z"/><path d="M34 18L39 30M126 18L121 30M80 10V28"/>',
  label:'<path class="ink-faint" d="M25 58H135V129H25Z"/><path d="M25 58H135V129H25ZM24 51L130 24 137 48 31 75ZM43 46L61 66M70 39L88 59M97 32L115 52M42 89H78M42 104H111"/><path class="ink-spot" d="M97 78L119 91 97 104Z"/>',
  name:'<path class="ink-faint" d="M31 26H128V131H31Z"/><path d="M31 26H128V131H31M23 42V143H113M47 46H112M47 113H112"/><text x="80" y="101" class="ink-letter" text-anchor="middle">あ</text><path class="ink-spot" d="M111 111H139V139H111Z"/>',
  era:'<path d="M43 20H117M43 140H117M50 20C49 51 61 63 80 80 99 97 111 109 110 140M110 20C111 51 99 63 80 80 61 97 49 109 50 140"/><path class="ink-faint" d="M56 28H104C101 49 89 61 80 68 71 61 59 49 56 28Z"/><path class="ink-spot" d="M55 132L80 102 105 132Z"/><path d="M80 79V98M24 45v17m-8-9h16M131 104v15m-7-8h14"/>',
  height:'<path class="ink-faint" d="M34 65H57V132H34ZM68 42H91V132H68ZM102 19H125V132H102Z"/><path d="M25 139H135M34 65H57V132H34ZM68 42H91V132H68ZM102 19H125V132H102ZM18 22V119M12 30L18 22 24 30M12 111L18 119 24 111"/><path class="ink-spot" d="M104 20H123V44H104Z"/>',
  cup:'<path d="M37 23H122V138H37ZM52 44H74M52 64H94M52 84H74M52 104H96M52 124H75"/><path class="ink-faint" d="M90 24H121V138H90Z"/>',
  award:'<path class="ink-faint" d="M48 25H112V61C112 86 96 98 80 98S48 86 48 61Z"/><path d="M48 25H112V61C112 86 96 98 80 98S48 86 48 61ZM48 37H25V51Q26 78 57 77M112 37H135V51Q134 78 103 77M80 98V124M56 136H104M65 124H95"/><path class="ink-spot" d="M80 39L86 53 101 55 90 65 93 81 80 73 67 81 70 65 59 55 74 53Z"/>',
  group:'<path class="ink-faint" d="M22 139L58 29H102L138 139Z"/><rect x="65" y="27" width="30" height="62" rx="15"/><path d="M54 62V75A26 26 0 0 0 106 75V62M80 102V129M59 138H101M73 40H87M73 51H87"/><path class="ink-spot" d="M28 39L32 51 44 55 32 59 28 71 24 59 12 55 24 51ZM132 82L136 94 148 98 136 102 132 114 128 102 116 98 128 94Z"/>',
  career:'<path class="ink-faint" d="M20 75Q49 62 80 78 111 62 140 75V132Q110 120 80 138 50 120 20 132Z"/><path d="M20 75Q49 62 80 78 111 62 140 75V132Q110 120 80 138 50 120 20 132ZM80 84V129M32 93L64 97M32 107L64 111"/><path class="ink-spot" d="M63 94Q68 25 131 17 134 62 88 79L99 49Z"/><path d="M63 94L109 39"/>',
  ranking:'<path class="ink-faint" d="M20 101H58V136H20ZM61 75H99V136H61ZM102 47H140V136H102Z"/><path d="M20 101H58V136H20ZM61 75H99V136H61ZM102 47H140V136H102ZM24 80L68 49 102 54 137 20M112 20H137V43"/><path class="ink-spot" d="M113 60H129V87H113Z"/>'
 };
 return `<svg class="pack-illustration" viewBox="0 0 160 160" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${pictures[design]||pictures.comet}</svg>`;
}
function packFace(kind,mini=false){
 const art=PACK_ART[kind]||PACK_ART.basic,design=PACK_DESIGNS[art.design],type=HoshiGame.PACK_TYPES[kind]||HoshiGame.PACK_TYPES.basic,stamp=type.cards===10?'10':type.minimum==='N'?String(type.cards).padStart(2,'0'):type.minimum;
 const print=`<span class="pack-print" data-pack-design="${art.design}" style="${packPalette(kind)};--pack-title-size:${art.name.length>16?7:art.name.length>9?8:10}cqw"><span class="pack-pattern" aria-hidden="true"></span><span class="pack-banner" aria-hidden="true"></span><span class="pack-edition">${esc(design.edition)}</span><span class="pack-stamp">${stamp}</span>${packIllustration(art.design)}<strong class="pack-title">${esc(art.name)}</strong><small class="pack-subtitle">${esc(art.line)}</small><span class="pack-footer" aria-hidden="true">HOSHI</span></span>`;
 return mini?`<span class="mini-bag" data-pack-design="${art.design}" style="${packPalette(kind)}">${print}</span>`:`<span class="tear-strip"></span>${print}`;
}
function inventory(){
 const packs=state.packs||[],ready=packs.filter(p=>!p.held),held=packs.filter(p=>p.held),selected=currentPackKind();
 const groups=list=>Object.keys(PACK_ART).map(kind=>({kind,count:list.filter(p=>p.kind===kind).length})).filter(p=>p.count);
 const mini=(p,kept=false)=>`<div class="mini-pack pack-kind-${p.kind} ${kept?'held':p.kind===selected?'selected':''}" data-pack-kind="${p.kind}" ${themeAttributes(p.kind)} draggable="true" data-pack-group="${p.kind}" data-held="${kept}" title="${kept?'拖回待开区':'拖到右侧保留区'} · 触屏长按拖动"><button class="pack-select" data-action="select-pack" data-kind="${p.kind}" aria-label="选择${esc(packName(p))}，${p.count}包" aria-pressed="${!kept&&p.kind===selected}" ${kept?'disabled':''}>${packFace(p.kind,true)}</button><b class="mini-count">×${p.count}</b>${kept?`<button class="pack-restore" data-action="hold-kind" data-kind="${p.kind}" data-held="true" aria-label="移回全部${esc(packName(p))}">移回</button>`:''}</div>`;
 return `<section class="pack-storage" aria-label="卡包仓库"><div class="pack-tray ready-tray" aria-label="待开卡包">${groups(ready).map(p=>mini(p)).join('')||'<button class="pill" data-action="nav" data-page="market">领取卡包</button>'}</div><section class="held-area" aria-label="保留区"><div class="storage-heading"><button class="keep-help" data-action="keep-help">保留区 <span>${held.length}</span></button></div><div class="pack-tray keep-tray" aria-label="已保留卡包">${groups(held).map(p=>mini(p,true)).join('')||'<span class="keep-placeholder" aria-hidden="true">＋</span>'}</div></section><div id="pack-drag-ghost" class="mini-pack pack-drag-ghost" hidden aria-hidden="true"></div></section>`;
}
function progressStrip(){
 const xp=state.xp||0,chests=state.chests||0;
 return `<div class="progress-strip"><button class="level-label" data-action="rules" aria-label="等级 ${state.level||1}，查看经验与抽卡概率">Lv.${state.level||1}<span>ⓘ</span></button><div class="experience-track"><progress max="10" value="${xp}" aria-label="本级经验 ${xp} / 10"></progress><small>${xp} / 10 经验</small></div><button class="chest-button ${chests?'available':''}" data-action="chest" ${chests?'':'disabled'} aria-label="打开升级宝箱，待领取 ${chests} 个"><span class="chest-icon" aria-hidden="true"><svg viewBox="0 0 64 56" fill="none"><path class="chest-spark" d="M53 4l1.8 4.2L59 10l-4.2 1.8L53 16l-1.8-4.2L47 10l4.2-1.8zM9 13l1.2 2.8L13 17l-2.8 1.2L9 21l-1.2-2.8L5 17l2.8-1.2z"/><path class="chest-lid" d="M13 25v-7c0-7 8.5-11 19-11s19 4 19 11v7z"/><path class="chest-body" d="M11 25h42v21a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z"/><path class="chest-band" d="M18 26V11m28 15V11M11 27h42M18 29v20m28-20v20"/><rect class="chest-lock" x="27" y="22" width="10" height="15" rx="3"/><path class="chest-keyhole" d="M32 28v4"/></svg></span><b class="chest-count">${chests}</b><small>宝箱</small></button></div>`;
}
let chestCollecting=false,chestEffectTimer;
function finishChestCollection(){
 if(!chestCollecting)return;
 clearTimeout(chestEffectTimer);chestCollecting=false;busy=false;
 const layer=document.querySelector('#chest-effects');if(layer)layer.innerHTML='';
 document.body.classList.remove('chest-collecting');
 document.querySelector('.chest-button')?.classList.remove('collecting');
}
function chestFlights(rewards){
 // Large claims retain their exact totals while grouping the visible flights.
 const total=rewards.reduce((n,r)=>n+r.count,0),bundle=Math.max(1,Math.ceil(total/36)),groups=rewards.map(r=>({...r,left:r.count})),flights=[];
 while(groups.some(r=>r.left>0))for(const r of groups)if(r.left>0){const count=Math.min(bundle,r.left);flights.push({kind:r.kind,count});r.left-=count;}
 return flights;
}
function playChestCollection(rewards,origin){
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 const layer=document.querySelector('#chest-effects');if(!layer)return;
 const width=window.innerWidth||900,height=window.innerHeight||900,clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const flights=chestFlights(rewards),gap=flights.length>12?90:140,total=rewards.reduce((n,r)=>n+r.count,0);
 const tray=document.querySelector('.pack-storage>.pack-tray')?.getBoundingClientRect?.();
 const sx=origin?.left!=null?origin.left+origin.width/2:width*.75,sy=origin?.top!=null?origin.top+origin.height*.4:120;
 const parts=flights.map((flight,i)=>{
  const target=document.querySelector(`.pack-storage>.pack-tray .mini-pack[data-pack-kind="${flight.kind}"]`)?.getBoundingClientRect?.();
  const tx=clamp(target?target.left+target.width/2:width/2,(tray?.left||0)+35,Math.min(tray?.right||width,width)-35),ty=clamp(target?target.top+target.height/2:height-140,70,height-90);
  const mx=clamp(width/2+(i%3-1)*Math.min(95,width*.18),60,width-60),my=clamp(sy+140+i%2*36,100,height*.58),delay=i*gap;
  const vars=`--sx:${sx}px;--sy:${sy}px;--mx:${mx}px;--my:${my}px;--tx:${tx}px;--ty:${ty}px;--delay:${delay}ms;--turn:${i%2?12:-12}deg`;
  const design=PACK_ART[flight.kind],rare=TIERS.indexOf(HoshiGame.PACK_TYPES[flight.kind]?.minimum)>0;
  return `<span class="chest-flight ${rare?'radiant':''}" data-pack-kind="${flight.kind}" data-count="${flight.count}" ${themeAttributes(flight.kind,vars)}><i class="chest-flight-halo"></i><span class="chest-flight-pack"><span>${esc(design.symbol)}</span><small>${esc(design.name)}</small>${flight.count>1?`<b>×${flight.count}</b>`:''}</span></span><i class="chest-landing" data-pack-kind="${flight.kind}" ${themeAttributes(flight.kind,vars+';--land-delay:'+(delay+1100)+'ms')}></i>`;
 });
 const particles=Math.min(80,12+total*3);
 for(let i=0;i<particles;i++){
  const angle=i*2.39996,radius=35+(i%7)*12;
  parts.push(`<i class="chest-confetti" style="--sx:${sx}px;--sy:${sy}px;--dx:${Math.cos(angle)*radius}px;--dy:${Math.sin(angle)*radius+45}px;--delay:${Math.floor(i/12)*Math.min(gap,110)}ms;--spark:${['#d8ad53','#bfa0ef','#fff2b7','#89bbdf'][i%4]}"></i>`);
 }
 chestCollecting=true;busy=true;document.body.classList.add('chest-collecting');document.querySelector('.chest-button')?.classList.add('collecting');
 layer.innerHTML=parts.join('');
 chestEffectTimer=setTimeout(finishChestCollection,(flights.length-1)*gap+1650);
}
function collectChests(){
 if(page!=='home'||chestCollecting)return;
 const origin=document.querySelector('.chest-button')?.getBoundingClientRect?.(),result=HoshiGame.openAllChests(state);
 if(!result.claimed){toast('卡包仓库暂无法接收，宝箱已保留');return;}
 const saved=commit(result.state);render();tone(true);
 toast(`已领取 ${result.claimed} 个卡包${result.remaining?` · ${result.remaining} 个宝箱待领`:''}${saved?'':' · 尚未保存，请导出备份'}`);
 if(saved)try{playChestCollection(result.rewards,origin);}catch{finishChestCollection();}
}
document.addEventListener('click',e=>{if(chestCollecting){e.preventDefault();e.stopImmediatePropagation();finishChestCollection();}},true);
document.addEventListener('keydown',e=>{if(chestCollecting&&['Escape','Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();finishChestCollection();}},true);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')finishChestCollection();});
window.addEventListener?.('resize',finishChestCollection);
function poolSelector(){return `<div class="pool-choice"><div class="segmented" role="group" aria-label="选择抽卡范围"><button data-action="pool" data-pool="portrait" aria-pressed="${poolMode==='portrait'}" ${PORTRAIT_POOL.length?'':'disabled'}>真人肖像 <small>${PORTRAIT_POOL.length}</small></button><button data-action="pool" data-pool="all" aria-pressed="${poolMode==='all'}">全部资料 <small>${POOL.length}</small></button></div><p>${poolMode==='portrait'?'只抽资料库已审核肖像，品级仍按全部资料统一计算。':'包含姓名占位卡；无已审核肖像的人物也可抽取。'}</p></div>`;}
function home(){
 const kind=currentPackKind(),count=state.packs.filter(p=>!p.held&&p.kind===kind).length,mode=state.mode===10&&count>=10?'ten':'single',cap=HoshiGame.PACK_TYPES[kind]?.cards===1?(HoshiGame.sameCap?.(state.level)||10):10,batch=Math.min(cap,count);
 const controls=`<div class="controls" role="group" aria-label="开包方式">${[['single','逐张'],['ten',batch>10?`${batch} 连`:'十连']].map(([value,label])=>`<button class="pill ${mode===value?'active':''}" data-action="draw-style" data-mode="${value}" aria-pressed="${mode===value}" ${!count||value==='ten'&&count<10?'disabled':''}>${label}</button>`).join('')}<button class="pill open-all" data-action="open-all" aria-label="全开未保留卡包，消耗 ${BULK_OPEN_COST} 星尘，最多 ${BULK_OPEN_LIMIT} 包" ${canOpenAll()?'':'disabled'}>全开 <small>✦ ${BULK_OPEN_COST} 星尘</small></button></div>`;
 if(!count)return `${progressStrip()}<section class="stage pack-empty" aria-label="暂无待开卡包"><div class="pack-empty-state"><span class="pack-empty-icon" aria-hidden="true">✧</span><h2>暂无卡包</h2></div>${controls}</section>${inventory()}`;
 return `${progressStrip()}<section class="stage pack-kind-${kind}" data-pack-kind="${kind}" ${themeAttributes(kind)}><span class="pack-flare" aria-hidden="true"></span><div class="pack-stage-wrap"><div class="pack-aura"></div><div class="pack-wrap pack-kind-${kind}"><button class="pack pack-kind-${kind}" data-pack-kind="${kind}" data-action="draw" aria-label="打开${esc(packName({kind}))}，点击或向右撕开封口" ${activePool().length?'':'disabled'}>${packFace(kind)}</button><span class="pack-count tag" aria-label="当前卡包剩余${count}包">×${count}</span></div></div>${controls}${HoshiGame.PACK_TYPES[kind]?.themeId?`<button class="stage-theme-link" data-action="theme-preview" data-id="${esc(HoshiGame.PACK_TYPES[kind].themeId)}">${esc(packDescription(kind))} · 查看卡池 ›</button>`:''}</section>${inventory()}`;
}
function radar(p){
 const c=p.components||{},keys=['pageviews365','languageCount','careerYears'],labels=['关注','版本','跨度'];
 const pts=r=>[0,1,2].map(i=>{const a=-Math.PI/2+i*Math.PI*2/3;return [120+Math.cos(a)*r,110+Math.sin(a)*r];});
 const edge=pts(65),points=keys.map((key,i)=>{if(!Number.isFinite(c[key]?.score))return null;const ratio=c[key].score/100;return [120+(edge[i][0]-120)*ratio,110+(edge[i][1]-110)*ratio];});
 const values=points.every(Boolean)?`<polygon points="${points.map(v=>v.join(',')).join(' ')}" class="radar-value"/>`:points.filter(Boolean).map(v=>`<circle cx="${v[0]}" cy="${v[1]}" r="4" class="radar-point" fill="currentColor"/>`).join('');
 return `<svg class="radar" viewBox="0 0 240 205" role="img" aria-label="公开数据分项百分位；资料不全时只绘制有效指标散点，缺失指标显示暂无">${[.25,.5,.75,1].map(r=>`<polygon points="${pts(65*r).map(v=>v.join(',')).join(' ')}" class="radar-grid"/>`).join('')}${edge.map(v=>`<line x1="120" y1="110" x2="${v[0]}" y2="${v[1]}" class="radar-grid"/>`).join('')}${values}${keys.map((k,i)=>`<text x="${pts(91)[i][0]}" y="${pts(91)[i][1]}" text-anchor="middle">${labels[i]} ${Number.isFinite(c[k]?.score)?Math.round(c[k].score):'暂无'}</text>`).join('')}</svg>`;
}

const sourceUrl=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?esc(u.href):'';}catch{return '';}};
function sourceList(p,ids){return (p.profile?.sources||[]).filter(x=>!ids||ids.includes(x.id)).map(x=>'<a href="'+sourceUrl(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.publisher)+' · '+esc(x.title)+'</a>').join('<br>');}
const TAG_CATEGORIES={special:'特殊属性',career:'职业路线',group:'团体身份',awards:'代表成就',era:'出道年代',measurements:'三围档案分组'};
function attributesFor(p){return p.displayAttributes||HoshiSpecialAttributes.build(p);}
function coreTags(p){const special=typeof HoshiSpecialAttributes==='undefined'?[]:attributesFor(p).map(t=>({...t,id:'special:'+t.id,label:t.rarity+' · '+t.label,category:'special',summary:false,priority:0,evidence:[{text:t.detail+'；'+t.rule}],description:t.status}));return [...(p.tags||[]),...special].filter(t=>TAG_CATEGORIES[t.category]).slice().sort((a,b)=>(b.priority||0)-(a.priority||0));}
function prominentTags(p){return coreTags(p).filter(t=>t.summary!==false).slice(0,3);}
function cardTags(p){const tags=typeof HoshiSpecialAttributes==='undefined'?[]:attributesFor(p).slice(0,1);return tags.length?'<span class="card-tags graded-card-tags">'+tags.map(t=>'<span class="attribute-chip attribute-'+t.rarity+'"><b>'+t.rarity+'</b> '+esc(t.label)+'</span>').join('')+'</span>':'';}
function tagChips(p){const tags=coreTags(p);return tags.length?'<div class="person-character"><div class="person-tags">'+prominentTags(p).map(t=>'<button data-action="tag-filter" data-tag="'+esc(t.id)+'">'+esc(t.label)+'</button>').join('')+'</div><button class="tag-proof-link" data-action="tag-detail" data-id="'+p.id+'">'+(tags.length>3?'全部 '+tags.length+' 项标签':'标签依据')+' ↗</button></div>':'';}
function tagSources(t,p){return [...new Set([t.sourceUrl,...(t.sourceUrls||[]),...(p.profile?.sources||[]).filter(s=>(t.sourceIds||[]).includes(s.id)).map(s=>s.url)].filter(s=>typeof s==='string'&&sourceUrl(s)))];}
function tagDetails(id){const p=BY_ID.get(id);if(!p)return;const tags=coreTags(p);show('<h2>'+esc(p.name)+' · 人物特色</h2><p class="sub">标签来自公开经历和档案数值。三围分组是历史记录，不是当前测量；可点击核对来源。</p>'+Object.entries(TAG_CATEGORIES).map(([key,label])=>{const items=tags.filter(t=>t.category===key);return items.length?'<section class="tag-evidence-group"><h3>'+label+'</h3>'+items.map(t=>'<div class="tag-evidence-item"><button class="pill" data-action="tag-filter" data-tag="'+esc(t.id)+'">'+esc(t.label)+'</button><small class="tag-evidence-status">'+(t.status==='verified'?'精选证据已核对':'公开来源记载')+'</small>'+(t.description?'<p>'+esc(t.description)+'</p>':'')+(t.years?.length?'<p>'+t.years.map(esc).join('、')+' 年'+(t.eraContext?' · '+esc(t.eraContext):'')+'</p>':'')+(t.evidence||[]).map(e=>'<blockquote>'+esc(e.text||e.claim||'')+'</blockquote>').join('')+'<div class="tag-source-links">'+tagSources(t,p).map((s,i)=>'<a href="'+sourceUrl(s)+'" target="_blank" rel="noopener noreferrer">资料来源 '+(i+1)+' ↗</a>').join('')+'</div></div>').join('')+'</section>':'';}).join('')+'<button class="pill" data-action="detail" data-id="'+id+'">返回人物卡</button>');}
function introduction(p){const intro=p.profile?.introduction,q=p.profile?.quote;return (intro?'<div class="profile-intro"><small>原创人物介绍 · 有来源事实支持</small><h3>'+esc(intro.title)+'</h3><p>'+esc(intro.text)+'</p></div>':'')+(q?'<blockquote class="profile-quote"><p>「'+esc(q.original)+'」</p>'+(q.translation?'<p>'+esc(q.translation)+'<small>（译意）</small></p>':'')+'<footer>— '+esc(q.author)+' · '+esc(q.publisher)+' '+esc(q.date||'')+' <a href="'+sourceUrl(q.url)+'" target="_blank" rel="noopener noreferrer">出处</a></footer></blockquote>':'');}
function evidenceBars(p){const labels={history:'历史地位',awards:'奖项荣誉',releases:'原创产出',group:'麝香葡萄任职'};return '<div class="evidence-bars">'+Object.entries(p.evidenceRating.dimensions).map(([k,d])=>'<div><span>'+labels[k]+'</span><strong>'+(d.status==='verified'?(d.min===d.max?d.min:d.min+'–'+d.max)+' / '+d.weight:'待核验')+'</strong><div class="evidence-track">'+(d.status==='verified'?'<i style="width:'+(d.min/d.weight*100)+'%"></i>':'<i class="unknown"></i>')+'</div></div>').join('')+'</div>';}

function publicFactsHtml(p){
 const f=p.publicFacts||{},b=p.biography||{},rows=[],date=x=>x?.value?(x.value+(x.estimated?'（推定日期）':'')+(x.precision==='year'?'（仅年份）':x.precision==='month'?'（仅年月）':'')):x?.status==='conflict'?'来源存在分歧，待核对':'待补充';
 const add=(label,value,link)=>rows.push([label,value,link]);
 add('出生日期',date(b.birth||f.birthday),b.birth?.sourceUrl||f.birthday?.sourceUrl);
 add('逝世日期',b.death?date(b.death):'未收集到可靠记录',b.death?.sourceUrl);
 if(f.height?.unit==='cm'&&f.height.value>=120&&f.height.value<=220)add('身高',f.height.value+' cm',f.height.sourceUrl);
 if(f.birthplace?.value){const place=String(f.birthplace.value).replace(/\{\{JPN\}\}/g,'日本').replace(/\{\{[^{}]*\}\}/g,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g,'$1').replace(/<ref[\s\S]*?<\/ref>/gi,'').replace(/<[^>]*>/g,'').trim();if(place&&place.length<100&&!/[{}]/.test(place))add('出身地',place,f.birthplace.sourceUrl);}
 const m=b.measurements;
 add('胸 / 腰 / 臀',m?['bust','waist','hips'].map(k=>m.value[k]??'待补').join(' / ')+' cm'+(m.asOf?' · '+m.asOf+'档案':' · 记录时间未注明'):'待补充',m?.sourceUrl);
 add('入行时间',date(b.careerStart)+(b.careerStart?.basis?' · '+b.careerStart.basis:''),b.careerStart?.sourceUrl);
 if(b.entertainmentDebut)add('演艺出道',date(b.entertainmentDebut)+' · 与入行时间分开记载',b.entertainmentDebut.sourceUrl);
 add('出演期间',b.careerPeriods?.value||'待补充',b.careerPeriods?.sourceUrl);
 if(b.retirement?.length)for(const x of b.retirement)add('引退记录',date(x)+' · '+(x.scope||'不代表此后未复出'),x.sourceUrl);
 else add('引退记录','待核实；出演区间终点不等同于引退日期');
 for(const x of b.retirementAnnouncements||[])add('引退声明',date(x)+' · 声明发布日期，不等于实际结束日',x.sourceUrl);
 add('档案年限',b.duration?(b.duration.minYears===b.duration.maxYears?b.duration.minYears:b.duration.minYears+'–'+b.duration.maxYears)+' 年 · '+b.duration.scope:'暂不能计算：需要明确的起止区间',b.duration?.sourceUrl);
 add('总发片量',b.originalReleaseCount?(b.originalReleaseCount.complete?'':'至少 ')+b.originalReleaseCount.value+' 部（去重原创）':'待核实，暂无完整去重清单',b.originalReleaseCount?.sourceUrl);
 for(const x of b.reportedCounts||[])add('来源报道数量',x.value+' '+(x.unit||'部')+' · '+(x.asOf||'')+' · '+x.scope,x.sourceUrl);
 if(b.listedWorkEntries)add('已收集作品条目',b.listedWorkEntries.value+' 条 · 部分列表，含重发可能，不等于总发片量',b.listedWorkEntries.sourceUrl);
 const labels=b.labels||[];
 return '<details class="public-facts"><summary>人物档案 · 履历与公开资料</summary><dl>'+rows.map(([label,value,link])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+(link?' <a href="'+sourceUrl(link)+'" target="_blank" rel="noopener noreferrer">来源</a>':'')+'</dd></div>').join('')+'</dl><div class="biography-labels"><strong>已收集厂牌</strong><p class="sub">部分清单，来自专属字段或作品条目；不代表当前所属。</p>'+(labels.length?labels.map(x=>'<a class="biography-label" href="'+sourceUrl(x.sourceUrl)+'" target="_blank" rel="noopener noreferrer" title="'+esc(x.basis)+'">'+esc(x.value)+'</a>').join(''):'<span class="sub">待补充</span>')+'</div><p class="sub">公开档案按来源记载，尚未逐人交叉核验。三围不是实时测量；缺失不作零值。本页资料不自动计入成就分。百科资料署名：Wikipedia contributors · CC BY-SA 4.0。</p></details>';
}

const CROSS_ROUTES=[['music-credit','音乐'],['acting-credit','影视'],['novelist-credit','写作'],['author-credit','写作'],['comic-author-credit','漫画'],['hosting-credit','主持'],['voice-credit','配音'],['director-credit','导演'],['photography-credit','摄影'],['designer-credit','设计'],['wrestling-credit','摔角']];
function crossRoutes(p){return [...new Set(CROSS_ROUTES.filter(([id])=>coreTags(p).some(t=>t.id===id&&t.evidence?.length&&t.sourceUrls?.length)).map(([,name])=>name))];}
function careerAxes(p){
 const dims=p.evidenceRating?.dimensions||{},duration=p.biography?.duration,routes=crossRoutes(p);
 const axis=(key,label)=>{const d=dims[key];return {key,label,min:d?.status==='verified'?Math.round(d.min/d.weight*100):null,max:d?.status==='verified'?Math.round(d.max/d.weight*100):null};};
 const sustained=duration&&Number.isFinite(duration.minYears)&&Number.isFinite(duration.maxYears)&&duration.sourceUrl;
 return [axis('history','历史影响'),axis('awards','职业荣誉'),axis('releases','原创产出'),
  {key:'duration',label:'职业持续',min:sustained?Math.min(100,Math.round(duration.minYears/15*100)):null,max:sustained?Math.min(100,Math.round(duration.maxYears/15*100)):null},
  axis('group','团体经历'),{key:'cross',label:'跨界广度',min:routes.length?Math.min(100,routes.length*25):null,max:routes.length?Math.min(100,routes.length*25):null}];
}
function careerRadar(p){
 const axes=careerAxes(p),point=(i,r)=>[160+Math.sin(i*Math.PI/3)*r,124-Math.cos(i*Math.PI/3)*r],coords=p=>p.map(n=>n.toFixed(2)).join(',');
 const exact=axes.every(a=>a.min!==null&&a.min===a.max);
 const plot=exact?'<polygon class="radar-value" points="'+axes.map((a,i)=>coords(point(i,76*a.min/100))).join(' ')+'"/>':axes.map((a,i)=>{
  if(a.min===null)return '';const low=point(i,76*a.min/100),high=point(i,76*a.max/100);
  return (a.min!==a.max?'<line class="career-range" x1="'+low[0]+'" y1="'+low[1]+'" x2="'+high[0]+'" y2="'+high[1]+'"/>':'')+'<circle class="career-point" cx="'+low[0]+'" cy="'+low[1]+'" r="3.5"/>';
 }).join('');
 return '<section class="long-section career-chart"><h3>职业六维 <span>PROFILE</span></h3><svg viewBox="0 0 320 246" role="img" aria-label="职业六维；未知项显示待补，不用零分填充。区间用线段表示。">'+[.25,.5,.75,1].map(r=>'<polygon class="radar-grid" points="'+axes.map((_,i)=>coords(point(i,76*r))).join(' ')+'"/>').join('')+axes.map((_,i)=>{const v=point(i,76);return '<line class="radar-grid" x1="160" y1="124" x2="'+v[0]+'" y2="'+v[1]+'"/>';}).join('')+plot+axes.map((a,i)=>{const v=point(i,109);return '<text x="'+v[0]+'" y="'+(v[1]-3)+'" text-anchor="middle"><tspan>'+a.label+'</tspan><tspan class="career-axis-value" x="'+v[0]+'" dy="17">'+(a.min===null?'待补':a.min===a.max?a.min:a.min+'–'+a.max)+'</tspan></text>';}).join('')+'</svg><details class="axis-explanation"><summary>六维如何计算</summary><p>“待补”表示资料待核验。历史、荣誉、产出、团体按已核验分项换算至 100。职业持续按档案区间估算，15 年达到 100，未扣除未记载休止；跨界广度每个有来源的职业领域 25，最多 100，表示领域数量而非成就高低。后两项仅供展示，不改变品级。未知项不补零，资料不齐时不绘制完整面积。</p><button data-action="score" data-id="'+p.id+'">查看评分证据</button></details></section>';
}
function cardTalents(p){
 const r=p.evidenceRating,d=r?.dimensions||{},list=[],add=(name,symbol,description,status)=>list.push({name,symbol,description,status});
 if(r?.path==='historical-distinction')add('时代留名','✦','独立职业回顾与重要荣誉支持的历史典藏资格。','已核验');
 if(d.group?.status==='verified'){
  if(d.group.role==='leader')add('聚光领队','◇','有经核实的惠比寿麝香葡萄队长经历。','已核验');
  else if(d.group.role==='founding-member')add('初代之证','◇','有经核实的惠比寿麝香葡萄初代成员经历。','已核验');
  else if(d.group.role==='member')add('舞台同行','◇','有经核实的惠比寿麝香葡萄成员经历。','已核验');
 }
 if(d.awards?.status==='verified'&&d.awards.min>=24)add('荣誉桂冠','✧','有个人重要主奖记录，具体赛事与年代见评级依据。','已核验');
 const years=p.biography?.duration;if(years?.sourceUrl&&years.minYears>=10)add('长青之路','◈','档案出演区间估算下界达到十年；不等于连续工作十年。','档案记载');
 const routes=crossRoutes(p);if(routes.length)add('镜头之外','✺','公开职业经历：'+routes.join('、')+'。','来源记载');
 return list.slice(0,3);
}
function talentsHtml(p){const talents=cardTalents(p);return '<section class="long-section talent-section"><h3>人物天赋 <span>TALENTS</span></h3>'+(talents.length?talents.map(t=>'<div class="talent-item"><i aria-hidden="true">'+t.symbol+'</i><div><strong>'+esc(t.name)+'</strong><small>'+t.status+'</small><p>'+esc(t.description)+'</p></div></div>').join(''):'<p class="talent-empty">尚无已解锁天赋 · 等待更多职业证据</p>')+'<p class="talent-note">收藏徽记 · 本版不增加抽取概率或收益</p></section>';}
function specialAttributesHtml(p,{links=true,compact=false}={}){
 const engine=typeof HoshiSpecialAttributes!=='undefined'?HoshiSpecialAttributes:null,items=engine?attributesFor(p):[];
 if(!items.length)return '';
 const render=t=>'<details class="special-attribute special-'+t.rarity+'"><summary><b>'+t.rarity+'</b><span>'+esc(t.label)+'</span></summary><p>'+esc(t.detail)+'</p><small>'+esc(t.status)+' · '+esc(t.rule)+'</small>'+(links?'<div>'+t.sourceUrls.map((s,i)=>'<a href="'+sourceUrl(s)+'" target="_blank" rel="noopener noreferrer">依据 '+(i+1)+' ↗</a>').join(' ')+'</div>':'')+'</details>';
 const visible=compact?items.slice(0,3):items,extra=compact?items.slice(3):[];
 return '<section class="long-section special-attributes" tabindex="0" aria-label="特殊属性"><h3>特殊属性 <span>SPECIAL</span></h3><div class="special-grid">'+visible.map(render).join('')+'</div>'+(extra.length?'<details class="card-overflow"><summary><span class="more-label">其余 '+extra.length+' 项属性</span><span class="less-label">收起属性</span></summary><div class="special-grid">'+extra.map(render).join('')+'</div></details>':'')+'</section>';
}
function birthplaceText(p){
 const place=String(p.publicFacts?.birthplace?.value||'').replace(/\{\{JPN\}\}/g,'日本').replace(/\{\{[^{}]*\}\}/g,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g,'$1').replace(/<ref[\s\S]*?<\/ref>/gi,'').replace(/<[^>]*>/g,'').trim();
 return place&&place.length<100&&!/[{}]/.test(place)?place:'';
}
function cardBasicRows(p){const b=p.biography||{},h=p.publicFacts?.height,m=b.measurements;return [['入行年份',b.careerStart?.value?.slice(0,4)||'待补充'],['身高',h?.unit==='cm'&&Number.isFinite(h.value)&&h.value>=120&&h.value<=220?h.value+' cm':'待补充'],['胸 / 腰 / 臀',m?['bust','waist','hips'].map(k=>m.value[k]??'—').join(' / ')+' cm':'待补充'],['出生地',birthplaceText(p)||'待补充']];}
function cardBasicsHtml(p,{concealed=false}={}){const m=p.biography?.measurements;return '<section class="long-section card-basics" tabindex="0" aria-label="人物资料"><h3>人物资料 <span>IDENTITY</span></h3><dl>'+cardBasicRows(p).map(([key,value])=>'<div><dt>'+key+'</dt><dd>'+(concealed?'未知？':esc(value))+'</dd></div>').join('')+'</dl>'+(concealed?'':'<small>身体数值为来源档案记录'+(m?.asOf?' · '+esc(m.asOf):'')+'；非实时测量。</small>')+'</section>';}
function cardLabels(p){return (p.biography?.labels||[]).filter(x=>x.value&&sourceUrl(x.sourceUrl));}
function labelTagsHtml(p,{compact=false}={}){
 const labels=cardLabels(p);
 if(!labels.length)return '';
 const render=x=>'<span class="attribute-chip label-chip"'+(x.basis?' title="'+esc(x.basis)+'"':'')+'>'+esc(x.value)+'</span>';
 const visible=compact?labels.slice(0,4):labels,extra=compact?labels.slice(4):[];
 return '<section class="long-section label-history" tabindex="0" aria-label="历经厂牌"><h3>历经厂牌 <span>LABELS</span></h3><div class="label-tags">'+visible.map(render).join('')+'</div>'+(extra.length?'<details class="card-overflow"><summary><span class="more-label">其余 '+extra.length+' 个厂牌</span><span class="less-label">收起厂牌</span></summary><div class="label-tags">'+extra.map(render).join('')+'</div></details>':'')+'<small>部分清单 · 不代表当前所属或合作先后顺序。</small></section>';
}
function careerSummary(p){
 const b=p.biography||{},d=b.duration,releases=b.originalReleaseCount,entries=b.listedWorkEntries,award=p.evidenceRating?.dimensions.awards;
 const rows=[['档案年限',d?(d.minYears===d.maxYears?d.minYears:d.minYears+'–'+d.maxYears)+' 年':'待补','合并已记载区间的估算，非实际工作时长'],
 [releases?'去重原创':'已收集条目',releases?(releases.complete?'':'≥')+fmt(releases.value)+' 部':entries?fmt(entries.value)+' 条':'待补',releases?'按已核验原创统计口径':'部分作品列表，可能包含合集与重发'],
 ['已核实荣誉',award?.status==='verified'?({'top-honor':'年度最高奖','major-winner':'个人主奖','category-winner':'类别奖',nominee:'提名',none:'范围内无记录'}[award.level]||'待补'):'待补','展示最高已核实层级，不冒充奖项总数']];
 return '<div class="metric-row long-metrics">'+rows.map(([label,value,note])=>'<div title="'+esc(note)+'"><span>'+label+'</span><strong>'+value+'</strong><small>'+esc(label==='档案年限'?'区间估算':releases&&label==='去重原创'?'来源统计':label==='已收集条目'?'部分清单':'最高层级')+'</small></div>').join('')+'</div>';
}
function evidenceHero(p,{concealed=false}={}){
 const attributes=concealed?'<section class="long-section special-attributes" tabindex="0" aria-label="特殊属性"><h3>特殊属性 <span>SPECIAL</span></h3><div class="label-tags"><span class="attribute-chip label-chip">未知？</span></div></section>':specialAttributesHtml(p,{links:false,compact:true});
 const labels=concealed?'<section class="long-section label-history" tabindex="0" aria-label="历经厂牌"><h3>历经厂牌 <span>LABELS</span></h3><div class="label-tags"><span class="attribute-chip label-chip">未知？</span></div></section>':labelTagsHtml(p,{compact:true});
 return '<article class="hero-card long-card compact-profile '+p.rarity+(concealed?' undiscovered':'')+'"><div class="hero-photo">'+art(p,true,{fill:true})+(concealed?'':'<button class="image-expand" data-action="photo" data-id="'+p.id+'" aria-label="查看大图">⤢</button>')+'</div><div class="hero-body"><div class="name-row"><h2>'+esc(p.name)+'</h2>'+(concealed?badge(p):'<button class="card-rarity-button" data-action="score" data-id="'+p.id+'" aria-label="查看品级依据">'+badge(p)+'</button>')+'</div><p class="identity">'+esc(p.jp||p.en||'')+'</p>'+cardBasicsHtml(p,{concealed})+attributes+labels+'</div></article>';
}

function reportedCountsHtml(p){const rows=(p.profile?.reportedCounts||[]).filter(x=>x.status==='verified'&&Number.isFinite(x.value)&&x.evidence?.length&&x.evidence.every(e=>p.profile.sources.some(s=>s.id===e.sourceId)));return rows.length?'<aside class="reported-counts"><strong>可参考的媒体报告数 · 不计入产出评分</strong>'+rows.map(x=>'<p>'+esc(x.asOf)+' 报道：'+fmt(x.value)+' '+esc(x.unit)+'。'+esc(x.scope)+'</p><p class="evidence-sources">'+sourceList(p,x.evidence.map(e=>e.sourceId))+'</p>').join('')+'</aside>':'';}

function attributeScore(p){show('<h2>'+esc(p.name)+' · 品级依据</h2><div class="score-summary">'+badge(p)+'</div><p>用户指定的卡牌按指定品级展示，其余卡牌取已获得特殊属性的最高品级。UR ＞ SSR ＞ SR ＞ R ＞ N；没有特殊属性时为 N。旧职业评分不参与当前品级。</p>'+specialAttributesHtml(p)+'<button class="pill" data-action="detail" data-id="'+p.id+'">返回人物卡</button>');}
function evidenceScore(p){const r=p.evidenceRating,labels={history:'历史地位 · 35分',awards:'奖项荣誉 · 30分',releases:'原创产出 · 25分',group:'麝香葡萄任职 · 10分'};show('<h2>'+esc(p.name)+' · 评级依据</h2><div class="score-summary">'+badge(p)+'<strong>'+r.scoreRange.min+'–'+r.scoreRange.max+' 分</strong></div><p class="rating-status">'+r.reasons.map(esc).join(' ')+'</p>'+Object.entries(r.dimensions).map(([k,d])=>'<section class="evidence-section"><h3>'+labels[k]+' <small>'+(d.status==='verified'?(d.min===d.max?d.min:d.min+'–'+d.max)+' 分':'待核验')+'</small></h3><p>'+esc(d.rationale||d.reason||d.dedupeMethod||'')+'</p>'+(d.eraContext?'<p class="sub">'+esc(d.eraContext)+'</p>':'')+(k==='releases'?reportedCountsHtml(p):'')+(k==='group'&&d.tenures?.length?'<p class="sub">已记载任期：'+d.tenures.map(t=>esc(t.from||'起始待补')+' — '+esc(t.to||'结束待补')).join('；')+'</p>':'')+(d.evidence.length?'<ul>'+d.evidence.map(e=>'<li>'+esc(e.claim)+'</li>').join('')+'</ul><p class="evidence-sources">'+sourceList(p,d.sourceIds)+'</p>':'')+'</section>').join('')+(p.ratingStatus==='provisional'?'<p class="rating-status">当前 '+esc(p.rarity)+' 为旧公开资料算法产生的临时收藏档位，最高 SSR；不是已核验的职业成就结论。旧资料分 '+fmt(p.legacyRating?.score)+'，与上方固定成就分不可混用。</p>':'')+'<p class="sub">评分体现本游戏制定的收藏规则；已核验来源也不意味着全行业资料完整。发片量必须明确去重口径；资料未知不会被擅自补齐。</p><button class="pill" data-action="detail" data-id="'+p.id+'">返回人物卡</button>');}
function evidenceRules(){const m=HoshiEvidenceRating.metadata;show('<h2>职业成就分档标准</h2><p class="rating-status">历史地位 35% · 获奖 30% · 去重原创产出 25% · 麝香葡萄任职 10%</p><div class="tier-list">'+[['UR','85+ 或历史典藏路线'],['SSR','65–84'],['SR','45–64'],['R','25–44'],['N','0–24']].map(([r,t])=>'<span><b>'+r+'</b> '+t+'</span>').join('')+'</div><h3>UR 的两条路径</h3><p>'+esc(m.ur)+'</p>'+['history','awards','releases','group'].map(k=>'<details class="rating-detail"><summary>'+({history:'历史地位',awards:'获奖规则',releases:'发片量口径',group:'团体任职'})[k]+'</summary><p>'+esc(m[k])+'</p></details>').join('')+'<h3>资料不足怎么办</h3><p>'+esc(m.missing)+'</p><p>'+esc(m.provisional)+'</p><p class="sub">现有卡池中，只有通过新规则的角色授予正式 UR；其余临时品级有“暂定”标记，旧 UR 不再自动保留 UR。已有收藏数量与保底进度保留。</p><button class="pill" data-action="tags">查看属性标签清单</button>');}
function tagInventory(){const entries=new Map();PEOPLE.forEach(p=>coreTags(p).forEach(t=>{const prior=entries.get(t.id);entries.set(t.id,{...t,count:(prior?.count||0)+1});}));return [...entries.values()].sort((a,b)=>(b.priority||0)-(a.priority||0)||b.count-a.count||a.label.localeCompare(b.label,'zh-CN'));}
const CATALOG_TAG_CATEGORIES={special:'特殊属性',labels:'历经厂牌'};
function catalogTags(p){
 const special=typeof HoshiSpecialAttributes==='undefined'?[]:attributesFor(p).map(t=>({id:'special:'+t.id,label:t.label,rarity:t.rarity,category:'special'}));
 const labels=cardLabels(p).map(x=>({id:'label:'+x.value,label:x.value,category:'labels'}));
 return [...new Map([...special,...labels].map(t=>[t.id,t])).values()];
}
function catalogTagInventory(){const entries=new Map();PEOPLE.filter(p=>state.counts[p.id]).forEach(p=>catalogTags(p).forEach(t=>{const prior=entries.get(t.id);entries.set(t.id,{...t,count:(prior?.count||0)+1});}));return [...entries.values()].sort((a,b)=>(TIERS.indexOf(b.rarity)-TIERS.indexOf(a.rarity))||b.count-a.count||a.label.localeCompare(b.label,'zh-CN'));}
function tagGroups(action,items=catalogTagInventory()){return Object.entries(CATALOG_TAG_CATEGORIES).map(([key,label])=>{const group=items.filter(t=>t.category===key);return group.length?'<div class="tag-facet"><h3>'+label+'</h3><div class="person-tags">'+group.map(t=>'<button data-action="'+action+'" data-tag="'+esc(t.id)+'" class="'+(selectedTags.includes(t.id)?'active':'')+'" aria-pressed="'+selectedTags.includes(t.id)+'">'+(t.rarity?'<b class="facet-grade attribute-'+t.rarity+'">'+t.rarity+'</b> ':'')+esc(t.label)+' <small>'+t.count+'</small></button>').join('')+'</div></div>':'';}).join('');}
function tagsPage(){show('<h2>发现人物特色</h2>'+tagGroups('tag-filter'));}
function tagFacets(){const items=catalogTagInventory();return items.length?'<details class="tag-discovery" '+(selectedTags.length?'open':'')+'><summary><span>按人物特色探索</span><small>'+ (selectedTags.length?'已选 '+selectedTags.length+' 项':'属性 · 厂牌')+'</small></summary><div class="tag-facet-options">'+tagGroups('toggle-tag',items)+'</div></details>'+ (selectedTags.length?'<div class="selected-tags">'+selectedTags.map(id=>{const t=items.find(t=>t.id===id);return '<button data-action="toggle-tag" data-tag="'+esc(id)+'">'+esc(t?.label||id)+' ×</button>';}).join('')+'<button class="clear-tags" data-action="clear-tags">清除标签</button></div>':''):'';}

function hero(p){return evidenceHero(p);}
let resultTier='all',resultLimit=24;
function resultEntries(){
 const done=state.pending.every(c=>c.revealed),groups=new Map(),entries=[];
 state.pending.forEach((value,index)=>{
  const person=BY_ID.get(value.id);if(!person)return;
  if(done&&groups.has(value.id)){groups.get(value.id).batchCount++;return;}
  const entry={value,index,person,batchCount:1};entries.push(entry);groups.set(value.id,entry);
 });
 if(done)entries.sort((a,b)=>TIERS.indexOf(b.person.rarity)-TIERS.indexOf(a.person.rarity)||a.index-b.index);
 return entries;
}
function resultSummary(){
 const counts=Object.fromEntries(TIERS.map(r=>[r,0]));
 state.pending.forEach(c=>{const rarity=BY_ID.get(c.id)?.rarity;if(rarity in counts)counts[rarity]++;});
 return `<div class="batch-summary" role="group" aria-label="筛选本次结果的品级"><button data-action="result-tier" data-tier="all" aria-pressed="${resultTier==='all'}">全部 <b>${state.pending.length}</b></button>${TIERS.slice().reverse().filter(r=>counts[r]).map(r=>`<button data-action="result-tier" data-tier="${r}" aria-pressed="${resultTier===r}"><i class="rarity ${r}">${r}</i><b>${counts[r]}</b></button>`).join('')}</div>`;
}
function rareCeremony(rarity){
 return `<div class="rare-ceremony ${rarity}" aria-hidden="true"><i></i><b>${rarity}</b><small>${rarity==='UR'?'虹彩相遇':'金色相遇'}</small></div>`;
}
let entranceIndex=-1;
const hasEntrance=p=>['SSR','UR'].includes(p?.rarity);
function unplayedEntrances(){return state.pending.map((c,i)=>({c,i})).filter(({c})=>c.revealed&&c.entranceSeen===false&&hasEntrance(BY_ID.get(c.id)));}
function presentEntrance(){
 if(!entrance||entrance.open||page!=='results'||busy)return;
 const item=unplayedEntrances()[0];if(!item)return;
 entranceIndex=item.i;
 const p=BY_ID.get(item.c.id),q=p.profile?.quote,verified=q?.status==='verified'&&q.original&&q.translation&&sourceUrl(q.url),line=p.profile?.entranceLine,original=line?.kind==='original'&&line.text&&line.author,tag=attributesFor(p)[0],left=new Set(unplayedEntrances().map(x=>x.c.id)).size;
 entrance.classList.toggle('ssr-entrance',p.rarity==='SSR');
 entrance.innerHTML=`<div class="entrance-halo" aria-hidden="true"></div><div class="entrance-frame"><div class="entrance-portrait">${art(p,true,{fill:true})}<span class="entrance-rarity">${p.rarity}</span></div><div class="entrance-copy"><span class="entrance-kicker">${p.rarity==='UR'?'ULTRA RARE':'SUPER SUPER RARE'}</span><h2 id="entrance-name">${esc(p.name)}</h2><p class="entrance-jp">${esc(p.jp||p.en||'')}</p>${tag?`<span class="entrance-attribute">${esc(tag.label)}</span>`:''}${verified?`<blockquote><p class="entrance-translation">「${esc(q.translation)}」</p><p class="entrance-original" lang="ja">${esc(q.original)}</p><footer>— ${esc(q.author)}</footer></blockquote>`:original?`<blockquote><p class="entrance-translation">${esc(line.text)}</p><footer>— ${esc(line.author)}</footer></blockquote>`:''}<div class="entrance-actions"><button class="entrance-continue" data-action="entrance-next">${left>1?'继续 · 还有 '+(left-1)+' 位':'收下这份相遇'} <span>→</span></button>${left>1?'<button class="entrance-skip" data-action="entrance-skip">跳过余下登场</button>':''}</div></div></div>`;
 document.body.classList.add('ur-presenting');entrance.showModal();document.querySelector('[data-action="entrance-next"]')?.focus?.();
}
function dismissEntrance(skip=false){
 const id=state.pending[entranceIndex]?.id;
 // Multiple copies of one person in a batch share one entrance.
 for(const c of state.pending)if(c.id===id||(skip&&c.revealed&&hasEntrance(BY_ID.get(c.id))))c.entranceSeen=true;
 commit();entrance.close();document.body.classList.remove('ur-presenting');entranceIndex=-1;
 presentEntrance();if(!entrance.open)document.querySelector('.next-button, .batch-actions .primary, .result-actions button')?.focus?.();
}
entrance?.addEventListener('cancel',e=>{e.preventDefault();dismissEntrance();});
function results(){
 const n=state.pending.length,opened=state.pending.filter(c=>c.revealed).length,done=opened===n;
 if(focus>=0&&state.pending[focus]){
  const p=BY_ID.get(state.pending[focus].id),effect=revealEffect===p.rarity?revealEffect:'';
  return `<div class="reveal-toolbar"><button class="pill" data-action="grid">${n>1?'返回总览':'返回'}</button><span>${focus+1} / ${n}</span><button class="pill" data-action="reveal-all">${done?'查看全部':'跳过'}</button></div>${effect?rareCeremony(effect):''}<div class="single-result ${effect?'celebrate-'+effect:''}">${hero(p)}<div class="result-next-rail"><button class="favorite-orbit" data-action="favorite" data-id="${p.id}" aria-label="${state.favorites.includes(p.id)?'取消收藏':'收藏这张卡'}" aria-pressed="${state.favorites.includes(p.id)}">${state.favorites.includes(p.id)?'♥':'♡'}</button><button class="next-button" data-action="${done?'again':'next'}" aria-label="${done?'下一包':'下一张'}"><svg viewBox="0 0 48 64" aria-hidden="true" focusable="false"><path d="m14 10 22 22-22 22"/></svg><span>${done?'下一包':'下一张'}</span></button></div></div>`;
 }
 const entries=resultEntries(),filteredEntries=done&&resultTier!=='all'?entries.filter(e=>e.person.rarity===resultTier):entries,shown=filteredEntries.slice(0,resultLimit);
 return `<section class="batch-results" aria-labelledby="batch-title"><header class="batch-heading"><div><span class="batch-eyebrow">本次相遇</span><h2 id="batch-title">${done?'已收入图鉴':'揭晓你的卡牌'}</h2></div><span class="batch-total"><b>${done?n:opened}</b> / ${n} 张</span></header><p class="batch-hint">${done?`${entries.length} 位人物 · 重复卡已合并 · 点击卡片查看详情`:'轻点卡背即可翻开，也可以一次揭晓全部'}</p>${done?resultSummary():`<progress class="batch-progress" max="${n||1}" value="${opened}" aria-label="揭晓进度"></progress>`}<div class="result-grid">${shown.map(({value:c,index:i,person:p,batchCount})=>c.revealed?card(p,false,{batchCount}):`<button class="card back" data-action="reveal-grid" data-index="${i}" aria-label="揭晓第${i+1}张卡"><span>✦</span><small>轻点揭晓</small><b>${i+1}</b></button>`).join('')||'<p class="empty">本次没有该品级卡牌</p>'}</div>${filteredEntries.length>shown.length?`<button class="pill result-more" data-action="result-more">继续查看 · 还有 ${filteredEntries.length-shown.length} ${done?'位':'张'}</button>`:''}<p class="batch-end">已展示 ${shown.length} / ${filteredEntries.length} ${done?'位人物':'张卡牌'}</p><div class="batch-actions">${done?'<button class="pill" data-action="nav" data-page="collection">查看图鉴</button><button class="primary" data-action="again">返回开包 <span>→</span></button>':'<button class="pill" data-action="next">逐张查看</button><button class="primary" data-action="reveal-all">全部揭晓 <span>✦</span></button>'}</div></section>`;
}
function filtered(scope=filter){return PEOPLE.filter(p=>{
 const owned=!!state.counts[p.id];if(scope==='owned'&&!owned||scope==='favorites'&&(!owned||!state.favorites.includes(p.id))||tier!=='all'&&p.rarity!==tier)return false;
 const tags=owned?catalogTags(p):[];if(!selectedTags.every(id=>tags.some(t=>t.id===id)))return false;
 const searchable=[p.name,p.jp,p.en,...(p.aliases||[]),p.rarity,...tags.map(t=>t.label),...(owned?cardBasicRows(p).filter(([,value])=>value!=='待补充').map(([,value])=>value):[])];
 return !query||HoshiSearch.matches(searchable.join(' '),query);
 }).sort((a,b)=>TIERS.indexOf(b.rarity)-TIERS.indexOf(a.rarity)||(b.evidenceRating?.scoreRange.min||0)-(a.evidenceRating?.scoreRange.min||0)||(b.score??-1)-(a.score??-1)||a.id.localeCompare(b.id));}
function catalogResults(){const list=filtered(),pages=Math.max(1,Math.ceil(list.length/40));catalogPage=Math.min(catalogPage,pages);const elsewhere=query&&filter!=='all'&&!list.length?filtered('all').length:0;const narrowed=query||tier!=='all'||selectedTags.length,empty=elsewhere?`<p>当前范围没有匹配人物，全部图鉴中有 ${elsewhere} 位</p><button class="pill" data-action="filter" data-filter="all">在全部图鉴中查看</button>`:narrowed?'<p>没有符合条件的卡牌</p><button class="pill" data-action="clear-filters">清空筛选</button>':filter==='owned'?'<p>还没有获得卡牌</p><button class="pill" data-action="nav" data-page="home">去开包</button>':filter==='favorites'?'<p>还没有收藏卡牌</p><button class="pill" data-action="filter" data-filter="owned">查看已获得</button>':'<p>暂无卡牌</p>';return `<p class="sub">${query?`${filter==='all'?'全部图鉴':filter==='owned'?'已获得':'已收藏'} · `:''}找到 ${list.length} 位</p><div class="grid">${list.slice((catalogPage-1)*40,catalogPage*40).map(p=>card(p,false,{concealed:!state.counts[p.id]})).join('')||'<div class="empty">'+empty+'</div>'}</div>${pages>1?`<div class="pagination"><button class="pill" data-action="page" data-step="-1" ${catalogPage===1?'disabled':''}>上一页</button><span>${catalogPage} / ${pages}</span><button class="pill" data-action="page" data-step="1" ${catalogPage===pages?'disabled':''}>下一页</button></div>`:''}`;}
const ELEVEN_POSITIONS=[
 ['LW','左边锋',20,17],['ST','中锋',50,14],['RW','右边锋',80,17],
 ['LCM','左中场',23,40],['CM','中场',50,38],['RCM','右中场',77,40],
 ['LB','左后卫',12,63],['LCB','左中卫',37,61],['RCB','右中卫',63,61],['RB','右后卫',88,63],
 ['GK','门将',50,86]
];
let elevenSlot=0,elevenQuery='',elevenTier='all',elevenPage=1,elevenExporting=false,elevenImageUrl=null,elevenImageFile=null,elevenSharing=false;
const elevenSlots=()=>HoshiGame.normalizeEleven(state.bestEleven,state.counts,PEOPLE);
function lastLineupBackup(){
 try{const history=JSON.parse(localStorage.getItem(KEY+'-lineup-history')||'[]');if(!Array.isArray(history))return null;for(const entry of history){const slots=HoshiGame.normalizeEleven(entry.slots,state.counts,PEOPLE);if(slots.some(Boolean)&&JSON.stringify(slots)!==JSON.stringify(elevenSlots()))return slots;}}catch{}
 return null;
}
function elevenPitchLines(){return '<svg class="eleven-pitch-lines" viewBox="0 0 900 1080" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3"><path d="M32 32H868V1048H32Z"/><path d="M310 32a140 140 0 0 0 280 0M205 1048V818H695V1048M340 1048V950H560V1048M390 1048V1070H510V1048M355 818a110 110 0 0 1 190 0"/><circle cx="450" cy="900" r="5" fill="currentColor"/><path d="M32 1018a30 30 0 0 1 30 30M838 1048a30 30 0 0 1 30-30"/></g></svg>';}
function eleven(){
 const slots=elevenSlots(),filled=slots.filter(Boolean).length;
 return `<section class="eleven-page"><div class="eleven-heading"><button class="pill" data-action="nav" data-page="collection">‹ 返回图鉴</button></div><div class="eleven-title"><div><small>MY DREAM TEAM</small><h2>最佳11人</h2></div><span>${filled} / 11</span></div><div class="eleven-pitch" aria-label="4-3-3 最佳11人阵容">${elevenPitchLines()}${ELEVEN_POSITIONS.map(([code,label,x,y],i)=>{const p=BY_ID.get(slots[i]);return `<div class="eleven-slot-wrap" style="--x:${x}%;--y:${y}%"><button class="eleven-slot ${p?'filled '+p.rarity:'vacant'}" data-action="eleven-slot" data-slot="${i}" style="--x:${x}%;--y:${y}%" aria-label="${label}：${p?esc(p.name)+'，点击替换':'选择已获得卡牌'}"><span class="eleven-position">${code} · ${label}</span>${p?`${art(p)}<b class="eleven-grade">${p.rarity}</b><strong class="eleven-name">${esc(p.name)}</strong>`:'<span class="eleven-add">＋</span><span class="eleven-empty-label">选择卡牌</span>'}</button>${p?`<button class="eleven-slot-remove" data-action="eleven-remove-slot" data-slot="${i}" aria-label="移除${label}的${esc(p.name)}">×</button>`:''}</div>`;}).join('')}</div><div class="eleven-footer"><span>阵容自动保存</span>${!filled&&lastLineupBackup()?'<button class="pill" data-action="eleven-restore">恢复上次阵容</button>':''}<button class="primary" data-action="eleven-export" ${!filled||elevenExporting?'disabled':''}>${elevenExporting?'正在生成…':'↓ 保存阵容图片'}</button></div></section>`;
}
function elevenPickerResults(){
 const slots=elevenSlots(),needle=elevenQuery,list=PEOPLE.filter(p=>state.counts[p.id]&&(elevenTier==='all'||p.rarity===elevenTier)&&(!needle||HoshiSearch.matches([p.name,p.jp,p.en,...p.aliases||[]].join(' '),needle))).sort((a,b)=>TIERS.indexOf(b.rarity)-TIERS.indexOf(a.rarity)||a.name.localeCompare(b.name,'zh-CN'));
 const pages=Math.max(1,Math.ceil(list.length/24));elevenPage=Math.max(1,Math.min(elevenPage,pages));
 return `<div class="eleven-picker-grid">${list.slice((elevenPage-1)*24,elevenPage*24).map(p=>{const old=slots.indexOf(p.id);return `<button class="eleven-choice ${p.rarity} ${old===elevenSlot?'selected':''}" data-action="eleven-pick" data-id="${p.id}" aria-label="选择${esc(p.name)}${old>=0?'，从'+ELEVEN_POSITIONS[old][1]+'移至此处':''}">${art(p)}<span class="eleven-choice-grade">${p.rarity}</span><strong>${esc(p.name)}</strong><small>${old===elevenSlot?'当前选择':old>=0?'移自 '+ELEVEN_POSITIONS[old][1]:esc(p.jp||'')}</small></button>`;}).join('')||'<p class="eleven-picker-empty">没有符合条件的已获得卡牌</p>'}</div>${pages>1?`<div class="pagination"><button class="pill" data-action="eleven-page" data-step="-1" ${elevenPage===1?'disabled':''}>上一页</button><span>${elevenPage} / ${pages}</span><button class="pill" data-action="eleven-page" data-step="1" ${elevenPage===pages?'disabled':''}>下一页</button></div>`:''}`;
}
function elevenPicker(slot){
 if(!Number.isInteger(slot)||!ELEVEN_POSITIONS[slot])return;
 elevenSlot=slot;elevenQuery='';elevenTier='all';elevenPage=1;
 show(`<div class="eleven-picker"><h2>${ELEVEN_POSITIONS[slot][1]} <small>${ELEVEN_POSITIONS[slot][0]}</small></h2><div class="toolbar"><input id="eleven-search" placeholder="搜索已获得卡牌" aria-label="搜索阵容候选卡牌"><select id="eleven-tier" aria-label="阵容候选品级"><option value="all">全部品级</option>${[...TIERS].reverse().map(t=>`<option>${t}</option>`).join('')}</select></div><div id="eleven-picker-results">${elevenPickerResults()}</div></div>`);
}
function elevenAssign(id){
 const next=HoshiGame.setEleven(state,elevenSlot,id,PEOPLE);commitFeature(next);modal.close();render();toast(id?'阵容已保存':'已移除，阵容已保存');
}
function elevenLoadImage(src){
 return new Promise(resolve=>{if(!src)return resolve(null);const img=new Image();let finished=false;const finish=value=>{if(finished)return;finished=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(value);};const timer=setTimeout(()=>finish(null),10000);img.onload=()=>finish(img);img.onerror=()=>finish(null);img.src=src;});
}
function canShareEleven(){
 try{return !!elevenImageFile&&typeof navigator!=='undefined'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[elevenImageFile]});}catch{return false;}
}
function elevenExportActions(){
 const share=canShareEleven();
 return `<div class="eleven-export-actions">${share?'<button class="primary" data-action="eleven-share">保存 / 分享图片</button>':''}<a class="${share?'pill':'primary'}" href="${elevenImageUrl}" download="星影图鉴-最佳11人.png" target="_blank" rel="noopener">下载文件</a><a class="pill" href="${elevenImageUrl}" target="_blank" rel="noopener">打开原图</a></div><p class="sub" id="eleven-save-help" role="status">${share?'可通过系统菜单选择保存位置；也可下载 PNG 文件。':'下载文件会交由浏览器处理。若没有反应，请打开原图保存，或使用系统浏览器打开本站。'}</p>`;
}
async function shareEleven(){
 if(elevenSharing)return;
 const help=document.querySelector('#eleven-save-help'),button=document.querySelector('[data-action="eleven-share"]');
 if(!canShareEleven()){if(help)help.textContent='当前浏览器不支持系统保存菜单，请使用下载文件或打开原图。';return;}
 elevenSharing=true;if(button)button.disabled=true;
 try{
  // The PNG is prepared before this tap, so native sharing retains user activation.
  await navigator.share({files:[elevenImageFile]});
  if(help)help.textContent='系统菜单已关闭；是否保存成功，请在所选位置查看。';
 }catch(error){
  if(help)help.textContent=error?.name==='AbortError'?'已取消，图片仍可继续保存。':'系统保存菜单未能打开，请尝试下载文件或打开原图。';
 }finally{elevenSharing=false;if(button)button.disabled=false;}
}
async function exportEleven(){
 if(elevenExporting||!elevenSlots().some(Boolean))return;
 elevenExporting=true;const slots=elevenSlots(),members=slots.map(id=>BY_ID.get(id));render();
 try{
  const shots=members.map(p=>{if(!p)return null;const pic=selectedArt(p),pref=state.cardArt?.[p.id]||{};return {src:pic?.localPath?(window.HOSHI_IMAGE_VARIANTS?.[pic.localPath]?.display?.path||pic.localPath):null,x:pic?.horizontalPosition??50,y:pref.position??pic?.verticalPosition??30,fit:pref.fit||'cover'};});
  const images=await Promise.all(shots.map(s=>elevenLoadImage(s?.src)));
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1640;const c=canvas.getContext('2d');
  if(!c)throw Error('此浏览器暂不支持图片导出');
  c.fillStyle='#f3f0fc';c.fillRect(0,0,1200,1640);
  const text=(value,x,y,size,color='#28243f',align='left',weight=600)=>{c.font=`${weight} ${size}px "Microsoft YaHei",sans-serif`;c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y);};
  text('星影图鉴',60,70,26,'#8974b5');text('我的最佳11人',60,133,48);
  c.save();c.translate(60,180);c.scale(1.2,1.2);
  const gradient=c.createLinearGradient(0,0,900,1080);gradient.addColorStop(0,'#246d62');gradient.addColorStop(1,'#123e3b');c.fillStyle=gradient;c.fillRect(0,0,900,1080);
  for(let y=0;y<1080;y+=180){c.fillStyle='#ffffff06';c.fillRect(0,y,900,90);}
  c.strokeStyle='#d5edcb80';c.lineWidth=3;c.strokeRect(32,32,836,1016);
  const rect=(x,y,w,h)=>c.strokeRect(x,y,w,h),arc=(x,y,r,a,b)=>{c.beginPath();c.arc(x,y,r,a,b);c.stroke();};
  arc(450,32,140,0,Math.PI);rect(205,818,490,230);rect(340,950,220,98);rect(390,1048,120,22);arc(450,881,110,Math.PI*1.19,Math.PI*1.81);c.beginPath();c.arc(450,900,5,0,Math.PI*2);c.fillStyle='#d5edcb80';c.fill();
  const colors={UR:'#dbaee9',SSR:'#edcb78',SR:'#c4a4eb',R:'#a0c9ed',N:'#ccd5df'};
  const fitText=(value,x,y,max,size,color)=>{while(size>13){c.font=`600 ${size}px "Microsoft YaHei",sans-serif`;if(c.measureText(value).width<=max)break;size--;}text(value,x,y,size,color,'center');};
  ELEVEN_POSITIONS.forEach(([code,label,x,y],i)=>{
   const p=members[i],cx=x*9,cy=y*10.8,w=144,h=190,left=cx-w/2,top=cy-h/2;
   text(code+' · '+label,cx,top-13,17,'#e8f6e7','center',500);
   c.save();c.shadowColor='#051e3266';c.shadowBlur=18;c.shadowOffsetY=6;c.fillStyle=p?colors[p.rarity]:'#ffffff16';c.beginPath();c.roundRect(left,top,w,h,12);c.fill();c.restore();
   if(!p){c.strokeStyle='#ffffff60';c.lineWidth=1;c.setLineDash([6,6]);c.strokeRect(left+5,top+5,w-10,h-10);c.setLineDash([]);text('＋',cx,cy+3,36,'#ffffffb0','center');text('待选',cx,cy+36,17,'#ffffffa0','center');return;}
   const px=left+5,py=top+5,pw=w-10,ph=h-44,img=images[i];c.save();c.beginPath();c.roundRect(px,py,pw,ph,8);c.clip();c.fillStyle='#e8e4ef';c.fillRect(px,py,pw,ph);
   if(img){const shot=shots[i],scale=shot.fit==='contain'?Math.min(pw/img.naturalWidth,ph/img.naturalHeight):Math.max(pw/img.naturalWidth,ph/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;c.drawImage(img,px+(pw-iw)*Math.max(0,Math.min(100,shot.x))/100,py+(ph-ih)*Math.max(0,Math.min(100,shot.y))/100,iw,ih);}
   else text(p.name.slice(0,2),cx,cy,34,'#80718f','center');c.restore();
   c.fillStyle=colors[p.rarity];c.beginPath();c.roundRect(left+10,top+10,45,24,5);c.fill();text(p.rarity,left+32,top+28,15,'#342c46','center');fitText(p.name,cx,top+h-13,w-12,19,'#302d41');
  });
  c.restore();text('HOSHI COLLECTION  /  MY DREAM TEAM',60,1534,19,'#8a7a9b');text(slots.filter(Boolean).length+' / 11',1140,1534,21,'#8a7a9b','right');
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('图片生成失败，请重试')),'image/png'));
  if(elevenImageUrl)URL.revokeObjectURL(elevenImageUrl);elevenImageUrl=URL.createObjectURL(blob);
  elevenImageFile=typeof File==='function'?new File([blob],'星影图鉴-最佳11人.png',{type:'image/png'}):null;
  if(page==='lineup')show(`<div class="eleven-export-preview"><h2>阵容图片已生成</h2><img src="${elevenImageUrl}" alt="我的最佳11人阵容图片">${elevenExportActions()}${shots.some((s,i)=>s?.src&&!images[i])?'<p class="sub">部分肖像加载失败，已用姓名替代；可关闭后重试。</p>':''}</div>`);
 }catch(error){toast(error.message||'图片生成失败，请重试');}
 finally{elevenExporting=false;if(page==='lineup')render();}
}

function collection(){return `<div class="page-head"><div><h2>人物图鉴</h2><p class="sub">已获得 ${Object.keys(state.counts).length} 位 · 共 ${PEOPLE.length} 位</p></div></div><div class="toolbar catalog-toolbar"><input id="search" placeholder="搜索姓名、厂牌或属性" aria-label="搜索人物" value="${esc(query)}"><select id="tier" aria-label="品级"><option value="all">全部品级</option>${['UR','SSR','SR','R','N','UNRATED'].map(r=>`<option value="${r}" ${tier===r?'selected':''}>${r==='UNRATED'?'待评级':r}</option>`).join('')}</select></div>${tagFacets()}<div class="filter-bar"><div class="segmented" role="group" aria-label="图鉴范围">${[['owned','已获得'],['favorites','已收藏 ♥'],['all','全部']].map(([v,t])=>`<button class="${filter===v?'active':''}" data-action="filter" data-filter="${v}" aria-pressed="${filter===v}">${t}</button>`).join('')}</div><button class="pill eleven-entry" data-action="eleven-open">⚽ 最佳11人</button></div><div id="catalog-results">${catalogResults()}</div>`;}
let trophyGroup='all',trophyStatus='all',trophySearch='',trophyPage=1,trophyReceipt=null;
const trophyExpanded=new Set(),TROPHY_PAGE_SIZE=12;
const achievementProgress=()=>HoshiAchievements.progress(state,PEOPLE,THEMES);
const trophyReward=reward=>`${PACK_ART[reward.kind]?.name||reward.kind} ×${reward.count}`;
function trophyCup(entry){
 const grade=entry.achieved?['bronze','silver','gold','violet','rainbow'][Math.min(entry.achieved-1,4)]:'empty';
 return `<span class="trophy-cup ${grade}" aria-hidden="true"><svg viewBox="0 0 40 44" fill="none"><path d="M10 5H30V17C30 25 26 29 20 29S10 25 10 17Z" fill="currentColor"/><path d="M10 9H4V15C4 21 7 23 12 23M30 9H36V15C36 21 33 23 28 23M20 29V36M12 39H28" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M16 8V17C16 20 17 22 18 23" stroke="white" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/></svg></span>`;
}
function trophySeries(entry){
 const ready=entry.stages.filter(stage=>stage.claimable),next=entry.stages.find(stage=>!stage.achieved),current=next||entry.stages[entry.stages.length-1],expanded=trophyExpanded.has(entry.id),complete=entry.achieved===entry.stages.length;
 const groupTitle=HoshiAchievements.GROUPS.find(group=>group.id===entry.group)?.title||'';
 const reward=ready[0]||current;
 return `<article class="trophy-entry ${ready.length?'ready':''} ${entry.done?'complete':''}" data-trophy-id="${esc(entry.id)}"><div class="trophy-row"><button class="trophy-row-toggle" data-action="trophy-expand" data-id="${esc(entry.id)}" aria-expanded="${expanded}" aria-controls="trophy-history-${esc(entry.id)}">${trophyCup(entry)}<span class="trophy-main"><span class="trophy-row-heading"><b>${esc(entry.title)}</b><span class="trophy-pips" aria-label="已达成 ${entry.achieved} / ${entry.stages.length} 阶段">${entry.stages.map(stage=>`<i class="${stage.achieved?'on':''} ${stage.claimable?'pending':''}"></i>`).join('')}</span></span><span class="trophy-row-goal">${complete?'全部目标已达成':`当前进度 · ${fmt(Math.min(entry.value,current.target))} / ${fmt(current.target)} ${esc(entry.unit||'')}`}</span><progress max="${current.target}" value="${Math.min(entry.value,current.target)}" aria-label="${esc(entry.title)}进度"></progress></span><span class="trophy-chevron" aria-hidden="true">${expanded?'−':'+'}</span></button><div class="trophy-row-action">${ready.length?`<button class="trophy-claim" data-action="${ready.length>1?'claim-achievement-series':'claim-achievement'}" data-id="${esc(entry.id)}" data-stage="${reward.index}" aria-label="领取${esc(entry.title)}奖励">领取${ready.length>1?` · ${ready.length}`:''}</button>`:`<span class="trophy-waiting">${entry.done?'✓ 已完成':`还差 ${fmt(Math.max(0,current.target-entry.value))}`}</span>`}</div></div><div class="trophy-details" id="trophy-history-${esc(entry.id)}" ${expanded?'':'hidden'}>${expanded?`<p class="trophy-description">${esc(groupTitle)} · ${esc(entry.description)}</p><ol class="trophy-history">${entry.stages.map(stage=>`<li class="${stage.claimed?'claimed':stage.claimable?'ready':''}"><span class="trophy-history-mark" aria-hidden="true">${stage.claimed?'✓':stage.claimable?'✦':'◇'}</span><span><b>第 ${stage.index+1} 阶段 · ${fmt(stage.target)} ${esc(entry.unit||'')}</b><small>${esc(trophyReward(stage.reward))}</small></span><em>${stage.claimed?'已领取':stage.claimable?'待领取':'未达成'}</em></li>`).join('')}</ol>`:''}</div></article>`;
}
function trophyRatio(entry){const next=entry.stages.find(stage=>!stage.achieved);return next?entry.value/next.target:1;}
function trophyResults(report=achievementProgress()){
 const search=trophySearch.toLocaleLowerCase(),list=report.achievements.filter(entry=>(trophyGroup==='all'||entry.group===trophyGroup)&&(trophyStatus!=='ready'||entry.claimable>0)&&(trophyStatus!=='progress'||!entry.done)&&(trophyStatus!=='done'||entry.done)&&(!search||[entry.title,entry.description,HoshiAchievements.GROUPS.find(group=>group.id===entry.group)?.title].join(' ').toLocaleLowerCase().includes(search))).sort((a,b)=>Number(b.claimable>0)-Number(a.claimable>0)||Number(a.done)-Number(b.done)||trophyRatio(b)-trophyRatio(a)||b.achieved-a.achieved);
 const pages=Math.max(1,Math.ceil(list.length/TROPHY_PAGE_SIZE));trophyPage=Math.max(1,Math.min(trophyPage,pages));
 return `<div class="trophy-results-meta" role="status"><span>${list.length} 项成就</span>${pages>1?`<span>${trophyPage} / ${pages} 页</span>`:''}</div><div class="trophy-list">${list.slice((trophyPage-1)*TROPHY_PAGE_SIZE,trophyPage*TROPHY_PAGE_SIZE).map(trophySeries).join('')||`<div class="trophy-empty"><span aria-hidden="true">✧</span><p>${trophySearch?'没有找到相关成就':trophyStatus==='ready'?'奖励已领完，继续收集吧':trophyStatus==='done'?'完成一个系列后，会出现在这里':'暂无符合条件的成就'}</p><button class="pill" data-action="trophy-clear">查看全部</button></div>`}</div>${pages>1?`<div class="pagination trophy-pagination"><button class="pill" data-action="trophy-page" data-step="-1" ${trophyPage===1?'disabled':''}>上一页</button><span>${trophyPage} / ${pages}</span><button class="pill" data-action="trophy-page" data-step="1" ${trophyPage===pages?'disabled':''}>下一页</button></div>`:''}`;
}
function trophyClaimFeedback(stages,title){
 const rewards=new Map();for(const stage of stages)rewards.set(stage.reward.kind,(rewards.get(stage.reward.kind)||0)+stage.reward.count);
 trophyReceipt={title,text:[...rewards].map(([kind,count])=>trophyReward({kind,count})).join(' · ')};
 render();tone(true);toast(`${title}，卡包已放入托盘`);
}
function trophies(){
 if(typeof HoshiAchievements==='undefined')return '<h2>奖杯</h2>';
 const report=achievementProgress(),summary=report.summary;
 const complete=report.achievements.filter(entry=>entry.done).length,percent=summary.stages?Math.round(summary.achieved/summary.stages*100):0;
 return `<section class="trophies-view"><div class="page-head"><div><h2>相遇的纪念</h2><p class="sub">${summary.series} 个系列 · ${summary.stages} 个阶段</p></div><button class="pill trophy-claim-all" data-action="claim-all-achievements" ${summary.claimable?'':'disabled'}>领取全部${summary.claimable?` · ${summary.claimable}`:''}</button></div><div class="trophy-overview"><div><span>已达成</span><strong>${summary.achieved}<small> / ${summary.stages}</small></strong><span>阶段</span></div><div class="trophy-overview-ready"><span>待领奖</span><strong>${summary.claimable}</strong><span>份奖励</span></div><div><span>已完成</span><strong>${complete}<small> / ${summary.series}</small></strong><span>系列</span></div><div class="trophy-overall"><span>成就进度</span><progress max="${summary.stages||1}" value="${summary.achieved}" aria-label="成就进度 ${percent}%"></progress><b>${percent}%</b></div></div>${trophyReceipt?`<div class="trophy-receipt" role="status"><span class="trophy-receipt-check" aria-hidden="true">✓</span><div><b>${esc(trophyReceipt.title)}</b><span>${esc(trophyReceipt.text)}</span></div><button data-action="trophy-dismiss-receipt" aria-label="关闭领奖提示">×</button></div>`:''}<div class="trophy-categories" role="group" aria-label="成就分类">${[{id:'all',title:'全部',achievements:report.achievements},...report.groups].map(group=>`<button class="pill ${trophyGroup===group.id?'active':''}" data-action="trophy-group" data-group="${esc(group.id)}" aria-pressed="${trophyGroup===group.id}">${esc(group.title)}<small>${group.achievements.length}</small></button>`).join('')}</div><div class="trophy-toolbar"><input id="trophy-search" type="search" placeholder="搜索成就" aria-label="搜索成就" value="${esc(trophySearch)}"><select id="trophy-status" aria-label="成就状态">${[['all','全部状态'],['ready','待领奖'],['progress','进行中'],['done','已完成']].map(([value,label])=>`<option value="${value}" ${trophyStatus===value?'selected':''}>${label}</option>`).join('')}</select></div><div id="trophy-results">${trophyResults(report)}</div></section>`;
}
let marketTimer,marketSearch='',marketTier='all',marketPickerPage=1;
const countdown=ms=>{const seconds=Math.max(0,Math.ceil(ms/1000));return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');};
function marketPack(kind){return `<div class="market-pack-art" ${themeAttributes(kind)} aria-hidden="true"><div class="pack" data-pack-kind="${kind}">${packFace(kind)}</div></div>`;}
function market(){
 const now=Date.now(),next=HoshiGame.refreshMarket(state,now);
 if(JSON.stringify(next.market)!==JSON.stringify(state.market))commit(next);
 const m=state.market,need=HoshiGame.goldNeed(state),wait=state.giftAt?Math.max(0,state.giftAt+HoshiGame.FREE_INTERVAL-now):0,plan=HoshiGame.recyclePlan(state,PEOPLE);
 const offer=(kind,i)=>{const taken=m.claimed.includes(i);return `<article class="market-offer ${taken?'taken':''}" data-pack-kind="${kind}" ${themeAttributes(kind,`--offer-index:${i}`)}>${marketPack(kind)}<h3>${esc(PACK_ART[kind]?.name||packName({kind}))}</h3><small>${esc(packDescription(kind))}</small><button class="market-claim" data-action="claim-shelf" data-index="${i}" data-slot="${m.slot}" ${taken?'disabled':''}>${taken?'已领取':'领取'}</button></article>`;};
 return `<section class="market-view"><div class="market-heading"><h2>市场</h2><span class="balance">✦ ${fmt(state.dust)}</span></div>
 <div class="market-free"><article class="market-offer free gold ${state.level<need?'locked':''}" data-pack-kind="gold">${marketPack('gold')}<div><h3>黄金包</h3><p>${need} 级可免费领取</p><button class="market-claim" data-action="claim-gold" ${state.level<need?'disabled':''}>免费领取</button></div></article>
 <article class="market-offer free base ${wait?'taken':''}" data-pack-kind="basic">${marketPack('basic')}<div><h3>基础包 <small>×${HoshiGame.FREE_PACKS}</small></h3><p id="market-base-timer">${wait?'重置 '+countdown(wait):`每 ${HoshiGame.FREE_INTERVAL/60000} 分钟领取`}</p><button id="market-base-claim" class="market-claim" data-action="claim" ${wait?'disabled':''}>${wait?'已领取':'免费领取'}</button></div></article></div>
 <div class="market-section-head"><h3>卡包货架</h3><span id="market-shelf-timer">货架重置 ${countdown((m.slot+1)*HoshiGame.SHELF_INTERVAL-now)}</span></div><div class="market-shelf">${m.offers.map(offer).join('')}</div>
 <section class="market-shop"><div class="market-section-head"><h3>星尘商店</h3><span class="balance">✦ ${fmt(state.dust)}</span></div><p class="market-note">随机十连与轮换主题 · 兑换包不加经验</p>
 <div class="market-shop-grid">${currentShopOffers().map(({kind,cost,source,slot},i)=>`<article class="market-offer" data-pack-kind="${kind}" ${themeAttributes(kind,`--offer-index:${i}`)}>${marketPack(kind)}<h3>${esc(PACK_ART[kind]?.name||packName({kind}))}</h3><small>${esc(packDescription(kind))}</small><button class="market-claim" data-action="buy-pack" data-kind="${kind}" data-source="${source||'random'}" data-slot="${slot??m.slot}" ${state.dust<cost?'disabled':''}>✦ ${cost} 兑换</button></article>`).join('')}</div>
 <div class="market-picks"><button data-action="theme-picker"><i>✥</i><span><b>自选主题十连</b><small>厂牌 · 姓名 · 年代 · 荣誉</small></span><em>›</em></button><button data-action="market-bulk"><i>▱</i><span><b>批量兑换</b><small>选择卡包与数量</small></span><em>›</em></button><button data-action="market-picker"><i>♧</i><span><b>指定兑换</b><small>${TIERS.map(r=>`<span class="shop-tier"><b>${r}</b> ${HoshiGame.COST[r]}</span>`).join('')}</small></span><em>›</em></button>${plan.count?`<button data-action="recycle"><i>✧</i><span><b>整理旧重复卡</b><small>${plan.count} 张尚未结算 · ${plan.value} 星尘</small></span><em>›</em></button>`:''}</div><p class="market-note dust-guide">重复卡自动获得星尘：N 1 · R 2 · SR 5 · SSR 20 · UR 100</p></section></section>`;
}
const currentShopOffers=()=>HoshiGame.shopOffers?HoshiGame.shopOffers(state,activePool()):Object.entries(HoshiGame.SHOP_PACKS).map(([kind,cost])=>({kind,cost,source:'random'}));
let themeSearch='',themeCategory='all',themePage=1;
const themeTenKind=id=>Object.keys(HoshiGame.PACK_TYPES).find(kind=>HoshiGame.PACK_TYPES[kind].themeId===id&&HoshiGame.PACK_TYPES[kind].cards===10);
function themePickerResults(){
 const list=THEMES.filter(theme=>(themeCategory==='all'||theme.category===themeCategory)&&(!themeSearch||`${theme.name} ${theme.description}`.toLowerCase().includes(themeSearch.toLowerCase()))),pages=Math.max(1,Math.ceil(list.length/12));
 themePage=Math.max(1,Math.min(themePage,pages));
 return `<p class="market-note">${list.length} 个主题 · ✦ ${fmt(state.dust)}</p><div class="theme-picker-grid">${list.slice((themePage-1)*12,themePage*12).map(theme=>{
  const kind=themeTenKind(theme.id),cost=HoshiGame.pickThemePrice(theme.id,activePool()),owned=theme.ids.filter(id=>state.counts[id]).length;
  return `<article class="theme-choice">${marketPack(kind)}<h3>${esc(theme.name)}</h3><p>${esc(theme.description)}</p><small>已收集 ${owned} / ${theme.ids.length}</small><progress max="${theme.ids.length}" value="${owned}"></progress><div class="theme-choice-actions"><button class="pill" data-action="theme-preview" data-id="${esc(theme.id)}">卡池</button><button class="pill active" data-action="buy-theme" data-kind="${kind}" ${state.dust<cost?'disabled':''}>✦ ${cost}</button></div></article>`;
 }).join('')||'<p class="feature-empty">没有匹配主题</p>'}</div><div class="pagination"><button class="pill" data-action="theme-page" data-step="-1" ${themePage===1?'disabled':''}>上一页</button><span>${themePage} / ${pages}</span><button class="pill" data-action="theme-page" data-step="1" ${themePage===pages?'disabled':''}>下一页</button></div>`;
}
function themePicker(){
 const categories=typeof HoshiCollection!=='undefined'?HoshiCollection.categories.filter(category=>THEMES.some(theme=>theme.category===category.id)):[];
 show(`<h2>自选主题十连</h2><div class="market-picker-tools"><input id="theme-search" value="${esc(themeSearch)}" placeholder="搜索主题" aria-label="搜索主题"><select id="theme-category" aria-label="主题分类"><option value="all">全部主题</option>${categories.map(category=>`<option value="${esc(category.id)}" ${themeCategory===category.id?'selected':''}>${esc(category.label)}</option>`).join('')}</select></div><div id="theme-picker-results">${themePickerResults()}</div>`);
}
let themePreviewId=null,themePreviewPage=1;
function themePreview(id,requestedPage=1){
 const theme=THEME_BY_ID.get(id);if(!theme)return;
 const kind=themeTenKind(id),cost=HoshiGame.pickThemePrice(id,activePool());
 const eligibleIds=new Set(activePool().map(p=>p.id)),pool=theme.ids.map(id=>BY_ID.get(id)).filter(p=>p&&eligibleIds.has(p.id)),present=TIERS.filter(t=>pool.some(p=>p.rarity===t));
 const owned=pool.filter(p=>state.counts[p.id]).length,tierCounts=Object.fromEntries(TIERS.map(t=>[t,pool.filter(p=>p.rarity===t).length]));
 const pages=Math.max(1,Math.ceil(pool.length/24));themePreviewId=id;themePreviewPage=Math.max(1,Math.min(requestedPage,pages));
 const floor=present.includes('SSR')?'SSR 或以上':present.filter(t=>TIERS.indexOf(t)<3).slice(-1)[0]||present[0];
 show(`<div class="theme-preview-head"><span class="theme-emblem">${esc(theme.icon||'✧')}</span><div><h2>${esc(theme.name)}</h2><p>${esc(theme.description)}</p></div></div><p class="market-note">${owned} / ${pool.length} 位已收集 · 当前可抽卡池 · 十连至少一张 ${esc(floor)} · 不加经验</p><div class="theme-tier-counts">${TIERS.slice().reverse().filter(t=>tierCounts[t]).map(t=>`<span class="rarity ${t}">${t} ${tierCounts[t]}</span>`).join('')}</div><div class="theme-preview-people">${pool.slice((themePreviewPage-1)*24,themePreviewPage*24).map(p=>`<button class="theme-person ${state.counts[p.id]?'':'undiscovered'}" data-action="catalog-detail" data-id="${p.id}">${art(p)}<span>${esc(p.name)}</span>${badge(p)}</button>`).join('')}</div><div class="pagination"><button class="pill" data-action="theme-preview-page" data-step="-1" ${themePreviewPage===1?'disabled':''}>上一页</button><span>${themePreviewPage} / ${pages}</span><button class="pill" data-action="theme-preview-page" data-step="1" ${themePreviewPage===pages?'disabled':''}>下一页</button></div><div class="theme-preview-footer"><button class="pill" data-action="theme-picker">全部主题</button><button class="primary" data-action="buy-theme" data-kind="${kind}" ${state.dust<cost?'disabled':''}>✦ ${cost} 兑换十连</button></div>`);
}
function tickMarket(){
 if(page!=='market')return;
 const now=Date.now();if(Math.floor(now/HoshiGame.SHELF_INTERVAL)>state.market.slot){render();return;}
 const wait=state.giftAt?Math.max(0,state.giftAt+HoshiGame.FREE_INTERVAL-now):0;
 const shelf=document.querySelector('#market-shelf-timer'),timer=document.querySelector('#market-base-timer'),button=document.querySelector('#market-base-claim');
 if(shelf)shelf.textContent='货架重置 '+countdown((state.market.slot+1)*HoshiGame.SHELF_INTERVAL-now);
 if(timer)timer.textContent=wait?'重置 '+countdown(wait):`每 ${HoshiGame.FREE_INTERVAL/60000} 分钟领取`;
 if(button){button.disabled=!!wait;button.textContent=wait?'已领取':'免费领取';button.closest?.('.market-offer')?.classList.toggle('taken',!!wait);}
 marketTimer=setTimeout(tickMarket,1000);
}
function marketPickerResults(){
 const list=POOL.filter(p=>(marketTier==='all'||p.rarity===marketTier)&&(!marketSearch||HoshiSearch.matches([p.name,p.jp,p.en,...p.aliases||[]].join(' '),marketSearch))).sort((a,b)=>TIERS.indexOf(b.rarity)-TIERS.indexOf(a.rarity)||a.name.localeCompare(b.name,'zh'));
 const pages=Math.max(1,Math.ceil(list.length/12));marketPickerPage=Math.max(1,Math.min(marketPickerPage,pages));
 return `<p class="market-note">${list.length} 位 · ✦ ${fmt(state.dust)}</p><div class="exchange-cards">${list.slice((marketPickerPage-1)*12,marketPickerPage*12).map(p=>`<div>${art(p)}<span>${badge(p)}<b>${esc(p.name)}</b><small>${esc(p.jp||'')}</small></span><button class="pill" data-action="market-buy-person" data-id="${p.id}" ${state.counts[p.id]||state.dust<HoshiGame.COST[p.rarity]?'disabled':''}>${state.counts[p.id]?'已获得':'✦ '+HoshiGame.COST[p.rarity]}</button></div>`).join('')||'<p class="sub">没有匹配人物</p>'}</div><div class="pagination"><button class="pill" data-action="market-picker-page" data-step="-1" ${marketPickerPage===1?'disabled':''}>上一页</button><span>${marketPickerPage} / ${pages}</span><button class="pill" data-action="market-picker-page" data-step="1" ${marketPickerPage===pages?'disabled':''}>下一页</button></div>`;
}
function marketPicker(){show(`<h2>指定兑换</h2><div class="market-picker-tools"><input id="market-search" value="${esc(marketSearch)}" placeholder="搜索姓名或别名" aria-label="搜索兑换人物"><select id="market-tier" aria-label="兑换品级"><option value="all">全部品级</option>${TIERS.slice().reverse().map(r=>`<option ${marketTier===r?'selected':''}>${r}</option>`).join('')}</select></div><div id="market-picker-results">${marketPickerResults()}</div>`);}
let bulkOffers=[];
function marketBulk(){bulkOffers=currentShopOffers();show(`<h2>批量兑换</h2><p class="market-note">✦ ${fmt(state.dust)} 星尘</p><div class="market-bulk-form"><label>卡包<select id="bulk-kind">${bulkOffers.map(({kind,cost})=>`<option value="${kind}">${esc(PACK_ART[kind].name)} · ${cost} 星尘 / 包</option>`).join('')}</select></label><label>数量<input id="bulk-count" type="number" min="1" max="999" step="1" value="1" inputmode="numeric"></label></div><p id="bulk-total" class="market-note">合计 100 星尘</p><div class="theme-choice-actions"><button class="pill" data-action="bulk-max">最多可兑</button><button id="bulk-buy-button" class="primary" data-action="market-bulk-buy" ${state.dust<100?'disabled':''}>兑换</button></div>`);}
function updateBulkTotal(){const kind=document.querySelector('#bulk-kind')?.value,count=Number(document.querySelector('#bulk-count')?.value),cost=bulkOffers.find(offer=>offer.kind===kind)?.cost*count,valid=Number.isSafeInteger(count)&&count>=1&&count<=999&&Number.isFinite(cost);document.querySelector('#bulk-total').textContent=valid?`合计 ${fmt(cost)} 星尘`:'每次可兑换 1–999 包';document.querySelector('#bulk-buy-button').disabled=!valid||cost>state.dust;}
function commitFeature(next){
 if(recoveryWriteBlocked)throw new Error('请先在设置中备份原始存档');
 try{persistState(next);}catch{throw new Error('存档未能保存，本次操作未生效');}
 state=next;
}
function render(){clearTimeout(marketTimer);document.body.classList.toggle('dark',state.dark);app.classList.toggle('home-screen',page==='home');app.classList.toggle('results-screen',page==='results');app.classList.toggle('market-screen',page==='market');app.classList.toggle('eleven-screen',page==='lineup');app.innerHTML=(page==='results'?'':header())+({home,results,collection,trophies,market,lineup:eleven}[page]||home)()+(page==='results'&&focus<0?'':nav());if(page==='market')marketTimer=setTimeout(tickMarket,1000);}
function show(content,controls=''){modal.innerHTML=`<div class="modal-controls">${controls}<button class="round close" data-action="close" aria-label="关闭">×</button></div>${content}`;if(!modal.open)modal.showModal();}
function credits(p){const x=selectedArt(p);if(x?.custom)return '<p class="credits">当前显示用户自定义肖像，仅保存在当前浏览器，未经过资料库审核。其作者与使用许可由上传者确认，不沿用资料库原图的署名或许可。</p>';if(x?.rightsStatus==='unverified')return '<p class="credits">人物资料头像 · <a href="'+sourceUrl(x.filePage)+'" target="_blank" rel="noopener noreferrer">来源记录</a> · <a href="'+sourceUrl(x.url)+'" target="_blank" rel="noopener noreferrer">原始头像</a><br>版权归原权利人，授权状态未核实；作为本地人物资料使用。姓名匹配与画面内容已检查。</p>';return x?`<p class="credits">肖像：${esc(x.author||'见原文件')} · <a href="${url(x.licenseUrl)||url(x.filePage)}" target="_blank" rel="noopener">${esc(x.license||'许可见来源')}</a> · <a href="${url(x.filePage)}" target="_blank" rel="noopener">原始文件</a><br>缩略图按卡框裁切展示，原图未修改。用于人物识别与收藏，不代表本人为游戏背书。</p>`:'<p class="sub">肖像仍在补充中。</p>';}
function chooseArt(id){const p=BY_ID.get(id);if(!p)return;const items=artGallery(p),pref=state.cardArt?.[id]||{source:state.portraits[id]?'custom':'default',fit:'cover',position:30};show(`<h2>${esc(p.name)} · ${p.rarity==='UR'?'典藏卡面':'肖像设置'}</h2><p class="sub">选择已审核的卡面，或使用你有权使用的普通着装写真。卡面偏好随存档保存。</p><div class="art-options">${items.map((x,i)=>`<button class="art-option ${photo(p)===x.localPath?'selected':''}" data-action="select-art" data-id="${id}" data-source="${x.sha256||'default'}"><img src="${esc(x.localPath)}" alt="${esc(p.name)}候选卡面${i+1}"><span>${esc(x.artLabel||'已审核肖像 '+(i+1))}</span></button>`).join('')}${state.portraits[id]?`<button class="art-option ${selectedArt(p)?.custom?'selected':''}" data-action="select-art" data-id="${id}" data-source="custom"><img src="${esc(state.portraits[id])}" alt="我的卡面"><span>我的写真</span></button>`:''}</div>${items.length<2?'<p class="sub">该人物目前没有多张审核通过的图库照片；不会拿未审核图片填充候选。</p>':''}<div class="art-adjust"><label>画面展示<select id="art-fit" data-id="${id}"><option value="cover" ${pref.fit==='cover'?'selected':''}>铺满卡框</option><option value="contain" ${pref.fit==='contain'?'selected':''}>保留完整照片</option></select></label><label>画面重心<input id="art-position" data-id="${id}" type="range" min="0" max="100" value="${pref.position}"></label></div><div class="art-preview">${art(p,true)}</div>${credits(p)}<label class="upload-label">添加自己的非裸露写真<input type="file" id="portrait" data-id="${id}" accept="image/jpeg,image/png,image/webp"></label><button class="pill" data-action="detail" data-id="${id}">返回人物卡</button>`);}
function cardQuote(p){
 if(!['UR','SSR'].includes(p.rarity))return '';
 const q=p.profile?.quote,line=p.profile?.entranceLine,verified=q?.status==='verified'&&q.original&&q.translation&&sourceUrl(q.url);
 const text=verified?q.translation:line?.kind==='original'?line.text:'',author=verified?q.author:line?.author;
 return text?`<blockquote class="overview-quote"><p>「${esc(text)}」</p>${author?`<footer>— ${esc(author)}</footer>`:''}</blockquote>`:'';
}
function detailCard(p,{concealed=false}={}){
 const attributes=concealed?[]:attributesFor(p),labels=concealed?[]:cardLabels(p);
 return `<article class="hero-card overview-card ${p.rarity} ${concealed?'undiscovered':''}"><div class="overview-header"><div class="overview-photo">${art(p,true,{fill:true})}${concealed?'':`<button class="image-expand" data-action="photo" data-id="${p.id}" aria-label="查看大图">⤢</button>`}</div><div class="overview-identity"><div class="name-row"><h2>${esc(p.name)}</h2>${concealed?badge(p):`<button class="card-rarity-button" data-action="score" data-id="${p.id}" aria-label="查看品级依据">${badge(p)}</button>`}</div><p class="identity">${esc(p.jp||p.en||'')}</p><dl>${cardBasicRows(p).map(([key,value])=>`<div><dt>${key}</dt><dd>${concealed?'未知？':esc(value)}</dd></div>`).join('')}</dl></div></div>${concealed?'':cardQuote(p)}<section class="overview-section"><h3>特殊属性 <small>${attributes.length} 项</small></h3><div class="overview-tags">${attributes.map((t,i)=>`<button class="overview-attribute special-${t.rarity}" data-action="detail-attribute" data-id="${p.id}" data-index="${i}"><b>${t.rarity}</b><span>${esc(t.label)}</span></button>`).join('')||(concealed?'<span class="sub">未知？</span>':'<span class="sub">暂无特殊属性</span>')}</div></section><section class="overview-section"><h3>历经厂牌</h3><div class="overview-labels">${labels.map(x=>`<span>${esc(x.value)}</span>`).join('')||(concealed?'<span class="sub">未知？</span>':'<span class="sub">待补充</span>')}</div></section></article>`;
}
function detailAttribute(id,index){if(!state.counts[id])return;const p=BY_ID.get(id),t=p&&attributesFor(p)[Number(index)];if(!t)return;show(`<h2>${esc(t.label)}</h2><p>${esc(t.detail)}</p><p class="sub">${esc(t.status)} · ${esc(t.rule)}</p><button class="pill" data-action="detail" data-id="${id}">返回人物卡</button>`);}
function detail(id){const p=BY_ID.get(id);if(!p)return;show(`<div class="detail">${detailCard(p)}<div class="detail-actions">${p.eligible?`<button class="pill" data-action="buy" data-id="${id}" ${state.counts[id]||state.dust<HoshiGame.COST[p.rarity]?'disabled':''}>${state.counts[id]?'已获得':HoshiGame.COST[p.rarity]+' 星尘兑换'}</button>`:''}</div></div>`,`<button class="round detail-favorite" data-action="favorite" data-id="${id}" aria-label="${state.favorites.includes(id)?'取消收藏':'收藏人物'}" aria-pressed="${state.favorites.includes(id)}" ${!state.counts[id]?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20S3 14.2 3 8.2C3 3.7 8.4 2.5 12 6.6C15.6 2.5 21 3.7 21 8.2C21 14.2 12 20 12 20Z"/></svg></button>`);}
function catalogDetail(id){const p=BY_ID.get(id);if(!p)return;if(state.counts[id]){detail(id);return;}show('<div class="detail undiscovered-detail">'+detailCard(p,{concealed:true})+'</div>');}
function ratingStatus(){
 return HAS_PAGEVIEWS?'各人物按实际可用数据计算，单卡表格列出归一化后的实际权重。':'当前资料快照的百科浏览量全部缺失，65% 的原定关注度指标未参与评分。当前可评级人物使用百科版本数 71.4% ＋公开演艺跨度 28.6%。';
}
function score(id){
 if(BY_ID.get(id)?.ratingStatus==='attribute'){attributeScore(BY_ID.get(id));return;}
 const p=BY_ID.get(id);if(!p)return;if(p.evidenceRating){evidenceScore(p);return;}
 const metrics=[['pageviews365',DATA.meta.viewLabel||'百科年访问'],['languageCount','百科版本数'],['careerYears','公开演艺跨度']];
 show(`<h2>${esc(p.name)} · 评级依据</h2><div class="score-summary">${badge(p)}<strong>${p.score===null?'待评级':Math.round(p.score)+' 分'}</strong></div><p class="sub">${p.eligible?`当前 ${POOL.length} 人样本内的相对评分`:'有效资料不足，暂不评级或随机抽取'}。</p><p class="rating-status">${ratingStatus()}</p><table><thead><tr><th>指标</th><th>原始值</th><th>百分位分</th><th>实际权重</th></tr></thead><tbody>${metrics.map(([k,n])=>{const c=p.components?.[k];return `<tr><td>${esc(n)}</td><td>${fmt(p.metrics?.[k])}</td><td>${fmt(c?.score)}</td><td>${p.eligible&&c?.available?((c.effectiveWeight||0)*100).toFixed(1)+'%':'未参与'}</td></tr>`;}).join('')}</tbody></table><p class="sub">有效指标覆盖 ${Math.round(p.coverage*100)}%。缺失值不算零，剩余权重归一化，少于两项有效数据时暂不评级。</p><p class="sub">百科版本数按条目对应的百科项目版本计数，不等同于去重后的语言数量。公开演艺跨度为起始年至记录的结束年（缺失时至快照年），包含首尾且不扣休业期，不是连续从业年数，起始年份也不一定是 AV 出道年份。</p><p class="sub">同分同档；资料更新或样本变化会影响品级。评级不代表全行业人气、作品销量、颜值或个人价值。${esc(DATA.meta.pageviewWindow||'')}</p><button class="pill" data-action="detail" data-id="${id}">返回人物卡</button>`);
}
function rules(){
 const current=activePool(),odds=HoshiGame.odds(current,state.level),left=HoshiGame.pityLeft(state);
 show(`<h2>抽卡概率与等级</h2><p class="sub">当前卡池：${poolMode==='portrait'?'真人肖像':'全部资料'} · ${current.length} 位。Lv.${state.level} · 经验 ${state.xp} / 10，升级后稀有品级概率逐渐提高。</p><div class="odds-list">${odds.map(o=>`<div><strong>${o.rarity}</strong><span>${(o.probability*100).toFixed(1)}%</span><small>${current.filter(p=>p.rarity===o.rarity).length} 位</small></div>`).join('')}</div><p class="sub">先抽品级，再在同品级内等概率抽人物。品级按全部合格资料统一计算，抽取概率按当前卡池计算。</p><p class="sub">10 抽 SR 保底、50 抽 SSR 保底；首次 UR 最多 50 抽，之后最多 80 抽。距离对应保底还剩 ${left.sr} / ${left.ssr} / ${left.ur} 抽，更高品级会重置对应低级保底。当前卡池缺少对应档位时，该档保底保留到可以兑现时。</p><p class="sub">「逐张」一次开一包；连开打开同种未保留卡包。单张包在 1 / 20 / 50 / 100 级支持 10 / 20 / 30 / 50 连，多张包每次 10 包。市场十连包内至少一张 SSR 或以上；主题缺少该档时，按主题内可用档位回退。</p><p class="sub">「全开」每次消耗 5 星尘，最多打开 500 个待开卡包；不包含保留区，无法完成时不扣费。</p><h3>Lv.50 · UR 典藏包</h3><p class="sub">首次达到 50 级自动获得一个 UR 典藏包，必得 1 张 UR。每份存档只领一次，已有 50 级及以上存档也补发；仓库满时保留资格，腾出位置后发放。</p><h3>升级与宝箱</h3><p class="sub">基础包与升级宝箱掉落的包按 N / R / SR / SSR / UR 获得 1 / 2 / 5 / 10 / 50 经验，每 10 经验升一级并获得一个宝箱。星尘兑换的所有卡包和指定兑换不加经验。</p><p class="sub">宝箱每次掉落一包：基础 60%、普通 20%、稀有 10%、超稀有 5%、黄金 5%；普通包为 3 或 5 张，其余分别为 1 / 3 / 1 / 1 张。除基础包外，均有机会获得厂牌、名字、年代等主题包。主题包仅从对应人物中抽取；当前卡池没有符合条件的人物时保留卡包。UR 典藏包只出 UR。</p><h3>星尘与成就</h3><p class="sub">重复卡自动返星尘：N / R / SR / SSR / UR 为 1 / 2 / 5 / 20 / 100。已结算副本不再分解；旧存档尚未结算的重复卡可在市场整理。成就每阶段奖励一个单张卡包：N／R／SR 阶段为基础包，SSR／UR 阶段为 SR 保底包；每阶段只领一次，已有收藏计入进度。</p><p class="sub">不存在人物的品级按比例移除。免费收藏，无充值或现金交易。</p>`);
}
function rating(){if(typeof HoshiSpecialAttributes!=='undefined'&&PEOPLE.some(p=>p.ratingStatus==='attribute')){show('<h2>属性决定品级</h2><p>人物卡品级取已获得特殊属性中的最高品级：UR ＞ SSR ＞ SR ＞ R ＞ N。没有特殊属性时为 N。</p><p>图鉴缩略卡只显示一个最高品级的已获得属性，同级沿用既有顺序；详情展示全部属性。资料补充后品级随属性更新，收藏数量与保底进度保留。</p>');return;}if(typeof HoshiEvidenceRating!=='undefined'){evidenceRules();return;}show(`<h2>品级如何计算</h2><p class="rating-status">${ratingStatus()}</p><p class="sub">各有效指标先转换成当前样本内的经验百分位，再按实际权重加权，得到资料分；综合分的样本内百分位决定品级。</p><div class="tier-list">${[['UR','前 2%'],['SSR','接下来 8%'],['SR','接下来 20%'],['R','接下来 30%'],['N','其余 40%']].map(([r,t])=>`<span><b>${r}</b> ${t}</span>`).join('')}</div><p class="sub">同分同档，实际人数比例可能偏离目标。至少两项有效数据才能评级，缺失不按零分处理。单卡的「评级依据」显示具体数据与实际权重。</p><p class="sub">百科版本数不是去重后的语言数量。公开演艺跨度不是连续从业年数，其起始年份也不一定是 AV 出道年份。这份评级不代表全行业人气、销量、颜值或个人价值。</p>`);}
function about(){show(`<h2>关于星影图鉴</h2><p class="sub">参照「四万分之一」的开包与收藏体验独立实现。资料来自公开百科，头像按人物资料核对并检查画面，保留来源与权利说明。</p><div class="source-stats"><strong>${PEOPLE.length}<small>人物资料</small></strong><strong>${POOL.length}<small>可抽取人物</small></strong><strong>${PEOPLE.filter(p=>reviewedPhoto(p)).length}<small>已审核肖像</small></strong></div><p class="sub">当前是公开资料子集，不能宣称 JAV 全量。未审核图片不进入成品；没有图片用姓名卡面，资料不足显示待评级。</p>${DATA.meta.discovery?`<h3>资料整理进度</h3><p class="sub">跨语言查询发现 ${fmt(DATA.meta.discovery.people)} 条人物候选，初始扩展线索为 ${fmt(DATA.meta.discovery.additionalCandidates)} 条，其中 ${fmt(DATA.meta.approvedExpansionPeople||0)} 条已通过资料检查并批准收录。候选数不等于已收录人数；身份、成年条件、职业证据和照片需分别检查。</p>`:''}<p class="sub">Wikidata 结构化数据使用 CC0。图片逐张保留来源与权利说明；开放许可图片和授权未核实的本地资料头像分别标明，见人物详情。${esc(DATA.meta.coverageNote||'')}<br>快照：${esc(DATA.meta.updatedAt||'暂无')}</p><button class="pill" data-action="rating">查看评级方法</button>`);}
function settings(){show(`<h2>设置</h2>${poolSelector()}<div class="settings-actions"><button class="pill" data-action="rules">概率与玩法</button><button class="pill" data-action="rating">品级规则</button><button class="pill" data-action="about">资料来源</button></div><p class="sub">累计 ${fmt(state.total)} 张 · 已获得 ${Object.keys(state.counts).length} 位 · ${PEOPLE.filter(p=>reviewedPhoto(p)).length} 张资料库已审核肖像</p><h3>存档</h3><p class="sub">进度保存在当前浏览器。更换浏览器前请先备份。</p><div class="settings-actions"><button class="pill" data-action="export">导出存档</button><button class="pill" data-action="export-old">旧版备份</button><button class="pill" data-action="export-raw">原始记录</button></div><label class="upload-label">导入存档<input type="file" id="import" accept="application/json,.json"></label>`);}
let finishOpening=null;
function openPack(id=null,all=false){
 if(busy||(all&&page!=='home'))return;
 if(state.pending.some(c=>!c.revealed)){page='results';render();toast('请先揭晓当前结果');return;}
 const packs=state.packs||[],current=activePool(),beforeLevel=state.level,beforeChests=state.chests||0,beforeLevel50Reward=state.level50URClaimed,beforeDust=state.dust;
 const bulk=all,kind=currentPackKind();
 const ready=packs.filter(p=>!p.held&&p.kind===kind),consecutive=!id&&!bulk&&state.mode===10&&ready.length>=10;
 const cap=HoshiGame.PACK_TYPES[kind]?.cards===1?(HoshiGame.sameCap?.(state.level)||10):10;
 const selected=id?packs.filter(p=>!p.held&&String(p.id)===String(id)):bulk?bulkPacks():ready.slice(0,consecutive?cap:1);
 if(!selected.length){toast('没有待开卡包，可去市场免费领取');return;}
 if(bulk&&state.dust<BULK_OPEN_COST){toast(`全开需要 ${BULK_OPEN_COST} 星尘`);return;}
 const single=!bulk&&!consecutive;
 try{
  let next=state,results=[];
  for(const pack of selected){next=HoshiGame.openInventoryPack(next,current,pack.id);results.push(...next.pending);next.pending.forEach(c=>c.revealed=true);}
  if(!results.length)return;
  next.pending=results.map(c=>({...c,revealed:bulk,...(hasEntrance(BY_ID.get(c.id))?{entranceSeen:false}:{})}));
  if(bulk){
   next.dust-=BULK_OPEN_COST;
   // Save the fee and every award together before replacing live state or playing effects.
   if(recoveryWriteBlocked)throw new Error('存档尚未完成备份，暂无法全开');
   try{localStorage.setItem(KEY,JSON.stringify(next));}catch{throw new Error('存档未能保存，本次未开包、未扣星尘');}
   state=next;
  }else commit(next);
 }catch(error){toast(error.message);return;}
 busy=true;document.querySelector('.pack')?.classList.add('opening');document.querySelector('.stage')?.classList.add('opening');tone(['gold','superRare','ten','ur'].includes(selected[0].kind));
 const allButton=document.querySelector('[data-action="open-all"]');if(allButton)allButton.disabled=true;
 let finished=false;
 const finish=()=>{
  if(finished)return;finished=true;finishOpening=null;busy=false;page='results';focus=-1;resultTier='all';resultLimit=24;
  if(!bulk&&(single||state.pending.length===1))reveal(0);else{render();presentEntrance();}
  const notes=[];
  if(state.level>beforeLevel)notes.push(`Lv.${state.level} · 宝箱 +${state.chests-beforeChests}`);
  if(!beforeLevel50Reward&&state.level50URClaimed)notes.push('Lv.50 奖励：UR 典藏包已放入托盘');
  const returned=state.dust-beforeDust+(bulk?BULK_OPEN_COST:0);if(returned>0)notes.push(`重复卡 · 星尘 +${returned}`);
  if(bulk&&packs.filter(p=>!p.held).length>BULK_OPEN_LIMIT)notes.push(`已开 ${BULK_OPEN_LIMIT} 包，其余留在仓库`);
  if(notes.length)toast(notes.join('；'));
 };
 finishOpening=finish;
 setTimeout(finish,window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?0:document.querySelector('.pack')?850:0);
}
function returnToStage(){resultTier='all';resultLimit=24;state.pending=[];commit();focus=-1;page='home';render();window.scrollTo({top:0});}
function holdKind(kind,held){if(!Object.hasOwn(PACK_ART,kind))return;const next={...state,packs:state.packs.map(p=>p.kind===kind?{...p,held}:p)};commit(next);render();}
function reveal(i,{inGrid=false}={}){if(!state.pending[i])return;const fresh=!state.pending[i].revealed,rarity=BY_ID.get(state.pending[i].id).rarity;state.pending[i].revealed=true;if(fresh&&hasEntrance(BY_ID.get(state.pending[i].id))&&state.pending[i].entranceSeen!==true)state.pending[i].entranceSeen=false;commit();focus=inGrid?-1:i;revealEffect=fresh&&['SSR','UR'].includes(rarity)?rarity:'';tone(!!revealEffect);render();revealEffect='';presentEntrance();}
function download(content,name){const u=URL.createObjectURL(new Blob([content],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
let detailRequestEpoch=0;
function withDetails(id,run){const p=BY_ID.get(id),epoch=detailRequestEpoch;if(!p?.detailFile||!window.HoshiDetails)return run();toast('正在读取资料…');window.HoshiDetails.load(p.detailFile).then(rows=>{const full=rows.get(id);if(!full)throw new Error('未找到人物资料');Object.assign(p,full);delete p.detailFile;if(epoch===detailRequestEpoch){run();toast('资料已加载');}}).catch(()=>{if(epoch===detailRequestEpoch)toast('资料加载失败，请重试');});}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled||busy)return;detailRequestEpoch++;const a=b.dataset.action,id=b.dataset.id;try{switch(a){
 case 'entrance-next':dismissEntrance();break;
 case 'entrance-skip':dismissEntrance(true);break;
 case 'eleven-open':page='lineup';render();window.scrollTo({top:0});break;
 case 'eleven-restore':{const slots=lastLineupBackup();if(!slots)throw Error('没有可恢复的阵容');commitFeature({...state,bestEleven:slots});render();toast('已恢复上次阵容');break;}
 case 'eleven-slot':elevenPicker(Number(b.dataset.slot));break;
 case 'eleven-pick':elevenAssign(id);break;
 case 'eleven-remove':elevenAssign(null);break;
 case 'eleven-remove-slot':elevenSlot=Number(b.dataset.slot);elevenAssign(null);break;
 case 'eleven-page':elevenPage+=Number(b.dataset.step);document.querySelector('#eleven-picker-results').innerHTML=elevenPickerResults();break;
 case 'eleven-export':exportEleven();break;
 case 'eleven-share':shareEleven();break;
 case 'close':modal.close();break;
 case 'nav':if(b.dataset.page==='collection'&&page!=='collection'){filter='owned';catalogPage=1;}page=b.dataset.page;focus=-1;if(page==='home'&&state.pending.length){if(state.pending.some(c=>!c.revealed))page='results';else{state.pending=[];commit();}}render();window.scrollTo({top:0});break;
 case 'sound':state.sound=!state.sound;commit();tone();render();toast(state.sound?'音效已开启':'音效已关闭');break;
 case 'mode':state.mode=Number(b.dataset.mode);state.revealMode='single';commit();render();break;
 case 'draw-style':if(!['single','ten'].includes(b.dataset.mode))break;state.mode=b.dataset.mode==='ten'?10:1;state.revealMode='single';commit();render();break;
 case 'pool':poolMode=b.dataset.pool==='portrait'&&PORTRAIT_POOL.length?'portrait':'all';render();if(modal.open)settings();break;
 case 'select-pack':if(!state.packs.some(p=>p.kind===b.dataset.kind&&!p.held))break;state.currentPackKind=b.dataset.kind;commit();render();break;
 case 'hold-kind':if(b.dataset.held==='true')holdKind(b.dataset.kind,false);break;
 case 'keep-help':show('<h2>保留区</h2><p>将卡包拖到右侧，整组保留。触屏长按后拖动；横滑托盘浏览卡包。</p><p>拖回待开区或点击“移回”即可恢复。全开不包含保留区。</p>');break;
 case 'draw':openPack();break;
 case 'open-all':openPack(null,true);break;
 case 'again':if(state.pending.every(c=>c.revealed))returnToStage();break;
 case 'return-stage':returnToStage();break;
 case 'open-pack':openPack(id);break;
 case 'hold':commit(HoshiGame.holdPack(state,id));render();break;
 case 'claim':commit(HoshiGame.claimFree(state,Date.now()));render();toast('已领取 5 个基础包');break;
 case 'claim-shelf':try{commit(HoshiGame.claimShelf(state,Number(b.dataset.index),Number(b.dataset.slot)));render();tone();toast('卡包已放入托盘');}catch(error){render();toast(error.message);}break;
 case 'claim-gold':commit(HoshiGame.claimGold(state));render();tone(true);toast('黄金包已放入托盘');break;
 case 'chest':collectChests();break;
 case 'buy-pack':{const kind=b.dataset.kind||'ten';commitFeature(HoshiGame.buyPack(state,kind,1,{source:b.dataset.source,slot:Number(b.dataset.slot),people:activePool()}));render();toast(PACK_ART[kind].name+'已放入托盘');break;}
 case 'theme-picker':themePicker();break;
 case 'theme-page':themePage+=Number(b.dataset.step);document.querySelector('#theme-picker-results').innerHTML=themePickerResults();break;
 case 'theme-preview':themePreview(id);break;
 case 'theme-preview-page':themePreview(themePreviewId,themePreviewPage+Number(b.dataset.step));break;
 case 'buy-theme':{const kind=b.dataset.kind;commitFeature(HoshiGame.buyPack(state,kind,1,{source:'pick',people:activePool()}));modal.close();render();toast(PACK_ART[kind].name+'十连已放入托盘');break;}
 case 'trophy-group':trophyGroup=b.dataset.group;trophyPage=1;render();break;
 case 'trophy-page':trophyPage+=Number(b.dataset.step);document.querySelector('#trophy-results').innerHTML=trophyResults();document.querySelector('#trophy-results').scrollIntoView?.({block:'start'});break;
 case 'trophy-expand':if(trophyExpanded.has(id))trophyExpanded.delete(id);else trophyExpanded.add(id);document.querySelector('#trophy-results').innerHTML=trophyResults();document.querySelector(`[data-action="trophy-expand"][data-id="${id}"]`)?.focus({preventScroll:true});break;
 case 'trophy-clear':trophyGroup='all';trophyStatus='all';trophySearch='';trophyPage=1;render();break;
 case 'trophy-dismiss-receipt':trophyReceipt=null;render();break;
 case 'claim-achievement':{const stage=achievementProgress().achievements.find(entry=>entry.id===id)?.stages[Number(b.dataset.stage)];commitFeature(HoshiAchievements.claim(state,id,Number(b.dataset.stage),PEOPLE,THEMES,HoshiGame));trophyClaimFeedback([stage],'已领取 1 份奖励');break;}
 case 'claim-achievement-series':{const entry=achievementProgress().achievements.find(entry=>entry.id===id),stages=entry?.stages.filter(stage=>stage.claimable)||[];if(!stages.length)throw new Error('这个成就奖励已经领取');let next=state;for(const stage of stages)next=HoshiAchievements.claim(next,id,stage.index,PEOPLE,THEMES,HoshiGame);commitFeature(next);trophyClaimFeedback(stages,`已领取 ${stages.length} 份奖励`);break;}
 case 'claim-all-achievements':{const report=achievementProgress(),stages=[];let next=state;for(const entry of report.achievements)for(const stage of entry.stages)if(stage.claimable){next=HoshiAchievements.claim(next,entry.id,stage.index,PEOPLE,THEMES,HoshiGame);stages.push(stage);}if(stages.length){commitFeature(next);trophyClaimFeedback(stages,`已领取全部 ${stages.length} 份奖励`);}break;}
 case 'market-picker':marketPicker();break;
 case 'market-picker-page':marketPickerPage+=Number(b.dataset.step);document.querySelector('#market-picker-results').innerHTML=marketPickerResults();break;
 case 'market-buy-person':{const p=BY_ID.get(id);if(!p?.eligible)break;commitFeature(HoshiGame.buy(state,p));render();document.querySelector('#market-picker-results').innerHTML=marketPickerResults();toast('已获得'+p.name);break;}
 case 'market-bulk':marketBulk();break;
 case 'market-bulk-buy':{const kind=document.querySelector('#bulk-kind').value,count=Number(document.querySelector('#bulk-count').value),offer=bulkOffers.find(item=>item.kind===kind);if(!offer)throw new Error('请重新选择卡包');commitFeature(HoshiGame.buyPack(state,kind,count,{source:offer.source,slot:offer.slot,people:activePool()}));modal.close();render();toast(`${count} 包${PACK_ART[kind].name}已放入托盘`);break;}
 case 'bulk-max':{const kind=document.querySelector('#bulk-kind').value,cost=bulkOffers.find(offer=>offer.kind===kind)?.cost||Infinity;document.querySelector('#bulk-count').value=String(Math.min(999,Math.floor(state.dust/cost),Math.max(0,100000-state.packs.length)));updateBulkTotal();break;}
 case 'reveal':reveal(Number(b.dataset.index));break;
 case 'reveal-grid':reveal(Number(b.dataset.index),{inGrid:true});break;
 case 'result-tier':if(b.dataset.tier==='all'||TIERS.includes(b.dataset.tier)){resultTier=b.dataset.tier;resultLimit=24;render();document.querySelector('.batch-summary')?.scrollIntoView({block:'start'});document.querySelector('[data-action="result-tier"][aria-pressed="true"]')?.focus({preventScroll:true});}break;
 case 'result-more':{const previous=resultLimit;resultLimit+=24;render();document.querySelectorAll('.result-grid>.card')[previous]?.focus({preventScroll:true});break;}
 case 'next':{const i=state.pending.findIndex(c=>!c.revealed);if(i>=0)reveal(i);else returnToStage();break;}
 case 'reveal-all':state.pending.forEach(c=>{if(!c.revealed&&hasEntrance(BY_ID.get(c.id))&&c.entranceSeen!==true)c.entranceSeen=false;c.revealed=true;});commit();focus=-1;render();tone(true);presentEntrance();break;
 case 'grid':focus=-1;render();break;
 case 'detail-attribute':detailAttribute(id,b.dataset.index);break;
 case 'detail':catalogDetail(id);break;
 case 'catalog-detail':catalogDetail(id);break;
 case 'score':withDetails(id,()=>score(id));break;
 case 'choose-art':withDetails(id,()=>chooseArt(id));break;
 case 'select-art':{const p=BY_ID.get(id),source=b.dataset.source;if(!p||!(source==='custom'&&state.portraits[id]||artGallery(p).some(x=>(x.sha256||'default')===source)))break;state.cardArt[id]={source,fit:state.cardArt[id]?.fit||'cover',position:state.cardArt[id]?.position??30};commit();render();chooseArt(id);break;}
 case 'photo':{const p=BY_ID.get(id);if(!p)break;show(`<div class="full-photo">${photo(p)?portraitImage(selectedArt(p),true,esc(p.name)):'暂无已审核肖像'}</div>`,`<h2 class="photo-viewer-title">${esc(p.name)}</h2>`);break;}
 case 'favorite':if(state.counts[id]){state.favorites=state.favorites.includes(id)?state.favorites.filter(v=>v!==id):[...state.favorites,id];commit();render();if(modal.open)detail(id);}break;
 case 'filter':if(!['owned','favorites','all'].includes(b.dataset.filter))break;filter=b.dataset.filter;catalogPage=1;render();break;
 case 'page':catalogPage+=Number(b.dataset.step);document.querySelector('#catalog-results').innerHTML=catalogResults();window.scrollTo({top:0});break;
 case 'about':about();break;
 case 'rules':rules();break;
 case 'rating':rating();break;
 case 'tags':tagsPage();break;
 case 'tag-detail':withDetails(id,()=>tagDetails(id));break;
 case 'tag-filter':if(!catalogTagInventory().some(t=>t.id===b.dataset.tag))break;selectedTags=[b.dataset.tag];query='';tier='all';filter='owned';page='collection';catalogPage=1;modal.close();render();window.scrollTo({top:0});break;
 case 'toggle-tag':if(!catalogTagInventory().some(t=>t.id===b.dataset.tag))break;selectedTags=selectedTags.includes(b.dataset.tag)?selectedTags.filter(t=>t!==b.dataset.tag):[...selectedTags,b.dataset.tag];catalogPage=1;render();break;
 case 'clear-tags':selectedTags=[];catalogPage=1;render();break;
 case 'clear-filters':selectedTags=[];query='';tier='all';catalogPage=1;render();break;
 case 'settings':settings();break;
 case 'export':download(JSON.stringify(state,null,2),'星影图鉴-v2-存档.json');break;
 case 'export-old':case 'export-raw':{const raw=a==='export-old'?localStorage.getItem(OLD_KEY):(recoveryWriteBlocked?localStorage.getItem(KEY):(localStorage.getItem(KEY+'-unmatched-backup')||localStorage.getItem(KEY)));if(raw)download(raw,'星影图鉴-原始存档.json');else toast('未找到保存的记录');break;}
 case 'recycle':{const p=HoshiGame.recyclePlan(state,PEOPLE);show(`<h2>兑换预览</h2><p class="sub">分解 ${p.count} 张重复卡，获得 ${p.value} 星尘。每人保留 1 张，收藏人物不参与。</p><button class="primary" data-action="confirm-recycle" ${p.value?'':'disabled'}>确认兑换 ${p.value} 星尘</button>`);break;}
 case 'confirm-recycle':{const p=HoshiGame.recyclePlan(state,PEOPLE);commit(HoshiGame.recycle(state,PEOPLE));modal.close();render();toast(`获得 ${p.value} 星尘`);break;}
 case 'buy':{const p=BY_ID.get(id);commitFeature(HoshiGame.buy(state,p));render();if(modal.open)detail(id);toast(`已获得${p.name}`);break;}
}}catch(error){toast(error.message);}});
document.addEventListener('input',e=>{if(e.target.id==='eleven-search'){elevenQuery=e.target.value.trim();elevenPage=1;document.querySelector('#eleven-picker-results').innerHTML=elevenPickerResults();}if(e.target.id==='search'){query=e.target.value.trim();catalogPage=1;document.querySelector('#catalog-results').innerHTML=catalogResults();}if(e.target.id==='market-search'){marketSearch=e.target.value.trim();marketPickerPage=1;document.querySelector('#market-picker-results').innerHTML=marketPickerResults();}if(e.target.id==='theme-search'){themeSearch=e.target.value.trim();themePage=1;document.querySelector('#theme-picker-results').innerHTML=themePickerResults();}if(e.target.id==='trophy-search'){trophySearch=e.target.value.trim();trophyPage=1;document.querySelector('#trophy-results').innerHTML=trophyResults();}if(e.target.id==='bulk-count')updateBulkTotal();});
document.addEventListener('change',async e=>{const el=e.target;
 if(el.id==='eleven-tier'){elevenTier=el.value;elevenPage=1;document.querySelector('#eleven-picker-results').innerHTML=elevenPickerResults();}
 if(el.id==='theme-category'){themeCategory=el.value;themePage=1;document.querySelector('#theme-picker-results').innerHTML=themePickerResults();}
 if(el.id==='trophy-status'){trophyStatus=['all','ready','progress','done'].includes(el.value)?el.value:'all';trophyPage=1;document.querySelector('#trophy-results').innerHTML=trophyResults();}
 if(el.id==='market-tier'){marketTier=el.value;marketPickerPage=1;document.querySelector('#market-picker-results').innerHTML=marketPickerResults();}
 if(el.id==='bulk-kind')updateBulkTotal();
 if(el.id==='tier'){tier=el.value;catalogPage=1;document.querySelector('#catalog-results').innerHTML=catalogResults();}
 if(['art-fit','art-position'].includes(el.id)){const id=el.dataset.id,p=BY_ID.get(id);if(!p)return;const current=selectedArt(p),pref=state.cardArt[id]||{source:current?.custom?'custom':current?.sha256||'default',fit:'cover',position:30};if(el.id==='art-fit')pref.fit=el.value==='contain'?'contain':'cover';else pref.position=Math.max(0,Math.min(100,Number(el.value)||0));state.cardArt[id]=pref;commit();render();chooseArt(id);}
 if(el.id==='import'){const file=el.files[0];if(!file)return;try{if(file.size>20000000)throw Error();const raw=JSON.parse(await file.text());if(!raw||raw.version!==2)throw Error();const imported=HoshiGame.normalize(raw,PEOPLE);if(!HoshiGame.valid(imported,PEOPLE))throw Error();show(`<h2>确认导入存档</h2><p class="sub">将以 ${imported.total} 次抽卡、${Object.keys(imported.counts).length} 位收藏的存档替换当前进度。</p>${recoveryWriteBlocked?'<p class="sub">此前未能备份的原始记录也会被替换，建议先导出原始记录。</p><button class="pill" data-action="export-raw">先导出原始记录</button>':''}<button class="pill" data-action="export">先备份当前存档</button><button id="confirm-import" class="primary">确认替换</button>`);document.querySelector('#confirm-import').addEventListener('click',()=>{recoveryWriteBlocked=false;const ready=HoshiGame.grantLevelReward(imported),rewarded=!imported.level50URClaimed&&ready.level50URClaimed,saved=commit(ready);page=state.pending.length?'results':'home';focus=-1;modal.close();render();presentEntrance();toast(saved?(rewarded?'存档已导入，已补发 1 个 UR 典藏包':'存档已导入'):'存档已载入当前页面，尚未保存，请导出备份');},{once:true});}catch{toast('存档格式不正确或不匹配当前卡池，当前进度未改变');}}
 if(el.id==='portrait'){const file=el.files[0],id=el.dataset.id;if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8000000){toast('请选择 8 MB 内的 JPG、PNG 或 WebP');return;}const u=URL.createObjectURL(file);try{const img=new Image();img.src=u;await img.decode();const c=document.createElement('canvas'),scale=Math.min(1,600/Math.max(img.width,img.height));c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);const result=c.toDataURL('image/jpeg',.8);if(result.length>=500000)throw Error();state.portraits[id]=result;state.cardArt[id]={source:'custom',fit:'cover',position:30};commit();render();chooseArt(id);}catch{toast('图片无法保存，请换一张更小的图片');}finally{URL.revokeObjectURL(u);}}
});
let drag=null,suppressClickUntil=0;
document.addEventListener('click',e=>{if((e.target.closest('.pack')||e.target.closest('[data-pack-group]'))&&Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener('pointerdown',e=>{const pack=e.target.closest('.pack');if(page!=='home'||!pack||pack.disabled||busy||drag||e.isPrimary===false||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,pack,moved:false};pack.setPointerCapture(e.pointerId);});
document.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>6)drag.moved=true;const travel=Math.min(170,Math.max(92,drag.pack.offsetWidth*.72)),horizontal=dx>0&&Math.abs(dx)>Math.abs(dy);drag.pack.style.setProperty('--tear',horizontal?Math.max(0,Math.min(1,dx/travel)):0);drag.pack.classList.toggle('tearing',drag.moved&&horizontal);});
document.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;drag=null;if(d.moved)suppressClickUntil=Date.now()+600;const travel=Math.min(170,Math.max(92,d.pack.offsetWidth*.72));d.pack.classList.remove('tearing');d.pack.style.setProperty('--tear',0);if(d.pack.hasPointerCapture?.(e.pointerId))d.pack.releasePointerCapture(e.pointerId);if(dx>=travel&&Math.abs(dy)<Math.min(100,dx*.65))openPack();});
document.addEventListener('pointercancel',e=>{if(drag&&drag.id===e.pointerId){drag.pack.classList.remove('tearing');drag.pack.style.setProperty('--tear',0);suppressClickUntil=Date.now()+600;drag=null;}});
let packGroupDrag=null,packTouch=null,packPressTimer;
function packDropTarget(target){
 const held=target?.closest('.held-area'),ready=target?.closest('.ready-tray');
 return held?{element:held,held:true}:ready?{element:ready,held:false}:null;
}
function validPackDrop(destination){return !!(destination&&packGroupDrag&&!busy&&page==='home'&&destination.held!==packGroupDrag.held&&state.packs.some(p=>p.kind===packGroupDrag.kind&&p.held===packGroupDrag.held));}
function markPackDrop(destination){
 for(const selector of ['.held-area','.ready-tray'])document.querySelector(selector)?.classList.remove('drop-over');
 if(validPackDrop(destination))destination.element.classList.add('drop-over');
}
function finishPackDrag(){
 clearTimeout(packPressTimer);packPressTimer=null;
 packGroupDrag?.tile.classList.remove('group-dragging');packTouch?.tile.classList.remove('group-pressing');
 if(packTouch?.tile.hasPointerCapture?.(packTouch.id))packTouch.tile.releasePointerCapture(packTouch.id);
 const ghost=document.querySelector('#pack-drag-ghost');if(ghost){ghost.hidden=true;ghost.innerHTML='';}
 markPackDrop(null);document.body.classList.remove('pack-group-dragging');
 packGroupDrag=null;packTouch=null;
}
function startPackDrag(tile){
 if(busy||page!=='home'||!Object.hasOwn(PACK_ART,tile.dataset.packGroup))return false;
 const held=tile.dataset.held==='true',kind=tile.dataset.packGroup;
 if(!state.packs.some(p=>p.kind===kind&&p.held===held))return false;
 packGroupDrag={tile,kind,held};tile.classList.add('group-dragging');document.body.classList.add('pack-group-dragging');return true;
}
function moveTouchGhost(x,y){const ghost=document.querySelector('#pack-drag-ghost');if(ghost){ghost.style.setProperty('--drag-x',`${x}px`);ghost.style.setProperty('--drag-y',`${y}px`);}}
function activatePackTouch(){
 if(!packTouch||packTouch.mode!=='pending'||!startPackDrag(packTouch.tile))return;
 packTouch.mode='drag';packTouch.tile.setPointerCapture?.(packTouch.id);packTouch.tile.classList.remove('group-pressing');
 const ghost=document.querySelector('#pack-drag-ghost');if(ghost){ghost.className=`mini-pack pack-kind-${packGroupDrag.kind} pack-drag-ghost`;ghost.dataset.packKind=packGroupDrag.kind;ghost.innerHTML=packTouch.tile.innerHTML;ghost.hidden=false;moveTouchGhost(packTouch.x,packTouch.y);}
}
document.addEventListener('dragstart',e=>{
 const tile=e.target.closest('[data-pack-group]');if(!tile)return;
 if(packTouch||!startPackDrag(tile)){e.preventDefault();return;}
 e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','hoshi-pack:'+packGroupDrag.kind);
});
document.addEventListener('dragover',e=>{const destination=packDropTarget(e.target);markPackDrop(destination);if(validPackDrop(destination)){e.preventDefault();e.dataTransfer.dropEffect='move';}});
document.addEventListener('dragleave',e=>{const zone=packDropTarget(e.target);if(zone&&!zone.element.contains?.(e.relatedTarget))zone.element.classList.remove('drop-over');});
document.addEventListener('drop',e=>{
 const destination=packDropTarget(e.target),valid=validPackDrop(destination)&&e.dataTransfer.getData('text/plain')==='hoshi-pack:'+packGroupDrag?.kind,kind=packGroupDrag?.kind;
 if(packGroupDrag){e.preventDefault();suppressClickUntil=Date.now()+600;}finishPackDrag();
 if(valid)holdKind(kind,destination.held);
});
document.addEventListener('dragend',()=>{if(packGroupDrag)suppressClickUntil=Date.now()+600;finishPackDrag();});
document.addEventListener('pointerdown',e=>{
 const tile=e.target.closest('[data-pack-group]');if(!tile||!['touch','pen'].includes(e.pointerType)||e.isPrimary===false||busy||page!=='home'||packTouch)return;
 packTouch={id:e.pointerId,tile,x:e.clientX,y:e.clientY,lastX:e.clientX,mode:'pending',moved:false,tray:tile.closest('.pack-tray')};
 tile.classList.add('group-pressing');packPressTimer=setTimeout(activatePackTouch,240);
});
document.addEventListener('pointermove',e=>{
 if(!packTouch||e.pointerId!==packTouch.id)return;
 const d=packTouch,dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(Math.hypot(dx,dy)>6)d.moved=true;
 if(d.mode==='pending'&&Math.hypot(dx,dy)>9){clearTimeout(packPressTimer);d.tile.classList.remove('group-pressing');if(Math.abs(dx)>Math.abs(dy)*1.1){d.mode='scroll';d.tile.setPointerCapture?.(d.id);}else activatePackTouch();}
 if(d.mode==='scroll'){if(d.tray)d.tray.scrollLeft-=e.clientX-d.lastX;e.preventDefault();}
 if(d.mode==='drag'){e.preventDefault();moveTouchGhost(e.clientX,e.clientY);markPackDrop(packDropTarget(document.elementFromPoint?.(e.clientX,e.clientY)));}
 d.lastX=e.clientX;
});
document.addEventListener('pointerup',e=>{
 if(!packTouch||e.pointerId!==packTouch.id)return;
 const d=packTouch,destination=packDropTarget(document.elementFromPoint?.(e.clientX,e.clientY)),valid=d.mode==='drag'&&validPackDrop(destination),kind=packGroupDrag?.kind;
 if(d.moved||d.mode==='drag')suppressClickUntil=Date.now()+600;finishPackDrag();
 if(valid)holdKind(kind,destination.held);
});
document.addEventListener('pointercancel',e=>{if(packTouch&&e.pointerId===packTouch.id){suppressClickUntil=Date.now()+600;finishPackDrag();}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')finishPackDrag();});
document.addEventListener('keydown',e=>{if(entrance?.open){if(['ArrowRight','Enter',' '].includes(e.key)&&!e.target.closest('button,a,summary')){e.preventDefault();dismissEntrance();}return;}if(e.target.closest('input,select,textarea,button,a')||modal.open)return;if(busy){if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();finishOpening?.();}return;}if(page!=='results')return;if(e.key==='Escape'){focus=-1;render();}else if(['ArrowRight','Enter',' '].includes(e.key)){e.preventDefault();const i=state.pending.findIndex(c=>!c.revealed);if(i>=0)reveal(i);else returnToStage();}});
let cardSwipe=null;
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;if(page==='results'&&focus>=0&&!busy&&!e.target.closest('button,a,input,summary')&&e.target.closest('.single-result')&&e.isPrimary!==false)cardSwipe={id:e.pointerId,x:e.clientX,y:e.clientY};});
document.addEventListener('pointerup',e=>{if(!cardSwipe||e.pointerId!==cardSwipe.id)return;const swipe=cardSwipe;cardSwipe=null;if(Math.abs(e.clientY-swipe.y)>60||Math.abs(e.clientX-swipe.x)<80)return;if(e.clientX<swipe.x){const i=state.pending.findIndex(c=>!c.revealed);if(i>=0)reveal(i);else returnToStage();}else{for(let i=focus-1;i>=0;i--)if(state.pending[i].revealed){focus=i;render();break;}}});
document.addEventListener('pointercancel',()=>{cardSwipe=null;});
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'){const original=e.target.dataset?.original;if(original){delete e.target.dataset.original;e.target.src=original;return;}e.target.hidden=true;e.target.closest('.art')?.insertAdjacentHTML('beforeend','<span class="photo-missing">肖像加载失败</span>');}},true);
const levelRewardAtStart=HoshiGame.grantLevelReward(state);
if(!state.level50URClaimed&&levelRewardAtStart.level50URClaimed){commit(levelRewardAtStart);startup=[startup,'Lv.50 奖励：已补发 1 个 UR 典藏包'].filter(Boolean).join('；');}
render();presentEntrance();if(startup)toast(startup);


