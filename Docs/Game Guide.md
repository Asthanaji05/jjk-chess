# Cursed Clash — Game Guide

This guide describes the rules and controls currently implemented in this repository.

## At a glance

- Two players share one device and take turns on the same board. White moves first.
- Private setup uses three steps for player details, roster, and cursed tool. Player 1 finishes and passes the device to Player 2. The player introduction reveals both rosters and keeps cursed tools and their hosts private.
- Players can select saved local profiles or create profiles to preserve names and rosters on this browser.
- The game uses standard chess movement and check rules, with chess legality handled by `chess.js`.
- Before starting, choose whether the board flips with turns. With flipping enabled, the player to move appears below the board. With flipping off, White stays at the bottom. Change the setting from the match header or Settings.
- The desktop sidebar puts the roster and turn actions above move history and scrolls independently of the board. On narrower screens, open **Turn actions** to choose a summon, technique, tool, or vow while the board and both CE meters stay within the match viewport.
- Each player starts with 3 Cursed Energy (CE), earns 1 CE per move and 3 extra CE for a capture, and can spend it to summon sorcerers.
- Summoning is optional and does not replace the player's chess move.
- Summoned sorcerers can use their rostered special moves; Binding Vows and Reverse Cursed Technique add optional turn actions.
- A summon flashes the technique or character name beside the board, then reveals the mascot. Select **View reveal** to see the card flip into the center, the title rise in expanding echoes, and the full-body art appear over the diagonal marquee. Use **Back to board** or Escape to return to the same turn. Reduced motion opens the final composition immediately. The summoned character’s techniques appear under **Special moves**.
- Captures, the move history, recent actions, cursed energy, and character references are visible in the match HUD.
- Checkmate wins. Chess-detected draw positions end in a results screen with match statistics and a rematch option. A winner's full-body sorcerer mascot appears softly in the background with their domain and team-color accent.
- The landing page's **Match history** contains up to 50 completed games and their saved stats.

## Controls

1. Enter a name or load a local profile, review the eight-character roster, then choose a cursed tool and host piece. **Next** advances, and **Reroll roster** replaces the full lineup. **Create profile** saves that player's name, avatar, and current roster in this browser. Both sides may have some of the same characters. Each saved profile can play only one side of a match.
2. Review both rosters on the player introduction. Choose **Enter the battlefield**, set your board orientation, then choose **Start match**. White moves first. Pass the device after each chess move.
3. Click or tap one of your pieces. Dots highlight empty legal destinations, and rings mark legal captures.
4. Click or tap a highlighted square to move there. Click the selected piece again to clear it, or select another friendly piece. If **Confirm captures** is enabled in Settings, confirm before taking the piece. Cancel or press Escape to dismiss a standard or Slaughter Demon capture prompt.
5. To summon, select a ready sorcerer from your roster, then select one of your non-king pieces as its host. Use **Cancel** to leave host selection.
6. Review captured material in **Captured pieces** and recent moves and techniques in **Recent actions**. Select a move in **Move history** to inspect the board after that move and its capture effects. Use **Return to live position** to resume play. Check is highlighted on the king.
7. When the game ends, review each player's moves, captures, summons, and remaining CE. If a local profile was selected, its lifetime stats, achievements, and roster-use counts are updated. Choose **Rematch** to play with the same rosters, or **Edit rosters** to change them.
8. Open **Match history** from the landing page to review the 50 most recent completed games, including player stats and chess notation.
9. Click **New match** to return to setup. Player names and rosters remain available to edit.
10. Open **How to Play** from the landing page for the rules guide and asset credits. **Settings** can reduce motion, enable capture confirmation, and switch chess-piece styles. 3D Staunton is the default board set.

Focus a board square, then use the arrow keys to move focus in the direction shown on screen. Press Enter or Space to select it.

## Chess

The standard 8×8 starting position is used, with White moving first. The board is oriented so each player sees a light square in the bottom-right corner. Pieces use standard chess movement, including castling and en passant. The game prevents illegal moves and moves that leave the moving player's king in check.

When a pawn reaches the last rank, choose a queen, rook, bishop, or knight of the same color. The choice is required before the move is completed.

`chess.js` detects stalemate, threefold repetition, the 50-move rule, and insufficient material. This prototype ends the match automatically when one of those draw conditions is detected; claim procedures and mutual draw offers are not implemented. The HUD shows each player's accumulated active-turn time, but there is no time limit or time forfeit. Touch-move and arbiter procedures are outside the current local-game UI.

Players may agree to a draw at any time or resign from the match using the sidebar actions. Both actions end the match immediately after confirmation; resignation awards the win to the other player.

The CE meters show the current value out of 12, mark the active turn, and show changes when CE is gained or spent. Summon cards display their CE cost and availability. Each player's active-turn time is shown in seconds to two decimal places. Captured pieces are available in the sidebar and recorded in the match feed. Move history uses algebraic notation. For three seconds after a major event, the board shows the locally bundled 3D Staunton piece artwork and glows in the event color. The summoning reveal plays alongside the board, and its result stays visible afterward. Active domains show their caster’s side and host square. Overlapping squares show both motifs. Capture confirmation is off by default. Checkmate and draws lead to a results screen with both players' move counts, captures, summons, remaining CE, and elapsed time. A winner's full-body mascot appears in the background with a color tint that matches the sorcerer. A rematch starts a new game with the same rosters.

Completed matches are saved locally, newest first, with the final result, player stats, and move notation. The archive is limited to the latest 50 matches. It does not save or resume an unfinished game.

## Local profiles and progression

Create a profile from a player's setup name and complete eight-character roster, or select a saved profile to restore that player's name, roster, and avatar. Profile data, lifetime match totals, achievement badges, and per-character roster-use counts are stored only in this browser. You can edit a selected profile's name, roster, or avatar in setup; save changes with **Save profile**.

Achievements are awarded automatically for a first completed match, first win, first checkmate win, 10 completed matches, and 10 captures. Roster mastery counts how many completed matches each selected character appeared in. The full roster is available from the start.

## Cursed Energy

- Both players start with **3 CE**.
- A legal chess move awards **1 CE** to the player who moved.
- Capturing an enemy piece awards **3 additional CE**, for 4 CE total before the cap.
- CE is capped at **12**.
- Domain removals do not award CE.

## Sorcerers and summoning

Each player starts with **eight distinct sorcerers** drawn from the full roster. Keep the draw, reroll all eight, or load a saved local profile. A character may appear in both players' rosters. Players can choose a character portrait as their local avatar.

A summon:

- Costs the CE amount shown on its roster card.
- Must be hosted by one of the active player's non-king pieces.
- Cannot use a piece that already hosts a sorcerer.
- Uses the player's one-summon allowance for that turn, but does **not** use their chess move.
- Marks that sorcerer as summoned for the rest of the match; it cannot be summoned again.

After summoning, make a chess move to pass the turn. Each player’s roster shows whether a character needs more CE, is ready, or has already been summoned.

## Special moves

A summoned sorcerer hosted on one of your non-king pieces unlocks their listed special moves. Select a move, then choose a highlighted target. Each special move is usable once per match, and only one special move may be used on a turn. It costs the CE shown on the move and does not replace the normal chess move.

Depending on the move, techniques can strike or remove enemy pieces, affect an area, freeze, push or pull a target, swap friendly pieces, protect pieces, focus a capture, or transfigure an enemy piece into a pawn. Kings cannot be targeted. Board-changing effects are rejected when they would leave the caster’s king in check. Technique captures appear in the capture tray but do not grant the ordinary +3 capture CE; applicable cursed-tool effects, Binding Vows, or Focus bonuses can still apply.

## Cursed Tools

Each player chooses one tool and one starting non-king host during setup. The board shows the host as an ordinary chess piece, with no tool marker. The tool follows its piece through chess moves, castling, technique displacement or swaps, and Reverse Cursed Technique recovery. When the host is captured, the tool is revealed in a popup and the capturer gains +2 CE (up to the 12 CE cap). If the host is removed by a domain, the tool leaves play; RCT restores the tool with its captured host. Tool choices are not saved to local profiles.

On-capture effects trigger on ordinary chess captures and special-technique captures, but not on domain removals. Cursed-energy gains respect the **12 CE cap**.

| Tool | Current behavior |
|---|---|
| Playful Cloud | The host gains 2 CE when it captures. |
| Inverted Spear of Heaven | Prevents a captured Zenin Cursed Tool from blocking RCT. The hidden-tool reveal and +2 CE reward still apply. |
| Split Soul Katana | No extra modifier: standard chess captures already remove a target in one hit, and the game has no tank-HP system. |
| Chain of a Thousand Miles | On capture, pulls the nearest eligible enemy non-king piece one square toward the wielder. The pull is skipped if it would leave the wielder's king in check. |
| Black Rope | On capture, cancels the opponent's active domain zones and freezes sourced by those domains. It does not undo pieces already removed by a domain. |
| Dragon-Bone | The host gains 1 CE on capture and freezes unguarded enemy pieces adjacent to its post-capture square until the opponent completes one move. |
| Slaughter Demon | The host gains 1 CE on capture. Once per turn, it can capture an enemy non-king piece exactly two clear squares away on a rank, file, or diagonal. This extra capture does not move the wielder, consume the chess move, grant the standard +3 chess-capture CE, or offer RCT. |
| Zenin Cursed Tool | When its host is captured, the tool is revealed, the capturer gains +2 CE, and the captured player cannot use RCT for that chess capture. Inverted Spear of Heaven can suppress the RCT block, but not the reveal or +2 CE. |
| Ratio Blade | The host gains 1 CE when capturing a pawn or bishop. |
| Sukuna's Finger | Its signature-charge effect is deferred until the game has a signature-charge mechanic. |

Tool activations do not replace the required chess move for a turn and remain separate from Binding Vows' restrictions on summoning and special moves. A Slaughter Demon capture is counted in the capture tray and match totals; its target cannot be a king, and the activation is rejected if it would leave its owner's king in check.

## Domains

Summoning a character with a domain activates its effect immediately in the 3×3 area around its host, excluding the host square. The highlighted zone remains visible through the opponent's next move.

The following domain effects are implemented:

| Effect | Characters | Current behavior |
|---|---|---|
| Freeze | Satoru Gojo, Kinji Hakari | Freezes enemy non-king pieces in the zone for their next turn. Frozen pieces cannot move, but still attack their usual squares. |
| Gravity | Yuki Tsukumo | Freezes the strongest enemy non-king piece in the zone for its next turn. |
| Remove one pawn | Yuta Okkotsu, Mahito, Megumi Fushiguro, Yorozu, Hiromi Higuruma, Smallpox Deity | Removes one enemy pawn in the zone, if present. |
| Remove pawns and knights | Sukuna, Jogo | Removes every unguarded enemy pawn and knight in the zone, if present. |
| Remove up to two pawns | Dagon | Removes up to two enemy pawns in the zone. |
| Remove strongest | Kenjaku | Removes the highest-value eligible enemy piece in the zone. |

Kings are never domain targets. A domain cannot remove a piece if that would leave its caster's king in check. A guarded piece can absorb a domain effect. The summon and CE cost still apply if a domain has no eligible targets or its effect is blocked. A character without a domain can still be summoned and hosted, but has no active domain effect.

For area special moves, choose a highlighted enemy square as the center of the 3×3 area. Area strikes remove up to two highest-value eligible pieces in that area; area freezes affect eligible enemy pieces there for their next turn. A single-target strike can select any enemy non-king piece on the board; it does not follow chess movement or require a clear line.

## Reverse Cursed Technique

After capturing a non-pawn in chess, the player whose piece was taken may optionally open **Reverse Cursed Technique** from the match HUD. Recovery costs **5 CE**, may be used up to **twice per player per match**, and returns the piece to an unoccupied, safe square on its home rank. Pawns cannot be restored. A hosted sorcerer and cursed tool return with their host piece. The choice does not interrupt every capture; continue playing unless you choose to recover. A captured Zenin Cursed Tool blocks recovery for that capture.

## Binding Vows

You may bind one vow per turn before making your chess move:

- **Oath of Restraint** costs **2 CE**, grants **4 CE**, and seals summoning and special moves for the rest of the turn. Choose it before summoning or using a special move.
- **Oath of the Hunter** costs **3 CE** and adds **3 CE** to your next chess or technique capture that turn.

## Visual effects

Summoning displays the sorcerer's full-body mascot and their domain and special-move reference for three seconds. Each sorcerer’s 3×3 domain zone has its own color and visual motif, with a matching domain mark in the HUD; the match HUD also names what a domain or technique did and which squares it affected. For three seconds after summons, domains, techniques, cursed-tool captures, checks, and match endings, board pieces switch to the locally bundled 3D Staunton artwork while the board remains flat. The art comes from [chess.com-boards-and-pieces](https://github.com/GiorgioMegrelli/chess.com-boards-and-pieces/tree/v2.x/pieces/3d_staunton), which attributes the image set to Chess.com; the source repository does not declare a license.

## What is not playable yet

Sukuna's Finger signature charges, sorcerer X-factor capture rewards, AI opponents, and saving/resuming in-progress matches are not implemented. Clocks show elapsed turn time but do not enforce a limit. Use **New match** to return to setup.
