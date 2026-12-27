# Broom, Stop!

A puzzle game for one or two switches. Two enchanted brooms obey the same spell, but they start in different places, so the same word can do different things. Some words of each spell are sealed; fill the gaps so that every tub is exactly full, then stop. There are no time limits. Run plays the whole spell from one press, and Step says one word at a time.

**Status: v0.8, 42 rooms: six in each of seven chapters.** Solving any two rooms in a chapter opens the next one. The new rules, used alone and then together, are: spells with no Stop that must loop (`room.loop`), and a broom that hears left as right (`lane.mirror`). It follows [the plan](docs/PLAN.md), except that some words are sealed, editing and testing share one screen, and Run was added, all after the first playtest. It is listed on the Switch Game Hub: `hubs.switch` in `hub.config.json` opts in. It has been tested with one and two physical switches, using a [Pretorian SimplyWorks Switch Set](https://www.pretorianuk.com/simplyworks-switch-set/) (December 2026). A push to `main` runs the tests and publishes the game.

- Play: https://southernadd-cmyk.github.io/broom/
- Play locally: `node tools/serve.cjs`, then open http://localhost:8154
- Rules, rooms, scanner and save tests: `npm test`
- Real browser check: `node tools/check-browser.cjs ../switch` (about a minute, or set `CHECK_ONLY` and `CHECK_PORT` to run parts side by side; needs a folder with playwright and axe-core installed). It plays every room with key presses in both switch modes, and checks the layout at nine sizes.
- Check rooms while writing them: `npm run solve`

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
