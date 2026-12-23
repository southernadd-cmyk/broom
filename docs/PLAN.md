# Broom, Stop!

Game 12 · Switch Game Hub · Revised build plan (23 December 2026)

**One spell. Two brooms. The mess is yours to figure out.**

A whimsical, untimed puzzle game in which an apprentice tries to stop enchanted brooms flooding a wizard's workshop. Both brooms obey the same spell, but their different starting positions, buckets and surroundings mean the same instruction can produce different results.

The player is solving a magical problem, not completing a programming worksheet. The challenge comes from predicting the two brooms' behaviour, not from operating the interface.

## 1. Gameplay and first impressions

The player arrives in an illustrated workshop. A single broom is beside a well and a tub. The tub needs exactly one bucket. A large spell strip already contains **Fetch / Pour / Fetch**. A short in-world line explains that the apprentice has forgotten the stopping word.

Change the final word to **Stop**, select **Test spell**, then advance the spell three times with **Step**. The tub fills, the broom stops, and the apprentice celebrates. If the original spell loops and overfills the tub, the wizard appears looking exasperated. Undo is immediately available.

No separate tutorial overlay, forced opening cutscene or countdown. A brief optional hint is available and the current goal stays visible.

The second room introduces movement. From room 3 onward, asymmetric two-broom puzzles are the main attraction. The player plans a spell, tests it, sees the results, and adjusts the spell. One command may fill a bucket, move one broom but not the other, pour into one tub while the other retains its water, or stop both brooms.

**Think as long as you want. The puzzle changes only when you choose Step.** A missed scan highlight never costs a turn or a life.

## 2. Core rules

A room consists of one or two separate horizontal lanes. Each broom remains in its lane, and the tiles can contain a well, a tub, both or neither. No collisions or physics affect the puzzle.

- **Fetch:** At a well, fill an empty bucket. Otherwise nothing changes.
- **Left / Right:** Move one tile in that direction. At the end of the lane, stay put.
- **Pour:** With a full bucket on a tub tile, add one unit and empty the bucket. Pouring into an already-full tub with a full bucket spills and ends the test. Without a tub or with an empty bucket, nothing changes; water is retained when there is no tub.
- **Stop:** Halt both brooms immediately. Win only if all tubs are exactly full and no spill occurred. Carrying leftover water is fine. An early Stop displays the shortfall and allows another attempt.

Each Step applies one command to both brooms from the same pre-step snapshot. Their results are applied together. There is one shared instruction pointer, which advances after each non-halting command and wraps at the end of the spell strip.

Each room has a fixed number of editable slots. Except for the first room's starter spell, unset slots initially contain Stop. Stop works anywhere on the strip, not just at the end. Players are not required to use every slot or find a particular reference solution.

A step that does nothing is legal. If the entire board state including the instruction pointer repeats, offer a non-blocking message that the spell has returned to the same state. Do not automatically end a non-spilling test or advance the puzzle. The player can undo, reset or edit.

- **Undo Step:** Restore the complete previous snapshot (positions, loads, tub fill, instruction pointer, outcome and result text). Both spills and early Stops are reversible.
- **Reset test:** Restore the authored starting state and pointer, retaining the edited spell.
- **Back to edit:** Preserve the spell; entering a new test starts from the authored state.
- **Replaying a solved room:** Preserve the completion record and allow another solution. No compulsory optimisation score.

## 3. Make the brooms different

Do not rely on identical or merely offset lanes where both brooms perform identical deliveries. Most rooms should contain several meaningful asymmetric beats:

- One broom has a full bucket while the other does not.
- One broom walks to a boundary and stays put while the other can still move.
- One broom is standing at a tub while the other is on an empty tile or at a well.
- One tub requires two or three buckets while a second must not overflow.
- A fetch at the right moment reloads one broom without affecting the other.
- One broom is finished but must be kept out of trouble while the other completes its delivery.

Vary these using level data, not by continually introducing new mechanics. The first release uses only the five commands. Introduce advanced mechanics only if the existing rules prove insufficient for new, interesting puzzles.

## 4. Screen design and presentation

The game should look like a little enchanted workshop, not a set of form fields.

### Visual direction

- Original storybook pixel art with an old-world workshop: worn timber, stone floor, copper tubs, enchanted books, jars, moonlight, warm amber candles and a few animated motes.
- Two recognisable broom personalities, distinguished by silhouette, a letter/name, and markings as well as colour. For example, Bristle has a tall crooked handle; Twig has a short handle and a ribbon.
- The apprentice and wizard are original characters, with a handful of expressive portraits and reactions. Deliver the story through short lines and scene changes instead of long cutscenes.
- Well, bucket and tub silhouettes must be immediately readable. Exact tub fill is always shown numerically (e.g. 1/2), with a strong fill graphic and full marker. Bucket carries a visible empty/full symbol and readable state.
- The two lanes share the same horizontal scale and directional orientation. The brooms should be prominent, not tiny decoration in a large scene. The background must not compete with the tiles.
- Palette and art can evolve by chamber: apprentice's bench, potion pantry, laundry, flooded library and the master's workshop. Use the same visual grammar throughout.

### Layout

At desktop, a compact room title and one-sentence goal sit above the board. Place the animated lanes centrally, using most of the play area. Place the shared spell strip directly below with numbered command cards and a distinctive next-word marker. Keep the concise last result for each broom near its lane, and the large scannable controls below. Avoid duplicate status banners.

At narrow portrait widths, stack the lanes and arrange the spell strip into two or three stable rows. At landscape and tablet sizes, favour the whole board and large labels. Keep the board, goal, next command and active controls visible without scrolling at the target sizes. Use a fit-to-screen layout rather than shrinking text to illegible sizes; validate the actual Hub iframe, large-text settings and browser zoom.

### Animation and feedback

Each Step triggers a short, readable action animation: a bucket dips into a well, a broom hops one tile, water arcs into a tub, the level rises, or the broom pauses at a wall. Both animations run together. A spill is a comical splash, not a harsh failure screen. Stop produces a satisfying halt and a small celebration.

The authoritative state changes once per accepted Step. Visual animation is a reflection of that state, not a physics simulation or extra turn. While animating, reject additional Step presses without buffering them; always allow Pause, and restore stable focus on completion. Reduced-motion mode changes actions instantly or uses a subtle fade. Animation must not require the next scan to land within a time window.

Show the next spell word before a Step, then a persistent, plain-text result for each broom. Examples: “Bristle filled its bucket”; “Twig stayed put at the end of the lane”; “Twig has no tub here and keeps its water”; “Bristle's tub is full. Undo or try again.” Use sound effects for water, movement, spills and success, with independent music and effects toggles. No information is communicated exclusively by sound or colour.

## 5. Fast, switch-accessible spell editor

Use the Hub's existing compatible scan controls, speech preferences, switch settings and input lifecycle. Do not redefine the Hub's keyboard bindings. Design for physical one-switch and two-switch devices, not just mouse or keyboard users.

### Main board

Four primary actions: **Edit spell / Test spell / Goal and hint / Pause**. The goal and progress remain on screen without opening a menu.

### Edit spell

- Scan the numbered spell cards directly, then Test spell and Back. On choosing a card, open one command picker with **Fetch / Pour / Left / Right / Stop / Back** in the same order every time. No intermediate Water or Move category menus.
- The selected slot remains visible and labelled (e.g. Slot 4: Pour). Selecting a word commits it immediately and returns focus to that edited card. The next scan movement takes the player to the next card in the existing scan order. Do not jump to slot 1.
- At nine slots, compare direct scanning with optional three-slot groups in a hardware playtest. Only retain grouping as an optional setting if it actually reduces effort for users; it must not add a compulsory layer to every edit.
- All cards have their word written in full, an icon and an explicit number. The active editing slot and the next executing slot look distinct, with outline, shape and text as well as colour.
- Keep a single visible spell rather than requiring the player to remember commands hidden in menus. A player using speech should be able to inspect the whole spell on request.
- After a failed test, return to the spell with all edits preserved. Focus the most relevant command where practical; do not silently modify the spell.

### Test spell

**Step / Undo Step / Reset test / Back to edit**. Step always executes exactly one word. Undo is conveniently adjacent. At a halt or spill:
- Successful Stop: Next room / Replay / Return to hub.
- Early Stop or spill: Undo Step / Reset test / Back to edit.

After a spill, identify which broom spilled and which word caused it. A single wrong edit must never force a full room replay.

### Pause and settings

**Resume / Settings / Return to hub** from every playable room or submenu (a Back path to Pause is acceptable). Ensure Return to hub works with both input modes. Optional speech reads the focussed label and latest result with stale announcements cleared. Respect the Hub's speech-wait, scan interval, brake/parking, input debounce and repeat settings where supported.

The scanner can repeat indefinitely, without causing any game action. One action per deliberate press/release, including across screen changes. All artwork, effect animations and menu focus are compatible with reduced motion. Do not add timed puzzles to later rooms.

## 6. Eight starter rooms and designer solutions

**Board notation:** Each bracket represents a tile, numbered left to right from 1. W = well, T1 = tub requiring one bucket, T2 = tub requiring two buckets, and . = empty tile. W+T means both fixtures on one tile. All tubs start empty. Spell slots are separate from board tiles.

Reference spells below are developer/test data, not shown to players. All eight have been checked against a small independent simulation of the rules; the eventual game engine must run its own regression tests. These are working solutions, not claims of unique or shortest solutions.

### Room 1: One bucket, please (3 slots)

A: [W+T1], start 1, empty bucket. Prefilled **Fetch / Pour / Fetch**.

**Solution:** Fetch / Pour / Stop.

The original spell loops and spills on its next Pour. Change one word to learn Stop and the test controls.

### Room 2: The far tub (5 slots)

A: [W] [.] [T1], start 1, empty.

**Solution:** Fetch / Right / Right / Pour / Stop.

Introduce movement and the need to stand on the correct tile. Use the second hint to identify the two Right commands if needed.

### Room 3: All topped up? (4 slots)

A: [W+T2], start 1, full. B: [T1], start 1, full.

**Solution:** Pour / Fetch / Pour / Stop.

Both pour first; only A can reload. The second Pour fills A without spilling B. This is the first shared-spell puzzle and the main hook should be evident immediately.

### Room 4: The staggered delivery (6 slots)

A: [W] [T1] [.], start 1, empty. B: [.] [.] [T1], start 1, full.

**Solution:** Fetch / Right / Pour / Right / Pour / Stop.

The first Pour fills A's tub while B keeps its water. The next Right brings B to its tub; the second Pour finishes B. Two deliveries with one sequence, but not at the same time.

### Room 5: Opposite ends (6 slots)

A: [W] [T1], start 1, empty. B: [T1] [W], start 2, empty.

**Solution:** Fetch / Right / Pour / Left / Pour / Stop.

Both fetch. Right moves A to its tub but B is at the end of its lane and stays at its well. Pour fills A while B keeps its water. Left then delivers B to its tub; Pour finishes the room.

### Room 6: Two trips (8 slots)

A: [T1] [W] [T1], start 2, empty. B: [T1] [.] [.], start 1, full.

**Solution:** Fetch / Left / Pour / Right / Fetch / Right / Pour / Stop.

A fills its left tub, returns to the well, refills, then fills the right tub. B is already finished after the first Pour and must remain harmless while A makes the second trip.

### Room 7: The fussy tubs (8 slots)

A: [W] [T2], start 2, full. B: [T1] [W], start 2, empty.

**Solution:** Pour / Fetch / Left / Pour / Fetch / Right / Pour / Stop.

A begins by half-filling its tub. Fetch loads B only. Left takes B to its tub and A to the well. Pour fills B; Fetch reloads A and cannot reload B. Right brings A to its tub and B to the well, but B's bucket is still empty. Pour fills A without overfilling B.

### Room 8: The master is back (9 slots)

A: [T1] [W] [.], start 1, empty. B: [W] [.] [T1], start 1, empty.

**Solution:** Fetch / Right / Fetch / Right / Pour / Left / Left / Pour / Stop.

The first Fetch loads B; the second loads A. The first Pour fills B while A keeps its water. Two Lefts bring A to its tub; the second Pour completes A. Stop seals the win.

## 7. Campaign and progression

A full first release should target 25–30 carefully authored rooms, with a proposed 28-room structure. Do not pad the game with near-identical lanes or make it artificially difficult by requiring many scans.

| Chapter | Rooms | Focus |
|---|---:|---|
| The apprentice's bench | 1–6 | Learn Stop, movement and asymmetric outcomes immediately. |
| The potion pantry | 7–12 | Different capacities, prefilled buckets and delayed pours. |
| The laundry | 13–18 | Boundaries, multiple tubs, sequencing and keeping a finished broom safe. |
| The flooded library | 19–24 | Combine asymmetric behaviours, with scarce slots and alternative solutions. |
| The master's workshop | 25–28 | Short, satisfying capstones and a final wizard reaction. |

The eight rooms above are the authored starter set; rooms 7–8 are the opening examples for chapter two. Remaining rooms must be deliberately designed and tested rather than claimed complete. Start with a simple room selection map and unlock the next room when the current one is solved. Let players replay completed rooms and resume later. A room can be played in a short session without losing progress.

Early hints restate the goal, illustrate a relevant interaction or point to a useful tile. A second hint can suggest a specific slot edit. Hints never auto-execute commands. Do not punish their use.

Use an offline bounded solver when authoring levels. It should find at least one valid spell for every room, detect accidental trivial solutions, identify puzzles solvable without the intended asymmetric behaviour, and flag any room requiring more slots than it provides. A solver is a validation aid; human testing determines whether the puzzle is actually fun.

## 8. Implementation milestones

**M1 — Prove the mechanic.** Build a standalone three-room prototype using rooms 1, 3 and 5, with the direct editor, deterministic stepper, undo and reset. Use small original representative workshop art from the beginning so the prototype feels like the eventual game. Do not publish an untested prototype to the Hub.

**M2 — Complete the starter set.** Add the other five authored rooms, hints, animation, speech and sound settings. Validate room solutions and error cases. Check that the gameplay transitions feel purposeful, not like a series of exercises.

**M3 — Hub integration and hardware playtest.** Integrate via the Hub's current manifest, input, speech, profile and return interfaces. Use profile-specific versioned saves for completed rooms, current room and edited spell; resume a fresh test with that spell. Do not overwrite other player profiles. Validate stand-alone and embedded operation before listing. Verify the exact deployed build in the Hub.

**M4 — Build the campaign.** Extend to the 28-room target in small reviewed batches, with handcrafted asymmetric puzzles and a new workshop chamber per chapter. Each batch must pass all known earlier levels and access regression tests. Only add the next chapter after players find the current puzzles satisfying.

### Architecture

- Pure, deterministic Step function accepting room data, state and shared command and returning next state with events.
- Room definitions: lane tile types, tub targets, starting positions and loads, slot count, starter spell, hints, chapter and reference solution.
- State: positions, bucket loads, tub fills, pointer, test outcome and step history.
- Renderer and animation consume events but cannot mutate the puzzle state.
- Shared input/speech adapter, persistence, presentation and puzzle engine kept separate.
- Test every authored room through the same public rules path used by players. Reference solutions must never be linked to the normal gameplay UI.

## 9. Acceptance and playtest criteria

1. **Rules:** All eight starter solutions win; all later rooms have validated winning spells. Test first-room loop/spill, invalid early Stop, full bucket preservation without tub, movement clipping, synchronized independent effects, repeated state detection, full-tub spill with water, empty-bucket no-op and victory with leftover water.
2. **Undo and saves:** Undo recovers exact pre-Step state and text after any move, spill or Stop. Reset preserves edits. Profile-specific progress survives exit, reload and Hub relaunch. No other profile's progress changes.
3. **Scan/input:** Test editing, replacing adjacent slots, scan focus return, test, undo, reset and exiting on both modes. Hold a switch, miss a highlight, lose window focus and return, and leave a room idle for a minute: only scan focus may change. No extra turns or selections during animation.
4. **Access:** Run actual physical switches in both supported modes across rooms 1, 3 and 5, then at least one 8–9-slot room. Measure how many switch actions and scan cycles edits require; compare direct picker with any optional grouping. Verify speech on and muted, speech interruption, reduced motion, text contrast, high zoom, portrait and landscape layout, and game-to-Hub focus restoration. Automated keyboard tests are useful but not hardware confirmation.
5. **Visual QA:** Test the live build at desktop, tablet and narrow mobile sizes with standard and large text. Check all commands, tub numbers, fills, broom positions and rules remain readable and that no required control is hidden, clipped or requires scrolling at supported widths.
6. **Enjoyment:** Give players room 1 without an explanation. Can they work out Stop and recover after a mistake? By room 3, can they predict why only one broom reloads? By room 5, can they work out the effect of the lane boundary? Ask whether the puzzle or scanning feels harder, whether they understood why a command failed, and whether they want another room. Do not claim fun or accessibility based on passing solver/CI alone.

## 10. Source and scope

Keep the concept inspired by [Goethe's first printed German ballad (1798)](https://de.wikisource.org/wiki/Der_Zauberlehrling_(1798)): the apprentice, forgotten stop word, flooding and broom splitting in two. Use original wording, characters, game art and sound. Do not imitate the distinctive designs, recorded music, character animation or other assets of later adaptations. Record licences and attribution for any third-party assets.

Target: [Switch Game Hub](https://southernadd-cmyk.github.io/switch/). Build plan only; nothing has been published or modified on the Hub.

Defer full-speed playback, competitive scores, procedural puzzle generation, a level editor and additional spell types until the core eight rooms are genuinely enjoyable. Optional music and responsive character animation are part of the core presentation, not gameplay prerequisites.
