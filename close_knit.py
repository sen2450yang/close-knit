"""Close Knit: turn an anonymous gift brief into a real asteroid pairing."""
from __future__ import annotations

import argparse
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
import hashlib
import json
import os
import re
import subprocess
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

FIRST_DAY = date(2026, 12, 25)
DAYS = [(FIRST_DAY+timedelta(days=i)).isoformat() for i in range(7)]
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
REV = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
FILES = {
    "tokenizer.json": "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037",
    "onnx/model_quint8_avx2.onnx": "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21",
}
# The second and third fields are the quantity and sort sign. They are code, never model output.
TRAITS = {
    "hurry": ("The speed lover", "speed", -1,
              "running fast, racing, sprinting, speed, quick, never slowing down",
              "I couldn't find wrapping paper fast enough."),
    "close": ("The one you miss", "lunar", 1,
              "missing someone, closeness, a hug, reunion, coming home to family",
              "A little less space between us."),
    "roam": ("The explorer", "lunar", -1,
             "far away, long distance travel, exploring new places, adventure, road trips",
             "I saved you the window seat."),
    "tiny": ("The collector", "low", 1,
             "tiny miniatures, small things, pocket-sized treasures, dollhouse, little details",
             "Something small for your collection."),
    "bold": ("The maximalist", "high", -1,
             "huge oversized objects, big things, larger than life, enormous, grand gestures",
             "I may have overdone it this year."),
}
BRIEFS = [
    "For the runner who races the train to the next stop.",
    "For my sister. I miss her and wish I could give her a hug.",
    "Someone who would happily spend a year travelling the world.",
    "My friend builds impossibly tiny rooms inside matchboxes.",
    "They love huge decorations. Even the tree needs a bigger house.",
    "The one who packs for a road trip before picking a destination.",
    "For a collector of miniatures and very small treasures.",
    "For my family, finally coming home together this winter.",
    "A sprinter who wants to go faster every day.",
    "A giant present for someone who loves everything oversized.",
]


def file_bytes(url, limit):
    req = Request(url, headers={"User-Agent":"CloseKnit/1.0 (public catalog demo)"})
    with urlopen(req, timeout=45) as resp:
        buf = resp.read(limit+1)
        if len(buf)>limit:
            raise ValueError("Unexpected response size")
        return buf


def json_request(url):
    return json.loads(file_bytes(url, 5*1024*1024))


def sprite_feed(connector):
    if not re.fullmatch("[a-z0-9-]{1,52}",connector):
        raise ValueError("Expected a connector name")
    for lookup in (connector, "api.nasa.gov"):
        result = subprocess.run(["sprite-env","connectors","find",lookup],
                                check=True, capture_output=True, text=True, timeout=20,
                                creationflags=subprocess.CREATE_NO_WINDOW if os.name=="nt" else 0)
        response = json.loads(result.stdout)
        if response.get("match") == "connected":
            break
    else:
        raise RuntimeError("This Sprite needs access to its NeoWs connector")
    base = response["connector"]["gateway_base_url"].rstrip("/")
    p = urlsplit(base)
    if p.scheme not in ("http","https") or p.hostname != "sprite.internal" or p.username or p.query or p.fragment:
        raise ValueError("Invalid connector destination")
    query = urlencode({"start_date":DAYS[0],"end_date":DAYS[-1]})
    # The Sprite gateway injects the public service credential out of band.
    return json_request(base+"/neo/rest/v1/feed?"+query)


def sane(raw,low,high):
    try:
        x=Decimal(str(raw))
        if x.is_finite() and low<x<high:
            return float(x)
    except (ValueError,InvalidOperation):
        pass
    raise ValueError("Invalid measurement")


def candidates(feed):
    buckets=feed["near_earth_objects"]
    if set(DAYS)-set(buckets):
        raise ValueError("A missing response day is different from a day with no data")
    result={}
    for day in DAYS:
        for obj in buckets[day]:
            oid=str(obj["id"])
            name=str(obj["name"]).strip()
            if not re.fullmatch(r"\d{1,14}",oid) or not re.fullmatch(r"[A-Za-z0-9() ._'/+-]{1,80}",name):
                raise ValueError("Unrecognized object ID or name")
            d=obj["estimated_diameter"]["meters"]
            for ca in obj["close_approach_data"]:
                if ca.get("orbiting_body")!="Earth" or ca.get("close_approach_date")!=day:
                    continue
                row={"id":oid,"name":name,"day":day,
                     "km":sane(ca["miss_distance"]["kilometers"],0,1_000_000_000),
                     "lunar":sane(ca["miss_distance"]["lunar"],0,10_000),
                     "speed":sane(ca["relative_velocity"]["kilometers_per_second"],0,200),
                     "low":sane(d["estimated_diameter_min"],0,1_000_000),
                     "high":sane(d["estimated_diameter_max"],0,1_000_000)}
                if row["low"]>row["high"]:
                    raise ValueError("Reversed diameter interval")
                key=(day,oid)
                if key in result and result[key]!=row:
                    raise ValueError("Conflicting entries for the same object and day")
                result[key]=row
    if not result:
        raise ValueError("No Earth encounters to recommend in this week")
    return [result[key] for key in sorted(result)]


def choose(pool,day,trait,avoid=()):
    """Prefer the requested day. Expand one day at a time only when needed."""
    if day not in DAYS or trait not in TRAITS:
        raise ValueError("Invalid day or trait")
    _,metric,sign,_,_ = TRAITS[trait]
    distance=lambda r:abs(DAYS.index(r["day"])-DAYS.index(day))
    for radius in range(len(DAYS)):
        matches=[r for r in pool if r["id"] not in avoid and distance(r)==radius]
        if matches:
            winner=min(matches,key=lambda r:(sign*r[metric],r["day"],r["id"]))
            return {"id":winner["id"],"actual":winner["day"],"radius":radius,"pool":len(matches)}
    raise ValueError("All visitors have been excluded")


def make_set(pool,day,plans):
    """One distinct object per person. Search the narrowest date window first."""
    if day not in DAYS or not 1 <= len(plans) <= 8:
        raise ValueError("Choose a day and one to eight gift preferences")
    distance=lambda r:abs(DAYS.index(r["day"])-DAYS.index(day))
    for radius in range(len(DAYS)):
        by_id={}
        for r in sorted(pool, key=lambda r:(distance(r),r["day"],r["id"])):
            if distance(r)<=radius:
                by_id.setdefault(r["id"],r)
        if len(by_id)>=len(plans):
            break
    else:
        raise ValueError("Not enough distinct objects this week")
    ranks=[]
    for p in plans:
        _,metric,sign,_,_=TRAITS[p["trait"]]
        ranking=sorted(by_id.values(),key=lambda r:(sign*r[metric],r["id"]))
        ranks.append({r["id"]:j for j,r in enumerate(ranking)})
    # A state is a subset of friends already assigned. Each asteroid is
    # considered once, so no two people can ever receive the same object.
    people=range(len(plans))
    states={0:(0,0,("",)*len(plans))}
    for oid,row in sorted(by_id.items()):
        updates=dict(states)
        for mask,(offset,cost,ids) in states.items():
            for i in people:
                if mask & (1<<i):
                    continue
                mask2=mask | (1<<i)
                proposal=(offset+distance(row),cost+ranks[i][oid]**2,ids[:i]+(oid,)+ids[i+1:])
                if mask2 not in updates or proposal<updates[mask2]:
                    updates[mask2]=proposal
        states=updates
    offset,cost,ids=states[(1<<len(plans))-1]
    return dict(radius=radius,offset=offset,penalty=cost,pool=len(by_id),
                cards=[dict(id=oid,actual=by_id[oid]["day"],rank=ranks[i][oid]+1)
                       for i,oid in enumerate(ids)])


def load_model(root):
    import numpy as np
    from tokenizers import Tokenizer
    import onnxruntime as ort
    root.mkdir(parents=True, exist_ok=True)
    for remote,expected in FILES.items():
        p=root/Path(remote).name
        if not p.exists():
            raw=file_bytes(f"https://huggingface.co/{MODEL}/resolve/{REV}/{remote}",30_000_000)
            if hashlib.sha256(raw).hexdigest()!=expected:
                raise ValueError("Model release mismatch")
            p.write_bytes(raw)
        if hashlib.sha256(p.read_bytes()).hexdigest()!=expected:
            raise ValueError("Local model mismatch")
    tok=Tokenizer.from_file(str(root/"tokenizer.json"))
    tok.enable_truncation(max_length=128)
    tok.enable_padding(pad_id=0,pad_token="[PAD]")
    options=ort.SessionOptions()
    options.intra_op_num_threads=1
    session=ort.InferenceSession(str(root/"model_quint8_avx2.onnx"),options,providers=["CPUExecutionProvider"])
    names={i.name for i in session.get_inputs()}
    def encode(texts):
        vectors=[]
        for offset in range(0,len(texts),16):
            inputs=tok.encode_batch(texts[offset:offset+16])
            arr=lambda attr:np.array([getattr(t,attr) for t in inputs],dtype=np.int64)
            mask=arr("attention_mask")
            feeds={"input_ids":arr("ids"),"attention_mask":mask,"token_type_ids":arr("type_ids")}
            out=session.run(None,{n:feeds[n] for n in names})[0]
            avg=(out*mask[:,:,None]).sum(1)/np.maximum(mask.sum(1)[:,None],1)
            vectors.extend(avg/np.maximum(np.linalg.norm(avg,axis=1,keepdims=True),1e-9))
        return np.array(vectors)
    return encode


def plan(encode,briefs):
    labels=list(TRAITS)
    anchors=encode([TRAITS[key][3] for key in labels])
    scores=encode(briefs)@anchors.T
    plans=[]
    for s in scores:
        best=sorted(range(len(labels)),key=lambda i:-s[i])
        plans.append(dict(trait=labels[best[0]],other=labels[best[1]],
                          similarity=round(float(s[best[0]]),4),gap=round(float(s[best[0]]-s[best[1]]),4)))
    return plans


def build(pool,encode,origin,at):
    plans=plan(encode,BRIEFS)
    gifts=[dict(brief=b,**p,choices={day:choose(pool,day,p["trait"]) for day in DAYS}) for b,p in zip(BRIEFS,plans)]
    sets={day:make_set(pool,day,plans[:5]) for day in DAYS}
    return {"source":origin,"retrieved":at,"model":MODEL,"revision":REV,"days":DAYS,
            "traits":{k:dict(label=v[0],metric=v[1],sign=v[2],note=v[4]) for k,v in TRAITS.items()},
            "visitors":pool,"gifts":gifts,"sets":sets}


def main():
    p=argparse.ArgumentParser(description=__doc__)
    src=p.add_mutually_exclusive_group(required=True)
    src.add_argument("--connector",help="Sprites custom API connector for https://api.nasa.gov")
    src.add_argument("--fixture",type=Path,help="saved NeoWs JSON for local testing")
    p.add_argument("--models",type=Path,default=Path(".models"))
    p.add_argument("--catalog",type=Path,help="write a NEW JSON catalog for the web client")
    p.add_argument("--brief",action="append",help="anonymous gift preference, repeat to plan a set of up to eight")
    p.add_argument("--date",choices=DAYS,default=DAYS[1])
    p.add_argument("--avoid",action="append",default=[],help="exclude an already gifted object ID")
    a=p.parse_args()
    if not a.catalog and not a.brief:
        p.error("choose --brief or --catalog")
    if a.catalog and a.catalog.exists():
        p.error("choose a new catalog path")
    feed=sprite_feed(a.connector) if a.connector else json.loads(a.fixture.read_text("utf8"))
    pool=candidates(feed)
    origin="Sprites connector · NASA NeoWs" if a.connector else "Local fixture"
    at=datetime.now(timezone.utc).replace(microsecond=0).isoformat() if a.connector else None
    print(f"{origin} | {len(pool)} Earth encounters across {len(DAYS)} dates",flush=True)
    encode=load_model(a.models)
    if a.brief:
        decisions=plan(encode,a.brief)
        if len(decisions)==1:
            decision=decisions[0]
            print(json.dumps({**decision,**choose(pool,a.date,decision["trait"],a.avoid)}))
        else:
            print(json.dumps({"preferences":decisions,**make_set([r for r in pool if r["id"] not in a.avoid],a.date,decisions)}))
    if a.catalog:
        cat=build(pool,encode,origin,at)
        with a.catalog.open("x",encoding="utf-8",newline="\n") as out:
            out.write(json.dumps(cat,separators=(",",":"),ensure_ascii=False,allow_nan=False)+"\n")
        print(f"{len(cat['gifts'])} briefs | {len(DAYS)*len(cat['gifts'])} pairings | "+hashlib.sha256(a.catalog.read_bytes()).hexdigest())


if __name__=="__main__":
    main()
