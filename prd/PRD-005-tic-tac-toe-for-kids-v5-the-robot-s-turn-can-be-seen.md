# PRD-005: Tic Tac Toe for Kids, v5: the robot's turn can be seen

Outcome: outcomes/tic-tac-toe-v5.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue, children playing on a phone

## Done when
- After the child places a mark, the robot places its mark about one second later (between 0.8 and 1.2 seconds), not sooner
- For that whole second the turn indicator shows the robot's picture and mark, and taps on the board do nothing
- Everything version 4, version 3, version 2 and version 1 do still works

## Jobs

### J-28 Delay the bot move by 0.8–1.2 seconds after the child places a mark
Requires: J-4. Anchors: `src/`.

- After the child taps a cell, the bot's mark appears no sooner than 0.8 seconds and no later than 1.2 seconds after the child's mark is placed [subject: robot turn timing; replaces J-4#8; serves 1]
- The delay is one fixed value of about one second (for example 1000 ms), not drawn at random: Math.random is used only for the robot's choice of cell, because earlier jobs' locked tests script it to steer that choice (owner, 2026-12-22) [subject: robot delay fixed value; serves 1]
- The bot still picks the same random-empty-cell logic as before; only the timing changes [subject: robot random move; refines J-4#1; serves 1, 3]

### J-29 Block child board input during the bot's delay turn and show the robot's turn indicator for the full wait
Requires: J-28, J-25. Anchors: `src/`.

- Tapping any board cell during the 0.8–1.2 s bot delay does not place a mark and does not shorten the delay [subject: board locked during robot turn; refines J-4#3, J-4#4; serves 2]
- The turn indicator displays the robot's picture and mark for the entire delay period, from the moment the child's mark lands until the bot places its mark [subject: turn indicator during robot turn; refines J-25#4; serves 2]
- After the bot places its mark the turn indicator reverts to the child and the board accepts taps again [subject: turn indicator updates; refines J-8#2, J-14#4, J-25#1; serves 2]
- Win, loss, and draw detection still runs correctly after the delayed bot move [subject: result check after robot move; refines J-4#7; serves 3]
- All behaviour from PRD-001 through PRD-004 (player move, bot move, win detection, turn indicator, picture-only UI, accessibility) continues to work unchanged [subject: earlier versions still work; serves 3]
