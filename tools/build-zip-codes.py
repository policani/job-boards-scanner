"""Rebuild the scanner's ZIP code table (ZIP_CODES in job-boards-scanner.html).

Usage: python tools/build-zip-codes.py GAZETTEER.txt ZCTA_COUNTY.txt

Both files are public domain, from the U.S. Census Bureau:
  GAZETTEER.txt    www2.census.gov/geo/docs/maps-data/data/gazetteer (ZIP Code Tabulation Areas)
  ZCTA_COUNTY.txt  www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520 (tab20_zcta520_county20_natl)

Each state is one string: its first ZIP code, then five characters per ZIP code. They are the step from
the ZIP code before it, then
latitude in steps of 0.01 degree and longitude in steps of 0.015 degree, two characters each. A step
of 89 or more adds "~" for each 89. Places are within about half a mile.
"""
import csv
import re
import sys
from pathlib import Path

ALPHABET = "".join(c for c in map(chr, range(33, 126)) if c not in "\"\\<&")[:89]
STATES = dict(zip(
    "01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56".split(),
    "al ak az ar ca co ct de dc fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy".split()))


def pair(value: int) -> str:
    assert 0 <= value < 89 * 89, value
    return ALPHABET[value // 89] + ALPHABET[value % 89]


def main(gazetteer: str, counties: str) -> None:
    share: dict[str, dict[str, int]] = {}
    with open(counties, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f, delimiter="|"):
            state = STATES.get(row["GEOID_COUNTY_20"][:2])
            if row["GEOID_ZCTA5_20"] and state:
                by = share.setdefault(row["GEOID_ZCTA5_20"], {})
                by[state] = by.get(state, 0) + int(row["AREALAND_PART"])
    states: dict[str, list] = {}
    skipped = 0
    with open(gazetteer, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f, delimiter="|"):
            row = {k.strip(): v.strip() for k, v in row.items()}
            by = share.get(row["GEOID"])
            if not by:  # Puerto Rico and the island territories are not on the scanner's map
                skipped += 1
                continue
            states.setdefault(max(by, key=by.get), []).append((int(row["GEOID"]), float(row["INTPTLAT"]), float(row["INTPTLONG"])))
    lines = []
    for state in sorted(states):
        rows = sorted(states[state])
        at, out = rows[0][0], [f"{rows[0][0]:05}"]
        for code, lat, lon in rows:
            step, at = code - at, code
            out.append("~" * (step // 89) + ALPHABET[step % 89] + pair(round((lat - 15) / .01)) + pair(round((lon + 180) / .015)))
        lines.append(f'  {state}: "{"".join(out)}"')
    table = "const ZIP_CODES = {\n" + ",\n".join(lines) + "\n};\n"
    page = Path(__file__).resolve().parent.parent / "job-boards-scanner.html"
    html = page.read_text(encoding="utf-8")
    html, n = re.subn(r"const ZIP_CODES = \{.*?\n\};\n", lambda m: table, html, count=1, flags=re.S)
    if n != 1:
        sys.exit("ZIP_CODES was not found in the scanner.")
    page.write_text(html, encoding="utf-8", newline="\n")
    print(f"{sum(map(len, states.values())):,} ZIP codes, {len(table.encode()):,} bytes; {skipped} outside the states left out")


if __name__ == "__main__":
    main(*sys.argv[1:])
