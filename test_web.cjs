/* Run with node test_web.cjs. Uses only the shipped snapshot and the standard library. */
const assert = require("node:assert/strict");
const api = require("./docs/match.js");
const data = api.verify(require("./docs/catalog.json"));
const before=JSON.stringify(data);
let assignments=0,variants=0;
for(let day=0;day<7;day++){
  for(const zh of [false,true]){
    for(let index=0;index<10;index++){
      const params={index,day,alt:0,set:false,zh};
      const match=api.match(data,params);
      assert.equal(match.row.id,data.gifts[index].choices[data.days[day]].id);
      assert.equal(match.rank,1);
      const seen=new Set();
      for(let alt=0;alt<match.total;alt++){
        const pick={...params,alt};
        const link=api.publicHash({...pick,name:"secret",notes:"private"});
        assert.ok(!link.includes("secret")&&!link.includes("private"));
        assert.deepEqual(api.parseHash(link),pick);
        const result=api.match(data,pick);
        assert.equal(result.rank,alt+1);
        assert.equal(result.row.day,data.days[day]);
        assert.ok(!seen.has(result.row.id));
        seen.add(result.row.id);
        variants++;
      }
    }
    const ids=[];
    for(let index=0;index<5;index++){
      const pick={day,index,alt:0,zh,set:true};
      const answer=api.match(data,pick);
      assert.deepEqual(api.parseHash(api.publicHash(pick)),pick);
      assert.equal(answer.row.day,data.sets[answer.day].cards[index].actual);
      ids.push(answer.row.id);
      assignments++;
    }
    assert.equal(new Set(ids).size,5);
  }
}
for(const key of ["#d=9&p=42","#set=5&p=9&d=-2","#lang=it&p=foo","#d=..&set=5&d=444","#a=31"]){
  assert.ok(api.match(data,api.parseHash(key)).row);
}
assert.equal(JSON.stringify(data),before);
assert.equal(api.norm("  A \n \tB\u202c "),"A B");
assert.equal(api.norm("A".repeat(28)),"A".repeat(24));
assert.equal(api.norm("  送给你  "),"送给你");
for(const mutate of [
  c=>{c.visitors[0].speed=0},
  c=>{c.gifts[2].choices[c.days[4]].id="1"},
  c=>{c.sets[c.days[3]].cards[1]=c.sets[c.days[3]].cards[0]},
  c=>{c.source="Local fixture"}
]){
  const copy=JSON.parse(before);mutate(copy);
  assert.throws(()=>api.verify(copy));
}
console.log(variants+" single-card states and "+assignments+" group cards verified across two languages.");
