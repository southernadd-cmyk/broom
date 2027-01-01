# Broom, Stop!

**A spell-programming puzzle for one or two assistive switches.**

[Play Broom, Stop!](https://southernadd-cmyk.github.io/broom/) · [Play through the Switch Game Hub](https://southernadd-cmyk.github.io/switch/)

Two enchanted brooms obey the same spell, but they start in different places, so the same word can do different things. Some words of each spell are sealed; fill the gaps so that every tub is exactly full, then stop. There are no time limits. Run plays the whole spell from one press, and Step says one word at a time.

**Status: v0.8, 42 campaign rooms (six in each of seven chapters) and eight optional Master challenges.** Solving any two rooms in a chapter opens the next one. The new rules, used alone and then together, are: spells with no Stop that must loop (`room.loop`), and a broom that hears left as right (`lane.mirror`). It follows [the plan](docs/PLAN.md), except that some words are sealed, editing and testing share one screen, and Run was added, all after the first playtest. It is listed on the Switch Game Hub: `hubs.switch` in `hub.config.json` opts in. The maintainer reported testing a December 2026 build with one and two physical switches using a [Pretorian SimplyWorks Switch Set](https://www.pretorianuk.com/simplyworks-switch-set/). This record does not establish full hardware, audio or WCAG acceptance of every later build. A push to `main` runs the tests and publishes the game.

- Play locally: `node tools/serve.cjs`, then open http://localhost:8154
- Rules, rooms, scanner and save tests: `npm test`
- Real browser check: `node tools/check-browser.cjs ../switch` (about a minute, or set `CHECK_ONLY` and `CHECK_PORT` to run parts side by side; needs a folder with playwright and axe-core installed). It plays every room with key presses in both switch modes, and checks the layout at nine sizes.
- Check rooms while writing them: `npm run solve`

## Playing

1. From the title screen choose a room or continue your last puzzle.
2. Read the room goal and select one of the gaps in the shared spell. Choose a word; sealed words cannot be changed.
3. Choose **Step** to check the next word or **Run** to test the whole spell. A spill can be investigated and the spell edited; no time limit is imposed.
4. Get both brooms to fill their tubs exactly. Later chapters combine looping spells and mirrored brooms. Choose another room, replay or return to the menu.
5. After solving any one of eight eligible original rooms, **Choose a room → Master challenges** appears. Each challenge unlocks when its own original room is solved. Changed starting positions or buckets, and extra missing words in the first four challenges, give each a different, uniquely solver-verified solution. The new advanced challenges use looping spells, mirrored directions, or both. The Master list shows what is locked, ready or solved on two pages of four challenges each. Words and completion save separately without changing story progress, chapter unlocks or achievements.

## Enchanted workshop interface

The original pixel-art brooms, room furniture, water levels and puzzles remain intact. The large desktop stage has room for both brooms, with the apprentice’s portrait and note beside the recessed spell rack. Editable and sealed words keep their visible state; each word choice is a physical rune tile with icon and label. Run, Step, Undo and Menu retain their existing actions and switch ordering. Compact screens retain the stacked controls, larger text and high contrast retain their readable layout, and the scan highlight remains distinct from the spell pointer. Browser CI checks the real room, word picker, Step/Undo/Run, Master save isolation, layout across the campaign and visible focus.

## Practice rules

Choose **Practice rules** from the main menu at any time. Two short optional rooms demonstrate advanced mechanics without unlocking story chapters: **Twice round** uses a looping spell with no Stop, and **Opposite directions** uses Twig's reversed Left and Right. Their unfinished spells and completions are stored separately per profile; they never advance story or Master challenge progress or award campaign achievements.

## Switch controls and accessibility

- **One switch:** wait for the highlight, then press your switch to choose.
- **Two switches:** Next switch moves the highlight; Select switch chooses. An optional held Next switch moves backwards.
- Settings include automatic/manual scanning, a 1–5 second interval, optional speech, separate sound effects and music, high contrast, larger text and animation. The game can also inherit scan, speech and supported display preferences from the Hub, including parking and speech wait.
- Steps and game results have visible descriptions, and instructions can be read aloud. A room is untimed; the automatic scanner and the spell animation do not impose a decision deadline.
- The Hub hosts the game with a separate local profile save. Solved rooms, current room, edited spells and game preferences are stored in that player's browser records; standalone progress has separate keys. No cloud save or login is required. Six game achievements are declared by the Hub manifest.
- Use the menu's exit action to return to the Hub or close a standalone session. See the [Hub accessibility guide](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md) for shared controls, setup and acceptance criteria.

## Where things are

- `js/rules.js`: the rules, as pure functions. `step` takes a room, a spell and a state, and returns the next state with events.
- `js/rooms.js`: the rooms. Every room has exactly one answer, and the tests check it. Reference spells are in `tests/solutions.cjs`, which the game never loads.
- `js/words.js`: what is said about each result. `js/scene.js`: the pictures. The art is drawn small, then `finish` enlarges it and adds light, glow and water; a slow device gets a simpler version. `js/skin.js` paints the wood, brass and parchment. The scene uses `assets/sprites.png` and `js/sprites.js`, both made by `tools/build_sprites.cjs`, and the two people in `assets/wizard.png` and `assets/george.png`. `js/sound.js`: effects and music. None of them can change the puzzle.
- `js/game.js`: screens, saves and settings.
- `js/scan-core.js`, `js/speech.js`, `js/hub.js`, `js/store.js`: shared with the hub's other games.

## Adding a room

Add it to `js/rooms.js` and its spell to `tests/solutions.cjs`, then run `npm run solve`. It tries every way to fill the gaps, and shows the answers and the fewest steps where the brooms do different things. Seal words until only one answer is left.

A spell with Stop anywhere in it always ends on its first pass. So the loop back to word 1 can flood a room, but it can never be part of a winning spell.

See [CREDITS.md](CREDITS.md) for credits.

## Licence

The [MIT licence](LICENSE) covers this game's own source code only. The pictures of the master (CC BY-SA 3.0) and the apprentice (CC BY 3.0), the other pictures and the font keep their own licences: see [CREDITS.md](CREDITS.md).
