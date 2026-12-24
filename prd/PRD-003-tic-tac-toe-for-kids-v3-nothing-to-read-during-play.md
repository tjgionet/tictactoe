# PRD-003: Tic Tac Toe for Kids, v3: nothing to read during play

Outcome: outcomes/tic-tac-toe-v3.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue, children playing on a phone

## Done when
- During play, whose turn it is is shown by a picture of the player (the child or the robot) with their mark, and no word must be read to understand it; the mark is shown once, not as a drawn shape beside the same letter
- Which mark is the child's and which is the robot's stays visible for the whole game, not only before the first move
- The panel showing who plays which mark uses pictures, not "vs" or "=", to pair each player with their mark
- A square the child has just tapped does not stay looking pressed or grey on a phone; every empty square looks equally tappable during play
- Filled squares are told apart by their mark's shape alone; any background tint is the same for X and O or absent
- On a phone-sized screen (375 by 667 px), the whole board and the play-again button fit without scrolling, before, during and after a game
- After a game ends, the play-again button looks different from the result message, in colour or shape, and is the most prominent control
- Everything version 2 and version 1 do still works

## Jobs

### J-14 Show active-turn indicator as a player picture paired with their mark, no words or duplicate shapes
Requires: J-8, J-12. Anchors: `src/`.

- The turn indicator displays a picture of the current player (child or robot) alongside their mark symbol [subject: turn indicator picture; serves 1]
- No word (such as 'Turn:') appears anywhere in the turn indicator [subject: turn indicator words; serves 1]
- The mark appears exactly once in the indicator — not as both a drawn shape and a letter beside it [subject: turn indicator mark once; serves 1]
- The indicator updates correctly when the turn changes between child and bot [subject: turn indicator updates; refines J-8#2; serves 1]
- The turn indicator is understandable without relying on colour: the player picture and mark pairing remain distinguishable when viewed in greyscale or by a user who cannot tell red from blue [subject: turn indicator without colour; serves 1]

### J-15 Keep player-identity panel visible for the whole game, not only before the first move
Requires: J-9, J-12. Anchors: `src/`, `index.html`.

- The panel pairing each player with their mark is visible before, during, and after every game [subject: player panel visibility; replaces J-9#4; refines J-9#5; serves 2]
- The panel is not hidden or removed when the first move is made [subject: player panel visibility; refines J-9#5; serves 2]
- The panel is not hidden or removed when the game ends [subject: player panel visibility; refines J-9#5; serves 2]
- On a 375×667 px viewport, the player-identity panel is fully visible at all game states without vertical or horizontal scrolling [subject: panels fit on screen; serves 2, 6]

### J-16 Replace 'vs' and '=' in the player-identity panel with pictures pairing each player to their mark
Requires: J-15. Anchors: `src/`, `index.html`.

- The word 'vs' does not appear in the player-identity panel [subject: player panel connectors; serves 3]
- The '=' symbol or the word 'equals' does not appear in the player-identity panel [subject: player panel connectors; serves 3]
- Each player's picture is visually connected to their mark using an image or graphic element, not text [subject: player panel pairing; serves 3]
- No other word, letter, or text symbol that requires reading appears in the player-identity panel [subject: player panel words; refines J-9#3; serves 3]

### J-17 Remove pressed/grey appearance from tapped cells on touch devices so every empty cell looks equally tappable
Requires: J-10. Anchors: `src/`, `index.html`.

- After tapping an empty cell on a 375×667 px touch screen, that cell does not retain a pressed, highlighted, or greyed-out appearance [subject: tap leaves no pressed look; serves 4]
- All empty cells have the same visual appearance during play with no residual tap state [subject: empty cell look; serves 4]
- The fix applies in mobile Safari and Chrome on a 375×667 px viewport [subject: mobile browsers; serves 4]
- Filled (occupied) cells do not display a tappable or interactive visual appearance on touch devices, and are visually distinct from empty cells [subject: filled cell look; refines J-2#3, J-10#3; serves 4]

### J-18 Remove any differing background tint between X and O cells so filled squares differ only by mark shape
Requires: J-11. Anchors: `src/`, `index.html`.

- X-filled cells and O-filled cells have identical background colour or no background tint at all [subject: filled cell background; serves 5]
- X and O marks are still visually distinguishable from each other by shape alone after the tint change [subject: mark distinguishability; refines J-2#4, J-11#1, J-11#3; serves 5]
- X and O marks remain distinguishable from each other when rendered in greyscale or when any difference in mark stroke colour is removed, so that shape alone is sufficient for a colour-blind child to tell them apart [subject: mark distinguishability; refines J-2#4, J-11#1, J-11#3; serves 5]

### J-19 Fit the full board and play-again button on a 375×667 px screen without scrolling at all game states
Requires: J-6, J-13. Anchors: `src/`, `index.html`.

- On a 375×667 px viewport, the entire 3×3 board is visible without vertical or horizontal scrolling before the first move [subject: board fits on screen; serves 6]
- On a 375×667 px viewport, the entire 3×3 board is visible without scrolling during play [subject: board fits on screen; serves 6]
- On a 375×667 px viewport, the entire 3×3 board and the play-again button are both visible without scrolling after a game ends [subject: board fits on screen; serves 6]
- On a 375×667 px viewport, the player-identity panel and the turn indicator are both fully visible without scrolling at all game states [subject: panels fit on screen; refines J-15#4; serves 6]

### J-20 Style the play-again button distinctly from the result message in colour or shape after a game ends
Requires: J-13, J-16. Anchors: `src/`, `index.html`.

- After a game ends, the play-again button has a visually distinct colour or shape compared to the result message element [subject: play-again distinct from result; serves 7]
- The play-again button is the most visually prominent interactive control on the screen after a game ends [subject: play-again prominence; refines J-13#1, J-13#5; serves 7]
- The result message and the play-again button are not styled identically [subject: play-again distinct from result; serves 7]
- The result message conveys the outcome (win, loss, or draw) to a child through a picture or icon that requires no reading to understand [subject: result picture; serves 7]
- The result message picture or icon conveys the outcome by shape or image alone, without relying on colour: a child who cannot tell red from blue, or who views the screen in greyscale, can still distinguish a win from a loss from a draw [subject: result distinct without colour; serves 7]
- The play-again button remains visually distinct from the result message when rendered in greyscale or when colour differences are removed, so that its shape or form alone sets it apart [subject: play-again distinct from result; serves 7]
