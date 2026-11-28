#!/usr/bin/env python3
"""Validate every schema and its examples. Needs: pip install jsonschema"""
import json, glob, sys
from jsonschema import Draft202012Validator
bad = 0
for f in sorted(glob.glob(__file__.rsplit("/",1)[0] + "/schemas/*.schema.json")):
    s = json.load(open(f))
    Draft202012Validator.check_schema(s)
    v = Draft202012Validator(s)
    for ex in s.get("examples", []):
        for e in v.iter_errors(ex):
            bad += 1; print(f, e.message)
    print("ok" if not bad else "FAIL", f)
sys.exit(bad)
