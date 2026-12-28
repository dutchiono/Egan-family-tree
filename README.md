# Extended family tree

A sourced, editable first pass at one extended family tree, transcribed from seven photographed sheets. Open [`family_tree.html`](family_tree.html) locally for the full connected tree. All 196 people are available in the searchable directory, including the original photo tree and researched Irish historical records. Family view connects named endpoints in individually evidenced relationship rows, with separate ancestor and descendant tracing; use the branch list or search to open a person and their sources. The viewer works offline when the `photos/` folder stays beside it.

## Contents

- `master_family.json`: person records, relationships, source photos, linked civil/census records, confidence flags, and source catalog.
- `people.csv` and `relationships.csv`: spreadsheet friendly exports.
- `branch_*.json`: separate transcriptions for each photo. The 3618–3620 images show overlapping versions of one handwritten sheet.
- `photos/`: seven source images.
- `research/COILBEE-IRISH-RECORDS-2026-12-27.md`: original civil-register and census references, discrepancies, and identity evidence.
- `REVIEW_QUEUE.csv` and `REVIEW.md`: candidate identity matches, nicknames, and unresolved relationships.
- `viewer_template.html` and `build_view.py`: build the standalone visual tree from `master_family.json` (`python3 build_view.py`).
- `build_tree.py` and `curate.py`: reproduce the original first transcription. Do not rerun these after editing the master JSON; they would overwrite subsequent corrections.

**Status:** 196 people, 276 recorded connections. The original photo transcriptions remain intact; the Irish ancestors and all ten children of John Egan and Ellen Dee are now linked to original birth registers, with additional Pennsylvania index corroboration. Five of Mary Patricia’s older siblings and ten distinct children in Michael Daly/Mary Murphy’s family (six civil birth records, four census-only) are now accounted for with civil or census sources; census household evidence is distinguished from biological proof. Evidence flags distinguish original civil records (`documented`), family obituaries (`secondary`), legible original family-photo transcription (`clear`, not independently verified), and unresolved links (`tentative`). The new candidate identity between Irish and American John Egan is not a proven merge or parent link. Search the Irish record or use the branch list; the directory lists each person exactly once and the viewer makes both named endpoints of every recorded connection explicit. See [the Irish research log](research/COILBEE-IRISH-RECORDS-2026-12-27.md) and [review queue](REVIEW.md) for unresolved proof points. No new living-person demographics are published. See [maternal Bittner / Freund research](research/BITTNER-FREUND-2026-12-28.md) for the newly sourced deceased maternal branch and its limitations.

## Editing

Use stable person IDs. Update `master_family.json` for a corrected person or relationship, cite a photo or family source, and regenerate CSV/viewer outputs as needed. Do not replace a tentative edge with a documented relationship until an original record confirms it; source-cited obituaries remain secondary evidence. Do not merge people by name/year alone. Some people here are living, including children; use care when sharing excerpts outside this repository.

## Hosted viewer

The owner-authorized public, no-login hosted copy at [familytree.miono.live](https://familytree.miono.live/) is published from a specific verified Git commit. Only the generated viewer and its original source photographs are served. The viewer contains family data, including living people. No repository checkout, raw JSON or CSV is served. The server disables caching and asks search engines not to index it; public access is not a privacy boundary.

Run the offline desktop/mobile interaction check with `node tests/viewer.e2e.cjs` using Playwright and Chromium (optionally set `PLAYWRIGHT_MODULE` and `CHROMIUM_BIN` to existing local installations).

Run `python3 tests/source-integrity.py` to verify canonical IDs, source distinctions and CSV parity.
