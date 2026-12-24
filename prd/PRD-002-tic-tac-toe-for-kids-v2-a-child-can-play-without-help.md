# PRD-002: Tic Tac Toe for Kids, v2: a child can play without help

Outcome: outcomes/tic-tac-toe-v2.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue

## Done when
- The screen shows the game's name and a picture or short phrase inviting the child to tap a square, before the first move
- Before and during the game, the screen shows whose turn it is, with a picture and not only words
- Before the first move, the screen shows that the child plays X and the bot plays O
- Empty squares look like something to tap, for example raised or outlined, and stop looking tappable once the game is over
- X and O differ in shape, and each has enough contrast against its square to be seen at a glance; colour is never the only difference
- Every message and button a child needs uses words a five-year-old knows or has a picture beside it; "Bot" and "New Game" are replaced or pictured
- After a game ends, the button to play again is the most prominent thing on the screen after the result
- Everything version 1 does still works: a single tap starts a game, the child plays first, the bot answers at random, the result is announced, and a rematch takes one tap

## Jobs

### J-7 Add welcome header with game name and tap-to-start invitation graphic
Requires: J-2. Anchors: `src/`, `index.html`.

- Before the first move the game name is visible on screen [subject: game name; serves 1]
- Before the first move a picture or illustrated phrase inviting the child to tap a square is visible [subject: invitation shown before first move; serves 1]
- The invitation graphic is hidden or replaced once the first move is made and does not reappear during play [subject: invitation visibility after move; serves 1]
- After play-again is tapped and before the first move of the new game, the invitation graphic is visible again [subject: invitation reappears after reset; serves 1]

### J-8 Show whose turn it is with a picture icon before and during play
Requires: J-3, J-4, J-7. Anchors: `src/`.

- Before the first move the UI shows that X goes first with a picture icon, not only text [subject: turn indicator before first move; serves 2]
- After each move the turn indicator updates to show the current player's icon [subject: turn indicator updates; serves 2]
- The turn indicator is visible at all times during an active game [subject: turn indicator always visible; serves 2]
- When the game ends (win, loss, or draw) the turn indicator is hidden or replaced so no 'your turn' icon remains on screen [subject: turn indicator after game end; serves 2]
- The X icon and O icon used in the turn indicator differ in shape so that a user who cannot distinguish colours can tell them apart without colour cues [subject: mark shapes outside board; serves 2, 5]

### J-9 Display player-identity panel showing child plays X and bot plays O before first move
Requires: J-7. Anchors: `src/`, `index.html`.

- Before the first move the screen shows a panel with the child's mark (X) labelled with a recognisable picture [subject: player panel content; serves 3]
- Before the first move the same panel shows the bot's mark (O) labelled with a recognisable picture [subject: player panel content; serves 3]
- The panel uses no word a five-year-old cannot recognise, or pairs every such word with a picture [subject: player panel words; serves 3, 6]
- The identity panel is hidden or replaced once the first move is made and does not persist during play [subject: player panel visibility; serves 3]
- After play-again is tapped and before the first move of the new game, the identity panel is visible again [subject: player panel visibility; serves 3]

### J-10 Style empty cells to look tappable and disable that style when the game ends
Requires: J-2, J-5. Anchors: `src/`, `index.html`.

- Empty cells have a visible raised or outlined style that suggests they can be tapped [subject: empty cell look; serves 4]
- After the game ends (win, loss, or draw) all cells lose the tappable style [subject: cell look after game end; serves 4]
- Already-filled cells do not show the tappable style during play [subject: filled cell look; refines J-2#3; serves 4]
- When a new game starts after a rematch all empty cells regain the tappable style [subject: cell look on new game; serves 4]

### J-11 Make X and O distinguishable by shape and contrast independently of colour
Requires: J-2. Anchors: `src/`, `index.html`.

- X and O differ in shape alone, with no reliance on colour as the sole distinguishing feature [subject: mark distinguishability; refines J-2#4; serves 5]
- Each mark has sufficient contrast ratio against its cell background to be seen at a glance [subject: mark contrast; serves 5]
- A user with red-green colour blindness can tell X from O without colour cues [subject: mark distinguishability; refines J-2#4; serves 5]
- Each mark is large enough and has sufficient stroke weight that a five-year-old can identify it instantly on a small screen without needing to look closely [subject: mark size; refines J-2#5; serves 5]
- X and O differ in shape wherever they appear outside the board, including inside the turn indicator and the identity panel, so colour is never the sole differentiator in those elements either [subject: mark shapes outside board; refines J-8#5; serves 5]

### J-12 Replace or picture-label all child-facing words a five-year-old may not know
Requires: J-6, J-8, J-9. Anchors: `src/`, `index.html`.

- The word 'Bot' does not appear alone; it is replaced with a child-friendly word or accompanied by a picture [subject: robot name word; serves 6]
- The phrase 'New Game' is replaced with a simpler phrase or accompanied by a picture [subject: play-again words; serves 6]
- Every other message or button a child must interact with uses only familiar words or has a picture beside it [subject: child-friendly words; serves 6]
- The result announcement message (for example a win, loss, or draw outcome) uses only words a five-year-old is likely to know or is accompanied by a picture [subject: result in words; refines J-5#5; serves 6]

### J-13 Make the play-again button the most visually prominent element after the result is shown
Requires: J-6, J-12. Anchors: `src/`, `index.html`.

- After the game ends the play-again button is larger or more visually prominent than any other interactive element on screen [subject: play-again prominence; serves 7]
- The result announcement is visible at the same time as the play-again button [subject: result stays visible; refines J-5#10; serves 7]
- One tap on the play-again button starts a new game, satisfying the original rematch requirement [subject: rematch one tap; refines J-6#3; serves 7, 8]
- The play-again button label uses only words a five-year-old is likely to know or is accompanied by a picture [subject: play-again words; refines J-12#2; serves 6, 7]
- On a viewport 375 px wide the play-again button is fully visible without scrolling and remains the most visually prominent control on screen [subject: play-again prominence; serves 7]
