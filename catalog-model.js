(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./rating.js'),require('./evidence-rating.js'),require('./person-tags.js'),require('./special-attributes.js'));
  else root.HoshiCatalog=factory(root.HoshiRating,root.HoshiEvidenceRating,root.HoshiPersonTags,root.HoshiSpecialAttributes);
})(typeof globalThis!=='undefined'?globalThis:this,function(legacyEngine,evidenceEngine,personTags,specialEngine){
  'use strict';
  function rate(people,profiles=[]){
    const records=new Map();
    for(const person of people||[])if(person?.id&&!records.has(String(person.id)))records.set(String(person.id),person);
    const list=Array.isArray(profiles)?profiles:profiles.profiles||[];
    const index=new Map(list.map(p=>[p.id,p]));
    return evidenceEngine.rate(legacyEngine.rate([...records.values()]),list).map(person=>{
      const profile=index.get(person.id)||{};
      const {tags,profileTags,tagFacts}=personTags.build(person,profile);
      const specialAttributes=specialEngine.build({...person,tags,profile});
      const override=specialEngine.cardOverride(profile,person.id);
      const rarity=override?.rarity||specialAttributes[0]?.rarity||'N';
      return {...person,legacyRating:{rarity:person.rarity,score:person.score,components:person.components,coverage:person.coverage},
        rarity,eligible:person.adultVerified!==false&&person.occupationVerified!==false,ratingStatus:'attribute',
        score:null,specialAttributes,tags,profileTags,tagFacts,profile};
    });
  }
  return Object.freeze({rate});
});
