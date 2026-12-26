# Graph

The product's PRD graph. A delivered job's work is on main; the factory's `proof` check says what is proven.

## Outcomes

| ID | Outcome | Factory outcome |
|---|---|---|
| [PRD-001](prd/PRD-001-tic-tac-toe-for-kids-single-player-vs-random-bot.md) | Tic Tac Toe for Kids — single-player vs random bot | outcomes/tic-tac-toe.md |
| [PRD-002](prd/PRD-002-tic-tac-toe-for-kids-v2-a-child-can-play-without-help.md) | Tic Tac Toe for Kids, v2: a child can play without help | outcomes/tic-tac-toe-v2.md |
| [PRD-003](prd/PRD-003-tic-tac-toe-for-kids-v3-nothing-to-read-during-play.md) | Tic Tac Toe for Kids, v3: nothing to read during play | outcomes/tic-tac-toe-v3.md |
| [PRD-004](prd/PRD-004-tic-tac-toe-for-kids-v4-no-words-anywhere-a-child-looks.md) | Tic Tac Toe for Kids, v4: no words anywhere a child looks | outcomes/tic-tac-toe-v4.md |
| [PRD-005](prd/PRD-005-tic-tac-toe-for-kids-v5-the-robot-s-turn-can-be-seen.md) | Tic Tac Toe for Kids, v5: the robot's turn can be seen | outcomes/tic-tac-toe-v5.md |
| [PRD-006](prd/PRD-006-tic-tac-toe-for-kids-v6-the-board-shows-it-is-waiting-for-th.md) | Tic Tac Toe for Kids, v6: the board shows it is waiting for the robot | outcomes/tic-tac-toe-v6.md |
| [PRD-007](prd/PRD-007-tic-tac-toe-for-kids-v7-the-hand-points-down-at-the-squares.md) | Tic Tac Toe for Kids, v7: the hand points down at the squares | outcomes/tic-tac-toe-v7.md |
| [PRD-008](prd/PRD-008-tic-tac-toe-for-kids-v8-no-title.md) | Tic Tac Toe for Kids, v8: no title | outcomes/tic-tac-toe-v8.md |

## Jobs

| Job | Title | Requires | Anchors | Status |
|---|---|---|---|---|
| J-1 | Scaffold project structure and development environment | | `index.html`, `src/` | delivered |
| J-2 | Render a 3×3 game board with large tap targets | J-1 | `src/`, `index.html` | delivered |
| J-3 | Implement player move — child taps an empty cell to place their mark | J-2 | `src/` | delivered |
| J-4 | Implement bot move — random selection from remaining empty cells | J-3 | `src/` | delivered |
| J-5 | Detect win, loss, and draw conditions and announce the result | J-4 | `src/` | delivered |
| J-6 | Add single-tap new-game and rematch controls | J-5 | `src/`, `index.html` | delivered |
| J-7 | Add welcome header with game name and tap-to-start invitation graphic | J-2 | `src/`, `index.html` | delivered |
| J-8 | Show whose turn it is with a picture icon before and during play | J-3, J-4, J-7 | `src/` | delivered |
| J-9 | Display player-identity panel showing child plays X and bot plays O before first move | J-7 | `src/`, `index.html` | delivered |
| J-10 | Style empty cells to look tappable and disable that style when the game ends | J-2, J-5 | `src/`, `index.html` | delivered |
| J-11 | Make X and O distinguishable by shape and contrast independently of colour | J-2 | `src/`, `index.html` | delivered |
| J-12 | Replace or picture-label all child-facing words a five-year-old may not know | J-6, J-8, J-9 | `src/`, `index.html` | delivered |
| J-13 | Make the play-again button the most visually prominent element after the result is shown | J-6, J-12 | `src/`, `index.html` | delivered |
| J-14 | Show active-turn indicator as a player picture paired with their mark, no words or duplicate shapes | J-8, J-12 | `src/` | delivered |
| J-15 | Keep player-identity panel visible for the whole game, not only before the first move | J-9, J-12 | `src/`, `index.html` | delivered |
| J-16 | Replace 'vs' and '=' in the player-identity panel with pictures pairing each player to their mark | J-15 | `src/`, `index.html` | delivered |
| J-17 | Remove pressed/grey appearance from tapped cells on touch devices so every empty cell looks equally tappable | J-10 | `src/`, `index.html` | delivered |
| J-18 | Remove any differing background tint between X and O cells so filled squares differ only by mark shape | J-11 | `src/`, `index.html` | delivered |
| J-19 | Fit the full board and play-again button on a 375×667 px screen without scrolling at all game states | J-6, J-13 | `src/`, `index.html` | delivered |
| J-20 | Style the play-again button distinctly from the result message in colour or shape after a game ends | J-13, J-16 | `src/`, `index.html` | delivered |
| J-21 | Replace the pre-game text invitation with a wordless animated graphic (e.g. pointing hand) | J-7, J-12 | `src/`, `index.html` | delivered |
| J-22 | Show game result (win, loss, draw) using pictures only, no visible words | J-5, J-12 | `src/`, `index.html` | delivered |
| J-23 | Replace the play-again button label with a wordless icon (e.g. replay arrow) | J-6, J-12, J-13 | `src/`, `index.html` | delivered |
| J-24 | Redesign player-identity panel so each player picture is adjacent to their mark with no linking symbol between pairs | J-16 | `src/`, `index.html` | delivered |
| J-25 | Make the turn indicator visually prominent by size, border, or background — not colour alone — and show it for both child and robot turns | J-14 | `src/` | delivered |
| J-26 | Mark winning-line cells with a non-colour indicator such as a drawn line or size increase | J-5, J-11 | `src/`, `index.html` | delivered |
| J-27 | Ensure result message and play-again button differ in both colour and shape | J-20, J-22, J-23 | `src/`, `index.html` | delivered |
| J-28 | Delay the bot move by 0.8–1.2 seconds after the child places a mark | J-4 | `src/` | delivered |
| J-29 | Block child board input during the bot's delay turn and show the robot's turn indicator for the full wait | J-28, J-25 | `src/` | delivered |
| J-30 | Make empty cells look visually different during the robot's turn — dimmed and without their raised, tappable appearance | J-29, J-10 | `src/`, `index.html` | delivered |
| J-31 | Rotate the pre-game invitation hand graphic so it points down towards the board | J-21 | `src/`, `index.html` | delivered |
| J-32 | Remove the game title from the screen so nothing needs reading anywhere | J-7 | `src/`, `index.html` | delivered |
| J-33 | Confirm the layout still fits a 375×667 px phone after the title is removed | J-32, J-19 | `src/`, `index.html` | delivered |
| J-34 | Prove the robot's delay is one fixed value, not drawn at random | J-28 | `src/` | delivered |

## Aliases

Old criterion IDs and the IDs they have had since the move to criteria by source (factory J-140, ADR-0045).

| Old | New |
|---|---|
| J-1#1 | PRD-001-C1 |
| J-1#2 | PRD-001-C2 |
| J-2#1 | PRD-001-C3 |
| J-2#2 | PRD-001-C4 |
| J-2#3 | PRD-001-C5 |
| J-2#4 | PRD-001-C6 |
| J-2#5 | PRD-001-C7 |
| J-2#6 | PRD-001-C8 |
| J-2#7 | PRD-001-C9 |
| J-3#1 | PRD-001-C10 |
| J-3#2 | PRD-001-C11 |
| J-3#3 | PRD-001-C12 |
| J-3#4 | PRD-001-C13 |
| J-3#5 | PRD-001-C14 |
| J-4#1 | PRD-001-C15 |
| J-4#2 | PRD-001-C16 |
| J-4#3 | PRD-001-C17 |
| J-4#4 | PRD-001-C18 |
| J-4#5 | PRD-001-C19 |
| J-4#6 | PRD-001-C20 |
| J-4#7 | PRD-001-C21 |
| J-4#8 | PRD-001-C22 |
| J-4#9 | PRD-001-C23 |
| J-5#1 | PRD-001-C24 |
| J-5#2 | PRD-001-C25 |
| J-5#3 | PRD-001-C26 |
| J-5#4 | PRD-001-C27 |
| J-5#5 | PRD-001-C28 |
| J-5#6 | PRD-001-C29 |
| J-5#7 | PRD-001-C30 |
| J-5#8 | PRD-001-C31 |
| J-5#9 | PRD-001-C32 |
| J-5#10 | PRD-001-C33 |
| J-5#11 | PRD-001-C34 |
| J-6#1 | PRD-001-C35 |
| J-6#2 | PRD-001-C36 |
| J-6#3 | PRD-001-C37 |
| J-6#4 | PRD-001-C38 |
| J-6#5 | PRD-001-C39 |
| J-6#6 | PRD-001-C40 |
| J-6#7 | PRD-001-C41 |
| J-6#8 | PRD-001-C42 |
| J-7#1 | PRD-002-C1 |
| J-7#2 | PRD-002-C2 |
| J-7#3 | PRD-002-C3 |
| J-7#4 | PRD-002-C4 |
| J-8#1 | PRD-002-C5 |
| J-8#2 | PRD-002-C6 |
| J-8#3 | PRD-002-C7 |
| J-8#4 | PRD-002-C8 |
| J-8#5 | PRD-002-C9 |
| J-9#1 | PRD-002-C10 |
| J-9#2 | PRD-002-C11 |
| J-9#3 | PRD-002-C12 |
| J-9#4 | PRD-002-C13 |
| J-9#5 | PRD-002-C14 |
| J-10#1 | PRD-002-C15 |
| J-10#2 | PRD-002-C16 |
| J-10#3 | PRD-002-C17 |
| J-10#4 | PRD-002-C18 |
| J-11#1 | PRD-002-C19 |
| J-11#2 | PRD-002-C20 |
| J-11#3 | PRD-002-C21 |
| J-11#4 | PRD-002-C22 |
| J-11#5 | PRD-002-C23 |
| J-12#1 | PRD-002-C24 |
| J-12#2 | PRD-002-C25 |
| J-12#3 | PRD-002-C26 |
| J-12#4 | PRD-002-C27 |
| J-13#1 | PRD-002-C28 |
| J-13#2 | PRD-002-C29 |
| J-13#3 | PRD-002-C30 |
| J-13#4 | PRD-002-C31 |
| J-13#5 | PRD-002-C32 |
| J-14#1 | PRD-003-C1 |
| J-14#2 | PRD-003-C2 |
| J-14#3 | PRD-003-C3 |
| J-14#4 | PRD-003-C4 |
| J-14#5 | PRD-003-C5 |
| J-15#1 | PRD-003-C6 |
| J-15#2 | PRD-003-C7 |
| J-15#3 | PRD-003-C8 |
| J-15#4 | PRD-003-C9 |
| J-16#1 | PRD-003-C10 |
| J-16#2 | PRD-003-C11 |
| J-16#3 | PRD-003-C12 |
| J-16#4 | PRD-003-C13 |
| J-17#1 | PRD-003-C14 |
| J-17#2 | PRD-003-C15 |
| J-17#3 | PRD-003-C16 |
| J-17#4 | PRD-003-C17 |
| J-18#1 | PRD-003-C18 |
| J-18#2 | PRD-003-C19 |
| J-18#3 | PRD-003-C20 |
| J-19#1 | PRD-003-C21 |
| J-19#2 | PRD-003-C22 |
| J-19#3 | PRD-003-C23 |
| J-19#4 | PRD-003-C24 |
| J-20#1 | PRD-003-C25 |
| J-20#2 | PRD-003-C26 |
| J-20#3 | PRD-003-C27 |
| J-20#4 | PRD-003-C28 |
| J-20#5 | PRD-003-C29 |
| J-20#6 | PRD-003-C30 |
| J-21#1 | PRD-004-C1 |
| J-21#2 | PRD-004-C2 |
| J-21#3 | PRD-004-C3 |
| J-21#4 | PRD-004-C4 |
| J-22#1 | PRD-004-C5 |
| J-22#2 | PRD-004-C6 |
| J-22#3 | PRD-004-C7 |
| J-22#4 | PRD-004-C8 |
| J-22#5 | PRD-004-C9 |
| J-23#1 | PRD-004-C10 |
| J-23#2 | PRD-004-C11 |
| J-23#3 | PRD-004-C12 |
| J-24#1 | PRD-004-C13 |
| J-24#2 | PRD-004-C14 |
| J-24#3 | PRD-004-C15 |
| J-24#4 | PRD-004-C16 |
| J-25#1 | PRD-004-C17 |
| J-25#2 | PRD-004-C18 |
| J-25#3 | PRD-004-C19 |
| J-25#4 | PRD-004-C20 |
| J-25#5 | PRD-004-C21 |
| J-26#1 | PRD-004-C22 |
| J-26#2 | PRD-004-C23 |
| J-26#3 | PRD-004-C24 |
| J-26#4 | PRD-004-C25 |
| J-26#5 | PRD-004-C26 |
| J-27#1 | PRD-004-C27 |
| J-27#2 | PRD-004-C28 |
| J-27#3 | PRD-004-C29 |
| J-28#1 | PRD-005-C1 |
| J-28#2 | PRD-005-C2 |
| J-28#3 | PRD-005-C3 |
| J-29#1 | PRD-005-C4 |
| J-29#2 | PRD-005-C5 |
| J-29#3 | PRD-005-C6 |
| J-29#4 | PRD-005-C7 |
| J-29#5 | PRD-005-C8 |
| J-30#1 | PRD-006-C1 |
| J-30#2 | PRD-006-C2 |
| J-30#3 | PRD-006-C3 |
| J-30#4 | PRD-006-C4 |
| J-30#5 | PRD-006-C5 |
| J-31#1 | PRD-007-C1 |
| J-31#2 | PRD-007-C2 |
| J-31#3 | PRD-007-C3 |
| J-31#4 | PRD-007-C4 |
| J-31#5 | PRD-007-C5 |
| J-31#6 | PRD-007-C6 |
| J-32#1 | PRD-008-C3 |
| J-32#2 | PRD-008-C3 |
| J-32#3 | PRD-008-C3 |
| J-32#4 | PRD-008-C4 |
| J-33#1 | PRD-008-C5 |
| J-33#2 | PRD-008-C6 |
| J-33#3 | PRD-008-C7 |
| J-33#4 | PRD-008-C8 |
