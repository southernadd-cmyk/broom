# Broom, Stop!

A puzzle game for one or two switches. Two enchanted brooms obey the same spell, but they start in different places, so the same word can do different things. Fill every tub exactly, then stop them. There are no time limits: the puzzle changes only when you choose Step.

**Status: v0.1, the eight starter rooms (milestones M1 and M2 of [the plan](docs/PLAN.md)).** It is not listed on the Switch Game Hub, and has not been tried with physical switches yet. Setting `hubs.switch` in `hub.config.json` to true opts in. A push to `main` runs the tests and publishes the game.

- Play: https://southernadd-cmyk.github.io/broom/
- Play locally: `node tools/serve.cjs`, then open http://localhost:8154
- Rules, rooms, scanner and save tests: `npm test`
- Real browser check: `node tools/check-browser.cjs ../switch` (under a minute; needs a folder with playwright and axe-core installed). It plays every room with key presses in both switch modes, and checks the layout at nine sizes. It is not a physical switch test.
- Check rooms while writing them: `npm run solve`

## Where things are

- `js/rules.js`: the rules, as pure functions. `step` takes a room, a spell and a state, and returns the next state with events.
- `js/rooms.js`: the rooms. Reference spells are in `tests/solutions.cjs`, which the game never loads.
- `js/words.js`: what is said about each result. `js/scene.js`: the pictures. `js/sound.js`: effects and music. None of them can change the puzzle.
- `js/game.js`: screens, saves and settings.
- `js/scan-core.js`, `js/speech.js`, `js/hub.js`, `js/store.js`: shared with the hub's other games.

## Adding a room

Add it to `js/rooms.js` and its spell to `tests/solutions.cjs`, then run `npm run solve`. It shows the shortest spell, how many spells win, and the fewest steps where the brooms do different things.

A spell with Stop anywhere in it always ends on its first pass. So the loop back to word 1 can flood a room, but it can never be part of a winning spell.

See [CREDITS.md](CREDITS.md) for credits.
