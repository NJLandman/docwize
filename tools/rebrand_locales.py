#!/usr/bin/env python3
"""Replace the old product name with DocWize in every language file.

Only values change; TOML keys and section headers are left alone so the
screens still find their strings. Run from the repo root:
    python3 tools/rebrand_locales.py
"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent / "frontend/public/locales"
KEY = re.compile(r'^(\s*(?:"[^"]*"|[A-Za-z0-9_.\-]+)\s*=\s*)(.*)$', re.S)

RULES = [
    (re.compile(r"Stirling[\s-]?PDF,? Inc\.?"), "NJ Landman"),
    (re.compile(r"Stirling[\s-]?PDF", re.I), None),  # handled by case below
    (re.compile(r"stirling", re.I), None),
]

def same_case(word: str) -> str:
    if word.isupper():
        return "DOCWIZE"
    if word.islower():
        return "docwize"
    return "DocWize"

# Old name written out in other scripts (Tibetan, Malayalam) and one typo (Azerbaijani).
SPELLED = re.compile(
    r"(?:སི་ཊར་ལིང་|സ്റ്റെർലിംഗ്|Stringling)(?:-?(?:PDF|པི་ཌི་ཨེཕ་))?"
)

def fix(value: str) -> str:
    value = SPELLED.sub("DocWize", value)
    value = RULES[0][0].sub(RULES[0][1], value)
    value = RULES[1][0].sub(lambda m: same_case(m.group(0).split()[0].split("-")[0]), value)
    value = RULES[2][0].sub(lambda m: same_case(m.group(0)), value)
    return value

def main() -> None:
    total = 0
    for f in sorted(ROOT.glob("*/translation.toml")):
        out, n = [], 0
        for line in f.read_text(encoding="utf-8").splitlines(keepends=True):
            if line.lstrip().startswith("["):
                out.append(line); continue
            m = KEY.match(line)
            head, body = (m.group(1), m.group(2)) if m else ("", line)
            new = fix(body)
            n += new != body
            out.append(head + new)
        f.write_text("".join(out), encoding="utf-8")
        total += n
        print(f"{f.parent.name}: {n} lines")
    print("total lines changed:", total)

if __name__ == "__main__":
    main()
