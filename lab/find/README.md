# FIND THIS LINE

Four ways to ask 2,448 shots from 1,004 films a question without words.

- **Draw** a line: it is found as the outline of something, or as the path something travels (`find.js`, `moves.js`).
- **Your picture**: shows the shots composed most like it (`compose.js`: which way edges run in each part of the frame, light and dark, and how far the main outlines lie on each other). Trace anything in it to look for that. Your pictures and films join the pool, stay in this browser, and are never sent anywhere (`edges.js` reads them the way the archive was read).
- **Face**: turn a 3D head, or give it one of six expressions, and see everyone who looks like that (`head.js`, `moods.json`). The head is the average of faces measured in these films; each expression is what the films' own clear faces do to it (`make/headx.py`). 964 faces.
- **Love**: move two heads nearer or apart and see pairs of people who stand that way, with their bodies drawn (`pairs.json`, `make/pose.py`, `make/pairs.py`). Ranked by gap between heads, a hand on the other's body, and facing each other.

`a/`: edges, tones and movements for 6,860 stills. `s/`: small pictures, end to end; `pics.json` says where each lies.

**The clips (`v/`, 213 MB) are not in this repository**, so opened films do not play from a checkout; everything else works. `make/shots_from.json` and `shots_from_love.json` list the source of each added shot, and `make/get.py`, `clips.py`, `pack.py` rebuild them. The `make/` scripts carry the scratch paths they were run with; `*_first.py` made the first 851 shots.

It reads shapes, not feelings: a smile may be polite, and leaning together may be work. About 180 shots were gathered for this and picked by eye, and shots where the camera only made strangers look close were taken out by hand (`pairs_bad.json`). Bodies are read with RTMO, faces with MediaPipe. Sapiens was tried and gave blank results in the copy used.

Known limits: composition is strong for a picture with one clear form and loose for a busy one. Faces in your own pictures are not read. Movements in your own films are not tracked. Every film is marked public domain on its movingimagearchive.com page; that is the archive's statement, not legal clearance.
