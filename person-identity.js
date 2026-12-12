(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.HoshiIdentity=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // Explicitly reviewed stage-name relationships only. Similar names, matching
  // romanizations or birthdays are never sufficient to merge two records.
  const relationships=Object.freeze([
    Object.freeze({aliasId:'Q4383213',canonicalId:'Q1155826',names:['やまぐちりこ','中西里菜'],checkedAt:'2026-12-11',sourceUrl:'https://www.j-cast.com/2010/09/24076687.html?p=all',basis:'Original reporting explicitly identifies Nakanishi Rina as Yamaguchi Riko and describes the name change.'}),
    Object.freeze({aliasId:'Q17349925',canonicalId:'Q9130282',names:['小泉彩','里美ゆりあ'],checkedAt:'2026-12-11',sourceUrl:'https://bunshun.jp/articles/-/47286',basis:'Publisher book excerpt explicitly records the 2003 Koizumi Aya debut and 2008 name change to Satomi Yuria.'}),
    Object.freeze({aliasId:'Q119344305',canonicalId:'Q1038465',names:['城田理加','米沢瑠美'],checkedAt:'2026-12-11',sourceUrl:'https://www.cyzo.com/2014/10/post_19287_entry.html',corroboratingUrl:'https://www.wikidata.org/wiki/Q119344305',basis:'Contemporaneous original reporting identifies the former AKB48 member under the stage name Shirota Rika; Wikidata explicitly links the two identities and their full birth dates match.'})
  ]);
  const aliases=new Map(relationships.map(row=>[row.aliasId,row.canonicalId]));
  const tiers=['N','R','SR','SSR','UR'];
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const copy=x=>JSON.parse(JSON.stringify(x));
  const unique=(values,key=x=>x)=>[...new Map(values.filter(Boolean).map(value=>[key(value),value])).values()];
  const canonicalId=id=>aliases.get(String(id))||String(id);
  function mergePeople(input){
    // A repeated data chunk must not create repeated catalog rows or alter odds.
    const records=new Map();
    for(const person of input||[])if(person?.id&&!records.has(String(person.id)))records.set(String(person.id),person);
    const groups=new Map();
    for(const person of records.values()){
      const target=canonicalId(person.id),id=records.has(target)?target:String(person.id);
      if(!groups.has(id))groups.set(id,[]);groups.get(id).push(person);
    }
    return [...groups].map(([id,members])=>{
      if(members.length===1)return members[0];
      const primary=records.get(id),ordered=[primary,...members.filter(person=>person!==primary)];
      const attributes=unique(ordered.flatMap(person=>person.specialAttributes||[]).sort((a,b)=>tiers.indexOf(a.rarity)-tiers.indexOf(b.rarity)),attribute=>attribute.id)
        .sort((a,b)=>tiers.indexOf(b.rarity)-tiers.indexOf(a.rarity));
      const rarity=[...attributes.map(attribute=>attribute.rarity),...members.map(person=>person.rarity)].sort((a,b)=>tiers.indexOf(b)-tiers.indexOf(a))[0]||'N';
      const portraits=unique(ordered.flatMap(person=>[person.portrait,...person.gallery||[]]),picture=>picture.localPath||picture.sha256);
      const portrait=primary.portrait||portraits[0]||null;
      const biography={};
      for(const person of ordered)for(const [key,value] of Object.entries(person.biography||{}))if(biography[key]==null&&value!=null)biography[key]=value;
      biography.labels=unique(ordered.flatMap(person=>person.biography?.labels||[]),label=>String(label.value).normalize('NFKC').toLowerCase());
      return {...primary,rarity,specialAttributes:attributes,biography,portrait,gallery:portraits.filter(picture=>picture!==portrait),
        aliases:unique(ordered.flatMap(person=>[person.name,person.jp,person.en,...person.aliases||[]])).filter(name=>name!==primary.name&&name!==primary.jp&&name!==primary.en),
        tags:unique(ordered.flatMap(person=>person.tags||[]),tag=>tag.id),profileTags:unique(ordered.flatMap(person=>person.profileTags||[]),tag=>tag.id),
        sources:unique(ordered.flatMap(person=>person.sources||[])),identityIds:ordered.map(person=>person.id),
        identitySources:relationships.filter(row=>members.some(person=>person.id===row.aliasId)).map(row=>({...row}))};
    });
  }
  function migrateSave(input,people=[]){
    if(!object(input)||input.version!==2)return input;
    const known=new Set(people.map(person=>String(person.id))),active=relationships.filter(row=>known.has(row.canonicalId)&&!known.has(row.aliasId));
    const relevant=active.filter(({aliasId})=>['counts','duplicateCredits','portraits','cardArt'].some(key=>object(input[key])&&Object.hasOwn(input[key],aliasId))||input.favorites?.includes(aliasId)||input.pending?.some(card=>card?.id===aliasId));
    if(!relevant.length)return input;
    const next=copy(input);
    if(!object(next.counts)||!object(next.duplicateCredits)||!object(next.portraits)||!object(next.cardArt)||!Array.isArray(next.favorites)||!Array.isArray(next.pending))throw new Error('人物存档格式不正确');
    next.identityMigrationBackup=object(next.identityMigrationBackup)?next.identityMigrationBackup:{};
    for(const row of relevant){
      const {aliasId,canonicalId:target}=row,ids=[target,aliasId];
      const snapshot={version:1,canonicalId:target,sourceUrl:row.sourceUrl,counts:{},duplicateCredits:{},portraits:{},cardArt:{},favorites:next.favorites.filter(id=>ids.includes(id)),pending:next.pending.map((card,index)=>({index,...card})).filter(card=>ids.includes(card.id))};
      for(const key of ['counts','duplicateCredits','portraits','cardArt'])for(const id of ids)if(Object.hasOwn(next[key],id))snapshot[key][id]=copy(next[key][id]);
      next.identityMigrationBackup[aliasId]=snapshot;
      const counts=ids.map(id=>next.counts[id]??0),credits=ids.map(id=>next.duplicateCredits[id]??0);
      if(counts.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>1e9||Object.hasOwn(next.counts,ids[i])&&n===0)||credits.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>Math.max(0,counts[i]-1)))throw new Error('人物收藏数量无效');
      const count=counts.reduce((sum,n)=>sum+n,0);
      if(count>1e9)throw new Error('收藏数量超出存档上限');
      // Each formerly separate first copy must not become a newly redeemable
      // duplicate. This settles that overlap without issuing any extra dust.
      const credit=credits.reduce((sum,n)=>sum+n,0)+Math.max(0,counts.filter(n=>n>0).length-1);
      if(count)next.counts[target]=count;
      if(credit)next.duplicateCredits[target]=credit;
      for(const key of ['portraits','cardArt'])if(!Object.hasOwn(next[key],target)&&Object.hasOwn(next[key],aliasId))next[key][target]=next[key][aliasId];
      for(const key of ['counts','duplicateCredits','portraits','cardArt'])delete next[key][aliasId];
      next.favorites=unique(next.favorites.map(id=>id===aliasId?target:id));
      next.pending=next.pending.map(card=>card.id===aliasId?{...card,id:target}:card);
    }
    return next;
  }
  return Object.freeze({relationships,canonicalId,mergePeople,migrateSave});
});
