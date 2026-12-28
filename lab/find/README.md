# FIND THIS LINE

Three ways to ask 2,265 shots from 979 films a question without words.

- **Draw** a line: it is found as the outline of something, or as the path something travels (`find.js`, `moves.js`).
- **Your picture**: shows the shots composed most like it (`compose.js`: which way edges run in each part of the frame, light and dark, and how far the main outlines lie on each other). Trace anything in it to look for that. Your pictures and films join the pool, stay in this browser, and are never sent anywhere (`edges.js` reads them the way the archive was read).
- **Head**: turn a 3D head and see everyone whose head is turned like it (`head.js`). The head is the average of faces measured in these films, with a skull and neck added. 536 faces.

`a/`: edges, tones and movements for 6,387 stills. `s/`: small pictures, end to end; `pics.json` says where each lies.

**The clips (`v/`, 200 MB) are not in this repository**, so opened films do not play from a checkout; everything else works. `make/shots_from.json` lists the source of each added shot, and `make/get.py`, `clips.py`, `pack.py` rebuild them. The `make/` scripts carry the scratch paths they were run with; `*_first.py` made the first 851 shots.

Known limits: composition is strong for a picture with one clear form and loose for a busy one. Faces in your own pictures are not read. Movements in your own films are not tracked. Every film is marked public domain on its movingimagearchive.com page; that is the archive's statement, not legal clearance.
