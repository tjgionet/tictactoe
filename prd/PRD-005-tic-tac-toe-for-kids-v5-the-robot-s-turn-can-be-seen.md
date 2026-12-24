# PRD-005: Tic Tac Toe for Kids, v5: the robot's turn can be seen

Outcome: outcomes/tic-tac-toe-v5.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue, children playing on a phone

## Done when
- After the child places a mark, the robot places its mark about one second later (between 0.8 and 1.2 seconds), not sooner
- For that whole second the turn indicator shows the robot's picture and mark, and taps on the board do nothing
- Everything version 4, version 3, version 2 and version 1 do still works

## Criteria
- PRD-005-C1 After the child taps a cell, the bot's mark appears no sooner than 0.8 seconds and no later than 1.2 seconds after the child's mark is placed [subject: robot turn timing; replaces PRD-001-C22; serves 1]
- PRD-005-C2 The delay is one fixed value of about one second (for example 1000 ms), not drawn at random: Math.random is used only for the robot's choice of cell, because earlier jobs' locked tests script it to steer that choice (owner, 2026-12-22) [subject: robot delay fixed value; serves 1]
- PRD-005-C3 The bot still picks the same random-empty-cell logic as before; only the timing changes [subject: robot random move; refines PRD-001-C15; serves 1, 3]
- PRD-005-C4 Tapping any board cell during the 0.8–1.2 s bot delay does not place a mark and does not shorten the delay [subject: board locked during robot turn; refines PRD-001-C17, PRD-001-C18; serves 2]
- PRD-005-C5 The turn indicator displays the robot's picture and mark for the entire delay period, from the moment the child's mark lands until the bot places its mark [subject: turn indicator during robot turn; refines PRD-004-C20; serves 2]
- PRD-005-C6 After the bot places its mark the turn indicator reverts to the child and the board accepts taps again [subject: turn indicator updates; refines PRD-002-C6, PRD-003-C4, PRD-004-C17; serves 2]
- PRD-005-C7 Win, loss, and draw detection still runs correctly after the delayed bot move [subject: result check after robot move; refines PRD-001-C21; serves 3]
- PRD-005-C8 All behaviour from PRD-001 through PRD-004 (player move, bot move, win detection, turn indicator, picture-only UI, accessibility) continues to work unchanged [subject: earlier versions still work; serves 3]
