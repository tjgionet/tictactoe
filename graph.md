# Graph

The product's PRD graph. Status is a cache: the factory's proof query decides what is proven.

## Outcomes

| ID | Outcome | Factory outcome |
|---|---|---|
| [PRD-001](prd/PRD-001-tic-tac-toe-for-kids-single-player-vs-random-bot.md) | Tic Tac Toe for Kids — single-player vs random bot | outcomes/tic-tac-toe.md |
| [PRD-002](prd/PRD-002-tic-tac-toe-for-kids-v2-a-child-can-play-without-help.md) | Tic Tac Toe for Kids, v2: a child can play without help | outcomes/tic-tac-toe-v2.md |
| [PRD-003](prd/PRD-003-tic-tac-toe-for-kids-v3-nothing-to-read-during-play.md) | Tic Tac Toe for Kids, v3: nothing to read during play | outcomes/tic-tac-toe-v3.md |

## Jobs

| Job | Title | Requires | Anchors | Status |
|---|---|---|---|---|
| J-1 | Scaffold project structure and development environment | | `index.html`, `src/` | open |
| J-2 | Render a 3×3 game board with large tap targets | J-1 | `src/`, `index.html` | open |
| J-3 | Implement player move — child taps an empty cell to place their mark | J-2 | `src/` | open |
| J-4 | Implement bot move — random selection from remaining empty cells | J-3 | `src/` | open |
| J-5 | Detect win, loss, and draw conditions and announce the result | J-4 | `src/` | open |
| J-6 | Add single-tap new-game and rematch controls | J-5 | `src/`, `index.html` | open |
| J-7 | Add welcome header with game name and tap-to-start invitation graphic | J-2 | `src/`, `index.html` | open |
| J-8 | Show whose turn it is with a picture icon before and during play | J-3, J-4, J-7 | `src/` | open |
| J-9 | Display player-identity panel showing child plays X and bot plays O before first move | J-7 | `src/`, `index.html` | open |
| J-10 | Style empty cells to look tappable and disable that style when the game ends | J-2, J-5 | `src/`, `index.html` | open |
| J-11 | Make X and O distinguishable by shape and contrast independently of colour | J-2 | `src/`, `index.html` | open |
| J-12 | Replace or picture-label all child-facing words a five-year-old may not know | J-6, J-8, J-9 | `src/`, `index.html` | open |
| J-13 | Make the play-again button the most visually prominent element after the result is shown | J-6, J-12 | `src/`, `index.html` | open |
| J-14 | Show active-turn indicator as a player picture paired with their mark, no words or duplicate shapes | J-8, J-12 | `src/` | open |
| J-15 | Keep player-identity panel visible for the whole game, not only before the first move | J-9, J-12 | `src/`, `index.html` | open |
| J-16 | Replace 'vs' and '=' in the player-identity panel with pictures pairing each player to their mark | J-15 | `src/`, `index.html` | open |
| J-17 | Remove pressed/grey appearance from tapped cells on touch devices so every empty cell looks equally tappable | J-10 | `src/`, `index.html` | open |
| J-18 | Remove any differing background tint between X and O cells so filled squares differ only by mark shape | J-11 | `src/`, `index.html` | open |
| J-19 | Fit the full board and play-again button on a 375×667 px screen without scrolling at all game states | J-6, J-13 | `src/`, `index.html` | open |
| J-20 | Style the play-again button distinctly from the result message in colour or shape after a game ends | J-13, J-16 | `src/`, `index.html` | open |
