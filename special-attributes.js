(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.HoshiSpecialAttributes=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const definitions=[
  ['muscats-leader','UR','第X代惠比寿麝香葡萄队长','X 为来源记载的队长任次（跨团体代际延续编号）；需明确职务及任次。'],
  ['muscats-deputy','SSR','第X任惠比寿麝香葡萄副队长','X 为正式副队长（副キャップ）任次，不沿用队长编号，不将非正式副领队混入。'],
  ['muscats-member','SR','第X代惠比寿麝香葡萄成员','X 为团体代际，不是入团期数；同一代际仅展示已证实的最高职务。'],
  ['career-top20','UR','从业时长 TOP20','明确起止区间、休止处理、统计日期和排名样本；需核验排名 ≤20。'],
  ['releases-1000','UR','发片量 1000+','已核验去重原创发行数量 ≥1000；不使用百科条目数。'],
  ['releases-500','SSR','发片量 500+','已核验去重原创发行数量 500–999。'],
  ['fanza-best','UR','FANZA 最佳女优','经核验的 FANZA／前身 DMM 同系个人最高女优奖；展示原赛事名称和年份，不将优秀女优或次席等同最高奖。'],
  ['fanza-new','SSR','FANZA 最佳新人','经核验的 FANZA／DMM 最优秀新人奖；优秀新人归入其他奖项，不因后来获得最佳女优而隐藏新人荣誉。'],
  ['fanza-other','SR','FANZA 其他奖项','明确属于 FANZA／DMM 同系大奖的其他个人获奖，不混入作品奖或厂牌奖；不同年份奖项合并展示。'],
  ['fanza-nominee','R','FANZA 提名','正式个人奖提名记录，不包含退选或候补；同届获奖覆盖该届提名，其他年份的提名仍保留。'],
  ['sales-1','UR','年度销量 TOP1','明确年份、平台和女优年度销量榜，排名第 1。'],
  ['sales-3','SSR','年度销量 TOP3','同口径榜单排名 2–3。'],
  ['sales-10','SR','年度销量 TOP10','同口径榜单排名 4–10。'],
  ['halfyear-sales-1','UR','时间段-TOP1','FANZA 通贩女优半年销量榜第 1 名；以具体年份、上／下半年分别授予。'],
  ['halfyear-sales-10','SSR','时间段-TOP10','同一期 FANZA 通贩女优半年销量榜第 2–10 名。'],
  ['halfyear-sales-50','SR','时间段-TOP50','同一期 FANZA 通贩女优半年销量榜第 11–50 名。'],
  ['halfyear-sales-100','R','时间段-TOP100','同一期 FANZA 通贩女优半年销量榜第 51–100 名；每期只保留最高档，不视为年度销量。'],
  ['halfyear-career-longrun','SSR','三年长红','FANZA 通贩女优半年榜至少 3 个不同年份进入 TOP50；同年上下半年只计一年，存在名次冲突的期次不计。'],
  ['halfyear-career-three-years','SR','三年上榜','同口径半年榜至少 3 个不同年份进入 TOP100；三年长红覆盖此项，具体半年度荣誉仍保留。'],
  ['javdb-top20','UR','javdb TOP20','按用户指定的 TOP20 人物名单授予；如使用核验排名，名次为 1–20。用户指定与来源核验分别标明。'],
  ['javdb-top50','SSR','javdb TOP50','按用户指定的 TOP50 人物名单授予；如使用核验排名，名次为 21–50。同系列只保留一个最高档。'],
  ['javdb-top100','SR','javdb TOP100','按用户指定的 TOP100 人物名单授予；如使用核验排名，名次为 51–100。不编造具体名次。'],
  ['javdb-top250','R','javdb TOP250','核验排名为 101–250，或用户明确指定此档。榜单限 JavDB TOP250，不混入年度榜或 FC2 榜。'],
  ['vote-20','UR','票选人气作品 TOP20','来源明确的公开投票名次 ≤20；评分均值不等同票选名次。'],
  ['vote-50','SSR','票选人气作品 TOP50','同榜单名次 21–50。'],
  ['vote-100','SR','票选人气作品 TOP100','同榜单名次 51–100。'],
  ['bust-large','R','巨乳','公开档案明确记录 F 或以上罩杯；不从胸围、照片推断。'],
  ['bust-small','N','贫乳','公开档案明确记录 A–B 罩杯；不从胸围、照片推断。'],
  ['mature-debut','N','熟女','入行时已满 30 岁；只知道年份且跨越年龄界线时不授予。'],
  ['mixed-heritage','R','混血','仅使用本人公开说明或可靠人物传记，不从照片、姓名推断。'],
  ['foreign-national','R','外国人','以日本为参照，公开核验的非日本国籍；出生地不作为国籍依据。'],
  ['tall','N','长身','来源档案身高 ≥170 cm。'],
  ['petite','N','小个子','成年人物来源档案身高 <150 cm。'],
  ['ancient-legend','SSR','上古大神','武藤兰（朝河兰）、饭岛爱、高树玛利亚的 SSR 专属游戏称号，由用户指定。'],
  ['ancient-legend-ssr','SSR','上古大神','松岛枫、小林瞳、樱树瑠依的 SSR 专属游戏称号，由用户指定。'],
  ['oricon-single-top10','SSR','Oricon单曲TOP10','正式发行的个人单曲进入 Oricon 周榜前十；须记录曲名、发行日期与最高名次。'],
  ['career-15-years','SR','长青生涯·15年','来源明确记录至少十五年的职业生涯，须提供起止月份及生涯年数；不从首次发行年份推算至今，也不等同连续无休从业。'],
  ['broadcast-special-honor','SR','放送大奖特别荣誉','放送大奖个人特别奖白名单：频道功劳赏、最多出演女优赏；不含作品奖，不等同 FANZA 奖。'],
  ['public-advocacy','SR','公益倡导者','正式公益机构记载本人参与具名公益项目及公众倡导活动；不由一般采访或社交发文推断。'],
  ['special-selection-r','R','特别收录','用户指定升为 R 的收藏卡属性；不表示现实奖项或榜单排名。'],
  ['quarrel-king','SSR','吵架王','宫下玲奈专属游戏称号，由用户指定，不作为真实性格评价。'],
  ['water-sprite','SSR','水娃','坂道美琉专属游戏称号，由用户指定。'],
  ['special-collection','SSR','特别典藏','用户指定升为 SSR 的典藏卡属性；不表示现实奖项或榜单排名。'],
  ['special-selection','SR','特别收录','用户指定升为 SR 的精选卡属性；不表示现实奖项或榜单排名。'],
  ['longest-river','UR','最长的河','波多野结衣、风间由美专属游戏称号，由用户指定，不表示经核验的从业时长排名。'],
  ['writer','UR','顶级作家','饭岛爱专属游戏称号，由用户指定，不表示客观文学排名。'],
  ['literary-way','UR','文以载道','纱仓真菜专属游戏称号，由用户指定。'],
  ['mixed-beauty','UR','混血神颜','Rio专属游戏称号，由用户指定。'],
  ['upstairs-song','SSR','二楼的歌声','河北彩伽专属游戏称号，由用户指定。'],
  ['tofu-beauty','UR','豆腐西施','桃谷绘里香专属游戏称号，由用户指定。'],
  ['world-hatano','UR','世界的波多野','波多野结衣专属游戏称号，由用户指定。'],
  ['yyut-backing-vocal','UR','YYUT最佳伴唱','上原亚衣专属游戏称号，由用户指定。'],
  ['tears-and-fuss','UR','一哭二闹','三上悠亚专属游戏称号，由用户指定。'],
  ['beautiful-legs','UR','顶级美腿','桥本有菜专属游戏称号，由用户指定。'],
  ['haohao-mom','UR','浩浩妈','神木丽专属游戏称号，由用户指定。'],
  ['kanna-god','UR','环神','濑户环奈专属游戏称号，由用户指定。'],
  ['kaede-yyds','UR','枫哥yyds','枫可怜专属游戏称号，由用户指定。'],
  ['silly-remu','SSR','傻梦','凉森玲梦专属游戏称号，由用户指定。'],
  ['baka-asami','SSR','八嘎美','小川阿佐美专属游戏属性，由用户指定。'],
  ['hikari-sis','SSR','光妹','青空光专属游戏属性，由用户指定。'],
  ['national-wife','UR','国民人妻','西野翔专属游戏属性，由用户指定。'],
  ['miracle-j-cup','UR','奇迹J罩杯','JULIA专属游戏属性，由用户指定。'],
  ['mio-pang','SSR','澪胖','石川澪专属游戏属性，由用户指定。'],
  ['rising-workhorse','SSR','新晋劳模','彩月七绪专属游戏属性，由用户指定。'],
  ['marina-mom','SSR','白妈','白石茉莉奈专属游戏属性，由用户指定。'],
  ['dmm-topic','SSR','DMM话题奖','户田真琴专属游戏属性，由用户指定。'],
  ['divine-legs','SSR','神级美腿','星宫一花专属游戏属性，由用户指定。'],
  ['three-ki','SSR','三希','希志爱野、希岛爱里、希美真由的组合游戏属性，由用户指定。'],
  ['socialite-kirara','UR','名媛花姐','明日花绮罗专属游戏称号，由用户指定。'],
  ['han-writer-pick','UR','韩姓作家实名推荐','松岛枫专属游戏称号，由用户指定。'],
  ['knowing-muto-ran','UR','生平不识武藤兰','朝河兰专属游戏称号，由用户指定。'],
  ['big-peach','SSR','大桃','樱空桃专属游戏称号，由用户指定。'],
  ['little-tiger','SSR','小虎','小宵虎南专属游戏称号，由用户指定。'],
  ['little-chef','SSR','小厨娘','川越铃子专属游戏称号，由用户指定。'],
  ['strongest-android','SSR','最强人造人','深田咏美专属游戏称号，由用户指定。'],
  ['ancient-superstar','UR','上古超级巨星','高树玛利亚专属游戏称号，由用户指定。'],
  ['platonic-sex','UR','《柏拉图式性爱》','饭岛爱专属游戏称号，由用户指定。'],
  ['youtube','SSR','超一流 YouTuber','本人官方主频道订阅数 ≥100 万，须有日期；历史里程碑记录明确下限，不表述为实时订阅数。'],
  ['director','SSR','导演','有来源明确记载的导演署名或职业经历。'],
  ['coser','SR','coser','按用户明确指定授予的角色扮演活动称号；不从照片、作品标题或一般爱好自动推断职业身份。'],
  ['intense-goddess','SR','重口女神','用户指定的游戏收藏称号，仅用于卡牌分类，不推断本人的私生活或真实性格。'],
  ['intense','SR','重口','用户指定的游戏收藏标签，仅用于卡牌分类。'],
  ['dark-bingbing','SR','暗黑冰冰','栗山莉緒专属游戏称号，由用户指定。'],
  ['classic-supporting-actress','SR','经典女配','持田茜专属游戏称号，由用户指定。'],
  ['sasaki-mom','SSR','佐妈','佐佐木明希专属游戏称号，由用户指定。'],
  ['variety-host','SSR','综艺主持','加美杏奈专属游戏属性，由用户指定。'],
  ['former-idol','SSR','前一流偶像团成员','游戏团体白名单首批为 AKB48、SKE48；需要已核验在籍记录，研究生在详情明确标注。普通偶像经历不授予。'],
  ['crossover-actor','SR','跨界演员','有来源确认的正式电影主要演员署名或具名电视剧常设角色；普通客串不授予。'],
  ['screen-actor','SR','荧屏演员','有来源确认的具名电视剧常设角色；覆盖同系列荧屏出演。'],
  ['screen-appearance','R','荧屏出演','有来源确认的具名电视剧角色；节目嘉宾、普通出镜不作为演员经历。'],
  ['album-singer','SR','专辑歌手','有来源确认的歌手专辑及专辑名称；单曲、出演音乐录像不等同专辑。'],
  ['screen-adaptation','SR','作品影视化','本人著作有来源明确的电影或电视剧改编，记录原著及改编作品名。'],
  ['literary-award-nominee','SR','文学奖入围','明确的文学奖正式入围及对应著作，不由出版或一般推荐推断。'],
  ['broadcast-award-actress','SR','放送大奖女优赏','有来源明确记载的放送大奖女优赏获奖；提名不算获奖。'],
  ['prolific-author','SR','多产作家','至少 5 本有来源的独立非写真独著；同作品再版、不同 ISBN 不重复计数。'],
  ['published-author','R','出版作者','至少 1 本有来源的非写真出版著作；不能从人物访谈或照片集推断作者经历。'],
  ['international-cultural-jury','SSR','国际文化评审','有来源确认至少 2 个不同年份的国际文化评审经历；同届及同年重复记录只计一次。'],
  ['publisher-sales','UR','千万销量','出版社明确报道历史售出份数至少一千万；作为来源记载，不等同经独立审计的销量或发片数量。'],
  ['social-1000000','SSR','百万关注','本人单一官方账号关注数达到 100 万；来源、日期及历史下限明确，不累加账号。'],
  ['social-500000','SR','五十万关注','本人单一官方账号关注数达到 50 万；同系列只显示最高档。'],
  ['social-100000','R','十万关注','本人单一官方账号关注数达到 10 万；缺来源、日期或账号归属时不授予。'],
  ['releases-150','SR','发片量 150+','去重作品清单估算达到 150，或已核验原创发行数量 150–499；清单估算仅用于 SR/R，不当作完整原创总量。'],
  ['releases-50','R','发片量 50+','去重作品清单估算达到 50，或已核验原创发行数量 50–149；同系列仅显示最高档，缺资料不按零发片量处理。']
 ].map(([id,rarity,label,rule])=>({id,rarity,label,rule}));
 const ranks={UR:5,SSR:4,SR:3,R:2,N:1};
 const url=x=>typeof x==='string'&&/^https?:\/\/[^\s<>"']+$/.test(x);
 const valid=x=>x&&x.status==='verified'&&url(x.sourceUrl);
 const snapshotDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&x>='1900-01-01'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const text=x=>typeof x==='string'&&!!x.trim();
 const designationBadges=new Set(['ancient-legend','ancient-legend-ssr','quarrel-king','water-sprite','special-collection','special-selection','special-selection-r','intense-goddess','mixed-beauty','upstairs-song','tofu-beauty','world-hatano','yyut-backing-vocal','tears-and-fuss','beautiful-legs','haohao-mom','kanna-god','kaede-yyds','silly-remu','baka-asami','hikari-sis','national-wife','miracle-j-cup','mio-pang','rising-workhorse','marina-mom','dmm-topic','divine-legs','three-ki','socialite-kirara','han-writer-pick','platonic-sex','knowing-muto-ran','ancient-superstar','strongest-android','big-peach','little-tiger','little-chef']);
 designationBadges.add('intense');
 designationBadges.add('dark-bingbing');
 designationBadges.add('classic-supporting-actress');
 designationBadges.add('sasaki-mom');
 designationBadges.add('variety-host');
 const userCardDesignation=(x,personId)=>text(personId)&&x?.personId===personId&&x.type==='user-card-designation'&&x.scope==='performer-badge'&&x.status==='user-designated'&&x.source==='user-request'&&snapshotDate(x.assignedAt)&&designationBadges.has(x.badgeId);
 const boundFact=(x,personId)=>text(personId)&&x?.personId===personId&&snapshotDate(x.asOf)&&url(x.sourceUrl);
 function reviewedPromotion(x,personId){
  if(!boundFact(x,personId)||x.type!=='reviewed-card-promotion'||x.status!=='source-recorded'||x.scope!=='performer-achievement'||!text(x.detail))return false;
  switch(x.badgeId){
   case 'social-1000000':return ['X','Weibo'].includes(x.platform)&&x.singleAccount===true&&text(x.accountSubject)&&x.historical===true&&Number.isSafeInteger(x.lowerBound)&&x.lowerBound>=1000000;
   case 'oricon-single-top10':return x.chart==='Oricon weekly singles'&&text(x.workTitle)&&x.soloArtist===true&&snapshotDate(x.releaseDate)&&Number.isInteger(x.rank)&&x.rank>=1&&x.rank<=10;
   case 'career-15-years':return /^\d{4}-\d{2}$/.test(x.startMonth||'')&&/^\d{4}-\d{2}$/.test(x.endMonth||'')&&snapshotDate(x.startMonth+'-01')&&snapshotDate(x.endMonth+'-01')&&x.endMonth<=x.asOf.slice(0,7)&&Number.isInteger(x.documentedYears)&&x.documentedYears>=15&&((Number(x.endMonth.slice(0,4))-Number(x.startMonth.slice(0,4)))*12+Number(x.endMonth.slice(5))-Number(x.startMonth.slice(5)))>=x.documentedYears*12;
   case 'broadcast-special-honor':return x.organizer==='スカパー！アダルト放送大賞'&&x.result==='winner'&&Number.isInteger(x.year)&&x.year<=Number(x.asOf.slice(0,4))&&['チャンネル功労賞','最多出演女優賞'].includes(x.awardName);
   case 'public-advocacy':return x.evidenceType==='organizer-report'&&text(x.organizer)&&text(x.project)&&text(x.event)&&x.participantRole==='public-advocate';
   default:return false;
  }
 }
 const titleKey=x=>String(x).normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
 const recordedDate=x=>x.datePrecision==='month'?x.asOf.slice(0,7):x.datePrecision==='year'?x.asOf.slice(0,4):x.asOf;
 const bookRecord=x=>x&&text(x.id)&&text(x.title)&&!!titleKey(x.title)&&url(x.sourceUrl)&&typeof x.isPhotobook==='boolean';
 function promotionFact(x,personId){
  if(!boundFact(x,personId)||(x.datePrecision!=null&&!['day','month','year'].includes(x.datePrecision)))return false;
  if(['social-followers','youtube-subscribers'].includes(x.type)){
   if(!valid(x))return false;
   const youtube=x.type==='youtube-subscribers';
   if(youtube?x.officialChannel!==true||!text(x.channelId):x.officialAccount!==true||x.singleAccount!==true||!text(x.platform)||!text(x.accountId))return false;
   return Number.isSafeInteger(x.lowerBound)&&x.lowerBound>=0&&x.historical===true&&x.value==null||Number.isSafeInteger(x.value)&&x.value>=0&&x.lowerBound==null&&x.historical!==true;
  }
  if(x.type!=='career-achievement'||!(valid(x)||x.achievement==='publisher-sales'&&x.status==='source-recorded'&&x.verificationStatus==='publisher-reported'))return false;
  const title=x.workTitle||x.title;
  switch(x.achievement){
   case 'crossover-actor':return text(title)&&['main-film-cast','named-recurring-tv-role'].includes(x.qualifyingCredit);
   case 'screen-actor':return text(title)&&x.qualifyingCredit==='named-recurring-tv-role';
   case 'screen-appearance':return text(title)&&['named-tv-role','named-recurring-tv-role'].includes(x.qualifyingCredit);
   case 'album-singer':return text(x.albumTitle||x.title)&&(x.releaseType==null||x.releaseType==='album');
   case 'screen-adaptation':return text(x.workTitle)&&text(x.adaptationTitle)&&['film','television'].includes(x.adaptationType);
   case 'literary-award-nominee':return text(x.awardName)&&text(x.workTitle)&&x.result==='nominee';
   case 'broadcast-award-actress':return text(x.awardName)&&x.result==='winner';
   case 'published-author':return Array.isArray(x.works)&&x.works.length>0&&x.works.every(bookRecord);
   case 'international-cultural-jury':return text(x.awardName)&&Array.isArray(x.editions)&&x.editions.length>0&&x.editions.every(e=>e&&text(e.id)&&Number.isInteger(e.year)&&e.year>=1900&&e.year<=Number(x.asOf.slice(0,4)));
   case 'publisher-sales':return x.publisherReported===true&&text(x.publisherName)&&x.unit==='copies'&&Number.isSafeInteger(x.value)&&x.value>=0&&(x.lowerBound==null||typeof x.lowerBound==='boolean');
   default:return false;
  }
 }
 function releaseListFact(x,personId){
  if(!x||!personId||x.personId!==personId||x.type!=='listed-release-milestone'||x.status!=='source-recorded'||x.metric!=='deduplicated-listed-releases'||x.methodVersion!=='av-list-dedupe-v1'||!Number.isSafeInteger(x.value)||x.value<0||!Number.isSafeInteger(x.rawCount)||x.rawCount<x.value||!Number.isSafeInteger(x.revisionId)||x.revisionId<=0||!snapshotDate(x.asOf)||!text(x.dedupeMethod)||!text(x.scope)||!text(x.cacheFile)||!/^[a-f0-9]{64}$/.test(x.cacheSha256)||!url(x.sourceUrl))return false;
  const source=/^https:\/\/ja\.wikipedia\.org\/w\/index\.php\?([^#]+)(?:#.*)?$/.exec(x.sourceUrl);
  const revisions=source?source[1].split('&').filter(part=>part.startsWith('oldid=')):[];
  return revisions.length===1&&revisions[0]==='oldid='+x.revisionId;
 }
 function followerRecords(facts,personId,type){
  const candidates=[];
  for(const x of facts){
   if(x?.type!==type||!promotionFact(x,personId))continue;
   const youtube=type==='youtube-subscribers',platform=youtube?'YouTube':x.platform,account=youtube?x.channelId:x.accountId;
   if(!text(platform)||!text(account)||(youtube?x.officialChannel!==true:x.officialAccount!==true||x.singleAccount!==true))continue;
   const lower=Number.isSafeInteger(x.lowerBound)&&x.lowerBound>=0&&x.historical===true&&x.value==null;
   const exact=Number.isSafeInteger(x.value)&&x.value>=0&&x.lowerBound==null&&x.historical!==true;
   if(!lower&&!exact)continue;
   candidates.push({fact:x,platform:platform.trim(),account:account.trim(),asOf:x.asOf,quantity:lower?x.lowerBound:x.value,lower});
  }
  const records=[];
  for(const key of new Set(candidates.map(x=>JSON.stringify([x.platform.toLowerCase(),x.account,x.asOf])))){
   const same=candidates.filter(x=>JSON.stringify([x.platform.toLowerCase(),x.account,x.asOf])===key),exact=same.filter(x=>!x.lower),lower=same.filter(x=>x.lower);
   // Lower-bound reports can corroborate a dated exact count, but cannot exceed it.
   if(new Set(exact.map(x=>x.quantity)).size>1||exact.length&&lower.some(x=>x.quantity>exact[0].quantity))continue;
   const chosen=exact[0]||lower.slice().sort((a,b)=>b.quantity-a.quantity)[0];
   records.push({...chosen,sourceUrls:[...new Set(same.map(x=>x.fact.sourceUrl))]});
  }
  return records.sort((a,b)=>b.quantity-a.quantity||b.asOf.localeCompare(a.asOf)||a.account.localeCompare(b.account));
 }
 function dateBounds(x){
  if(!x?.value||!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(x.value))return null;
  const [y,m,d]=x.value.split('-').map(Number);
  return [Date.UTC(y,(m||1)-1,d||1),d?Date.UTC(y,m-1,d):m?Date.UTC(y,m,0):Date.UTC(y,11,31)];
 }
 function cardOverride(profile,personId){
  const value=profile?.cardOverride;
  return value&&typeof personId==='string'&&value.personId===personId&&value.source==='user-request'&&value.status==='user-designated'&&snapshotDate(value.assignedAt)&&Object.hasOwn(ranks,value.rarity)&&typeof value.hideAttributes==='boolean'?value:null;
 }
 function build(p){
  if(cardOverride(p.profile,p.id)?.hideAttributes)return [];
  const out=[],b=p.biography||{},f=p.publicFacts||{},tags=p.tags||[];
  const add=(id,detail,links=[],status='来源记载')=>{const spec=definitions.find(x=>x.id===id);if(spec&&!out.some(x=>x.id===id))out.push({...spec,detail,sourceUrls:[...new Set(links.filter(url))],status});};
  const tag=id=>tags.find(t=>t.id===id&&t.evidence?.length&&t.sourceUrls?.some(url));
  for(const fact of p.profile?.specialFacts||[])if(userCardDesignation(fact,p.id))add(fact.badgeId,'按用户指定授予的游戏属性 · '+fact.assignedAt,[],'用户指定');
  for(const fact of p.profile?.specialFacts||[])if(reviewedPromotion(fact,p.id))add(fact.badgeId,fact.detail,[fact.sourceUrl],'来源记载');
  const coserDesignations=(p.profile?.specialFacts||[]).filter(x=>x&&x.type==='coser-user-designation'&&x.scope==='performer-badge'&&x.status==='user-designated'&&x.source==='user-request'&&typeof x.personId==='string'&&x.personId.length>0&&x.personId===p.id&&snapshotDate(x.assignedAt));
  if(coserDesignations.length)add('coser','按用户指定授予 coser 属性；角色扮演活动称号，不代表职业资格或行业排名。',[],'用户指定');
  const halfyearSales=(p.profile?.specialFacts||[]).filter(x=>x&&x.type==='halfyear-sales-rank'&&(x.personId==null||x.personId===p.id)&&x.scope==='actress-halfyear-mailorder-sales'&&x.platform==='FANZA'&&x.channel==='mailorder'&&x.periodType==='half-year'&&Number.isInteger(x.year)&&x.year>=1900&&x.year<=9999&&['H1','H2'].includes(x.half)&&Number.isSafeInteger(x.rank)&&x.rank>=1&&(valid(x)||x.status==='source-recorded'&&url(x.sourceUrl)&&x.verificationStatus==='third-party-database-record'&&x.sourceRowId!=null&&x.sourceRowId!==''&&/^\d{8}$/.test(x.databaseUpdatedAt)&&snapshotDate(x.databaseUpdatedAt.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3'))));
  const acceptedSales=[];
  for(const periodKey of [...new Set(halfyearSales.map(x=>x.year+'-'+x.half))]){
   const facts=halfyearSales.filter(x=>x.year+'-'+x.half===periodKey);
   // Conflicting ranks require review instead of choosing the most flattering one.
   if(new Set(facts.map(x=>x.rank)).size!==1||facts[0].rank>100)continue;
   const x=facts[0],top=x.rank===1?1:x.rank<=10?10:x.rank<=50?50:100;
   const spec=definitions.find(t=>t.id==='halfyear-sales-'+top),period=x.year+(x.half==='H1'?'上半年':'下半年');
   const verified=facts.some(valid),snapshots=[...new Set(facts.map(t=>t.databaseUpdatedAt).filter(Boolean))];
   out.push({...spec,definitionId:spec.id,id:'halfyear-sales-'+periodKey+'-top'+top,label:period+'-TOP'+top,year:x.year,half:x.half,rank:x.rank,periodKey,detail:period+' · FANZA 通贩女优销量榜 · 实际第 '+x.rank+' 名。'+(verified?'':'第三方榜单收录，尚未逐条核验 FANZA 原榜。')+(snapshots.length?'数据库快照 '+snapshots.join('、')+'。':''),sourceUrls:[...new Set(facts.map(t=>t.sourceUrl))],status:verified?'已核验':'榜单来源记载'});
   acceptedSales.push({year:x.year,rank:x.rank,verified,sourceUrls:facts.map(t=>t.sourceUrl)});
  }
  for(const [top,id] of [[50,'halfyear-career-longrun'],[100,'halfyear-career-three-years']]){
   const entries=acceptedSales.filter(x=>x.rank<=top),years=[...new Set(entries.map(x=>x.year))].sort((a,b)=>a-b);
   if(years.length<3)continue;
   const verified=entries.every(x=>x.verified);
   add(id,years.join('、')+' · '+years.length+' 个不同年份进入 FANZA 通贩女优半年榜 TOP'+top+'。同年上下半年合计一年；有名次冲突的期次不计。'+(verified?'':'包含第三方榜单收录，尚未逐条核验 FANZA 原榜。'),entries.flatMap(x=>x.sourceUrls),verified?'已核验':'榜单来源记载');
   break;
  }
  // These are performer-only summaries; film titles, IDs and media are not needed.
  const userJavdb=(p.profile?.specialFacts||[]).filter(x=>x&&x.type==='javdb-user-tier'&&x.scope==='performer-badge'&&x.status==='user-designated'&&x.source==='user-request'&&typeof x.personId==='string'&&x.personId.length>0&&x.personId===p.id&&[20,50,100,250].includes(x.top)&&snapshotDate(x.assignedAt));
  const javdb=(p.profile?.specialFacts||[]).filter(x=>valid(x)&&x.type==='javdb-performer-ranking'&&x.scope==='best-ranked-participation'&&x.platform==='JavDB'&&x.listName==='JavDB TOP250'&&Number.isInteger(x.rank)&&x.rank>=1&&x.rank<=250&&snapshotDate(x.asOf));
  if(userJavdb.length){
   const assignedAt=userJavdb.map(x=>x.assignedAt).sort().at(-1),top=Math.min(...userJavdb.filter(x=>x.assignedAt===assignedAt).map(x=>x.top));
   const spec=definitions.find(x=>x.id==='javdb-top'+top);
   out.push({...spec,top,assignedAt,detail:'按用户提供的人物名单授予 '+spec.label+'；名单未独立核验，未记录具体名次。',sourceUrls:[],status:'用户指定'});
  }else if(javdb.length){
   const latest=javdb.map(x=>x.asOf).sort().at(-1),facts=javdb.filter(x=>x.asOf===latest);
   // A summary already contains the best rank: disagreement requires review.
   if(new Set(facts.map(x=>x.rank)).size===1){
    const rank=facts[0].rank,top=rank<=20?20:rank<=50?50:rank<=100?100:250;
    const spec=definitions.find(x=>x.id==='javdb-top'+top);
    out.push({...spec,rank,asOf:latest,detail:'JavDB TOP250 · 最好名次第 '+rank+' 名 · 快照 '+latest,sourceUrls:[...new Set(facts.map(x=>x.sourceUrl))],status:'已核验'});
   }
  }
  const memberships=(p.profile?.specialFacts||[]).filter(x=>valid(x)&&x.type==='muscats-role'&&x.group==='Ebisu Muscats'&&Number.isInteger(x.generation)&&x.generation>0&&['leader','deputy','member'].includes(x.role));
  for(const generation of [...new Set(memberships.map(x=>x.generation))].sort((a,b)=>a-b)){
   const candidates=memberships.filter(x=>x.generation===generation&&(x.role==='member'||Number.isInteger(x.ordinal)&&x.ordinal>0));
   const role=['leader','deputy','member'].find(role=>candidates.some(x=>x.role===role));
   if(!role)continue;
   const entries=candidates.filter(x=>x.role===role),numbers=[...new Set(entries.map(x=>role==='member'?generation:x.ordinal))].sort((a,b)=>a-b);
   for(const n of numbers){
    const facts=entries.filter(x=>(role==='member'?generation:x.ordinal)===n),spec=definitions.find(x=>x.id==='muscats-'+role);
    out.push({...spec,definitionId:spec.id,id:spec.id+'-'+generation+'-'+n,label:spec.label.replace('X',String(n)),detail:'团体第 '+generation+' 代 · '+(role==='member'?'成员经历':'第 '+n+' 任'+(role==='leader'?'队长':'副队长'))+'。'+[...new Set(facts.map(x=>x.claim).filter(Boolean))].join('；'),sourceUrls:[...new Set(facts.map(x=>x.sourceUrl))],status:'已核验'});
   }
  }
  const h=f.height;
  if(h?.unit==='cm'&&url(h.sourceUrl)&&Number.isFinite(h.value)&&h.value>=120&&h.value<=220){
   if(h.value>=170)add('tall',h.value+' cm',[h.sourceUrl]);
   if(h.value<150)add('petite',h.value+' cm',[h.sourceUrl]);
  }
  const birth=dateBounds(b.birth),start=dateBounds(b.careerStart);
  if(birth&&start&&url(b.birth.sourceUrl)&&url(b.careerStart.sourceUrl)){
   const latestBirth=new Date(birth[1]);latestBirth.setUTCFullYear(latestBirth.getUTCFullYear()+30);
   if(start[0]>=latestBirth.getTime())add('mature-debut','出生 '+b.birth.value+' · 入行 '+b.careerStart.value,[b.birth.sourceUrl,b.careerStart.sourceUrl]);
  }
  const count=b.originalReleaseCount;
  const verifiedCount=valid(count)&&text(count.dedupeMethod)&&snapshotDate(count.asOf)&&Number.isSafeInteger(count.value)&&count.value>=0;
  if(verifiedCount){
   if(count.value>=50)add(count.value>=1000?'releases-1000':count.value>=500?'releases-500':count.value>=150?'releases-150':'releases-50',(count.complete?'':'至少 ')+count.value+' 部 · 去重原创 · '+count.asOf,[count.sourceUrl],'已核验');
  }else{
   const estimates=(p.profile?.specialFacts||[]).filter(x=>releaseListFact(x,p.id));
   const latest=estimates.map(x=>x.asOf).sort().at(-1),entries=estimates.filter(x=>x.asOf===latest);
   // A list estimate never creates SSR/UR or overrules a verified original count.
   if(entries.length&&new Set(entries.map(x=>x.value)).size===1){
    const x=entries[0];
    if(x.value>=50)add(x.value>=150?'releases-150':'releases-50','作品清单去重估算 '+x.value+' 条 · '+x.asOf+'。排除可识别的合集、重发及重复版本；不是经逐部核验的原创发片总量，清单可能不完整。',entries.map(x=>x.sourceUrl),'清单估算');
   }
  }
  const awardEvidence=[];
  for(const [tagId,id] of [['award-fanza-best-actress','fanza-best'],['award-dmm-best-actress','fanza-best'],['award-dmm-newcomer','fanza-new'],['award-fanza-newcomer','fanza-new']]){
   const t=tag(tagId);if(t?.status!=='verified')continue;
   const years=(t.years||[]).filter(Number.isInteger);
   for(const year of years.length?years:[null])awardEvidence.push({id,year,detail:t.label+(year?' · '+year:''),sourceUrls:t.sourceUrls,legacy:true});
  }
  const awardIds={best:'fanza-best',newcomer:'fanza-new',other:'fanza-other',nominee:'fanza-nominee'};
  for(const x of p.profile?.specialFacts||[]){
   if(!valid(x)||x.type!=='fanza-award'||!['FANZA','DMM'].includes(x.organizer)||!Number.isInteger(x.year)||x.year<1900||x.year>9999||!Object.hasOwn(awardIds,x.result)||typeof x.awardName!=='string'||!x.awardName.trim()||(x.scope!=null&&x.scope!=='personal-award')||(x.entityType!=null&&x.entityType!=='person'))continue;
   awardEvidence.push({id:awardIds[x.result],year:x.year,detail:x.year+' · '+(x.eventName||x.organizer)+' · '+x.awardName+(x.result==='nominee'?'（提名）':''),sourceUrls:[x.sourceUrl],legacy:false});
  }
  const awardYears=new Set(awardEvidence.filter(x=>x.id!=='fanza-nominee'&&Number.isInteger(x.year)).map(x=>x.year));
  for(const id of Object.values(awardIds)){
   const entries=awardEvidence.filter(x=>x.id===id&&!(id==='fanza-nominee'&&awardYears.has(x.year))&&!(x.legacy&&awardEvidence.some(y=>!y.legacy&&y.id===x.id&&y.year===x.year))).sort((a,b)=>(b.year||0)-(a.year||0)||a.detail.localeCompare(b.detail));
   if(entries.length)add(id,[...new Set(entries.map(x=>x.detail))].join('；'),entries.flatMap(x=>x.sourceUrls),'已核验');
  }
  const director=tag('director-credit');if(director&&!(p.id==='Q27918212'&&out.some(a=>a.id==='dmm-topic')))add('director',director.evidence.map(x=>x.text).join('；'),director.sourceUrls);
  const eliteIdol=(p.profile?.specialFacts||[]).filter(x=>valid(x)&&x.type==='elite-idol-membership'&&['AKB48','SKE48'].includes(x.group)&&['member','trainee'].includes(x.membership)&&x.former===true&&x.claim);
  if(eliteIdol.length)add('former-idol',eliteIdol.map(x=>x.group+' · '+(x.membership==='trainee'?'前研究生':'前成员')+' · '+x.claim).join('；'),eliteIdol.map(x=>x.sourceUrl),'已核验');
  const legends={Q3109970:'武藤兰（朝河兰）',Q1204617:'饭岛爱'};
  const rivers={Q9305078:'波多野结衣',Q3573217:'风间由美'};
  const writers={Q3285138:'纱仓真菜',Q1204617:'饭岛爱'};
  if(Object.hasOwn(legends,p.id))add('ancient-legend',legends[p.id]+'专属 · 用户指定的游戏称号',[],'游戏设定');
  if(Object.hasOwn(rivers,p.id))add('longest-river',rivers[p.id]+'专属 · 用户指定的游戏称号',[],'游戏设定');
  if(Object.hasOwn(writers,p.id))add(p.id==='Q3285138'?'literary-way':'writer',writers[p.id]+'专属 · 用户指定的游戏称号',(tag('novelist-credit')||tag('author-credit'))?.sourceUrls||[],'游戏设定');
  const specialFacts=p.profile?.specialFacts||[];
  const careerFacts=specialFacts.filter(x=>x?.type==='career-achievement'&&promotionFact(x,p.id));
  for(const x of careerFacts){
   const proof=[x.sourceUrl,...(Array.isArray(x.sourceUrls)?x.sourceUrls:[])],title=x.workTitle||x.title;
   const eventDate=snapshotDate(x.releaseDate)?x.releaseDate:Number.isInteger(x.year)&&x.year>=1900&&x.year<=Number(x.asOf.slice(0,4))?String(x.year):null;
   const dated=value=>value+(eventDate?' · '+eventDate:'')+' · 记录日期 '+recordedDate(x);
   if(x.achievement==='crossover-actor'&&text(title)&&['main-film-cast','named-recurring-tv-role'].includes(x.qualifyingCredit))add('crossover-actor',dated(title+' · '+(x.qualifyingCredit==='main-film-cast'?'电影主要演员署名':'电视剧具名常设角色')),proof,'已核验');
   if(x.achievement==='screen-actor'&&text(title)&&x.qualifyingCredit==='named-recurring-tv-role')add('screen-actor',dated(title+' · 电视剧具名常设角色'),proof,'已核验');
   if(x.achievement==='screen-appearance'&&text(title)&&['named-tv-role','named-recurring-tv-role'].includes(x.qualifyingCredit))add('screen-appearance',dated(title+' · 电视剧具名角色'),proof,'已核验');
   if(x.achievement==='album-singer'&&text(x.albumTitle||x.title)&&(x.releaseType==null||x.releaseType==='album'))add('album-singer',dated('专辑《'+(x.albumTitle||x.title)+'》'),proof,'已核验');
   if(x.achievement==='screen-adaptation'&&text(x.workTitle)&&text(x.adaptationTitle)&&['film','television'].includes(x.adaptationType))add('screen-adaptation',dated('原著《'+x.workTitle+'》改编为'+(x.adaptationType==='film'?'电影':'电视剧')+'《'+x.adaptationTitle+'》'),proof,'已核验');
   if(x.achievement==='literary-award-nominee'&&text(x.awardName)&&text(x.workTitle)&&x.result==='nominee')add('literary-award-nominee',dated(x.awardName+' · 《'+x.workTitle+'》正式入围'),proof,'已核验');
   if(x.achievement==='broadcast-award-actress'&&text(x.awardName)&&x.result==='winner')add('broadcast-award-actress',dated(x.awardName+' · 获奖'),proof,'已核验');
   if(x.achievement==='publisher-sales'&&x.value>=10000000)add('publisher-sales',x.publisherName+' · '+recordedDate(x)+' 历史报道售出'+(x.lowerBound?'至少 ':' ')+x.value.toLocaleString('zh-CN')+' 份。统计渠道未详；为出版社披露的销量，不是发片量或独立审计数据。',proof,'出版社来源记载');
  }
  const books=[];
  for(const fact of careerFacts.filter(x=>x.achievement==='published-author')){
   for(const work of Array.isArray(fact.works)?fact.works:[]){
    if(work.isPhotobook!==false)continue;
    const keys=new Set(['id:'+work.id.trim(),'title:'+titleKey(work.title),...(text(work.canonicalTitle)?['title:'+titleKey(work.canonicalTitle)]:[])]);
    // Merge both title aliases and canonical IDs, including overlapping reprint records.
    const matching=books.filter(book=>[...keys].some(key=>book.keys.has(key)));
    const merged={keys:new Set(keys),records:[{work,fact}]};
    for(const book of matching){for(const key of book.keys)merged.keys.add(key);merged.records.push(...book.records);books.splice(books.indexOf(book),1);}
    books.push(merged);
   }
  }
  if(books.length){
   const soleBooks=books.filter(book=>book.records.every(x=>x.work.soleAuthor===true)),prolific=soleBooks.length>=5,selected=prolific?soleBooks:books;
   add(prolific?'prolific-author':'published-author',(prolific?soleBooks.length+' 本独立非写真独著':'非写真出版著作')+' · '+selected.map(book=>'《'+(book.records[0].work.canonicalTitle||book.records[0].work.title)+'》').join('、')+'。记录日期 '+[...new Set(selected.flatMap(book=>book.records.map(x=>recordedDate(x.fact))))].sort().join('、'),selected.flatMap(book=>book.records.flatMap(x=>[x.work.sourceUrl,x.fact.sourceUrl])),'已核验');
  }
  const jury=[];
  for(const fact of careerFacts.filter(x=>x.achievement==='international-cultural-jury'&&text(x.awardName))){
   for(const edition of Array.isArray(fact.editions)?fact.editions:[]){
    if(edition&&text(edition.id)&&Number.isInteger(edition.year)&&edition.year>=1900&&edition.year<=Number(fact.asOf.slice(0,4)))jury.push({id:titleKey(fact.awardName)+':'+edition.id.trim(),year:edition.year,fact});
   }
  }
  const juryRecords=jury.filter(x=>new Set(jury.filter(other=>other.id===x.id).map(other=>other.year)).size===1),juryYears=[...new Set(juryRecords.map(x=>x.year))].sort((a,b)=>a-b);
  if(juryYears.length>=2)add('international-cultural-jury',[...new Set(juryRecords.map(x=>x.fact.awardName))].join('、')+' · '+juryYears.join('、')+' 年评审 · '+juryYears.length+' 个不同年份。记录日期 '+[...new Set(juryRecords.map(x=>recordedDate(x.fact)))].sort().join('、'),juryRecords.flatMap(x=>[x.fact.sourceUrl,...(Array.isArray(x.fact.sourceUrls)?x.fact.sourceUrls:[])]),'已核验');
  for(const type of ['social-followers','youtube-subscribers']){
   const x=followerRecords(specialFacts,p.id,type)[0];
   if(!x)continue;
   const youtube=type==='youtube-subscribers',id=youtube?(x.quantity>=1000000?'youtube':null):x.quantity>=1000000?'social-1000000':x.quantity>=500000?'social-500000':x.quantity>=100000?'social-100000':null;
   if(id)add(id,x.platform+' · '+x.account+' · '+recordedDate(x.fact)+' '+(x.lower?'历史里程碑，至少 ':'快照，')+x.quantity.toLocaleString('zh-CN')+(youtube?' 订阅':' 关注')+'。本人单一官方账号；非实时数据。',x.sourceUrls,'已核验');
  }
  // Supplemental verified facts must carry explicit scope, dates and source links.
  for(const x of p.profile?.specialFacts||[]){
   if(!valid(x))continue;
   const proof=[x.sourceUrl];
   if(x.type==='career-rank'&&x.asOf&&x.cohort&&x.method==='merged-active-periods'&&Number.isInteger(x.rank)&&x.rank>0&&x.rank<=20)add('career-top20',x.cohort+' · '+x.asOf+' · 第 '+x.rank+' 名',proof,'已核验');
   if(x.type==='annual-sales-rank'&&Number.isInteger(x.year)&&x.platform&&x.scope==='actress-annual-sales'&&Number.isInteger(x.rank)&&x.rank>0&&x.rank<=10)add(x.rank===1?'sales-1':x.rank<=3?'sales-3':'sales-10',x.year+' · '+x.platform+' · 第 '+x.rank+' 名',proof,'已核验');
   if(x.type==='public-work-vote'&&x.workTitle&&x.asOf&&x.pollName&&x.method==='public-vote'&&Number.isInteger(x.rank)&&x.rank>0&&x.rank<=100)add(x.rank<=20?'vote-20':x.rank<=50?'vote-50':'vote-100',x.pollName+' · '+x.asOf+' · '+x.workTitle+' · 第 '+x.rank+' 名',proof,'已核验');
   if(x.type==='mixed-heritage'&&x.explicitPublicStatement===true&&x.description)add('mixed-heritage',x.description,proof,'已核验');
   if(x.type==='nationality'&&Array.isArray(x.countryCodes)&&x.countryCodes.length&&!x.countryCodes.includes('JP')&&x.description)add('foreign-national',x.description,proof,'已核验');
   if(x.type==='cup-size'&&x.system==='JP'&&x.asOf&&/^[A-Z]$/.test(x.value)){
    if(x.value>='F')add('bust-large',x.value+' 罩杯 · '+x.asOf,proof,'已核验');
    else if(x.value<='B')add('bust-small',x.value+' 罩杯 · '+x.asOf,proof,'已核验');
   }
  }
  // Within each achievement family only keep the highest tier.
  for(const family of [['releases-1000','releases-500','releases-150','releases-50'],['sales-1','sales-3','sales-10'],['vote-20','vote-50','vote-100'],['halfyear-career-longrun','halfyear-career-three-years'],['screen-actor','screen-appearance'],['prolific-author','published-author'],['social-1000000','social-500000','social-100000']]){
   const highest=family.find(id=>out.some(x=>x.id===id));
   for(let i=out.length-1;i>=0;i--)if(family.includes(out[i].id)&&out[i].id!==highest)out.splice(i,1);
  }
  // Rarity leads; personal UR/SSR titles win ties. Kirara retains her requested captain priority.
  const titlePriority=a=>['UR','SSR'].includes(a.rarity)?(p.id==='Q8965460'&&(a.definitionId||a.id)==='muscats-leader'?3:a.status==='用户指定'&&designationBadges.has(a.id)?2:a.status==='游戏设定'?1:0):0;
  return out.sort((a,b)=>ranks[b.rarity]-ranks[a.rarity]||titlePriority(b)-titlePriority(a)||definitions.findIndex(x=>x.id===(a.definitionId||a.id))-definitions.findIndex(x=>x.id===(b.definitionId||b.id))||(b.year||0)-(a.year||0)||(b.half||'').localeCompare(a.half||''));
 }
 return {definitions,build,cardOverride,isReleaseListFact:releaseListFact,isPromotionFact:promotionFact,isUserCardDesignation:userCardDesignation,isReviewedPromotion:reviewedPromotion};
});
