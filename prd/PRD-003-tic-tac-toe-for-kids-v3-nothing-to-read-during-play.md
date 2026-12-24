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

## Criteria
- PRD-003-C1 The turn indicator displays a picture of the current player (child or robot) alongside their mark symbol [subject: turn indicator picture; serves 1]
- PRD-003-C2 No word (such as 'Turn:') appears anywhere in the turn indicator [subject: turn indicator words; serves 1]
- PRD-003-C3 The mark appears exactly once in the indicator — not as both a drawn shape and a letter beside it [subject: turn indicator mark once; serves 1]
- PRD-003-C4 The indicator updates correctly when the turn changes between child and bot [subject: turn indicator updates; refines PRD-002-C6; serves 1]
- PRD-003-C5 The turn indicator is understandable without relying on colour: the player picture and mark pairing remain distinguishable when viewed in greyscale or by a user who cannot tell red from blue [subject: turn indicator without colour; serves 1]
- PRD-003-C6 The panel pairing each player with their mark is visible before, during, and after every game [subject: player panel visibility; replaces PRD-002-C13; refines PRD-002-C14; serves 2]
- PRD-003-C7 The panel is not hidden or removed when the first move is made [subject: player panel visibility; refines PRD-002-C14; serves 2]
- PRD-003-C8 The panel is not hidden or removed when the game ends [subject: player panel visibility; refines PRD-002-C14; serves 2]
- PRD-003-C9 On a 375×667 px viewport, the player-identity panel is fully visible at all game states without vertical or horizontal scrolling [subject: panels fit on screen; serves 2, 6]
- PRD-003-C10 The word 'vs' does not appear in the player-identity panel [subject: player panel connectors; serves 3]
- PRD-003-C11 The '=' symbol or the word 'equals' does not appear in the player-identity panel [subject: player panel connectors; serves 3]
- PRD-003-C12 Each player's picture is visually connected to their mark using an image or graphic element, not text [subject: player panel pairing; serves 3]
- PRD-003-C13 No other word, letter, or text symbol that requires reading appears in the player-identity panel [subject: player panel words; refines PRD-002-C12; serves 3]
- PRD-003-C14 After tapping an empty cell on a 375×667 px touch screen, that cell does not retain a pressed, highlighted, or greyed-out appearance [subject: tap leaves no pressed look; serves 4]
- PRD-003-C15 All empty cells have the same visual appearance during play with no residual tap state [subject: empty cell look; serves 4]
- PRD-003-C16 The fix applies in mobile Safari and Chrome on a 375×667 px viewport [subject: mobile browsers; serves 4]
- PRD-003-C17 Filled (occupied) cells do not display a tappable or interactive visual appearance on touch devices, and are visually distinct from empty cells [subject: filled cell look; refines PRD-001-C5, PRD-002-C17; serves 4]
- PRD-003-C18 X-filled cells and O-filled cells have identical background colour or no background tint at all [subject: filled cell background; serves 5]
- PRD-003-C19 X and O marks are still visually distinguishable from each other by shape alone after the tint change [subject: mark distinguishability; refines PRD-001-C6, PRD-002-C19, PRD-002-C21; serves 5]
- PRD-003-C20 X and O marks remain distinguishable from each other when rendered in greyscale or when any difference in mark stroke colour is removed, so that shape alone is sufficient for a colour-blind child to tell them apart [subject: mark distinguishability; refines PRD-001-C6, PRD-002-C19, PRD-002-C21; serves 5]
- PRD-003-C21 On a 375×667 px viewport, the entire 3×3 board is visible without vertical or horizontal scrolling before the first move [subject: board fits on screen; serves 6]
- PRD-003-C22 On a 375×667 px viewport, the entire 3×3 board is visible without scrolling during play [subject: board fits on screen; serves 6]
- PRD-003-C23 On a 375×667 px viewport, the entire 3×3 board and the play-again button are both visible without scrolling after a game ends [subject: board fits on screen; serves 6]
- PRD-003-C24 On a 375×667 px viewport, the player-identity panel and the turn indicator are both fully visible without scrolling at all game states [subject: panels fit on screen; refines PRD-003-C9; serves 6]
- PRD-003-C25 After a game ends, the play-again button has a visually distinct colour or shape compared to the result message element [subject: play-again distinct from result; serves 7]
- PRD-003-C26 The play-again button is the most visually prominent interactive control on the screen after a game ends [subject: play-again prominence; refines PRD-002-C28, PRD-002-C32; serves 7]
- PRD-003-C27 The result message and the play-again button are not styled identically [subject: play-again distinct from result; serves 7]
- PRD-003-C28 The result message conveys the outcome (win, loss, or draw) to a child through a picture or icon that requires no reading to understand [subject: result picture; serves 7]
- PRD-003-C29 The result message picture or icon conveys the outcome by shape or image alone, without relying on colour: a child who cannot tell red from blue, or who views the screen in greyscale, can still distinguish a win from a loss from a draw [subject: result distinct without colour; serves 7]
- PRD-003-C30 The play-again button remains visually distinct from the result message when rendered in greyscale or when colour differences are removed, so that its shape or form alone sets it apart [subject: play-again distinct from result; serves 7]
