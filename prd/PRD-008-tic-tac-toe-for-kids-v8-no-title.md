# PRD-008: Tic Tac Toe for Kids, v8: no title

Outcome: outcomes/tic-tac-toe-v8.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue, children playing on a phone

## Done when
- No title or game name is shown anywhere on screen, before, during or after a game
- With the title gone, the rest of the screen still fits a phone without scrolling
- Everything else version 7, version 6, version 5, version 4, version 3, version 2 and version 1 do still works

## Jobs

### J-32 Remove the game title from the screen so nothing needs reading anywhere
Requires: J-7. Anchors: `src/`, `index.html`.

- Owner: change locked test tests/J-7/welcome.spec.ts "game name is visible before first move" — the test asserts that [data-testid="game-title"] is visible and contains 'tic tac toe'; v8 removes the title entirely, so this assertion must be replaced with one that checks the element is absent or not visible [subject: game name; replaces J-7#1; serves 1]
- Owner: change locked test tests/J-7/welcome.spec.ts "game title is visible at all times (during and after play)" — the test asserts [data-testid="game-title"] is visible during and after play; v8 removes the title, so this test must be replaced with one that checks no visible game title is present at any game state [subject: game name; replaces J-7#1; serves 1]
- No element containing the text 'Tic Tac Toe' (or any other game name or branding word) is visible on screen before the first move, during play, after a game ends, or after play-again [subject: game name; replaces J-7#1; serves 1]
- The [data-testid="game-title"] element, if it remains in the DOM, is hidden from view (display:none, visibility:hidden, or zero-size) at every game state so a child never sees words at the top of the screen [subject: game name; replaces J-7#1; serves 1]

### J-33 Confirm the layout still fits a 375×667 px phone after the title is removed
Requires: J-32, J-19. Anchors: `src/`, `index.html`.

- On a 375×667 px viewport, with the title absent, the full 3×3 board, the identity panel, and the turn indicator are all fully visible without vertical or horizontal scrolling before the first move [subject: board fits on screen; refines J-19#1; unrelated J-19#2; unrelated J-19#3; serves 2]
- On a 375×667 px viewport, the full 3×3 board, identity panel, and turn indicator remain fully visible without scrolling during play after the title has been removed [subject: board fits on screen; refines J-19#2; unrelated J-19#1; unrelated J-19#3; serves 2]
- On a 375×667 px viewport, the full 3×3 board, identity panel, and play-again button are all fully visible without scrolling after a game ends, with no title occupying space [subject: board fits on screen; refines J-19#3; unrelated J-19#1; unrelated J-19#2; serves 2]
- Horizontal overflow (scrollWidth > 375 px) does not appear at any game state after the title element is removed or hidden [subject: panels fit on screen; refines J-15#4; refines J-19#4; serves 2]
