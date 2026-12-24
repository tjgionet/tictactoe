# PRD-007: Tic Tac Toe for Kids, v7: the hand points down at the squares

Outcome: outcomes/tic-tac-toe-v7.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue, children playing on a phone

## Done when
- Before the first move, the hand in the invitation points down, towards the board's squares, not up or sideways
- The hand still moves, so it still reads as an invitation to tap, and it still shows no words
- Everything version 6, version 5, version 4, version 3, version 2 and version 1 do still works

## Criteria
- PRD-007-C1 Before the first move, the animated invitation graphic shows a hand pointing downward (towards the board's cells below it), not upward, sideways, or in any other direction [subject: invitation hand direction; serves 1]
- PRD-007-C2 The graphic is still animated — it still moves in a way that reads as an invitation to tap — confirming the motion cue from J-21 is preserved [subject: invitation animation; refines PRD-004-C2; serves 2]
- PRD-007-C3 The invitation graphic continues to show no visible words before the first move, so a child who cannot read can still understand it [subject: invitation words; refines PRD-004-C1; serves 2]
- PRD-007-C4 After the first move is made, the downward-pointing invitation is hidden, the same as before this change [subject: invitation visibility after move; refines PRD-002-C3, PRD-004-C4; serves 3]
- PRD-007-C5 After play-again is tapped and before the first move of the new game, the downward-pointing invitation reappears [subject: invitation reappears after reset; refines PRD-002-C4; serves 1, 3]
- PRD-007-C6 The invitation's accessible name (aria-label, title, or screen-reader-only text) still contains descriptive text so screen readers can describe it [subject: invitation accessible label; refines PRD-004-C3; serves 2]
