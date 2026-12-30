# BLACK SOULS II VR contributor guide

Give players the freedom to tear a place apart while keeping the next decision interesting. A starter character can chip a wall, cut a prop or surprise a foe. Greater reach, repeated casts and lethal cuts should reward investment, timing and aim.

## Start here

- Read [Game mechanics](docs/game-mechanics.md) before changing combat, progression, magic, destruction or quest interactions. It describes the current behavior and where the rules live.
- Use [Balance and playtesting](docs/balance.md) to design a change, compare builds and record the result. Its proposed playtests are design guidance.
- Consult the relevant sections of [Engineering notes](docs/developer-notes.md) for subsystem details, past regressions, packaging, licensing and upstream history. Older entries describe earlier releases. In particular, cheat magic now costs MP and solo Bonus Actions can stop time.

Check the current code and tests before relying on a historical value. If they disagree with the current guides, identify the discrepancy and explain which behavior the change should preserve.

## Rules for gameplay changes

1. **Name the player's choice.** What can the player do, what do they risk or pay, and when would a different move be better? Keep ordinary attacks, guarding and dodging useful.
2. **Use the [skill library](apps/client/src/game/skill-library.js) for every native skill and cheat spell.** Follow the [shared skill rules](docs/game-mechanics.md#shared-skill-rules) for costs, eligibility, cooldowns and damage scaling across menus, slots, macros, hands and automatic actions. Keep native data in the database. Use IDs and features for game logic. Keep translated names in the UI. Use the [destruction library](apps/client/src/game/destruction-library.js) for impact type, scale, timing and debris. Follow the [shared destruction rules](docs/game-mechanics.md#shared-destruction-rules).
3. **Respect the combat result.** Route damage through the existing combat system. Resolve resistance, Grit and revival before lethal effects. A second visual hit must never duplicate loot, experience or quest progress.
4. **Separate damage from permission to travel.** Chaos can break a barrier. Only the original event can advance its quest. Keep touch, action, battle, transfer and switch conditions working. Preserve a safe way out after saving, rewinding or changing modes.
5. **Keep modes separate.** Keep Chaos permanent on supported solo maps and in the sandbox. Preserve sandbox isolation and existing co-op and stage restrictions. Never balance story play with sandbox Free Magic enabled.
6. **Support both control schemes.** An intentional desktop click or VR stroke should give the same combat opportunity. Keep enemy cues readable through debris and flashes. Respect pause, headset removal, transfer and reset.
7. **Update the guides with the change.** Put current behavior and numbers in the mechanics guide, tuning rationale in the balance guide and longer investigations in the engineering notes. Keep this file short. `CLAUDE.md` imports it.

## Working in the repository

- Do not add AI-generated images to the game. Reuse the player's installed artwork at runtime or use hand-authored assets with permission. Keep original game artwork out of the mod package.
- Client code lives in `apps/client/src/`. Start with `combat/` for actions, `world/` for terrain, `game/` for state and scripts, `entities/` for player movement, `core/` for the frame loop and `ui/` for feedback. Tests live in `apps/client/tests/`.
- Use Node.js 24 and Python 3.13 from the repository root. Run the smallest relevant test first. For client changes run `npm test`, `npm run lint` and `npm run build`. For packaging changes run `python -m unittest discover -s tests/packaging -v`. The engineering notes cover development setup, the server and release builds.
- Use synthetic fixtures or isolated save data. Preserve player saves, original game files, attribution and licenses. Keep developer details out of the launcher, player menus and help. Package only the intended developer guides, never a recursive copy of `docs/`.
- For a gameplay change, report the before and after result, test conditions, costs, failure cases and anything still untested. Distinguish automated checks, desktop play, headset play and full quest runs.
