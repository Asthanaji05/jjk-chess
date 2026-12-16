# Cursed Clash — Game Guide

This guide describes the rules and controls currently implemented in this repository.

## At a glance

- Two players share one device and take turns on the same board. White moves first.
- Before a match, each player enters a name and selects eight sorcerers, or randomizes their roster. The rosters may overlap.
- Players can select saved local profiles or create profiles to preserve names and rosters on this browser.
- The game uses standard chess movement and check rules, with chess legality handled by `chess.js`.
- Each player starts with 0 Cursed Energy (CE), earns CE by moving, and can spend it to summon sorcerers.
- Summoning is optional and does not replace the player's chess move.
- Captures, the move history, recent actions, cursed energy, and character references are visible in the match HUD.
- Checkmate wins. Chess-detected draw positions end in a results screen with match statistics and a rematch option.
- The landing page's **Match history** contains up to 50 completed games and their saved stats.

## Controls

1. Select an existing local profile or enter player names and eight-character rosters on the setup screen. **Create profile** saves that player's name and roster in this browser; **Randomize** replaces the active player's roster. Both sides may choose the same characters, but the same profile cannot be selected for both sides.
2. Review the player introduction, then begin. White moves first. After each move, pass the device to the named next player and choose **I'm ready** to reveal the board.
3. Click or tap one of your pieces. Its legal destinations are highlighted: dots for empty squares and rings for captures. A status hint gives the selected piece and destination count.
4. Click or tap a highlighted square to move there. Click the selected piece again to clear it, or select another friendly piece. If **Confirm captures** is enabled in Settings, confirm or cancel before a capture is made.
5. To summon, select a ready sorcerer from your roster, then select one of your non-king pieces as its host. Use **Cancel** to leave host selection.
6. After a capture, the next player's private handoff screen identifies the captured piece. Check is highlighted on the king and shown during handoff.
7. When the game ends, review each player's moves, captures, summons, and remaining CE. If a local profile was selected, its lifetime stats, achievements, and roster-use counts are updated. Choose **Rematch** to play with the same rosters, or **Edit rosters** to change them.
8. Open **Match history** from the landing page to review the 50 most recent completed games, including player stats and chess notation.
9. Click **New match** to return to setup. Player names and rosters remain available to edit.
10. Open **How to Play** from the landing page for the quick rules guide. **Settings** can switch between face portraits and optional full-body mascot art, reduce motion, or enable capture confirmation.

The single Jujutsu High arena uses the existing 2D board. The board supports clicking/tapping and keyboard navigation: focus a square, then use the arrow keys to move focus and Enter/Space to select. Drag-and-drop is not implemented.

## Chess

The standard 8×8 starting position is used, with White moving first. The board is oriented so each player sees a light square in the bottom-right corner. Pieces use standard chess movement, including castling and en passant. The game prevents illegal moves and moves that leave the moving player's king in check.

When a pawn reaches the last rank, choose a queen, rook, bishop, or knight of the same color. The choice is required before the move is completed.

`chess.js` detects stalemate, threefold repetition, the 50-move rule, and insufficient material. This prototype ends the match automatically when one of those draw conditions is detected; claim procedures and mutual draw offers are not implemented. Clocks, time forfeits, touch-move, and arbiter procedures are outside the current local-game UI.

The HUD groups captured pieces by type and records chess moves in algebraic notation. Captures are attributed to the player who made them, including en passant. The optional capture-confirmation setting is off by default. Check is highlighted on the threatened king; checkmate and draws lead to a results screen with both players' move counts, captures, summons, and remaining CE. A rematch starts a new game with the same rosters.

Completed matches are saved locally, newest first, with the final result, player stats, and move notation. The archive is limited to the latest 50 matches. It does not save or resume an unfinished game.

## Local profiles and progression

Create a profile from a player's setup name and complete eight-character roster, or select a saved profile to restore them. Profile data, lifetime match totals, achievement badges, and per-character roster-use counts are stored only in this browser. You can edit a selected profile's name or roster in setup; save changes with **Save profile**.

Achievements are awarded automatically for a first completed match, first win, first checkmate win, 10 completed matches, and 10 captures. Roster mastery counts how many completed matches each selected character appeared in. All 26 characters remain available; profile progression does not lock or change gameplay content.

## Cursed Energy

- Both players start with **0 CE**.
- A legal chess move awards **1 CE** to the player who moved.
- Capturing an enemy piece awards **3 additional CE**, for 4 CE total before the cap.
- CE is capped at **12**.
- Domain removals do not award CE.

## Sorcerers and summoning

Each player selects **8 distinct sorcerers** from the 26-character roster before a match, or can randomize their selection. The two selections are independent, so a character may appear in both players' rosters. The match roster shows domain or special-move references, but special moves are not playable. Character portraits and optional full-body mascot art are presentation only; they do not assign player identity or change gameplay.

A summon:

- Costs the CE amount shown on its roster card.
- Must be hosted by one of the active player's non-king pieces.
- Cannot use a piece that already hosts a sorcerer.
- Uses the player's one-summon allowance for that turn, but does **not** use their chess move.
- Marks that sorcerer as summoned for the rest of the match; it cannot be summoned again.

After summoning, make a chess move to pass the turn. Each player’s roster shows whether a character needs more CE, is ready, or has already been summoned.

## Domains

Summoning a character with a supported domain activates its effect immediately in the 3×3 area around its host, excluding the host square. The highlighted zone remains visible through the opponent's next move.

The following domain effects are implemented:

| Effect | Characters | Current behavior |
|---|---|---|
| Freeze | Gojo, Hakari | Freezes enemy pieces in the zone for the opponent's next turn. Frozen pieces cannot move, but still attack their usual squares. |
| Remove one pawn | Yuta, Mahito, Megumi, Yorozu, Higuruma, Smallpox Deity | Removes one enemy pawn in the zone, if present. |
| Remove one pawn or knight | Sukuna, Jogo | Removes one enemy pawn or knight in the zone, if present. |
| Remove up to two pawns | Dagon | Removes up to two enemy pawns in the zone. |
| Remove strongest | Kenjaku | Removes the highest-value eligible enemy piece in the zone. |
| Gravity | Yuki Tsukumo | Not implemented yet; summoning Yuki does not remove or freeze enemy pieces. |

Kings are never domain targets. If a domain removal would leave its caster's king in check, that removal is blocked. The summon and CE cost still apply. A character without a domain can still be summoned and hosted, but has no active domain effect. Unsupported domain effects likewise do not alter gameplay.

## What is not playable yet

The roster lists special moves and `specialMoveEffects.json` describes their intended visuals, but special moves and their animations are not executable in the game yet. Hidden cursed tools, Reverse Cursed Technique, Binding Vows, AI opponents, and saving/resuming matches are also not implemented.

Resignation, draw-offer controls, clocks, and arbiter procedures are not part of this local-game interface. In-progress match save/resume is not implemented. Use **New match** to return to setup.
