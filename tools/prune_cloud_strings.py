#!/usr/bin/env python3
"""Remove strings for cloud, AI, billing and account-link screens that DocWize
does not have (they were only ever shown by Stirling's paid or cloud builds).

Removes whole TOML tables whose header starts with one of PREFIXES, in every
language file. Run from the repo root: python3 tools/prune_cloud_strings.py
"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent / "frontend/public/locales"
PREFIXES = (
    "admin.settings.ai", "admin.settings.mcp", "config.mcp", "desktopBilling",
    "localMode", "oauthConsent", "portal.accountLink", "portal.usage",
    "portal.billing", "portal.procurement", "settings.connectedInstances",
    "settings.connection", "settings.planBilling", "payment", "portal.enterprise",
)
HEADER = re.compile(r"^\[([^\]]+)\]\s*$")

def drop(name: str) -> bool:
    return any(name == p or name.startswith(p + ".") for p in PREFIXES)

# Single keys (in tables we keep) that only talk about the cloud service.
KEYS = re.compile(r"^(serverFolderNeedsConnection|blockedNeedsConnection)\s*=")

for f in sorted(ROOT.glob("*/translation.toml")):
    out, skipping, removed = [], False, 0
    for line in f.read_text(encoding="utf-8").splitlines(keepends=True):
        m = HEADER.match(line)
        if m:
            skipping = drop(m.group(1).strip())
            removed += skipping
        if not skipping and not KEYS.match(line):
            out.append(line)
    f.write_text("".join(out), encoding="utf-8")
    print(f"{f.parent.name}: {removed} tables removed")
