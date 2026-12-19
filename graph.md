# Graph

The product's PRD graph. Status is a cache: the factory's proof query decides what is proven.

## Outcomes

| ID | Outcome | Factory outcome |
|---|---|---|
| [PRD-001](prd/PRD-001-tic-tac-toe-for-kids-single-player-vs-random-bot.md) | Tic Tac Toe for Kids — single-player vs random bot | outcomes/tic-tac-toe.md |

## Jobs

| Job | Title | Requires | Anchors | Status |
|---|---|---|---|---|
| J-1 | Scaffold project structure and development environment | | `index.html`, `src/` | open |
| J-2 | Render a 3×3 game board with large tap targets | J-1 | `src/`, `index.html` | open |
| J-3 | Implement player move — child taps an empty cell to place their mark | J-2 | `src/` | open |
| J-4 | Implement bot move — random selection from remaining empty cells | J-3 | `src/` | open |
| J-5 | Detect win, loss, and draw conditions and announce the result | J-4 | `src/` | open |
| J-6 | Add single-tap new-game and rematch controls | J-5 | `src/`, `index.html` | open |
