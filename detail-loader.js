(()=>{
 const requests=new Map();
 window.HoshiDetails={load(file){
  if(!/^assets\/runtime\/details-[a-f0-9]{24}\.json$/.test(file))return Promise.reject(new Error('资料路径无效'));
  if(!requests.has(file)){
   const task=(async()=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{const response=await fetch(file,{signal:controller.signal});if(!response.ok)throw new Error('资料暂时无法读取');const rows=await response.json();if(!Array.isArray(rows)||rows.some(p=>!p||typeof p.id!=='string'))throw new Error('资料格式无效');return new Map(rows.map(p=>[p.id,p]));}
    finally{clearTimeout(timer);}
   })().catch(error=>{requests.delete(file);throw error;});
   requests.set(file,task);
  }
  return requests.get(file);
 }};
})();
