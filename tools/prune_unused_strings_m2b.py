#!/usr/bin/env python3
"""Remove translation keys that no DocWize screen uses any more.

They were only used by Stirling's paid, cloud and desktop code, which DocWize
does not include. The key list (tools/unused_keys_m2b.json) comes from the
project's own unused-translations check. Every language file is checked with
tomllib afterwards: exactly those keys are gone, nothing else changes.
Run from the repo root: python3 tools/prune_unused_strings.py
"""
import json, pathlib, re, tomllib

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent / "frontend/public/locales"
UNUSED = set(json.loads((HERE / "unused_keys_m2b.json").read_text())["editor"])
HEADER = re.compile(r'^\s*\[([^\[\]]+)\]\s*(#.*)?$')
KEYLINE = re.compile(r'^\s*((?:"[^"]*"|[A-Za-z0-9_\-]+)(?:\s*\.\s*(?:"[^"]*"|[A-Za-z0-9_\-]+))*)\s*=\s*(.*)$')

def parts(dotted: str):
    return [p.strip().strip('"') for p in re.findall(r'"[^"]*"|[^.]+', dotted)]

def flat(d, prefix=""):
    for k, v in d.items():
        key = f"{prefix}{k}"
        if isinstance(v, dict):
            yield from flat(v, key + ".")
        else:
            yield key

def value_open(rest: str):
    """Return the closing token we must wait for if the value spans lines."""
    for q in ('"""', "'''"):
        if rest.startswith(q) and rest.count(q) < 2:
            return q
    if rest.startswith("[") and rest.count("[") > rest.count("]"):
        return "]"
    return None

for f in sorted(ROOT.glob("*/translation.toml")):
    text = f.read_text(encoding="utf-8")
    before = set(flat(tomllib.loads(text)))
    table, out, waiting, dropping = "", [], None, False
    for line in text.splitlines(keepends=True):
        if waiting:
            if waiting in line:
                waiting = None
            if not dropping:
                out.append(line)
            continue
        m = HEADER.match(line)
        if m:
            table = ".".join(parts(m.group(1)))
            out.append(line)
            continue
        k = KEYLINE.match(line)
        if k:
            key = ".".join(p for p in [table, *parts(k.group(1))] if p)
            dropping = key in UNUSED
            waiting = value_open(k.group(2).strip())
            if not dropping:
                out.append(line)
            continue
        out.append(line)
    new = "".join(out)
    after = set(flat(tomllib.loads(new)))
    expected = before - UNUSED
    assert after == expected, (f, sorted(expected ^ after)[:10])
    f.write_text(new, encoding="utf-8")
    print(f"{f.parent.name}: {len(before) - len(after)} keys removed")
