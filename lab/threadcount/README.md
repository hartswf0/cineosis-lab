# Thread Count

**Draw one line. Pull a century through it.**

Draw a line on a picture. The game finds the same line in 10,592 shots from 1,329 old films. (The older games in `reels.html` use 4,992 of them, and your own photos and films.) Three films have it. Tap one: you get its points, and you draw on it next.

**Pages**
- `index.html` (`chain.js`, `comic.js`): the game that opens. It was called Chain while it was a test. See "Chain" below.
- `reels.html`: Eight Reels, play with friends, your own photos, and the older games (`?game=…`).
- Old links still work: `index.html` sends `#room=`, `#dare=` and `?game=` to `reels.html`, and `chain.html` opens the front page.

**Eight Reels (`reels.html`)**
- Eight reels. The targets are 500, 900, 1,400, 2,100, 3,000, 4,200, 5,800 and 7,800 points. You have 4 turns in each reel.
- While you draw, the page shows how many films still have the line. A longer line gets more points. If no film has it, your streak ends. After reel 1, the second miss in a reel, and each miss after it, also uses 1 turn.
- 2 hearts. If you have no turns left, you lose 1 heart and get 2 more turns.
- If the line follows a real edge, you get 2 times the points.
- After each reel, three films play and show three rewards: a line goes round a clock and the points double. Tap one. The rewards are a round line, a straight line, a sharp corner, a person, and 1 more heart. A hand then draws that shape once on the next picture, and its sign lights up when your line has the shape. `cards.json` holds the films for this.
- Somebody wears glasses: tap the face to find faces that look the same way. Once in each reel.
- The music opens up with the streak. Each reel has a new song and a new colour.
- *Play with friends*: share one phone, or use your own phones.

The words on screen follow Simplified Technical English: short, active, one instruction in a sentence.

**The older games** are still here, with all five needles: add `?game=quilt`, `?game=snaps`, `?game=wander` or `?game=thread` to the address of `reels.html`. The rest of this page is about them and about how it all works.

One picture, five needles. Whatever you ask with a needle is looked for in 4,992 shots from 1,300 old films, and in your own photos and films. The best five (six on a wide screen) come to the table, sewn together. You pick one: it gives its points, and it is the next picture to pull from.

**Needles**
- **Line**: draw a line; found as an edge in other pictures.
- **Move**: draw a movement; found as something that travels that way, at that pace.
- **Look**: turn the head (or the little car, or pick an expression); found as people and things facing that way, or with that face.
- **Two**: move two heads near or apart; found as two people who stand like that.
- **Whole**: tap the picture; found as pictures built alike: which way the edges run in each part, light and dark, main outlines.

Look only works when someone (or something with a front, like a car) is in the picture, and Two when two people are. `who.json` says who is on every still.

**Twist** lays two or more needles on one picture. Only pictures that have them all are left. x2.5, x5, x9, x20 for 2 to 5 strands. With four or five, each needle has to hold less by itself (the pull still has to average 45% or 40%), and pictures that miss just one are offered too, marked "4 of 5", showing and paid for the strands they have.

**Tricks** multiply a pull, up to x15: match cut, eyeline, shot/reverse shot, close-up, flashback, flash forward, into colour, montage, Kuleshov, full spool. `tricks.js` has the rules. The line under the title says which one is open next.

**Games**: *Thread* (ten pulls), *Quilt* (nine patches that each want something different; fewest pulls wins), *Till it snaps* (asks for 4% more every three links, no repeats, three snaps), *Wander* (no score, no end). Thread can also be passed round one phone (2 to 6, one shared thread), played in a room (2 to 6 phones, same picture for all, best pull leads on, two players on the same film both double), or sent as a dare link.

**How to play**, at the top right, says it in three steps for the game and the needle in hand. It opens by itself the first time a game is chosen.

**Points** = % real x how rare it is (for lines: long x twisty) x match cut x chain x new needle (x1.5 when it is not the same needle as last time), x2 if your own picture does it too, x1/2 if you did the same one before. Under 50% the thread snaps.

- **% real**. Line: 64 stitches; one holds if there is a clear edge there running the same way and its neighbours hold too. A straight line has no shape of its own (hundreds of pictures would hold one at 100%), so the plainer a line is, the more its place, length and two ends count: stitches come undone where the edge sits elsewhere or runs on past yours. Move: how closely the path and its pace agree. Look: how many degrees apart (0 is 100%, 24 is 50%), or how strongly the face shows it. Two: how alike the gap between the heads is. Whole: likeness, scaled so that a chance pair falls under half. These are measures of shape, not of meaning.

**The film**: at the end the thread is cut into a short film. Each old clip plays, your line is drawn on it, the next clip plays inside the line, and the line opens until that clip fills the frame. Close the line into a loop and the film falls through it instead, down a tunnel of the same shape, onto what matched. A thread of four films or more ends with your line as a pair of glasses that eleven people from the archive take turns wearing, eyes always in the same place; anyone from your own thread goes first. Every cut is on a beat. Three tunes are played by the page itself, with the height of your line as the melody; one is a recording; or use a song of your own, whose beat is found in the browser. It saves as an mp4 made on your own device (or, on older browsers, recorded as it plays) and nothing is uploaded.

**Your own pictures** are read in the browser and kept in it (IndexedDB). They are never sent anywhere, and rooms and dares cannot carry them. A film gives 2 to 9 stills, and up to 14 seconds of it are watched for movement. Faces are read with MediaPipe, which is fetched from this folder (`face/`, about 14 MB) the first time you add something.

Rooms connect phones directly (WebRTC). The free public PeerJS server only introduces them. Names, pulls and points go between the players' phones; nothing is stored. Some strict networks block this.

- `app.js`: the table and the turns. `play.js`: the live search, misses, glasses, the band and the rewards. `reels.js`: the eight reels. `tricks.js`: who is there, tricks, twists, and the match cut. `needles.js`: the five ways of asking. `games.js`: the four games and the patches. `own.js`: your pictures. `score.js`: points. `net.js`: rooms.
- `movie.js`: the film and saving it. `tune.js`: the tunes and finding the beat. `mux.js`: [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) 5.2.2, MIT licence, © 2023 Vanilagy; loaded only when a film is saved. `snd/N.mp3`: the old film's own sound for clip N, cut at the same moment as the clip (made by `make/snd.py`); `quiet` in `films.json` lists the 824 clips that have none, mostly silent films. In the film it plays under the music, muffled through the stroke until the picture opens. `tunes/` and `cov/`: 50 seconds each of seven instrumentals by Cool Radio, from [moto](https://github.com/hartswf0/moto), and their album covers. `tunes/polka.mp3`: 42 seconds of “Pixel Peeker Polka – faster” by Kevin MacLeod (incompetech.com), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shortened.
- `turn/`: one still each of 54 people, with where their eyes are (made by `make/spot/people.py` and `turnset.py`). Faces are placed and turned, never warped or blended.
- `film/`: finished videos. `spot.mp4` is the 30-second ad (code in `make/spot/`); the others came out of the game. `no-circles.mp4` is made by `make/nocircles.js` from three search results that are not kept here.
- `font/`: Shantell Sans, under the Open Font License beside it.
- The film is cut to the song: `tune.js` holds how many notes are struck in each bar, busy bars get two shots, calm ones get one.
- `worker.js`, `find.js`, `edges.js`, `lines.js`, `whole.js`: the search. `shapes.js`: movements and heads. `eyes.js`, `track.js`: watching your own film.
- `v/N.bin`: one clip and its stills in one file. `edges*.bin`, `tones*.bin`: every still. `ways.json`: faces, pairs, things and movements. `films.json`: titles, years, sources.
- `peer.js` is PeerJS 1.5.5 and `qr.js` qrcode-generator, both MIT. `face/` is MediaPipe Tasks Vision (Google, Apache 2.0).
- `make/`: how it was packed, and the browser checks (page on port 8801, a local PeerJS server on 9017).

## Chain (test page: `chain.html`)

Draw a line, tap a face or tap a color. Up to three of them can be asked of one picture. The film you tap sets off films that show the same thing, and links that also share a color cost nothing, so color makes long chains. Each chain prints as a comic page.

- `kin.json`: which films set each other off. CLIP and a color histogram only decide the order. Every film under a word was looked at (`make/kin-words.txt`); FACE comes from the face finder. Made by `make/kin.py`.
- `make/ch.js`, `make/cs.js`: play it on several screens; failed lines, stray taps and double taps.

## The bigger archive (December 2026)

The game grew from 1,382 to 4,992 shots. The 3,610 new ones come from Cineosis (this lab): 426 films that were missing, and more shots of films already here. Films on painful or official subjects were left out. Shots 0 to 1381 keep their numbers, so old links, dares and rooms still open.

- All new films are marked public domain by the Internet Archive.
- Pictures: a machine chose 4,158; four reviewers then looked at each one and took out about 350. The word of each new link comes from that review. First and last frames were only screened by CLIP, and the flagged ones looked at.
- A new shot has one still. Only faces were found in them: the older games' pairs, things and movements know the first 1,382 shots only.
- `find.js` tests 32 places at once (one bit each). It gives exactly the same answers as before in half the time (`make/grow/same.js`).
- Chain: close matches come first, looser ones only if there are fewer than six films. A free color link must be a closer color than before, so that asking for more gives a longer chain (`make/bal.js`).
- `kin.json` also holds `first` (157 first pictures picked by eye, 42 of them in color), `cut` (when a clip changes to another shot, so a panel stops before it) and `skip` (stills too dark, blurred or doubled to use in Chain).
- `make/grow/`: the steps, in order: `sel`, `th`, `emb`, `sheet`, `final`, `get`, `proc`, `semb`, `build`, `cuts`, `cutpick`, `kin`, `ends`.

## The second store (December 2026)

Shots 4992 to 10671 live in their own repository, [threadcount-films](https://github.com/hartswf0/threadcount-films), served at `/threadcount-films/` on the same site. Only Chain uses them.

- The game opens with its own 4,992 shots. Then `More` in `chain.js` reads `more.json` (titles, links, faces, cuts) and three files of edges. If the store does not answer, the game goes on without it (`make/more.js`).
- `more.json` replaces the links of all shots (`kin`), so old films also set off new ones. When it changes, raise `More.v`.
- A phone with six or more cores looks through the new edges with three more workers. Others add them to the first three.
- A phone that saves data (`saveData`) does not fetch them, unless a link or a game with friends needs them.
- In a game on separate phones, each phone waits up to 9 seconds for `more.json`, so that all know the same films.
- Six reviewers looked at all 7,230 candidates and took out about 1,200; three looked at 1,761 first and last frames that differ from the still; two checked each word. All are listed as public domain by the Internet Archive.
- After a fresh critique: 54 shots that stood in the archive twice are hidden (`make/grow2/twins.py`); a film drops behind others each time it comes back (`late` in `chain.js`, `make/hint.js`); the search gets ready behind the first picture.
- For a test on this computer, put the store at `more/` beside `index.html`.
- `make/grow2/`: the steps that differ from `make/grow/`.

## You choose: line, color or face

- Three hand-drawn buttons by the picture. Color and face show only if the picture has them. Line: draw. Color: slide your finger, the color under it is the one you ask for. Face: tap the face.
- The fewer films have what you ask for, the more it is worth: `STEPS` in `chain.js` goes from ×2 (500 films or more) to ×20 (one film). The number changes while your finger moves.
- While the finger moves, the game looks at a quarter of the shots at a time (`peek`). When it rests, all four are done, and the count is the same as the result (`make/sk.js`).
- Face: tap the eyes (where the face looks) or the mouth (what it feels). The drawn glasses and lips are points on the head model, so they turn with it (`part`).
- A rare match never pays less than an easy one: `GIFT` sets how many free films a match gives, at least and at most (`make/fair.js`). The number on each stack of films is how many free films it brings.
- You can ask for up to three things. If no film has them all, you keep what you had, lose one step, and cannot add more in that turn.
- `chainFrom` prefers chains that end on a picture with color or a face, because that is the next picture. About three in four games start in color.

## The wall and the comic page

- `wall.js` shows one tiny picture for each film that still fits, oldest first. The others fall off, and those that stay grow. The tiny pictures are in `t0..t4.webp` here and `t0..t5.webp` in the second store (`make/thumbs.py`, 40 x 30 pixels, 1,024 shots on a sheet).
- The film you tap is the film that comes: the same card grows into the big panel (`take`, `held`). Each film comes in big, then goes to its place when the next one comes. A tap at any time brings all the rest at once. The last film grows into the next picture (`turn_`).
- The first picture does not wait for the lines of all films (7 MB). They come behind it, and a search waits for them (`Core`).
- To look at the motion: `make/rec.js` keeps every painted frame, `make/strip.py` puts them side by side.

## With friends

`friends.js` adds two ways to play Chain together. Players are colours.

- **One phone** (2 to 4 players): players pass the phone. A page that beats the last player's page steals half of it.
- **Each phone** (2 to 6 players): one phone opens a room (QR code, 4 letters, or `#play=CODE`). All draw on the same picture for 45 seconds, 6 turns. A friend's line shows on your picture: tap it to use it, and its owner gets 500. The same film as a friend is ×2. The winner's last film is the next picture.
- The first phone counts the points. It trusts what each phone reports, so a changed page could cheat. If it reloads, the game comes back; if it leaves, the game ends for all.
- Tests: `make/fp.js` (one phone), `make/fr.js` (rooms; `late`, `drop`, `host`, `bye`, `nap`, `reload`), `make/hd.js`, `make/en.js`.

## The film, again and out

- `send.js` makes the file, keeps the last one on this phone, and shares it. Both games use it. Nothing is uploaded.
- The file is made while the first showing runs, so one tap on Send shares it. A new game does not stop it.
- `comic.js` turns a game of Chain into a film: the best four chains, on the beat of the record.
- The first frame is a whole page, because it is the picture that people see when the film is sent.
- Tests: `make/cf.js`, `make/ot.js`, `make/crit.js` (Chain), `make/crm.js` (main game).

## Link preview

`card.jpg` (1200 × 630) is the picture that shows when someone shares the link. It is a screenshot of `make/card/card.html`. When it changes, raise the number after `card.jpg?` in both pages. `make/logo.js` checks that the first screen's line fits on seven screen sizes.
