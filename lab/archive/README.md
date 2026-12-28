# Cineosis Archive

Serve the repository root over HTTP. Open `lab/archive/`. The browser needs no API key. The source of truth is the ID order in records.json. All timeline links use the original shot IDs. The only public video material added here is the ICARO material in the adjacent Match and Cut Lab directories. Other clips use existing archive references.

## Use in another Lab page

Include `archive/archive.js` as a classic script on a page inside lab/. This resolves assets relative to the script, including on GitHub Pages.

```js
const archive = await CineosisArchive.open()
const ids = archive.filter("crop duster")
const shot = archive.shot(ids[0])
const idx = await CineosisArchive.images()
const cosines = idx.scores(shot.k)
const motion = await CineosisArchive.motion()
const position = motion.lookup.get(shot.k)
```

`archive.filter` returns numeric row positions. `archive.shot` accepts a numeric row or a string ID. Persist the ID. Each row points to the original collection, source folder, origin time and clip URI. A null start or duration is unknown. The 394 additional Aspect rows only specify a relative observation time. Flags 1 and 2 mean local still and local clip. Flags 4 and 8 mark WYGWYL and an existing sign reading. Field names, shard lengths and digests are in catalog.json. Source attribution matches are tentative. Do not treat a folder count as a distinct film count.

## Reproduction

The checked-in records, matrices, packed motion observations and hashes restore the same search state without downloading the films. From the repository root run the following with Python 3 and NumPy.

```sh
OPENBLAS_NUM_THREADS=2 python lab/archive/build.py
python lab/archive/verify.py
```

This preserves the original Markov and full Odyssey matrix order and appends the 696 supplement IDs in supplement.json order. Each ID carries the SHA-256 of its thumbnail bytes. Re-encoding the supplement from verified input images is optional. Use encode.py with a local OpenAI CLIP ViT-B/32 checkpoint in Hugging Face PyTorch format. The image transform takes the shorter side to 224 pixels with bicubic resampling and uses the center crop. The output is unit normalized, multiplied by 150 and rounded to signed bytes. Retain the published binary for bit-exact recovery. Floating point kernels and thumbnail hosts may change.

For additional motion observations, scan.py takes a candidate count and an output directory. It uses the existing Lab source-attribution candidates, with a public-domain label and alignment score at least 1.0, and reads only the video channel. Original files are temporary. The compact measurements contain no audio. Before a new run, confirm permissions and budget for network use. This release used up to 3.6 MB per clip and one pass over 1,800 candidates. Decode and sampling depend on OpenCV. A new scan can change the set if upstream media or availability changes.

```sh
python lab/archive/scan.py 1800 new_signals
python lab/archive/motion.py original_signals new_signals
```

The first argument to motion.py can also be a directory containing the published motion.json and motion.bin to retain the original 1,080 measurements. To reconstruct those raw measurements instead, sample the videos named in match/index.json by source hash at frame round(j × fps / 6), convert to grayscale, area-resize to 160 × 120, then use signals.scan. Store each array as features in a NumPy NPZ with the original fps, named by its source SHA-256. The second pass used half-tick phase and a 64 × 48 input. The angular estimates describe 2D optical flow. They describe image-plane movement only. Motion comparison is label-free. Titles and attribution participate in filtering and exclusion only.

## Checks

The wall registers 36,840 IDs. The general Markov composer adds the full Odyssey pool by default and preserves explicit collection requests. For an unchanged Markov pool use SH.load({libraryOnly:true}) before first load. Historical edits use their stored source IDs and timing. No migration of stored edits is required. The Compare player and full clips are muted. Visual search has optional audio on ICARO frame sheets. ICARO Match uses its own sound bank from the existing Schism directory.

The shot index is measured and reproducible. Device testing used Chromium at phone and desktop viewport sizes. No complete human viewing pass or item-level license clearance is implied.


## Visual search

Open `lab/archive/` to start from an eye, or pass the shot ID, for example `?view=focus&id=f6076ebb-7c18-5dba-bb23-d27478b7aad3&mode=flow`. Visual searches accept picture, motion, schism, flow, heat and shape. In the two motion modes, t is a zero-based offset in sixths of a second. Old links with explicit pairs, filters or time searches continue to open `compare.html`. The menu also links there. Pins and scale live in the browser on this device. Share copies the current search. Export writes a JSON list of kept shots with original IDs and positions.

The overview has 120 groups. A first pass centers the original normalized picture vectors, builds spherical clusters and orders them by neighboring centroids. All 36,840 rows are reachable. Within each group a different source folder comes first where possible. Thumbnails are chosen near the centers with preference for local stills, public-domain labels and ICARO measurements. The overview rearranges the first 24 groups for visual variety. The opening picture and that arrangement are editorial choices. Results are computed without object names.

The 32 nearest cross-film picture IDs for each row are stored in near.bin, row major little-endian uint16. On the opening overview the side cards prefer locally packed results from the top 24. Matches preserves rank. Full picture, motion and Schism queries use search.js in a Web Worker. Flow, Heat and Shape use separate 512-byte slices from the ICARO tune.bin. The ICARO composites cover three seconds. The active diagram and the small tiles show the largest panel of each composite. These searches do not substitute an appearance vector when measurements are absent. A plus badge marks a measurement preview from a related shot. Tapping it asks the viewer to choose an eligible image. bridge.bin has two little-endian uint16 indices per shot, one into measured motion and one into ICARO. The chooser then expands the set, requiring a tap before changing the focus.

Run these commands after rebuilding the shared archive. NumPy and Pillow are required. Keep the checked-in index for an exact restoration, because different BLAS or image codec versions can change boundaries, ties or compressed bytes.

```sh
python lab/archive/constellations.py
python lab/archive/make_thumbs.py
python lab/archive/verify_visual.py
```

The verifier checks the partition, cross-film exclusions, both binary hashes, ICARO ID order, linked measurement eligibility, and sampled rankings against fresh full comparisons. Thumbnails in the four WebP sheets are previews of existing Lab stills and ICARO diagnostic boards. No added footage, reflection or object annotation is needed. Frame-sheet previews use the original orientation and 12 fps cadence. The 16 source audio excerpts are marked on playback. The others use synthesized noise shaped by levels or motion. Source labels remain provisional.
