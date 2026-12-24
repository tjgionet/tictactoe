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

- A developer can clone the repo and run the app locally with a single command [subject: local run command; serves 1]
- The project has an index.html, a main JS/TS entry point, and a CSS file at known paths [subject: project file layout; serves 1]

### J-2 Render a 3×3 game board with large tap targets
Requires: J-1. Anchors: `src/`, `index.html`.

- Nine cells are displayed in a 3×3 grid [subject: board grid; serves 2]
- Each cell's tap/click target is at least 80×80 px on a 375 px wide viewport [subject: cell tap target size; serves 2]
- Empty cells are visually distinct from marked cells [subject: filled cell look; serves 2]
- The child's mark (X) and the bot's mark (O) are rendered in visually distinct styles so that an early reader can tell them apart at a glance [subject: mark distinguishability; serves 2]
- Each X and O symbol is rendered at a minimum of 40 px in height so that an early reader can recognise it at a glance without zooming [subject: mark size; serves 2]
- The board viewport meta tag or equivalent CSS prevents pinch-to-zoom and double-tap zoom so that a child tapping cells quickly cannot accidentally trigger a zoom gesture [subject: zoom prevention; serves 2]
- Touch interactions on cells respond without a perceptible delay, meaning any touch-action CSS or fast-tap handling is applied so that the 300 ms touch delay is eliminated on touch devices [subject: tap delay; serves 2]

### J-3 Implement player move — child taps an empty cell to place their mark
Requires: J-2. Anchors: `src/`.

- Tapping an empty cell marks it with the child's symbol (X) [subject: child move; serves 2]
- Tapping an already-marked cell has no effect [subject: tap on filled cell; serves 2]
- The board state updates immediately after a tap [subject: board update after tap; serves 2]
- Tapping any cell after the game has reached a win, loss, or draw state has no effect on the board [subject: board locked after game end; serves 2]
- On a freshly started game the board awaits the child's tap first, and no mark is placed on any cell until the child taps an empty cell, confirming the child always has the opening move [subject: child moves first; serves 2]

### J-4 Implement bot move — random selection from remaining empty cells
Requires: J-3. Anchors: `src/`.

- After every valid player move, if no win has been detected and at least one empty cell remains, the bot places its mark (O) in a randomly chosen empty cell [subject: robot random move; serves 3]
- The bot never places its mark in an already-occupied cell [subject: robot picks only empty cells; serves 3]
- The board is explicitly disabled for player input immediately after a valid player move and remains disabled until the bot's mark has been placed and the subsequent win/draw check is complete [subject: board locked during robot turn; serves 3]
- The bot's move is applied before the player can tap again [subject: board locked during robot turn; serves 3]
- The bot does not place a mark when the game is already in a terminal state (win, loss, or draw) [subject: robot stops at game end; serves 3]
- The bot does not place a mark when no empty cells remain after the player's move, regardless of whether a formal draw has been announced yet [subject: robot stops when board full; serves 3]
- After the bot places its mark, a win/loss/draw check is performed before returning control to the player, so a bot-completing win is detected and announced immediately [subject: result check after robot move; serves 3, 4]
- The bot's move is applied no sooner than 100 ms and no later than 500 ms after the player's valid tap, so the child can perceive their own mark appearing before the bot responds and the response still feels immediate [subject: robot turn timing; serves 3]
- The bot's random selection is made by sampling only the set of cells that are confirmed empty at the exact moment the selection is executed, so that any state changes occurring between the player's tap and the bot's selection cannot cause the bot to target a cell that is no longer empty [subject: robot picks only empty cells; serves 3]

### J-5 Detect win, loss, and draw conditions and announce the result
Requires: J-4. Anchors: `src/`.

- A win is detected for any row, column, or diagonal completed by the same mark [subject: win detection; serves 4]
- The child winning displays a clear win message [subject: result shown; serves 4]
- The bot winning displays a clear loss message [subject: result shown; serves 4]
- All nine cells filled with no winner displays a draw message [subject: result shown; serves 4]
- The announcement uses simple language appropriate for a 5-year-old [subject: result in words; serves 4]
- The result announcement is displayed in text at least 24 px in height and in a visually prominent area so that it is noticeable without an adult pointing it out [subject: result in words; serves 4]
- Each result state (win, loss, draw) is presented with a visually distinct treatment — such as differing colours or imagery — so that a pre-reader or early reader can distinguish outcomes without relying solely on reading the message text [subject: result distinct by outcome; serves 4]
- The board becomes non-interactive immediately after a result is announced, so that subsequent taps on any cell have no effect [subject: board locked after game end; refines J-3#4; serves 4]
- When a win occurs, the three cells forming the winning line are visually highlighted in a way that is distinct from non-winning cells, so that a young child can see at a glance which marks caused the game to end [subject: winning line highlight; serves 4]
- The result announcement remains continuously visible from the moment it is first displayed until the child taps the rematch or new-game control, so that it cannot disappear, auto-dismiss, or be obscured before the child initiates the next game [subject: result stays visible; serves 4]
- The winning-line highlight distinguishes the winning cells from non-winning cells through at least one non-colour visual property — such as a distinct border, outline, pattern, or shape change — so that a child with colour-vision deficiency can identify the winning line without relying on colour alone [subject: winning line without colour; serves 4]

### J-6 Add single-tap new-game and rematch controls
Requires: J-5. Anchors: `src/`, `index.html`.

- A single visible button starts a new game from the initial empty-board state [subject: new game button; serves 1]
- The new-game button is visible and tappable during an in-progress game so a child can abandon and restart with a single tap at any time [subject: new game during play; serves 1]
- The same or equivalent button is prominently shown after a game ends so a rematch requires exactly one tap [subject: rematch one tap; serves 5]
- The board and all state reset correctly when a new game is started [subject: new game reset; serves 1, 5]
- The new-game and rematch button's tap/click target is at least 80×80 px on a 375 px wide viewport so a young child with small hands can reliably tap it [subject: play-again tap target size; serves 1, 5]
- When the new-game button is tapped while a bot move is pending or in flight, that pending bot move is cancelled and its result is never applied to the newly reset board [subject: new game cancels robot move; serves 1, 5]
- After a new game starts, the board waits for the child to tap first and no bot move is triggered until the child has placed the opening mark, confirming that turn state is correctly reinitialised to the child's turn on every new game [subject: child moves first; refines J-3#5; serves 1, 2]
- The new-game and rematch button includes a recognisable icon or image — such as a refresh or replay symbol — alongside any text label, so that a pre-reader or early reader can identify its purpose without adult help and without relying solely on reading the label text [subject: play-again icon; serves 1, 5]
