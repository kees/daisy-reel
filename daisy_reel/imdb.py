# Copyright (C) 2026 Brian Murray
# SPDX-License-Identifier: GPL-3.0-or-later
"""Billed cast and crew from IMDb's daily non-commercial datasets.

https://developer.imdb.com/non-commercial-datasets/ - personal, non-commercial use.
"""
import gzip
import json
import re
import shutil
import urllib.request
from bisect import bisect_left
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE = "https://datasets.imdbws.com/"
FILES = ("title.principals.tsv.gz", "name.basics.tsv.gz")
ROLES = {"actor": "cast", "actress": "cast", "self": "cast", "director": "director",
         "writer": "writer", "composer": "composer", "cinematographer": "cinematographer",
         "editor": "editor"}

# IMDb files "Batman created by" and "based on the novel by" under writer too. Only
# people who worked on the script count, or comic creators would link everything.
WROTE = re.compile(r"\\N$|writer|written|(original |additional )?(screen ?play|story|writing)( by| and|$)|screen story|adaptation")


def download(cache, refresh=False):
    def get(name):
        target = Path(cache) / name
        if refresh or not target.exists():
            partial = target.with_suffix(".part")
            request = urllib.request.Request(BASE + name, headers={"User-Agent": "daisy-reel/1.0"})
            with urllib.request.urlopen(request, timeout=60) as response, open(partial, "wb") as out:
                shutil.copyfileobj(response, out, 1 << 20)
            partial.replace(target)
        return target
    with ThreadPoolExecutor(2) as pool:
        return list(pool.map(get, FILES))


def scan(path, wanted):
    """Yield split rows whose first column is in wanted.

    The files run to 100M lines but are sorted by id, so a block whose id range
    holds nothing wanted is skipped unparsed. Any block found out of order is
    parsed in full.
    """
    ids = sorted(int(w[2:]) for w in wanted)
    wanted = {w.encode() for w in wanted}
    number = lambda line: int(line[2:line.index(b"\t")])
    previous, tail = -1, b""
    with gzip.open(path, "rb") as f:
        f.readline()
        while True:
            block = f.read(1 << 19)
            data = tail + block
            if not data:
                return
            if block:
                cut = data.rfind(b"\n") + 1
                data, tail = data[:cut], data[cut:]
            else:
                tail = b""
            if not data:
                continue
            body = data.rstrip(b"\n")
            first, last = number(body), number(body[body.rfind(b"\n") + 1:])
            in_order = previous <= first <= last
            previous = last
            if in_order:
                at = bisect_left(ids, first)
                if at == len(ids) or ids[at] > last:
                    continue
            for line in body.split(b"\n"):
                if line[:line.index(b"\t")] in wanted:
                    yield line.decode().split("\t")


def fetch_credits(cache, tconsts, refresh=False):
    """[(tconst, role, nconst, name, character)] in billing order."""
    principals, names = download(cache, refresh)
    rows = []
    for tconst, order, nconst, category, job, characters in scan(principals, tconsts):
        if category in ROLES and (category != "writer" or WROTE.match(job)):
            character = "" if characters == "\\N" else ", ".join(json.loads(characters))
            rows.append((tconst, int(order), ROLES[category], nconst, character))
    rows.sort(key=lambda r: r[:2])
    people = {r[0]: r[1] for r in scan(names, {r[3] for r in rows})}
    return [(t, role, n, people[n], ch) for t, _o, role, n, ch in rows if n in people]
