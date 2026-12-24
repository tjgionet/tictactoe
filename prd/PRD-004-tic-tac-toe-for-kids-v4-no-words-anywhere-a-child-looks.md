# PRD-004: Tic Tac Toe for Kids, v4: no words anywhere a child looks

Outcome: outcomes/tic-tac-toe-v4.md in tjgionet/minimum-viable-factory, approved by the owner.
Personas: young children (around age 5) who cannot read yet, children who cannot tell red from blue, children playing on a phone

## Done when
- Before the first move, the invitation to start shows no words: a picture or motion (such as a hand pointing at a square) invites the child to tap; words may remain for screen readers only, not visible
- After a game ends, the result (the child won, the robot won, or a draw) is shown by pictures with no visible words; words may remain for screen readers only
- The play-again button shows no visible words: a picture (such as a replay arrow) alone tells the child it starts a new game; its accessible name may keep words
- The panel pairing each player with their mark shows no symbol between the pairs that a child must interpret (no link, "vs" or "="); each player's picture sits right beside their own mark, and the two pairs are clearly separate
- The turn indicator shows whose turn it is, the child's or the robot's, and changes when the turn changes; it stands out from the other panels by size, border or background, and never by colour alone
- The three squares of a winning line are marked by something other than colour, such as a line drawn through them or the squares growing
- The result message and the play-again button never share a colour, and differ in shape as well
- Everything version 3, version 2 and version 1 do still works

## Criteria
- PRD-004-C1 Before the first move, no visible text appears in the start invitation area [subject: invitation words; serves 1]
- PRD-004-C2 A picture or motion cue (such as an animated hand pointing at a cell) is shown instead [subject: invitation animation; serves 1]
- PRD-004-C3 The invitation's accessible name still contains descriptive text readable by screen readers [subject: invitation accessible label; serves 1]
- PRD-004-C4 The invitation disappears once the first move is made [subject: invitation visibility after move; refines PRD-002-C3; serves 1]
- PRD-004-C5 After the game ends, the result area shows only a picture or icon (e.g. trophy, robot face, handshake) with no visible text [subject: result in words; replaces PRD-001-C29, PRD-001-C28, PRD-002-C27; serves 2]
- PRD-004-C6 Three distinct pictures are used: one for child wins, one for robot wins, one for draw [subject: result picture; refines PRD-003-C28; serves 2]
- PRD-004-C7 The result picture's accessible name still contains descriptive text readable by screen readers [subject: result accessible label; serves 2]
- PRD-004-C8 The visible result picture changes correctly for all three outcomes [subject: result shown; refines PRD-001-C25, PRD-001-C26, PRD-001-C27; serves 2]
- PRD-004-C9 The three result pictures differ from one another by shape or symbol, not by colour alone, so that a child who cannot distinguish red from blue can still tell the outcomes apart [subject: result distinct without colour; refines PRD-003-C29; serves 2]
- PRD-004-C10 The play-again button displays no visible text, only a recognisable icon such as a circular replay arrow [subject: play-again words; replaces PRD-002-C25, PRD-002-C31; serves 3]
- PRD-004-C11 The button's accessible name attribute still contains descriptive text readable by screen readers [subject: play-again accessible label; serves 3]
- PRD-004-C12 Activating the button still starts a new game [subject: rematch one tap; refines PRD-001-C37, PRD-002-C30; serves 3]
- PRD-004-C13 No link icon, arrow, 'vs', '=', or any other connector symbol appears between the two player-mark pairs [subject: player panel connectors; refines PRD-003-C10, PRD-003-C11; serves 4]
- PRD-004-C14 Each player's picture is placed directly beside only their own mark with no other element between them [subject: player panel pairing; replaces PRD-003-C12; serves 4]
- PRD-004-C15 The two pairs are visually separated from each other (e.g. by spacing, a divider, or distinct grouping) [subject: player panel pair separation; serves 4]
- PRD-004-C16 The panel remains visible throughout the game [subject: player panel visibility; refines PRD-002-C14, PRD-003-C6, PRD-003-C7, PRD-003-C8; serves 4]
- PRD-004-C17 The active-turn indicator updates when the robot's turn begins as well as when the child's turn begins [subject: turn indicator updates; refines PRD-002-C6, PRD-003-C4; serves 5]
- PRD-004-C18 The active panel is distinguished from inactive panels by at least one of: larger size, visible border, or contrasting background — not by colour change alone [subject: turn indicator prominence; serves 5]
- PRD-004-C19 When the colour is stripped (greyscale), the active panel is still distinguishable from the inactive panel [subject: turn indicator prominence; serves 5]
- PRD-004-C20 The indicator is visible during every phase of play including while the bot is computing its move [subject: turn indicator during robot turn; serves 5]
- PRD-004-C21 After the game ends (win, loss, or draw) the turn indicator is neutralised so that no panel appears active on the result screen [subject: turn indicator after game end; refines PRD-002-C8; serves 5]
- PRD-004-C22 When a winning line is detected, all three winning cells receive a visible non-colour treatment (e.g. a line drawn through them, a scale increase, or an overlaid stroke) [subject: winning line highlight; refines PRD-001-C32; serves 6]
- PRD-004-C23 The non-colour indicator is visible when the page is viewed in greyscale or high-contrast mode [subject: winning line without colour; refines PRD-001-C34; serves 6]
- PRD-004-C24 Non-winning cells do not receive the winning-line treatment [subject: winning line highlight; refines PRD-001-C32; serves 6]
- PRD-004-C25 The treatment is applied for both child-wins and robot-wins outcomes [subject: winning line highlight; refines PRD-001-C32; serves 6]
- PRD-004-C26 When the game ends in a draw, no winning-line treatment is applied to any cell [subject: winning line on draw; serves 6]
- PRD-004-C27 The result picture and the play-again button do not share the same background or foreground colour [subject: play-again distinct from result; refines PRD-003-C25, PRD-003-C27, PRD-003-C30; serves 7]
- PRD-004-C28 The result picture area and the play-again button have visually distinct shapes (e.g. one is circular, the other is rectangular or uses a different border radius) [subject: play-again distinct from result; refines PRD-003-C25, PRD-003-C27, PRD-003-C30; serves 7]
- PRD-004-C29 The distinction holds across all three result states (child wins, robot wins, draw) [subject: play-again distinct from result; refines PRD-003-C25, PRD-003-C27, PRD-003-C30; serves 7]
