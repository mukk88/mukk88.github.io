# Clue Cascade daily puzzles

`../daily.js` holds 1,000 pregenerated puzzles. The page picks one per day
(midnight Singapore time) and cycles through all 1,000 before repeating.

To change the facts:

1. Edit `facts.json` (one sentence per entry).
2. Check them: `python3 check.py facts.json`
3. Regenerate (run from the `cascade` folder): `node daily-src/gen.mjs index.html daily-src/facts.json daily.js`
4. Commit `facts.json` and `daily.js` and push.

Regenerating reshuffles the order, so the puzzle shown on a given day will change.
