# Thread Count

Draw one line on a picture. 831 old films are searched for the same line, and you score by how much of it is really there.
The best five (six on a wide screen) come to the table, sewn together. You pick one: it gives its points, and it is the next picture to draw on.

**Points** = % real x long x twisty x match cut x chain (x2 if your line follows something real in your picture too, x1/2 if you drew the same shape before).

- **% real**: the line is 64 stitches. A stitch holds if the found picture has a clear edge there running the same way, and its neighbours hold too. Solid colour held, thin white did not. Under 50% the thread snaps: no points, chain gone.
- **Match cut**: up to x1.5 when the line is found where you drew it, at the size you drew it.
- **Chain**: x1, 1.5, 2, 2.5, 3, 4. 

**Ways to play**: alone (six lines); one phone passed round (2 to 6, one shared thread); a room on everyone's own phone (2 to 6, same picture for all, best line leads on, two players on the same film both double); a dare link.

Rooms connect phones directly (WebRTC). The free public PeerJS server only introduces them. Names, lines and points go between the players' phones; nothing is stored. Some strict networks block this.

- `score.js`: what a line is worth. `worker.js`, `find.js`, `edges.js`, `lines.js`: the search. `app.js`: the game. `net.js`: rooms.
- `v/N.bin`: one film clip and its stills in one file. `edges*.bin`: every still as edges. `films.json`: titles, years, sources.
- `peer.js` is PeerJS 1.5.5, `qr.js` is qrcode-generator, both MIT.
- `make/`: how it was packed, and the browser checks (page on port 8801, a local PeerJS server on 9017).
