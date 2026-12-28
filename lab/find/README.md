# FIND THIS LINE

Draw any line. The page finds it in 851 shots from 455 films: as the outline of something, or as the path something travels. Open one to play it; trace anything in it to go looking for that.

- `find.js`: slides the drawn line over every still at every place and six sizes, and asks whether the picture's edges run along it. Busy pictures are marked down.
- `moves.js`: compares the line with 996 tracked movements, in order and direction.
- `worker.js`, `app.js`, `index.html`: the page. Serve the folder over http.
- `a/`: 2,799 stills with their edges, and the movements. `v/`: the clips, eight to a pack.
- `make/`: `edges.py`, `clips.py`, `pack.py` build the data; `node.js` + `sheet.py` try twelve or more shapes and lay out what they find. They carry the scratch paths they were run with.

The page never knows what is in a picture. Lines are never turned to fit. Every film is marked public domain on its movingimagearchive.com page; that is the archive's statement, not legal clearance.
