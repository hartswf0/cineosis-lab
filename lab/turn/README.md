# SECOND HAND

A 66-second film cut from public-domain archive footage. The strongest line in every picture is the hand of a clock, and every cut is a tick. Open `index.html` through a web server, or play `second-hand.mp4`.

**Warning: from about 36 s the picture flashes up to 7 times a second.** That is over the usual safety guideline of 3. The page asks before it plays; the bare mp4 does not.

| part | starts | what happens |
|---|---|---|
| Tick | 0:00 | a street clock at noon, then 30° a cut, once round |
| Quicken | 0:22 | 15° a cut; every shot as long as the one before it or shorter |
| Fuse | 0:34 | down to two frames a shot, so the ticks become one sweep |
| Jam | 0:44 | the line stops upright; the world goes on changing behind it |
| Turn | 0:47 | silence, and one uncut shot from *Friendship Seven* (1962): a man takes a bar from 12 to 3 |
| Rest | 0:58 | the sea, heard under the man, is seen; the line is the horizon |

Rules: crop only. No shot is rotated, mirrored, slowed, zoomed or dissolved.

## Files

- `cut.json` frame-accurate cut list; `second-hand.edl` the same for an editor
- `LEDGER.md` every shot, its film, maker, rights statement and source page
- `verify.json` measurements of the finished file
- `authored.json` choices made by hand: fixed and pinned shots, and every refused shot with the reason
- `hi/` four shots re-taken from the archive's larger originals; `render.py` uses these in place of the small clips
- `index/` the measured pool the cut is chosen from

Rebuild the cut from this folder (`mkdir media`; clips download as needed):

    cp index/checked.json new.json.checked.json
    python3 settle.py index/line.jsonl index/rights.json index 170445_1661766.mp3 new.json media 1
    python3 render.py new.json new.mp4 media
    python3 verify.py new.mp4 new.json index/rights.json new-verify.json

`scan_line.py` and `onscreen.py` made the index. `export.py` writes the page data and also needs the crop pictures that `onscreen.py` saves, which are not kept here.

## What is known, and how

**Measured on the finished file** (`verify.json`): 1,582 frames, as planned. 162 shots from 157 films, no shot used twice. No film without a public-domain statement. No mirrored or rotated shot. No cut hidden inside a shot. Typical error of the line against the clock, measured by a second method: Tick 3.3°, Quicken 3.3°, Fuse 1.8°, Jam 0.9°. Ticks land a median of 4.9 ms from their cut. Loudness -19.4 LUFS. The same shots come out when the cut is rebuilt from `index/`.

**Fixed by construction**: from the first shot to the jam, no shot is longer than the one before it.

**Judged** by reviewers who did not make the film. They were AI agents working from still frames, strips and sound measurements.
- An early proof was compared blind with the same shots shuffled. The ordered one was picked out as organised.
- A full earlier cut failed on escalation: a held rocket shot stopped the run. The score was rewritten to remove it.
- The next cut was preferred to that one (about 90% sure). Escalation, the jam, the release and the sound structure were met. The single sweep was only partly met.
- After the weak shots it named were replaced, the cut was preferred again in a blind comparison (about 65% sure). The sweep was still only partly met.
- Three shots with faces were then replaced on that reviewer's advice. **This last change was measured and looked at by its maker, but not reviewed again.**
- The four sharper shots came after that. Framing, length and sound are the same, and every other frame is unchanged apart from compression. They were measured and looked at by the maker only.

**Unknown**: nobody has watched the film at speed or listened to it. Whether the two-frame passage truly fuses into one moving hand is for an eye to say.

## Limits

- Most clips are small (320×240) and enlarged to 960×720, so the picture is soft. The noon clock, one pair of chimneys, the man and the sea come from larger originals (512×384 and 720×480) and are visibly sharper than the shots around them.
- "Public domain" is what the archive's pages say, not legal clearance.
- The opening clock is placed at noon by hand; the line measure is pulled off it by the rest of the dial and reads about 17° out. The windmill at 0:12 reads 15° out.
- A few films appear twice, in different shots: Berlin: Symphony of a Great City; Eagle Has Landed: The Flight of Apollo 11; This Is My Railroad (Part I); Town Day 2014; Friendship Seven.
- The wall on the page sorts 785 of the measured crops by angle, meaning, light and life. It is its own page and does not change the lab's `#wall`. Pose, V-JEPA and depth measures from the brief were not built.

Tick: Freesound 170445, "TicTac of a wall clock", CC0. Under the ticks runs the hiss of one old optical soundtrack.
