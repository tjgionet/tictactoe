# PRD-006: Tic Tac Toe for Kids, v6: the board shows it is waiting for the robot

Outcome: outcomes/tic-tac-toe-v6.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue, children playing on a phone

## Done when
- During the robot's turn, the empty squares look visibly different from how they look on the child's turn, by more than colour alone (for example dimmed and without their raised, tappable look)
- As soon as the robot has placed its mark, the empty squares look tappable again
- Everything version 5, version 4, version 3, version 2 and version 1 do still works

## Jobs

### J-30 Make empty cells look visually different during the robot's turn — dimmed and without their raised, tappable appearance
Requires: J-29, J-10. Anchors: `src/`, `index.html`.

- During the robot's 0.8–1.2 s delay turn, every empty cell loses its raised/tappable style (box-shadow removed and cell--tappable class absent) and gains a dimmed appearance (reduced opacity or a greyed overlay) that is distinct from the normal child-turn appearance by more than colour alone (e.g. flat/inset rather than raised) [subject: empty cell look; replaces J-10#1, J-17#2; serves 1]
- The visual change to empty cells must be detectable in greyscale — the structural affordance difference (box-shadow present vs absent, or opacity change) is the distinguishing cue, not colour alone [subject: robot turn cell look without colour; serves 1]
- Filled (marked) cells are unaffected by the bot-delay visual treatment — they look the same during the bot's turn as during the child's turn [subject: filled cell look; refines J-2#3, J-10#3, J-17#4; serves 1]
- As soon as the bot places its mark, all remaining empty cells immediately regain their raised/tappable appearance (box-shadow or equivalent restored, dimming removed) without requiring any extra interaction [subject: cell look after robot turn; serves 2]
- After a new game starts (play-again tapped), empty cells show the normal tappable style from the first moment, before any tap is made [subject: cell look on new game; refines J-10#4; serves 2, 3]
