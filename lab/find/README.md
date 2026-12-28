# FIND THIS LINE

Four ways to ask 2,585 shots from 1,016 films a question without words.

- **Draw** a line: it is found as the outline of something, or as the path something travels (`find.js`, `moves.js`).
- **Your picture**: shows the shots composed most like it (`compose.js`: which way edges run in each part of the frame, light and dark, and how far the main outlines lie on each other). Trace anything in it to look for that. Your pictures and films join the pool, stay in this browser, and are never sent anywhere (`edges.js` reads them the way the archive was read).
- **Facing**: turn a 3D head and everything facing that way turns up: people (977 faces) and 190 things with a front, such as cars, trains, horses, dogs, planes, chairs, a searchlight (`things.json`). The little car in the row shows things only. The six expressions show people only (`head.js`, `moods.json`, `make/headx.py`).
- **Love**: move two heads nearer or apart and see pairs of people who stand that way, with one glowing outline round the two (`pairs.json`, `make/pose.py`, `make/pairs.py`, `make/outline.py`). Ranked by gap between heads, a hand on the other's body, and facing each other.

How a thing gets its facing: found with D-FINE (`make/things.py`), read with Orient-Anything on the crop and on its mirror image, which must give the mirrored answer (`make/facing.py`), then the ones that were plainly right were picked by eye (`make/csh.py`). Its arrow is turned into the same 3 x 3 turn the heads use, so one number compares a horse with a face. Outlines are SlimSAM (`make/tout.py`), a few by colour (`make/tgrab.py`).

How the outlines are cut and checked: SAM 2.1 large is asked four ways for each person or thing (box, points on them, points *not* on them, in different mixes: `make/recut.py`), and keeps the answer the others agree with most. How far the four agree is stored as the last number of each row (-1: asked by hand, `make/hand.py`). Then every one was looked at. Of 212 pairs, 31 looked wrong: 25 of the 53 that agreed under .95 and 6 of the 159 above it. So agreement says where to look first, not what is right. **Check the outlines** (or `#check`) shows them all, least certain first; tap the wrong ones and copy the list. This replaces the SlimSAM outlines.

Models: SAM 2.1 (Apache 2.0, Meta), Orient-Anything (CC BY 4.0, Zehan Wang and others), D-FINE, SlimSAM, RTMO, MediaPipe (Apache 2.0).

`a/`: edges, tones and movements for 7,229 stills. `s/`: small pictures, end to end; `pics.json` says where each lies.

**The clips (`v/`, 223 MB) are not in this repository**, so opened films do not play from a checkout; everything else works. `make/shots_from.json` and `shots_from_love.json`, `shots_from_thing.json` list the source of each added shot, and `make/get.py`, `clips.py`, `pack.py` rebuild them. The `make/` scripts carry the scratch paths they were run with; `*_first.py` made the first 851 shots.

It reads shapes, not feelings: a smile may be polite, and leaning together may be work. About 180 shots were gathered for Love, and 137 for things, and picked by eye, and shots where the camera only made strangers look close were taken out by hand (`pairs_bad.json`). Sapiens was tried and gave blank results in the copy used.

Known limits: things are few from behind and from above; an animal's arrow is its body more than its head; an outline belongs to one moment and does not follow the film. composition is strong for a picture with one clear form and loose for a busy one. Faces in your own pictures are not read. Movements in your own films are not tracked. Every film is marked public domain on its movingimagearchive.com page; that is the archive's statement, not legal clearance.
