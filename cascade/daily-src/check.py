"""Check fact sentences for Clue Cascade.

Usage: python3 -I check.py facts.json   (a JSON array of strings)
Reads the game's word list from ../index.html.
A fact is puzzle-friendly when at least 4 distinct words (rank >= 60 in the
game's word list, i.e. not ultra-common like 'the') can be hidden.
Prints a summary and every failing fact with its hideable-word count.
"""
import json, re, sys, os
page = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'index.html'), encoding='utf-8').read().split('\n')
line = next(l for l in page if l.startswith('start({'))
words = list(json.loads(line[len('start('):line.rindex(')')]).keys())
rank = {w: i for i, w in enumerate(words)}
def hideable(s):
    out = set()
    for t in re.findall(r'[A-Za-z]+', s):
        r = rank.get(t.lower())
        if r is not None and r >= 60 and len(t) > 1:
            out.add(t.lower())
    return out
facts = json.load(open(sys.argv[1]))
bad = []
for f in facts:
    n = len(re.findall(r"\S+", f))
    h = hideable(f)
    problems = []
    if len(h) < 4: problems.append(f'only {len(h)} hideable words')
    if not 7 <= n <= 20: problems.append(f'{n} words (want 7-20)')
    if not re.fullmatch(r"[A-Za-z0-9 ,.'’:\-%()]+", f): problems.append('unusual characters')
    if problems: bad.append((f, problems))
print(f'{len(facts)} facts, {len(facts)-len(bad)} ok, {len(bad)} need work, {len(set(facts))} unique')
for f, p in bad: print(' -', '; '.join(p), '|', f)
