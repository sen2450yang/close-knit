/* The web client replays one verified run. No API keys or visitor text leave the device. */
(function (root, factory) {
  if(typeof module==="object"&&module.exports)module.exports=factory();
  else root.KnitMatch=factory();
})(typeof window==="object" ? window : this, () => {
  "use strict";
  function parseHash(text){
    const input=new URLSearchParams(text.replace(/^#/,""));
    const int=(key,max,fallback)=>{
      const raw=input.get(key);
      return raw!==null&&/^\d{1,2}$/.test(raw)&&Number(raw)<=max?Number(raw):fallback;
    };
    const set=input.get("set")==="5";
    return {day:int("d",6,1),index:int("p",set?4:9,1),alt:set?0:int("a",31,0),set,zh:input.get("lang")==="zh"};
  }
  function publicHash(state){
    const q=new URLSearchParams({d:String(state.day),p:String(state.index)});
    if(state.set)q.set("set","5");
    else if(state.alt)q.set("a",String(state.alt));
    if(state.zh)q.set("lang","zh");
    return "#"+q;
  }
  function norm(text){
    const clean=String(text||"").normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/g,"").trim().replace(/\s+/gu," ");
    return [...clean].slice(0,24).join("");
  }
  function options(cat,day,gift){
    const meta=cat.traits[gift.trait], choice=gift.choices[day];
    const distance=row=>Math.abs(cat.days.indexOf(row.day)-cat.days.indexOf(day));
    return cat.visitors.filter(row=>distance(row)===choice.radius)
      .sort((a,b)=>meta.sign*(a[meta.metric]-b[meta.metric])||a.day.localeCompare(b.day)||a.id.localeCompare(b.id));
  }
  function match(cat,s){
    const day=cat.days[s.day], gift=cat.gifts[s.index];
    const trait=gift.trait,meta=cat.traits[trait];
    if(s.set){
      const plan=cat.sets[day],winner=plan.cards[s.index];
      const row=cat.visitors.find(v=>v.id===winner.id&&v.day===winner.actual);
      return {day,gift,trait,meta,row,total:plan.pool,rank:winner.rank,radius:plan.radius,plan};
    }
    const candidates=options(cat,day,gift),idx=s.alt<candidates.length?s.alt:0;
    return {day,gift,trait,meta,row:candidates[idx],total:candidates.length,rank:idx+1,radius:gift.choices[day].radius};
  }
  function verify(cat){
    const check=ok=>{if(!ok)throw new Error("Incomplete catalog")};
    check(cat.days.length===7&&cat.gifts.length===10&&cat.visitors.length===32);
    check(cat.days.every((d,i)=>d==="2026-12-"+(25+i)));
    check(cat.source==="Sprites connector · NASA NeoWs"&&cat.model==="sentence-transformers/all-MiniLM-L6-v2");
    const keys=new Set();
    for(const row of cat.visitors){
      const key=row.id+"/"+row.day;
      check(!keys.has(key)&&/^\d{1,14}$/.test(row.id)&&cat.days.includes(row.day));
      keys.add(key);
      check(typeof row.name==="string"&&row.name.length<=80&&row.low<=row.high);
      for(const k of ["lunar","km","speed","low","high"])check(Number.isFinite(row[k])&&row[k]>0);
    }
    for(const day of cat.days){
      const set=cat.sets[day];
      check(set.cards.length===5&&new Set(set.cards.map(c=>c.id)).size===5);
      check(set.cards.every(c=>keys.has(c.id+"/"+c.actual)));
      cat.gifts.forEach(g=>{
        const picks=options(cat,day,g),pick=g.choices[day];
        check(picks.length===pick.pool&&picks[0].id===pick.id&&picks[0].day===pick.actual);
        check(["tiny","bold","hurry","roam","close"].includes(g.trait));
      });
    }
    return cat;
  }
  return {match,verify,norm,parseHash,publicHash,options};
});
