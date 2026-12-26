"""Fast tests with invented objects, no credentials, network, or model required."""
from copy import deepcopy
from itertools import permutations
import json
import unittest
from unittest.mock import patch
from types import SimpleNamespace

import close_knit as k


def objects(n=5):
    feed={"near_earth_objects":{d:[] for d in k.DAYS}}
    for i in range(n):
        day=k.DAYS[i%2]
        feed["near_earth_objects"][day].append({
            "id":str(i+1),"name":f"Test {i+1}",
            "estimated_diameter":{"meters":{"estimated_diameter_min":i+1,"estimated_diameter_max":i+2}},
            "close_approach_data":[{"orbiting_body":"Earth","close_approach_date":day,
                "miss_distance":{"kilometers":(i+1)*384400,"lunar":i+1},
                "relative_velocity":{"kilometers_per_second":i+10}}]})
    return feed


def first(feed):
    return feed["near_earth_objects"][k.DAYS[0]][0]


class Inputs(unittest.TestCase):
    def test_only_earth_on_the_feed_day(self):
        fixture=objects()
        ca=first(fixture)["close_approach_data"]
        ca.extend([{**ca[0],"orbiting_body":"Mars"},{**ca[0],"close_approach_date":k.DAYS[1]}])
        self.assertEqual(len(k.candidates(fixture)),5)

    def test_nonfinite_size_and_untrusted_label(self):
        for bad in ("NaN","Infinity",None,"-40","",123):
            f=objects()
            first(f)["estimated_diameter"]["meters"]["estimated_diameter_min"]=bad
            with self.assertRaises(ValueError):
                k.candidates(f)
        f=objects()
        first(f)["name"]="<b>do not render</b>"
        with self.assertRaises(ValueError):
            k.candidates(f)

    def test_duplicate_requires_same_values(self):
        f=objects()
        clone=deepcopy(first(f))
        f["near_earth_objects"][k.DAYS[0]].append(clone)
        self.assertEqual(len(k.candidates(f)),5)
        clone["name"]="Conflicting name"
        with self.assertRaises(ValueError):
            k.candidates(f)

    def test_missing_day(self):
        f=objects()
        del f["near_earth_objects"][k.DAYS[-1]]
        with self.assertRaisesRegex(ValueError,"missing"):
            k.candidates(f)

    def test_connector_path(self):
        sample={"match":"connected","connector":{"gateway_base_url":"http://sprite.internal/v1/gateway/custom_api/demo"}}
        proc=SimpleNamespace(stdout=json.dumps(sample))
        with patch.object(k.subprocess,"run",return_value=proc) as find,patch.object(k,"json_request",return_value={}) as call:
            k.sprite_feed("close-knit-sky")
            self.assertEqual(find.call_args.args[0],["sprite-env","connectors","find","close-knit-sky"])
            self.assertEqual(call.call_args.args[0],"http://sprite.internal/v1/gateway/custom_api/demo/neo/rest/v1/feed?start_date=2026-12-25&end_date=2026-12-31")

    def test_unavailable_or_direct_connector_fails_closed(self):
        for sample in ({"match":"none"},{"match":"connected","connector":{"gateway_base_url":"https://api.nasa.gov"}}):
            with patch.object(k.subprocess,"run",return_value=SimpleNamespace(stdout=json.dumps(sample))),patch.object(k,"json_request") as call:
                with self.assertRaises((RuntimeError,ValueError)):
                    k.sprite_feed("close-knit-sky")
                call.assert_not_called()


class Matching(unittest.TestCase):
    def setUp(self):
        self.pool=k.candidates(objects(5))
        self.day=k.DAYS[0]

    def test_sort_and_exclusion(self):
        for trait,want in zip(("hurry","close","roam","tiny","bold"),"51515"):
            self.assertEqual(k.choose(self.pool,self.day,trait)["id"],want)
        self.assertEqual(k.choose(self.pool,self.day,"hurry",["5"])["id"],"3")
        self.assertEqual(k.choose(self.pool,self.day,"tiny",list("135"))["actual"],k.DAYS[1])
        with self.assertRaises(ValueError):
            k.choose(self.pool,self.day,"close",list("12345"))

    def test_no_duplicates_even_with_same_preference(self):
        group=k.make_set(self.pool,self.day,[{"trait":"tiny"}]*3)
        self.assertEqual(group["radius"],0)
        self.assertEqual({a["id"] for a in group["cards"]},set("135"))
        self.assertEqual(group["penalty"],0+1+4)

    def test_minimum_offset_and_penalty_exhaustive(self):
        prefs=[{"trait":t} for t in ("tiny","roam","bold","close")]
        group=k.make_set(self.pool,self.day,prefs)
        def score(perm):
            offset=sum(item["day"]!=self.day for item in perm)
            penalty=0
            for obj,p in zip(perm,prefs):
                _,key,sgn,_,_=k.TRAITS[p["trait"]]
                rank=sum(sgn*v[key]<sgn*obj[key] for v in self.pool)
                penalty+=rank*rank
            return offset,penalty,tuple(r["id"] for r in perm)
        truth=min(map(score,permutations(self.pool,len(prefs))))
        self.assertEqual((group["offset"],group["penalty"],tuple(c["id"] for c in group["cards"])),truth)
        self.assertEqual(k.make_set(self.pool[::-1],self.day,prefs),group)

    def test_same_visitor_on_different_days_counts_once(self):
        pool=[self.pool[0],{**self.pool[0],"day":k.DAYS[1]}]
        with self.assertRaisesRegex(ValueError,"distinct"):
            k.make_set(pool,self.day,[{"trait":"bold"}]*2)

    def test_group_size(self):
        for size in (0,9):
            with self.assertRaises(ValueError):
                k.make_set(self.pool,self.day,[{"trait":"tiny"}]*size)


if __name__=="__main__":
    unittest.main()
