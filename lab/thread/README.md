# Pull a thread

One clip plays. Follow something in it with a finger, and films that move the same way travel in, sewn together by one yellow line.
Pull the line to the edge to keep it as a small living icon; drop it on any other clip to ask where the same thing happens there.

Live: https://claude.ai/artifact/3CBQjceuSxWmtQ7CUqDj7B

- `app.js`: the table: cards, thread, edge icons, one shared clock.
- `match.js`, `moves.js`: how alike two movements are. `find.js`, `worker.js`: finding a drawn line in the stills.
- `moves.json`: movements. The first 109 were checked by eye (a noun is stored only to keep matches different); the falling tree's line was tracked by hand.
- `shots.json`: 2,585 shots and where each sits in the film files.
- Not here: `v/` (249 MB of film) and `a/` (the edges, 9 MB; made by `lab/find/make`). `make/pack.py` builds them from Find this line.
- `make/t*.js`: browser tests, phone and desktop.

Pull Across (`lab/pullacross`) is untouched.

## Your own photos and films

- `own.js` opens a file, keeps it in the browser's own storage (nothing is uploaded) and reads it frame by frame.
- `eyes.js` is the worker that does the seeing: `track.js` for films (points, camera, small fast things), `edges.js` and `lines.js` for photos.
- A line found in a still is laid on the edge that is really there (`snap`), and dropped if there is none.
- `make/own/` holds the browser checks. They expect the page on port 8797 and your own media in a `test/` folder, which is not in the repo.
