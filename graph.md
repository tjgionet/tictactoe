# Graph

The product's PRD graph. Status is a cache: the factory's proof query decides what is proven.

## Outcomes

| ID | Outcome | Factory outcome |
|---|---|---|
| [PRD-001](prd/PRD-001-tic-tac-toe-for-kids-single-player-vs-random-bot.md) | Tic Tac Toe for Kids — single-player vs random bot | outcomes/tic-tac-toe.md |
| [PRD-002](prd/PRD-002-tic-tac-toe-for-kids-v2-a-child-can-play-without-help.md) | Tic Tac Toe for Kids, v2: a child can play without help | outcomes/tic-tac-toe-v2.md |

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
