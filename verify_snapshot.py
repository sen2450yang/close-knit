"""Verify the public snapshot and check every five-gift assignment exhaustively."""
from pathlib import Path
import hashlib
import itertools
import json
import math

base=Path(__file__).resolve().parent
buf=(base/"docs"/"catalog.json").read_bytes()
pack=json.loads(buf)
record=json.loads((base/"run.json").read_bytes())
assert hashlib.sha256(buf).hexdigest()==record["catalog_sha256"]
assert pack["retrieved"]==record["fetched_utc"]
assert pack["source"]==record["data_source"]
p=pack["visitors"]
dates=pack["days"]
assert [len(p),len(dates),len(pack["gifts"]) ]==[32,7,10]
assert len({r["id"] for r in p})==len(p)
def sorted_for(trait,pool):
 t=pack['traits'][trait]
 return sorted(pool,key=lambda x:(x[t['metric']]*t['sign'],x['id']))
checks=[]
for i,day in enumerate(dates):
 today=[r for r in p if r['day']==day]
 for g in pack['gifts']:
  best=sorted_for(g['trait'],today)[0]
  assert g['choices'][day]==dict(id=best['id'],actual=day,pool=len(today),radius=0)
 s=pack['sets'][day]; dateset=[r for r in p if abs(dates.index(r['day'])-i)<=s['radius']]
 assert all(len(set(r['id'] for r in p if abs(dates.index(r['day'])-i)<=window))<5 for window in range(s['radius']))
 ranks=[{a['id']:j for j,a in enumerate(sorted_for(g['trait'],dateset))} for g in pack['gifts'][:5]]
 dist={r['id']:abs(dates.index(r['day'])-i) for r in dateset}
 combos=math.perm(len(dist),5)
 minval=min((sum(dist[v] for v in pids),sum(ranks[t][v]**2 for t,v in enumerate(pids)),pids) for pids in itertools.permutations(dist,5))
 assert minval==(s['offset'],s['penalty'],tuple(r['id'] for r in s['cards']))
 for j,c in enumerate(s['cards']):assert c['rank']==ranks[j][c['id']]+1 and (c['id'],c['actual']) in [(r['id'],r['day']) for r in dateset]
 checks.append((day,len(today),combos))
print("exhaustive",checks,sum(v[-1] for v in checks))
assert sum(row[2] for row in checks)==record["counts"]["assignments_checked"]
print("Verified all 70 individual matches and seven five-person sets.")
