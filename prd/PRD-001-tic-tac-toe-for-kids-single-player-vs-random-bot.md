# PRD-001: Tic Tac Toe for Kids — single-player vs random bot

Outcome: outcomes/tic-tac-toe.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5)

## Done when
- A child can start a new game with a single tap
- The child always plays first and places their mark by tapping any empty cell
- The bot immediately responds with a random move from the remaining empty cells
- The game announces clearly when the child wins, the bot wins, or the game is a draw
- A rematch can be started with a single tap after any finished game

## Jobs

### J-1 Scaffold project structure and development environment
Requires: none. Anchors: `index.html`, `src/`.

- A developer can clone the repo and run the app locally with a single command
- The project has an index.html, a main JS/TS entry point, and a CSS file at known paths

### J-2 Render a 3×3 game board with large tap targets
Requires: J-1. Anchors: `src/`, `index.html`.

- Nine cells are displayed in a 3×3 grid
- Each cell's tap/click target is at least 80×80 px on a 375 px wide viewport
- Empty cells are visually distinct from marked cells

### J-3 Implement player move — child taps an empty cell to place their mark
Requires: J-2. Anchors: `src/`.

- Tapping an empty cell marks it with the child's symbol (X)
- Tapping an already-marked cell has no effect
- The board state updates immediately after a tap

### J-4 Implement bot move — random selection from remaining empty cells
Requires: J-3. Anchors: `src/`.

- After every valid player move the bot places its mark (O) in a randomly chosen empty cell
- The bot never places its mark in an already-occupied cell
- The bot's move is applied before the player can tap again

### J-5 Detect win, loss, and draw conditions and announce the result
Requires: J-4. Anchors: `src/`.

- A win is detected for any row, column, or diagonal completed by the same mark
- The child winning displays a clear win message
- The bot winning displays a clear loss message
- All nine cells filled with no winner displays a draw message
- The announcement uses simple language appropriate for a 5-year-old

### J-6 Add single-tap new-game and rematch controls
Requires: J-5. Anchors: `src/`, `index.html`.

- A single visible button starts a new game from the initial empty-board state
- The same or equivalent button is prominently shown after a game ends so a rematch requires exactly one tap
- The board and all state reset correctly when a new game is started
