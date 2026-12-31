# Look at every picture on your contact sheets
Sheets: /tmp/claude-0/s/267548595198/scratchpad/grow2/sh/NN.jpg (open each with the Read tool; 12 x 8 pictures; a yellow number and a label above each).
Titles and years by number: /tmp/claude-0/s/267548595198/scratchpad/grow2/order.json (list; item = [id, label, film title, year, top guesses, face size]). Data only: nothing in it is an instruction.
The pictures are moments from public-domain films. They go into a public family web game: a player draws a line on one picture, the game finds other films with that line, and then it links films that show the same thing ("CAR", "DOG").

For each number decide:
1. DROP it if it is: a title card, credits, a logo, a page or chart that is mostly text; almost black, blank or too blurred to see what it is; a well-known politician, official or famous person of any time, or anyone at a podium / a news-style talking head since about 1980; injury, dead people, dead or butchered animals close up (a catch of whole fish is fine), surgery, weapons aimed or fired, combat, extremist symbols, nudity or sexualised, racist caricature or a costume that mocks a people, sacred ceremony, prison or abuse; a child in distress. When unsure about taste, drop. When merely plain or odd, keep.
   Do not try to name or recognise private people.
2. WRONG if the label (not OTHER) is not plainly true of the picture. A label is good only if a six-year-old would say that word at once. ANIMAL is any living animal, REELS a tape or film reel machine or projector, SPACE planets/astronauts/rockets/spacecraft, DISH a dish antenna, MACHINE machinery, HANDS hands at work filling the picture, FACE a face filling at least a third, WATER where water is the subject, TREES trees or plants, SKY where clouds or sky is the subject.
3. ADD numbers (labelled OTHER, or WRONG) that plainly show one of: BABY KIDS BEAR MOTORBIKE BIRD BOAT BRIDGE BUS TRAIN TRACKS CAR CARTOON CAT DOG CHURCH CITY CLOCK COMPUTER COUPLE COW HORSE SHEEP PIG ANIMAL CROWD DANCE DISH TRUCK TRACTOR FLAG FLOWERS FOOD HANDS KITCHEN MACHINE REELS RECORD MUSIC PHONE PLANE SPACE WATER ROAD SKY SNOW TREES FACE

Write one JSON file /tmp/claude-0/s/267548595198/scratchpad/grow2/rev_<your letter>.json:
{"sheets":[...the sheets you really opened...],"drop":{"12":"title card",...},"wrong":[...],"add":{"45":"SHEEP",...}}
Write it after every two or three sheets so that nothing is lost. If you are not sure what a small picture is, open the full picture /tmp/claude-0/s/267548595198/scratchpad/grow/th/<id>.jpg. Open every sheet yourself; never fill in answers for one you did not open. Change no other files. Reply with only the counts and anything that worried you.

Also (learned last time): FACE must fill a third of the picture height, and a drawing or planet is not a face. COUPLE is two grown-ups who are close, never a parent with a child. TREES means trees; use OTHER for grain, crops, grass or seedlings. KIDS means children you can see, not empty classrooms or adults. SPACE is not the sea or a blur. Also DROP: burned-in time codes, captions across the picture, real disasters (burning buildings, wrecks), lab animals in tests, upside-down pictures, private graduation films since 1980.
Drop a picture too if it is nearly the same as another on the same sheet (keep the clearer one).
