# Game mechanics

[Contributor guide](../AGENTS.md) · [Balance and playtesting](balance.md) · [Engineering notes](developer-notes.md)

This guide describes the current client. Source paths below are relative to `apps/client/src/`. The balance guide gives suggested experiments and acceptance checks.

## Navigating menus

On the title screen, use **↑ / ↓** to highlight a command and **Enter** to confirm, or click the command directly. Read the explanation below the list before choosing a save type. Gold marks the selection and dim text marks unavailable commands. Clicking the artwork or help text leaves the selection alone.

Press **Tab** during desktop play to open the main menu. When traveling alone you can check all six combat stats, equipment and location beside the commands. With companions, the panel shows the party instead. Use **Esc** or the visible **Back** button to return from a submenu. In Items, move up from the first row to change tabs. Press **R** in play to browse skills and spells and check a cast's cost before preparing it.

In **R**, the list shows a two-line preview. The details panel starts with the selected skill's description or casting instructions. Longer descriptions continue before the active effects. Use **Page Down** and **Page Up**, scroll over the details panel or select the page arrows to read more. Selecting a different skill returns to its first page.

## Skipping a scene

In a solo conversation or timed picture scene, click **Skip scene** or tap **Ctrl** once on PC. In VR, aim at the button with the right controller and squeeze the trigger. Select **Stop skipping**, tap **Ctrl** again or use **Esc** on PC or **B** in VR to resume reading.

Skip advances ordinary dialogue and shortens pauses between pictures and lines. It stops at a choice, number prompt, menu, battle, transfer or the end of the event. You still choose the answer. Scripted walks, fades and protected scrolling text can take their normal time. Movies have their own Skip control. Co-op keeps its normal pace.

The desktop picture stays centred when text moves between the top and bottom of the screen. The original scene can still move the artwork. Interactive pictures such as the Sick Clock Tower portrait keep their own timing and exit controls.

## Reading the HUD

The HUD and menus use artwork from your BLACK SOULS II installation. A pale blue diamond marks a prepared shortcut and a red diamond warns when a shortcut is unavailable. The gold highlight, prices and cooldowns remain visible even if the game lacks the optional artwork.

On desktop, check the upper left for HP, MP, stamina and active effects. The health bar has quarter marks. At 25% HP or less, the border turns red. Aiming at an enemy brings up its stats at the top. The compass and map stay on the right.

The lower left shows equipped shortcuts with their original **1–8** keys, item counts, costs and cooldowns. Gold marks the prepared slot. Unavailable actions dim. Hold **Q** for the wheel if the window is too narrow to show the strip. A held cheat spell shows its instructions and price. The pale part of the MP gauge previews the initial spend. Coral warns of a shortage. Sustained spells list ongoing costs separately. Previewing a cast never spends MP.

Look above the lower-right Souls and SEN counter for new loot. Items show the icon, quantity and source enemy when known. Identical gains within two seconds combine. If several sources contributed, the line omits the enemy name. Combat counts items received in the bag or sent to storage and Souls actually credited. Up to three notices appear together and each stays for 5.5 seconds of visible play. In VR, check the wrist for pickups and use the controller wheel for shortcuts.

## Painted character art

Living enemies show the original 2D artwork and face the viewer. The field sprite option uses the original walking sheet for roaming enemies. Map NPCs and companions also use their original 2D artwork. Walkers turn and step using their character sheets. Summons keep the pictures, battler art or portrait assigned by their rules. Solid artwork controls scenery and remote players. It does not change how you talk to NPCs or how allies fight.

On supported solo maps and in the sandbox, direct hits that remove HP from a surviving enemy produce a brief blood spray. A hit that takes 1%, 10% or 50% of maximum HP produces 5, 8 or 15 drops respectively. Larger hits also produce bigger drops that travel farther. Misses, zero damage, MP loss alone and healing produce none. Hits held by Time Fracture show the effect when damage lands.

A confirmed kill replaces the hit spray with one death effect and turns the drawing into textured 3D pieces. A lethal Cleave separates the pieces along the strokes. Other kills scatter smaller fragments. Blood follows the stroke or sprays away from the hit. Larger beads fall sooner, fine droplets spread farther and stains flatten and darken on contact with the ground. They disappear within three seconds. Enemy pieces slide and bounce less than rock. Pausing freezes the effect. Rewinding clears the spray.

Grit can leave the enemy bleeding and intact. Automatic revival skips both bursts. Enemies without visible art and encounters with destruction disabled retain their existing death behavior. The effect adds no MP cost and leaves targeting, hit radii, HP, enemy scaling, quest triggers and rewards unchanged.

## The play loop

Explore a map, read the encounter, decide whether to fight or reshape the area, then manage the resources needed to reach the next safe point. A shortcut can cost MP that would otherwise pay for the next fight. Saving a Bonus Action can turn a difficult opening into a chance to reposition and strike.

| Decision | What the game tracks |
| --- | --- |
| Fight now or reposition | Weapon reach, attack motion, recovery, stamina, enemy windups and active effects |
| Spend resources or save them | Current HP, MP, TP, skill costs, cooldowns, inventory and equipment |
| Break an obstacle or find another route | Aim, material, accumulated wear, what lies behind it and any live event |
| Press on or rest | A bonfire ends current fights, restores scenery and brings eligible field enemies back. Story events retain their own rules. |

Character growth comes from the current actor, gear, learned skills and active effects. Read live values when resolving an action. The actor's level alone does not describe a build. AGI contributes to formulas that use it. Movement settings and physical VR swings have separate rules.

## Starting stats and growth

Area 7 uses actor 1 until the player picks a background. The installed game's class 13 has an inflated level-one row and stacked 27× and 36× multipliers. In VR this actor follows the same base curve as classes 11, 12 and 14, which match its levels 2–99 exactly. Their shared first row is the inferred opening baseline. The correction in `game/state.js` checks the actor, class, row, multipliers and matching curve. The original files remain unchanged.

The background event replaces the temporary character, including any opening stat edits. These are the starting totals with default equipment in the installed game. The opening row shows the VR correction.

| Character | HP | MP | ATK | DEF | MAT | MDF | AGI | LUK |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Opening | 450 | 90 | 16 | 16 | 16 | 16 | 32 | 32 |
| Knight | 638 | 100 | 34 | 32 | 10 | 20 | 36 | 10 |
| Thief | 538 | 100 | 18 | 11 | 10 | 10 | 67 | 10 |
| Sorcerer | 538 | 100 | 12 | 10 | 37 | 11 | 36 | 10 |
| Cleric | 538 | 100 | 38 | 17 | 21 | 11 | 37 | 10 |
| Warrior | 538 | 100 | 52 | 11 | 10 | 10 | 36 | 10 |
| Templar | 538 | 100 | 42 | 11 | 17 | 16 | 36 | 10 |
| Hunter | 538 | 100 | 45 | 10 | 10 | 10 | 44 | 10 |
| Explorer | 538 | 100 | 17 | 10 | 10 | 10 | 40 | 30 |
| Fluffy | 588 | 103 | 13 | 13 | 13 | 13 | 43 | 13 |

Spend Souls through Level Up. Common event 35 applies the amount to the selected actor and deducts the same amount. The first level costs 30 Souls for all nine backgrounds. A Knight with starting gear reaches 700 HP and 36 ATK at level 2, then 2,426 HP and 83 ATK at level 30.

Older saves rescale the opening actor's HP and MP proportionally on load. Existing editor targets are rebased to the new curve. The selected background, earned growth and inventory keep their own values. Original-save export uses the original engine's resource scale.

## Player stats

Open the menu with Tab, press F1 for **Mod tools** and choose **Settings → Player stats**. In VR, select Mod tools from the main menu. Choose Max HP, Max MP, ATK, DEF, MAT, MDF, AGI or LUK. Left and right change the preview by one. Select a row to type a number or use the stick to pick and change digits. Each row shows the normal value with current gear and the allowed range. Choose **Apply changes** to commit, or go back to discard the preview. **Reset all stats → Apply changes** removes the adjustments.

The editor adds the difference from the displayed normal value after equipment, buffs and oaths. Those effects can still change later. Max MP can reach zero. The other stats start at one and each uses its character limit, preserving any higher normal value from oaths. Current HP and MP keep their fraction of the new maximum, rounded to whole points. A living character keeps at least one HP. Empty pools stay empty.

Save the game to keep changes for that character in that VR save. Co-op suspends the adjustments. Original RPG Maker exports retain ordinary stats and corresponding HP and MP. Story edits leave level, earned growth, gear, skill costs and quest flags alone.

**In the sandbox**, open **Mod tools → Sandbox → Player stats**. Both this shortcut and the Settings entry include **Level** while you are in the sandbox. Enter any level from 1 through your character's current limit. The preview follows the class growth curve with current gear and previous adjustments. Numbers you enter for individual stats in the same preview take precedence. Choose **Reset all stats** to remove adjustments at the selected level, then **Apply changes**. Changing level costs no Souls. Resetting the field keeps your test build. Leaving the sandbox discards it and restores the story character.

## Combat and survival

- **Attack.** Left-click on desktop or make a deliberate weapon stroke in VR. The active motion and its recovery are separate. A burst may land several hits while still representing one action. Keeping a controller still inside a target does not create new swings.
- **Charge a melee attack.** Hold left click and release on desktop. In VR, hold the right trigger while swinging. Charge starts after 0.15 seconds. The first heavy blow is available at 0.50 seconds and full charge at 1.15 seconds. A longer hold adds nothing. A heavy attack costs 20% stamina divided by weapon pace and no MP. Low stamina can weaken a swing.
- **Defend.** Guard with the right mouse button or present the shield with the left grip in VR. A well-timed guard has its own payoff. Attacks, guarding a blow, dodging and combat running compete for stamina. Exhaustion delays recovery. Walking gives the player a way to recover.
- **Break.** On desktop hold F or the middle mouse button and attack. In VR use the left trigger and swing with the right hand when the loadout allows it. The weapon-tip cue indicates readiness. Preparing Break by itself cannot stagger a foe. A real hit must land.
- **Use a native skill.** R opens Skills on desktop. Learned skills and owned weapon arts use their own requirements, effects, repeats, resource costs and cooldowns. A borrowed weapon art uses the selected weapon for that action, including delayed effects. A valid cast into empty space can still consume resources.
- **Resolve the result.** Let the normal hit, resistance, damage, state and death checks finish. Respect Grit and revival. Only confirmed deaths can release body pieces. Rewards and scripted battle outcomes belong to combat and the event interpreter.

Start in `combat/combat.js`, `combat/menu-weapon-skills.js` and `game/state.js`. Check `entities/player.js` for movement, dodge and interaction.

### Charged melee in solo Chaos and the sandbox

| Hold time | Charge | Basic hit damage | Prop and wall wear | Stagger cap before criticals |
| --- | ---: | ---: | ---: | ---: |
| Under 0.50 s | Below 35% | 1× | 1× | 10% |
| 0.50 s | 35% | 2.5× | 2.05× | 17% |
| 0.65 s | 50% | 3.25× | 2.5× | 20% |
| 0.90 s | 75% | 4.5× | 3.25× | 25% |
| 1.15 s | 100% | 6× | 4× | 30% |

Values interpolate between heavy rows. The weapon's damage formula, physical impact against scenery and the enemy's defenses still apply. A fast uncharged VR stroke can still deliver 2× wear. Downward blows make deeper cuts within the weapon's existing reach. On weapons that build stagger, charge scales buildup with the hit. Repeats share the cap per enemy. Stun immunity, weapon status chances and the separate Break command stay intact. Armed weapon arts keep their previous charge damage bonus, up to 2×. Co-op and restricted stages keep their previous rules.

### Perfect Dodge and Dodge Counter

Press **Space** on desktop or **right A** in VR while moving to dodge. With no direction you backstep. A step costs 15% of maximum stamina, needs more than 5% to start, protects you for 0.35 seconds against dodgeable hits and has a 0.75 second cooldown.

**Perfect Dodge** rewards starting the step in the last **0.15 seconds** before impact. A late sidestep out of a marked swing counts if the swing would have hit where you started. A projectile must actually reach you or pass through that spot. An early step can still save you. Purple and crimson sure hits ignore dodge invulnerability. Leave their area or use an appropriate guard.

One step restores up to **20% of maximum stamina** once, even in a crowd. A chime and cyan weapon glow signal the opening. The world slows to 35% speed for 0.45 seconds and eases back to normal. Your movement and attack inputs stay at full speed. HP and MP stay unchanged.

**Dodge Counter** rewards landing a new basic swing, VR stroke or normal weapon shot within **1.2 seconds** of a Perfect Dodge. The first qualifying hit deals **1.5× damage** and **2× normal stagger buildup** where the weapon builds stagger. The usual per-blow cap and immunities apply. A miss leaves the opportunity open. Repeated hits, other targets of a sweep, shots already in flight, automatic attacks, weapon arts and spells get no extra damage. Attack costs and recovery still apply.

Time Stop and Time Fracture pause an earned opening. Start the counter after time resumes. Dodging while time is stopped cannot earn one. Rewinding clears the opening and cannot refund stamina again for the same projectile. The reward also ends when its fight ends, you die, transfer or change leaders. Co-op, stage sets, theater fights and scripted duels keep their existing dodge rules.

### Passive HP and MP recovery

**Base HP and MP regeneration are both zero.** In solo play and the sandbox, equipping a weapon or armor with HP regeneration lets the living party leader recover HP every six seconds, even standing still outside battle. MP regeneration gear does the same for MP. Each resource needs its own bonus. Entering or leaving battle keeps the same timer.

Each tick restores the net positive regeneration percentage of the corresponding maximum, rounded down. Recovery stops at the maximum and cannot revive a fallen character. Without matching gear, native effects such as spells and oaths keep their original timing of six seconds in battle or 20 steps outside battle.

Drains still apply every six seconds in combat and every 20 map steps outside combat. Walking cannot award a second recovery tick. Damage floors still apply on contact.

Menus, dialogue, headset removal, Time Fracture, Time Stop and rewind suspend the solo recovery clock. Map resets and changing leaders start a fresh timer. Co-op and scripted stage sets keep the original trait-only rules. Enemy regeneration is unchanged. Sandbox Free Magic still fills MP immediately.

## Jumping, water and falling masonry

In solo play, press **C** or flick the **right stick up**. Jump again near the peak to clear a higher wall. The first jump starts at 6 m/s and the second at 7.2 m/s. At normal gravity that gives about 1.8 m on the first jump and 4.4 m total with good timing. The sandbox allows a third jump and holding jump slows the descent. Jumping costs no MP.

Land on reachable building tops, solid low props and crates. Sandbox stonework also supports stepping over one 0.5 m course, walking under arches and landing on large settled piles. Destroying the support makes you fall. Decorative foliage and small flying fragments provide no footing.

In the overworld, return to a landing reachable by walking from the takeoff side. Story actions pause on top of obstacles. Saves and forced routes use the approach tile. Scripted stages and co-op retain their movement rules.

With swimming enabled, shallow water and flooded craters slow movement by depth, down to 62% at 0.9 m. Currents can carry you up to 2.4 m/s through normal collision. Ice above 0.12 in the water simulation supports your feet and stops drift until it cracks. Existing swimming restrictions and shore checks apply.

With hit knockback enabled, heavy masonry approaching the head faster than 2.5 m/s can shove you once per 0.55 seconds, up to 0.9 m on desktop or 0.35 m in VR. This adds no HP damage.

## Bonus Actions and Time Fracture

An eligible completed action in a fight rolls each applicable extra-action source once. These are feature code `61` on the acting character's loadout. Individual bullets, damage ticks and debris do not get separate rolls. Bonus actions cannot earn another bonus. Losing all sources, changing owners, leaving the fight or transferring can clear the bank.

In supported solo combat, ordinary recovery leaves earned charges banked, up to four. An explicit skill chain can spend charges through the Skills menu. Each queued cast rechecks its own conditions. The other use is **Time Fracture**.

| Bank at activation | Time available | Actions available |
| --- | ---: | ---: |
| 1 | 2 s | 1 |
| 2 | 4 s | 2 |
| 3 | 6 s | 3 |
| 4 | 8 s | 4 |

Press **Y** on desktop, or hold the **left grip and click the right stick** in VR. Activation commits the bank. Press again to end early and lose the unused portion. The timer and action count are separate. An accepted swing into empty space still spends an action. A drawn Cleave costs one action for the drawing.

The player can move, aim and charge attacks. MP, stamina and action requirements still apply. Enemy clocks, world simulation and delayed impacts wait. Direct hits and drawn cuts resolve on release. Projectiles still have to travel. Menus pause the countdown. Reset or transfer discards pending hits. The paid Time Stop spell cannot nest inside Time Fracture. Co-op and stage sets retain the existing follow-up rules.

See `combat/bonus-actions.js`, `combat/time-fracture.js` and `core/input.js`.

## Shared skill rules

All normal skills, weapon arts and cheat spells use the same skill library. A skill can cost HP, MP or TP. Check the current caster, gear, state, available resources and recovery when the action commits. A paid HP cost must leave at least 1 HP. Cost modifiers apply before payment. A cast with multiple targets, projectiles or damage ticks pays once. A separately triggered skill or an extra second of a sustained spell can have its own cost.

| Action | When payment happens | What can stop it |
| --- | --- | --- |
| Native menu skill or queued Bonus Action | When the cast is accepted, including valid casts into empty space | Both the original skill and its state-selected form must be usable. A borrowed weapon applies only to that action. |
| Quick slot or macro | On use for immediate skills, on release for aimed skills, or when the armed art fires | Losing the original skill, changing the selected form, a seal, gear change that removes eligibility, insufficient resources or a cooldown cancels the prepared skill. Aim again after the change. |
| Break | When the armed hit connects, or on firing Gun Break | Arming costs nothing. A missed or expired melee preparation spends nothing. Break also has a shared recovery and uses stamina. |
| Automatic follow-up or evasion counter | When the follow-up commits | Recheck cost, equipment, seals and cooldown before spending. A delayed counter cannot spend resources the player already used. |
| Companions and enemies | When that combatant commits a skill | Each uses its own resources and cooldowns. Enemy selection still follows the encounter. Explicit scripted forced actions keep their original exception. |
| Cheat book | On starting a cast unless the entry specifies another payment point | Equipping is free. Some spells require full charge or upkeep. Co-op and scripted stage restrictions still apply. |

Native entries retain their database IDs, damage formulas, repeats and effects. Book spells have separate IDs. Basic swings and the dedicated Dodge command keep their existing stamina rules. Sandbox Free Magic only waives costs for the sandbox party. It never grants enemies free casts.

### Skill critical hits

In solo Chaos and the sandbox, the leader's offensive native skills and all 47 damaging book spells can critically hit enemies. Each landed HP damage or HP drain contact rolls once. This includes charged releases, individual beam ticks and repeated strikes. The chance is `(current CRI + 8 percentage points) × (1 − target CEV)`, limited to 0–100%. For an armed weapon art, use the higher of the swing bonus and 8 points. Gear and temporary buffs count at impact, including after Time Stop. The active difficulty sets the critical damage multiplier.

At 5% CRI against zero critical evasion, the chance is 13%. With 50% critical evasion it falls to 6.5%. Falling rubble, support magic, healing, items, enemy attacks and companions get no added chance. A native skill explicitly set to disallow criticals in the rule editor keeps that setting.

**Critical impacts.** When a player or enemy critical takes HP in solo Chaos, the same roll produces a local impact around the victim. It starts at 1.8 m radius with 2 extra wear, rising to 4 wear for a fully charged basic strike. Near the ground, the base dent radius rises from 0.75 to 1.10 m. The attacker's usual impact and material rules apply. Ground hits in one tile share a dent within each 0.2-second window. A critical never repeats the original cast or increases its MP cost.

- Weapon attacks that normally build stagger apply twice the buildup on a critical. The shared cap rises by half, from 10% to 15% for a tap or 30% to 45% for a full charge. An offensive critical without a weapon-state effect can also build stagger, capped at 5% per contact. Stun immunity and locked boss moves still apply.
- Enemy attacks keep their native critical eligibility and CRI. An unblocked enemy critical takes 0.25 poise. Idle poise is 0.20, rising to `0.35 / weapon pace^2.2` during a swing or charge. Broken poise interrupts the player for 0.6 seconds with another 0.4 seconds of protection afterward. Unspent poise wear expires after 3 seconds without a hit. Dodge or block the hit to stop the added effects. Enemy impacts use enemy stats and retain the original event protections.

Charge behavior depends on the skill. An armed weapon art uses the weapon hold bonus up to 2× before criticals. Ordinary aimed native skills normally fire on press. In the sandbox, eligible great spells can grow up to 1.7× size over 1.4 seconds without a universal damage multiplier. Book spells follow their own release rules. For example, Serious Punch rises from 40% to 100% power over 1.2 seconds, while Explosion requires the entire 2.8 seconds.

### Shared destruction rules

Large groups of visual debris can keep using GPU culling during Time on WebGPU. Pieces follow the rewind clock and receive the world tint. The reflection of a stationary view can reuse a recent frame while the actual water continues to move. A lake level change invalidates the reflection. Wave steps, the amount of water, freeze and thaw rules and damage timing are unchanged.

[Destruction and rewind calculations](developer-notes.md#rust-destruction-and-rewind) use Rust WebAssembly where available. The same hit order, foundation checks, blade planes, movement and rewind limits apply on all paths. A late mesh or physics reply belongs to the world that requested it. A new cast after a rewind starts from the surviving pieces and the restored ground.

A lake strike applies its impulse before the terrain queue can yield. Large marks can finish over several frames. Detached masonry uses the same cut surfaces for its mesh and collision shapes. Rewinding past the break discards pending shapes so an old worker reply cannot put the obstacle back. These scheduling changes leave damage, reach, MP and travel permissions unchanged.

When Gather throws debris past a map edge, it can only reach water on the opposite side if that axis wraps. Inside the map, fragments still land on the dug bed in shallow water. Rewinding the strike restores the old bed.

An overlapping blast digs into the surface left by the previous hit. Protected foundations and slopes still apply. A whole building that disappears leaves no standing collider. If only part falls, each surviving section still needs a path to support. Piles supported only by each other can fall together. Rewinding across a hit restores its terrain and masonry. On release, debris samples the restored ground again before reusing any floor height.

Use [the destruction library](../apps/client/src/game/destruction-library.js) alongside [the skill library](../apps/client/src/game/skill-library.js). The skill library owns eligibility, price, recovery and combat formulas. The destruction library chooses the impact type, footprint, wave front, surface response and debris detail. The map still decides where an opening is safe. Damage, revival, rewards and quest events stay with their original systems.

- Native skills resolve from the current database entry. Types 1 and 2 use physical and magical scaling respectively. Type 0 favors the higher offensive stat. Damage types 1, 2, 5 and 6 can trigger an ordinary destructive burst. Healing and support actions keep their authored effects.
- Each of the 52 book entries receives an immutable profile. Its menu entry, damage ticks and delayed hits share the same type. A blade favors ATK. Other spells favor MAT. Time, Growth, Return, Illusion and Echoing Moment have zero damage share. They retain their special behavior without gaining a generic blast.
- The aim, cut plane, impact time, MP cost and damage do not change with graphics load. Cleave splits geometry along the drawn planes. Ordinary repeated shatters can reuse a prepared fracture.
- A weakened building row gives way below 30% remaining support. For each equivalent row of surviving stones above the first three, the threshold rises by one percentage point, up to 38%. Clean cuts use the existing support connections. Heavy sections tip more slowly and can crush loose logs when landing.
- A hit removing at least 12% of an enemy's maximum HP can leave a trail as the target moves. Up to eight trails last 0.75 seconds plus the square root of the lost HP fraction in seconds. A nonlethal slash can leave a brief mark on the drawing. Drops can merge on the floor or stick to a wall until it breaks. Trails, stains and spray share 192 slots. They add no damage or cost.

| Distance at launch | Small, dry fragments below 0.17 m |
| --- | --- |
| Through 8 m | Full simulation |
| Over 8 m through 25 m | Floor and wall contacts, simplified collisions and up to 8 rewind samples per second |
| Beyond 25 m | GPU flight, bounce and settling against a sampled floor, with a four-second visual lifetime |

During sustained load, chips under 0.09 m in the middle band can use the distant path. Once a pool reaches 240 moving and newly launched pieces (96 under sustained load), new expendable chips can take that path beyond 4 m or below 0.095 m in size. A visual chip cannot be picked up or cut. Pieces already flying, recut pieces, interactive fragments and pieces at least 0.17 m across keep their simulation. A missing floor keeps physics active. Over water only chips below 0.10 m inside the active wave grid can take the visual path.

Ice slides farther than stone. Damp earth settles quickly, metal rebounds and sheds sparks, and wood splinters. Dust and fine blood mist can use the same graphics path. Under load, part of a large spray uses a separate pool of up to 96 visual droplets. The 192 gameplay spray, trail and stain slots remain available. Ordinary moving pieces record up to 16 rewind samples per second. Time reverses visual chips using their original trajectories and clears temporary blood effects.

A large dry blast publishes its walkable crater on impact. Final terrain detail, loose ground meshes and masonry can finish over later updates. Loose ground plates launched beyond 8 m use box colliders. Collections share a limit of six new distant bodies per update, reduced to two under sustained load. The other plates move against the floor and walls while waiting, so they may miss a collision with another flying piece. Nearby plates still use their full shape. This limit does not reduce damage, cut range or crater size.

For pools with at least 256 debris slots, the game spreads routine rewind recording over up to four updates. Stopping time and beginning a rewind still take a full snapshot.

## Cheat magic and MP

Press **R** or choose **Skills** from the main menu. **All** includes both normal skills and the 52 solo spells. **Cheat magic** filters to the spells. Use **← / →** to switch categories, **↑ / ↓** to inspect a row and **/** to search the current category. Clear the search with **×**. Click the star or press **F** to favorite either kind of skill. Use **Q** to assign a quick slot. The menu remembers the last category, search, selection and favorites for each character.

Click the row or press **Enter** to use a normal skill or ready a cheat spell. In VR point and confirm, or use the stick and confirm. A spell goes into your hand for aiming. You can prepare it during recovery or with low MP. Casting still requires the listed resources and a finished cooldown. Finish or clear a queued Bonus Action chain before readying a spell. Controller **B** still goes back. Desktop **B** no longer opens a book.

The spell panel shows the casting gesture, MP after the initial payment and normal recovery in seconds. For damaging spells, it shows the favored offensive stat and the defense it faces. Spells with an expanding blast also show the maximum wave radius at your current stats. This is the outer reach against props. A small shot, partial charge, early pulse or protected terrain can produce a smaller result.

Equipping is free. Switching away and back preserves the recovery already running for that spell. Each spell recovers separately during unpaused play. The book and quick slots show the remaining wait. The book, held hint, quick slots and cast all quote the same price through `combat/cheat-cost.js`.

The table lists base prices for all 52 book spells. The book quotes the cost for the current character.

| Spell ID | Base MP | Additional MP per second | What the player buys |
| --- | ---: | ---: | --- |
| `vermilion` | 3 | — | One shot in a repeating volley |
| `frost` | 4 | 4 | A stream that freezes and extinguishes |
| `lightning` | 5 | — | A fast aimed strike |
| `ward` | 5 | 3 | A held defense with a timed reflection |
| `growth` | 6 | 4 | Repair and healing |
| `wind` | 8 | — | A charged gust |
| `fire` | 10 | — | A charged projectile that can spread fire |
| `gaze` | 10 | 6 | Repeated pressure on an expanding area |
| `rampart` | 12 | — | Temporary cover |
| `cleave` | 22 | — | Up to three drawn cuts |
| `time` | 25 | 6 | Stop time and rewind motion, water and destruction |
| `constellation` | 30 | — | A drawn barrage |
| `explosion` | 32 | — | A blast at full charge |
| `spear` | 34 | — | A thrown spear and lightning strike |
| `singularity` | 36 | 5 | A growing pull and burst |
| `gather` | 40 | 5 | Gather terrain and throw it |
| `tornado` | 42 | — | A moving storm |
| `nadir` | 42 | — | A leap and impact |
| `shrine` | 44 | — | A sequence of cuts or blade storm |
| `zenith` | 48 | — | A charged, large-area projectile |
| `doom` | 90 | — | A long, committed area effect |
| `void` | 46 | — | A sphere that erases a tunnel and leaves no rubble |
| `armory` | 8 | 5 | A rain of the weapons you own |
| `flash` | 20 | — | A dash, then every foe and wall passed is cut |
| `mind` | 8 | 3 | Hold, swing and throw a foe or a piece of the place |
| `arise` | 38 | — | Up to six shadow soldiers for 45 seconds |
| `punch` | 60 | — | One strike, charged for up to 1.2 seconds |
| `infinity` | 8 | 4 | Stop what flies at you and send it back |
| `mark` | 8 | — | A thrown knife. Pay again to appear beside it |
| `return` | 40 | — | One minute of insurance against a single death |
| `illusion` | 30 | — | Foes fight one another for 12 seconds |
| `beam` | 52 | — | Hold to gather light, release a beam that melts ground and bores through walls |
| `tide` | 30 | — | Hold to raise a wave, release it to carry foes away |
| `grove` | 34 | — | Hold to widen, release a forest that binds foes |
| `dragon` | 24 | 6 | Hold to lead the dragon with your gaze, release to make it dive |
| `zero` | 26 | 5 | Hold to freeze outward, release to shatter |
| `heaven` | 42 | — | Hold to lengthen the sword, release one long cut |
| `petals` | 8 | 5 | Hold to lead a swarm of blades that also cuts shots |
| `drift` | 26 | 5 | Hold to float ground, trees and foes, release to slam them down |
| `rift` | 46 | — | Hold to draw back, release to crack the air and split everything ahead |
| `giant` | 34 | 5 | A giant that guards you. Tap to sweep, hold to smash |
| `trance` | 22 | 3 | A body that dodges and answers blows by itself |
| `bounce` | 28 | — | A giant fist, and rubber ground where it lands |
| `bomb` | 9 | — | One bomb on whatever you look at. Setting them off is free |
| `chamber` | 26 | 4 | A room where cuts wait and places can be traded |
| `pyre` | 12 | 6 | Black fire where you look, that nothing puts out |
| `rail` | 30 | — | A coin fired in a straight line through every building |
| `forge` | 24 | — | Thorns, a stone fist or a cannon, by how long you hold |
| `march` | 70 | — | Five giants that walk ahead and flatten the way |
| `crush` | 48 | — | Hold to widen, release to press a whole quarter flat |
| `warp` | 10 | — | Tap to be where you look. Hold and pay again for two gates |
| `echo` | 24 | 4 | Every attack you make happens three more times |

The base payment covers the first second of a sustained spell. Each additional second started costs upkeep. At the standard cost rate, 2.5 seconds of Frost costs 12 MP. Vermilion charges for each shot. Explosion checks affordability at the start and spends MP at full charge. Early release fizzles. Resuming Time Stop is always free, even at zero MP.

The actor's MP cost rate applies separately to the cast and upkeep. Each paid amount rounds down with a minimum of 1 MP. Constellation costs 30 MP per drawing before modifiers. Its darts launch 0.045 seconds apart, and the next drawing must wait 0.4 seconds after release. Vermilion and Lightning can repeat while held. Each new shot pays separately.

### The ten powers

`combat/power-magic.js` holds the rules and `world/power-view.js` the looks. They are off in co-op and on a stage, like the rest of the book. Leaving the map clears them all.

- **Void** hits each foe once. What it takes is gone until rewind or repair, not thrown aside. Unbreakable walls stop it.
- **Armory** draws on the bag and the equipped weapons. Each different weapon adds 5% damage, up to 30 of them. Axes and clubs smash, the rest stick. The sandbox lends every weapon in the game.
- **Flash** moves 8 to 26 meters by charge, along ground you could walk. Nothing is hurt until the blade is sheathed 0.5 seconds later. A foe is hit once however many cuts cross it.
- **Mind** takes the foe you look at, then a loose piece, a tree, the top of a sandbox building or a boulder, in that order. With none of them it makes a stone. Bosses cannot be held.
- **Arise** raises foes that fell within 24 meters during the last two minutes, or your own shadow when there are none. A shadow takes six blows and enemies can target it.
- **Serious Punch** costs 60 base MP once at cast start. Charge raises its power from 40% to 100% over 1.2 seconds. Current and maximum MP have no effect on damage, reach or destruction. ATK and MAT still scale the strike, favoring ATK. Aimed at the floor it digs a crater instead of a lane.
- **Infinity** holds up to 60 enemy shots about 1.2 meters away while held. Releasing it returns each to its owner. You cannot be hurt meanwhile.
- **Mark** goes to the nearest cell to the knife that you could reach on foot. It never crosses a wall, a closed way or an active event.
- **Return** stores place, health and the places of foes for five seconds. A fall restores them with at least 30% HP, rewinds recent destruction and ends the oath. Switches, items and rewards stay as they are. A defeat run by an event script is left alone. Automatic revival effects are used first.
- **Illusion** turns non-boss foes within 18 meters on each other. Their blows use their own skills and stats. Bosses see clearly but can be hit.

### The eight wonders

`combat/wonder-magic.js` holds the rules and `world/wonder-view.js` the looks. They are off in co-op and on a stage. None moves the player, and none moves or holds a boss. A foe held by one can still be hurt by everything else.

- **Final Light** costs 52 MP and gathers for up to 1.8 seconds, then burns for 0.5 to 2.5 seconds. It strikes ten times a second and follows your aim slowly. Shots inside it are destroyed. Magic attack contributes 80% and attack 20% of its offensive stats for destruction. Sweeping the beam cuts a trench, and holding it still digs a pit. A well-charged beam ends in a blast where it entered a sandbox building or where it stopped.
- **Great Tide** hits each foe once, takes up everyone between you and the wave, and carries them along. A wall or a step higher than 2.2 meters breaks it. It puts out fire. Water within about 11 meters makes it 1.3 times larger. Thunder magic then travels through the wet ground.
- **Sea of Trees** binds foes for 4.5 seconds and squeezes once a second. The forest stands for 20 seconds. The trees are only seen: they block neither movement nor shots, and none grows within 5.5 meters of you. Fire burns them and frees the foes they hold. A new forest replaces the last.
- **Black Flame Dragon** circles the place or foe you look at and bites at most every 0.45 seconds. Its dive ends in a blast whose size grows for four seconds of flight.
- **Absolute Zero** spreads from you and holds foes as it reaches them. Nothing is hurt until release. Damage grows from 45% to 100% over a foe's first two seconds in the ice. It releases itself after seven seconds and stops shots that come within 3.5 meters.
- **Heaven's Sword** reaches 14 to 46 meters by charge. It falls 0.42 seconds after release and hits each foe on its narrow line once.
- **Thousand Petals** cut every 0.16 seconds and destroy enemy shots they touch. Letting go scatters them for one wider cut.
- **Weightless** lifts foes without harm and hurts them on release. A foe caught during the lift takes the full blow even if immune to movement. A foe caught only at impact takes 60%. It releases itself after eight seconds.

### The ten legends

`combat/legend-magic.js` holds the rules and `world/legend-view.js` the looks. They are off in co-op and on a stage. None moves or holds a boss. Only Dissection Room moves the player.

- **Worldbreaker** reaches 16 to 46 meters by charge, before the caster's strength. It spreads as it goes and hits each foe once, from 100% down to 60% at its far end. Loose pieces and foes that are not bosses sway sideways for about three seconds. The camera does not tilt.
- **Guardian Giant** takes 0.8 seconds to stand. A tap sweeps everything ahead within about 12 meters. Holding for 0.45 seconds brings the sword down for 1.7 times the damage and a crater. It stops enemy blows for 6 MP each and leaves when you put the spell away or cannot pay. Blows marked as certain pass through.
- **No Mind** leaves your hands free for weapons and other spells. Each blow it slips costs 4 MP and gives 0.28 seconds of safety. A foe within 4.5 meters is struck back, at most every 0.35 seconds. Cast it again to end it for free. Certain blows and damage over time still hurt.
- **Rubber World** leaves a bouncing field 5 to 13 meters wide for 6.5 seconds. Foes in it are thrown up three times and hurt a little at each landing. Bosses take the same three impacts while grounded. Enemy shots that enter go back.
- **Bomb Touch** holds up to six bombs for 45 seconds. A bomb on a foe moves with it. A seventh sets off the first. Holding for 0.4 seconds sets off all of them, 0.13 seconds apart.
- **Dissection Room** grows from 6 to 15 meters by the first press and lasts 14 seconds at most. Cuts part scenery at once, but foes only take up to six stored cuts when it closes. Holding for 0.4 seconds trades places with a foe or a loose piece. You land only on a cell you could have walked to, or the trade fails.
- **Undying Black Fire** keeps up to 26 patches for eight seconds each. It clings to a foe for six seconds and burns twice a second with dark damage. Water, ice and wind do not end it. It eats props and stone slowly.
- **Thunder Coin** flies 45 to 90 meters and hits each foe on its line once, from 35% to 100% by charge. Walls do not stop it. The ground and the edge of the map do.
- **Stone Shaping** gives thorns below 0.5 seconds, a fist below 1.3 seconds and a cannon after that. The cannon fires four shells where you look. All of it falls apart after seven seconds. It never makes a bridge, because damage must not open a way.
- **March of Giants** sends five giants, 13 meters tall outdoors and 4.5 meters indoors, for 48 meters past you. Each footfall hurts the foes under it and digs a pit, though not under your feet. A foe can be stepped on again after 0.6 seconds. The giants do not block movement.

The extra MP for a stopped or slipped blow follows the actor's MP cost rate. It is paid per event, as are the gates and the repeats below.

### The three laws

`combat/law-magic.js` holds the rules and `world/law-view.js` the looks. They are off in co-op and on a stage. None moves or holds a boss.

- **Weight of the Sky** presses land level. The stretch follows your aim while you hold for up to 2.2 seconds. Its radius is three quarters of the wave radius, so 9 to 34.5 meters before the caster's strength. Foes in it are pinned, except bosses. It falls in 0.7 seconds after release and hits each foe once for 30% to 100% of 20 shares. The ground sinks 0.8 to 1.5 meters with a flat floor, and again when pressed again, up to 6 meters. A lake keeps its bank, so pressed land beside it stays dry. In the sandbox buildings are crushed from the top down. Loose pieces are held down for 1.8 seconds.
- **Folded Space** takes you to the cell nearest to where you look that you could have walked to, up to 60 meters away and 48 cells around you. Walls, shut doors and events keep what they keep. Arriving hits foes within 2.6 meters for 3.5 shares and pulls those you left behind together. You are safe for 0.4 seconds. Hold for 0.45 seconds and pay 16 MP more for two gates that stand 40 seconds. Walk into one to come out of the other. You must step away before it takes you back. Shots go through as well, yours and theirs. Without the extra MP you go there yourself.
- **Echoing Moment** leaves your hands free. Each attack is made again three times by after-images, 0.32 seconds apart, from where you made it. A weapon blow or shot repeats at 60% of its strength, charge included, and costs 3 MP for all its repeats. A burst counts as one attack. A weapon art or skill repeats at full strength and adds 1.5 times its MP and half its TP cost, as MP. A book spell that ends when released repeats twice at 60% damage, 0.8 seconds apart, for its base MP. Repeats hit whoever stands there by then. They never set off follow-ups, extra actions or an NPC's choice, and are not repeated themselves. Thrown items, held powers and spells that move you do not repeat. Cast it again to end it for free. It also ends when you cannot pay.

### Rewinding scenery with Time

Tap to stop time. Hold the cast button for 0.3 seconds to start winding back. It begins near normal speed and accelerates as you hold. Release to inspect the frozen scene. Tap again or cast a different spell to resume. Time costs 25 MP plus 6 MP per second before modifiers. Upkeep continues during the stop, including after you release the button.

Living enemies in combat and roaming enemies retrace their positions and height. Bosses, stationary enemies and targets controlled by a scripted move or another effect resist repositioning. The spell leaves HP, status effects and completed kills alone. A projectile still in flight can retrace its arc. Rewinding past its launch removes it without triggering an impact or refunding its cost.

Lake waves, currents, foam, ice, splash crowns and water drops run back. The simulation keeps up to 64 recent water samples, roughly eight seconds during sustained activity. Before that history, the surface settles. Older lakebed damage still follows terrain repair. On maps with animated water tiles, the tile animation runs back too.

Loose masonry, ground chunks, falling trees, airborne props and chips still in the scene retrace recent motion. Resume partway through a fall and the surviving pieces keep their recorded momentum. Rewinding past a break restores the original structure where safe. A prop or broken Chaos barrier occupied during restoration waits until its tile clears. Large ground repairs can take several frames. Motion history is limited to 128 samples per piece. Older breaks can still be repaired, but discarded fragments and every stage of a re-cut are not recreated. HP, items, rewards and story progress stay unchanged.

## Damage and destruction use different numbers

**Against an enemy**, the book uses the caster's current stats on each hit. Cleave, Shrine, Armory, Flash, Punch, Heaven's Sword, Thousand Petals, No Mind and Dissection Room favor ATK and use target DEF. Other damaging book spells favor MAT and use target MDF.

- Specialty power is 80% of the favored stat plus 20% of the other. Spell power averages that specialty with the higher of ATK and MAT.
- For power P and defense D, one share is the larger of `400 × P / (100 + D)` and `4 × P − 2 × D`. This keeps high offense effective against moderate armor and allows some damage through heavy armor. Each contact multiplies this value by its share count before combat modifiers and rounding. Full Explosion has 24 shares, each Cleave stroke 5 and each Final Light tick 0.9. Fire, Wind, Singularity, Gather, Zenith and Nadir have separate early and full release strengths.
- Bosses take the same shares as ordinary enemies. Their own defenses, resistances, phase rules and immunity to forced movement remain. Sea of Trees can squeeze them and Absolute Zero can build exposure without restraining them. Perfect Illusion uses the redirected attacker's own damage. Growth, Time, Return by Death and Perfect Illusion deal no direct spell damage.

**Paid native attacks** in solo Chaos reward spending MP, TP or HP on a leader skill. For positive enemy HP damage or drain based on ATK or MAT, the target per cast is `4.5 + min(3, cooldown seconds × 0.5)` shares. MAT-only attacks use the magical share and ATK or mixed attacks use the physical share. Divide by repeats and random target draws. Each hit gains 90% of any shortfall from that target before elements, damage rates and guard. Stronger formulas keep their damage. Basic swings, weapon replacements, resource-based formulas, zero damage, items, healing, companions and enemy attacks receive no such bonus.

**Against scenery**, `game/destruction-library.js` uses a weighted offense. Physical hits favor ATK, magical hits favor MAT and untyped hits favor the higher stat. The favored stat contributes 80% and the other 20%.

`raw = 0.24 + weighted offense / 165 + level / 180`

In solo Chaos, impact equals raw up to 1.25. Above that it grows as `min(4, 1.25 + ln(1 + raw - 1.25))`. The radius multiplier equals impact up to 1, then grows as the square root of impact up to 2. Individual spells, terrain geometry and simulation limits can reduce the actual reach. Outside Chaos the previous caps of 1.25 impact and 1 radius still apply.

Impact controls wear. In Chaos, the leader's eligible native damage and drain formulas with no caster reference also get impact scaling. Caster-based formulas skip this impact multiplier.

**Blast destruction.** Explosion, Singularity, Gather, Zenith, Spear, a large Vermilion shot, Gaze, Nadir, Mind's heavy landings and a downward Punch use the same expanding wave for the animation and the scenery. Punch uses physical impact. The other nine use magical impact. Charge, pulse or thrown size and the caster's impact set the radius, up to 56 meters. The inner half can excavate a crater up to 28 meters in radius and 6 meters deep per blast. The inner three quarters strike masonry. The outer band hits props and trees. Material strength still matters. Gaze starts with surface blows before it breaks masonry. Enemy damage, MP and charge time keep each spell's own rules.

At full charge, Explosion starts from a 34-meter wave before stat scaling. At level 1 with 10 ATK and MAT, the wave reaches 10.4 meters and the crater can reach 5.2 meters. At level 30 with 100 of each, they reach 34.2 and 17.1 meters in solo Chaos or 34 and 17 meters outside Chaos. In solo Chaos, the full crater includes foundations exposed by the inner wave. Exits and events keep their triggers. Uneven floors can change the shape of a crater. Stairs, looping ground and underwater beds use the rules below.

**Worked example.** At level 1 with 10 ATK and 10 MAT, impact is about 0.306. One Cleave stroke deals about 1.225 wear to each intersected Chaos tile. A timber rail needs 1.2 and masonry needs 4. The first breaks in one stroke. The wall needs four strokes. One drawing holds up to three strokes, so that wall needs at least two drawings at these stats. Each stroke charges a given tile once, regardless of its width. Each ray stops at its first wall while physical impact is below 1.

**Overworld buildings in solo Chaos.** Cleave costs the usual 22 MP per drawing before cost modifiers. At physical impact 1 or higher, each ray can split up to `floor(4 × impact)` consecutive eligible wall cells, from 4 to 16. Its reach still limits the stroke. The blade stops at a gap. It can slice the facing masonry at an event, exit or switch gate, but the ray ends there. The result depends on the line you draw. A level cut lifts the upper section, a vertical one separates the sides and crossing lines can quarter the same section. Each released cell takes wear once per stroke. Cross-cuts on a loose piece give no extra damage or rewards.

The map supplies the facade and roof textures. Hidden sides and the cut faces are closed before pieces fall. Neighboring cells travel together in sections up to three tiles wide and three deep. You can cut the pieces again. Masonry above a doorway can fall while the door and transfer stay in place. Solid structures over water can split without creating a crossing. If an event, exit, switch or water-only base controls the route, the wall releases pieces and the map retains the original collision and interaction rules. Props on the same tile as a visible event can also break. The event keeps its own graphics and commands. Rewind removes fragments from the restored section. Leaving the map restores the building.

Cleave can also split buildings, loose pieces and defeated enemies. Its final appearance follows the drawn planes. Enemy HP and death checks decide whether a body separates. Damage and rewards must never be inferred from how many fragments appear.

Cutting or shattering an enemy fragment again releases up to nine droplets from the same shared pool. It makes no stone chips or stone impact sound. Rewind clears these drops along with the initial spray.

### When a spell breaks the world

When you hold Time, each fragment disappears as you reach the moment it broke free. Releasing and casting again creates a new history from that point. Overlapping hits add to the displaced lakebed in cast order. Rewinding or healing one hit restores only the remaining cuts, and the waterline is recalculated from the connected basin.

The first crater surface is also the floor for movement while detailed terrain finishes. A second blast builds on that floor. Protected ground and soft banks still shape the hole. Rewinding discards future previews, and continuing after a rewind samples the restored water and ground. Drawing an explosion in a reflection never applies a second hit.

Travel follows the same clock as the moving spell. Slowing the world slows scheduled impacts, including prop hits, while a pause or time stop holds them. Explosion, Singularity and Cleave keep their deliberate windup before release. Rewinding or fully repairing the scene cancels pending hits. Support, defensive and restoration spells keep their existing roles.

Explosion's descending spark reaches the ground at 0.42 seconds. Sandbox buildings lose their central support at impact. Outer sections, trees and overworld walls are struck as the wave reaches them. Rail advances at 260 meters per second and contacts enemies, props and building sections along that path. Absolute Zero shatters ice and hits targets with the expanding ring after a 0.12 second windup. A lightning bolt strikes the floor on the same update as its flash.

On eligible ground, including sandy shores, a large cheat spell opens its whole permitted crater on the impact update. Shock craters can reach a radius of 28 meters and other great craters can reach 16 meters. These are limits on the bowl. The raised rim and travelling wave can extend farther. The GPU draws the bowl from the same heights used for walking. Large edits can keep this grid after the detailed heights are ready. The lake draws the wet side of a cut bank. The detailed ledges, long trenches and falling sections can still take multiple updates. Only the completed edit enters rewind history. These timing changes leave MP prices, spell damage, maximum reach and story conditions unchanged.

### Sand and lake edges

The same blast or blade digs deeper in sand. Sand uses a smoother bowl with a target depth of 1.4 times the usual depth and a quarter of the outer rim height. The target stays within 2.1 m per ordinary hit or trench and 6 m per great blast. Bedrock, safe slopes, protection around events and the mix of materials under the hit can reduce the actual depth. The existing stat-scaled radius and MP cost still apply.

A strike on the beach lowers the dry surface and the adjoining bank together. When the ground edit finishes, water spreads along submerged tile edges into connected depressions, including overlapping craters. An enclosed lake shares its original volume with the new basin. Its surface falls as the hole gets wider or deeper. The lowest ground fills first, so a small pond can leave most of a giant crater dry. Separate lakes keep their own supply until a cut connects them. A sea that continues beyond the map can supply water at its original level. Narrow channels can fill gradually. Active waves, ice and the gap from a blade can still displace the surface. Hit the flooded sand again to deepen it. A strike in the lake itself still uses water and lakebed rules. Rewind restores the old ground and bank.

### When the ground gives way

Aiming at the ground can topple a structure. A foot loses support when the ground under it drops at least 0.30 meters. Each foundation stone in the sandbox checks its own footing. An arch can survive if its sides still stand. A freestanding prop in solo Chaos falls or breaks when its last foot loses support. A shallow cut can leave the object standing. For a direct hit, normal material strength and wear still apply.

Overlapping blasts can also isolate a small patch of turf or paving. When the last connection is cut at least 0.30 meters deep, patches from 0.12 to 7 square meters sink into the crater. Nearby resting fragments can fall again. Surviving grass follows the new surface. Active events, exits and protected routes retain their footing. Rewind can restore the ground and supported objects. No extra MP, combat damage or rewards come from the collapse itself.

### Falling structures and water

During rewind, a lake reconnecting to a crater follows its recorded waves. It does not start another splash. Releasing Time refreshes any changed bed before the next wave step. The water supply still comes from the connected lake. The local and worker physics paths apply the same test to combine small pieces into a collision hull.

In the sandbox, bring a wall down onto exposed props to break more objects with a single cast. A slab of at least 14 stones moving at least 6 m/s can wear down props on its first qualifying landing. The effect reaches at most 2.4 m and adds up to 7 wear based on bulk and speed. Anchored and hanging props are exempt. This impact spends no extra MP and awards no combat damage or loot. A direct cut is more precise when you want nearby props to survive.

A connected bank can flood the new crater. On compatible devices, the GPU predicts the next 1/60-second wave step on the 128 × 128 grid. New disturbances invalidate stale predictions. A late or unavailable result falls back to the CPU immediately. The same water surface guides movement and floating debris. Rewind restores terrain and water from history and discards obsolete work when the timeline changes.

### Debris from large blasts

Loose slabs and chunks share a Rapier world in a dedicated worker when available. The map supplies swept floor samples, water levels, standing walls and the player's collision capsule. A result takes effect on the next available forward update. Kicks and pulls made while the solver is busy carry into that update. Removing a piece or releasing rewind invalidates its old motion. Cleave, spell timing, costs and quest checks still resolve on the gameplay thread.

The desktop app requests WebGPU for the entire game view. At 2,048 visual chip slots across visible pools, supported GPUs can cull and draw the surviving chips directly against the scene depth. Small pools, reflections, stage transitions and the frozen screen-noise effect switch to ordinary instancing. During rewind the main view can keep indirect draws and skip the depth test for occlusion on small scenes. Pieces still respect the scene depth when drawn. Browser and VR play use WebGL 2 with instanced chips. All versions follow the same launch clock. A visual chip never adds a gameplay collision.

In crowded desktop scenes, the GPU checks individual trees, furniture, rubble, grass and crater tiles against the camera view and current depth. Breaking a wall exposes what was behind it immediately. Rewind restores the wall and its visibility together. Hidden objects still take hits, collide and rewind. Closed boards and solid chips skip inward faces. Leaves and exposed cut surfaces remain visible from either side. Overlapping impacts can reuse the same ground mesh while the visible height and the walkable floor change together.

A distant grove switches to a shared sheet of tree silhouettes. Approaching it brings back the branches, leaves and individual trunks. Both views use the same break and restore records. Enemy artwork, building collision, Cleave and spell reach are independent of viewing distance.

Desktop WebGPU can lower world resolution to 87.5% or 75% per axis under sustained load and return to full size when the load drops. The HUD and menus retain display resolution. WebGL 2 and VR keep their existing resolution. The water reflection can be reused briefly when you stand still. The water surface, waves and swimming continue updating separately.

When a pool has more than 420 moving chips, the game automatically uses hardware WebGPU if its startup check passed. Gravity, spin, water drag, bounce and nearby chip contacts can run on the GPU. Smaller groups use the CPU. If the device falls behind or becomes unavailable, the CPU takes over. Individual chips may settle differently between devices.

In sandbox structures, each intact connection still depends on its material and span. Overload now counts the mass of the courses above each damaged row. Stone, wood, roof and the two decorative stone types use relative densities of 2.4, 0.7, 1.6, 2.6 and 2.6, shared with falling slabs. At less than 30% remaining support a row can give way. Each extra stone-equivalent course above three raises this threshold by one percentage point up to 38%. A clean Cleave uses the actual cut plane and remaining connections, with no added overload roll.

Rewind keeps positions, velocities and cuttable slab poses at full simulation precision. For a small chip only its rotation is quantized. Its motion samples use 56 bytes each instead of 64. Distant visual fragments run on the reversible graphics clock and use no pose history. The near and far distance rules stay the same.

Large cuttable pieces still use Rapier. When a prop breaks apart, small fragments tumble faster and lower pieces skim the ground. Wide sections of a sliced building turn more slowly than small offcuts. A sandbox blast with a scaled radius of at least 18 meters pushes loose slabs immediately and can split them over the next few physics updates. Neither the GPU nor the timing of these secondary fractures determines spell damage, MP, blast reach, enemy rewards or quest access.

On exposed dry ground, a travelling blast throws up to 32 chips at impact from the crater's existing debris allowance. Water, protected cells and quiet blasts skip this spray. Ordinary queued digs start with up to 1.65 meters of radius, or up to the normal 4.4-meter limit on sand. A trench starts with up to 1.4 meters on each side of its center, or up to 3 meters on sand. In the overworld, intact wall foundations and protected cells stay intact at impact. The final pass accounts for foundations that the wave cleared and fills newly opened pools. Looping maps keep their separate excavation rules. A new shock with a crater radius of at least 14 meters can go ahead of waiting radial cracks and their loose turf. An edit already in progress finishes first. The final scorch pattern can appear later during overlapping hits.

Waves with a radius of at least 28 meters can splinter dense groups of props directly once a hit breaks them. A large shock can also pulverize the center of a collapsing sandbox building. Outer sections can still fall as slabs. Craters at least 14 meters in radius throw fewer loose pieces of turf from their radial cracks. Every crack still cuts the ground. Cleave keeps its detailed cuts. Damage, MP cost, reach, protected terrain and rewind follow the same rules as before.

## Enemy difficulty and solo Chaos

**Chaos Dungeon Depth.** Each ten layers guarantee one Depth. Layer 10 gives Depth 1, layer 20 gives Depth 2, and layer 30 gives Depth 3. Skipping past a milestone counts. Each increase moves enemies up one column in the original difficulty table. There is no extra resource cost.

The dungeon's original boss gate still holds Depth at 9. Once the gate opens, the next descent counts any missed milestones, up to Depth 19 at layer 190. Older runs also catch up on their next descent. For example, choose **Resume** on a suspended layer 22 run at Depth 0 and reach Depth 2 on layer 23. The game announces a catch-up once. The Space-Time Dungeon keeps its original rules.

### Opening a fight from a distance

In ordinary solo encounters, the group you see is the group you fight. Fixed groups and recognized random groups such as Carroll River's one to three Fungi from Yuggoth appear before they notice you. Aim at any visible member. A ranged hit can start the encounter from outside its detection range. A blast can hurt several members before they move. Approaching them keeps their positions, HP and deaths. The original event still handles victory and rewards.

Desktop and VR aiming can pick up a visible enemy up to 40 m away for ordinary ranged attacks and aimed projectile skills. The empty-ground marker still defaults to 15 m. Walls, terrain, projectile travel, accuracy, resistances and each spell's own range still matter. Looking at a target costs nothing and does not start a fight.

In fights that allow retreat, stay more than 15 m from every living, visible enemy for over 1.5 seconds of battle time to escape. Time Stop pauses that timer. If you kill the last enemy while time is stopped, the collapse finishes when time resumes and the encounter awards victory once.

Hidden members and scripted reinforcements still enter when their event calls for them. Boss introductions, quest-dependent groups, stage battles and co-op keep their original encounter rules.

### Pursuit and attack timing

In solo combat, mobile enemies run faster over open ground and ease off when they reach you. Walk backward to buy time, sprint to make space, or sidestep once a melee warning locks in. The lead enemy takes a direct path. Other group members approach from the sides when there is room. New attacks from the same group start at least 0.35 seconds apart. Forced actions and ongoing combos keep their own timing. The existing limit of two concurrent attackers still applies.

An enemy with a usable single-target projectile can start aiming from 12 m away, or 14 m for a mobile boss. Cover blocks these longer openings. The enemy still needs the skill, resources and a clear shot. Its melee attacks keep their own range.

At a distance, mobile bosses favor an available special move that can reach you. At half HP or below they close faster and wait less between moves. A boss still has to finish its attack and recovery. The warning stays on the same clock as the hit, so a well-timed dodge, guard or Break still earns an opening. Stationary enemies, paired mounts, scripted duels, stage plays and co-op keep their previous pacing.

### Boss feints

Watch the fill inside a mobile boss's melee warning. On its second eligible swing and every third eligible swing after that, the fill turns pale and holds at **65% for 0.45 seconds**. The edge still shows the guard rule. The boss keeps its aim. Move out during the hold, or wait for the color to return and dodge just before the mark finishes filling. There is at least 0.26 seconds of visible motion after the hold. The attack lands once.

Only ordinary single-hit melee fans can feint. Sure hits, scripted forced actions, combos, counters, special moves and ranged attacks retain their timing. Stopping or rewinding time holds the current warning. It continues from the same point when time resumes.

### Enemy stats

Nearby enemies show a gold level beside their name. **Lv ≈30** means an estimated strength of 30 on a 1–99 scale across the enemy roster. The original enemies have no assigned levels. This number helps you compare enemies with each other. It does not tell you which player level will beat them. A new form or difficulty setting can change the estimate. Damage, buffs, extra co-op HP and your own build leave it alone.

Aim the center of the screen at a visible enemy within 40 meters to see its current and maximum HP and MP, attack (ATK), defense (DEF), magic attack (MAT), magic defense (MDF), agility (AGI) and luck (LUK). In VR, point your right controller and check the left wrist display. The card shows live changes from buffs and debuffs. Looking at a roaming enemy costs nothing and does not start a fight.

The original map events and troop lists determine which enemies appear. Each form uses its database stats and the original difficulty table read by `data/scriptdata.js`. In the installed game, variable 60 selects the column, including the increases as you descend the Chaos dungeon. `EnemyBattler.paramBase` in `combat/combat.js` applies those rates once. A repeated enemy has the same base stats on any map at the same difficulty. Hidden members, reinforcements and boss transformations use the same rule.

Changing the player's level, gear or stat settings leaves enemy stats unchanged. The mod adds no regional, cycle or player-based multiplier. Original rewards, buffs, phase conditions and co-op boss rules still apply. A player's improved defenses can reduce damage taken and stronger attacks can defeat earlier enemies faster.

Each new attack uses the enemy's current stats. For each relevant stat, intensity is `max(0, stat - 25) / (150 + max(0, stat - 25))`.

- ATK extends ordinary physical reach by up to 35% beyond body size. MAT extends ordinary magic radii by up to 60%. The warning and collision use the same plan. Sure hits, straight shots and special boss patterns keep their geometry.
- AGI raises recovery pace by up to 45% in addition to its existing movement, combo and windup effects. Extra-action traits still apply.
- Enemy blasts and projectile impacts use the attacker's stats for destruction. Damaging heavy physical attacks can break masonry from 100 ATK. Enemy demolition leaves invisible edges and event tiles alone. Rubble from an enemy's wall collapse never deals a player spell hit.

### Solid scenery and interactive props

Painted blood and spills in the Isolation Room and Stomach lie on the surface. The stain itself does not block an ordinary dry floor. Underlying obstacles, region restrictions and event collision still apply. When an attack removes the floor, it takes the painted stain with it. Temporary blood from combat checks its support while time runs and clears when the ground moves out from under it.

With solid artwork enabled, identified wooden walls have recessed plank joints. Four points of accumulated wall wear still break a section. Timber gives off splinters and brick gives off stone chips. A door can remain in the opening when its event controls travel. Rewind restores the boards with the wall.

With solid artwork enabled, matching beds, cabinets, bookcases, ironwork, lamps, crystals, ore piles and other freestanding props have shaped 3D bodies. A complete multi-tile drawing breaks as one object. Adjacent sections of a railing or wall can be cut individually. A hit uses the usual skill cost and destruction power. A treasure pile drawn into the scenery pays out no currency.

Inert cannons, snowmen and barred gates can break on eligible solo maps. Time can restore their appearance and collision. A chest lid or lever moves with its original event. Use the normal interaction to collect treasure or operate the mechanism. Hitting its model cannot grant loot or change the switch. Living actors keep their original artwork.

Aim at the stem of a giant mushroom, the trunk of a lemon tree or the base of a tea set. These objects, the ruined well, the station signal, stationary winter lights and the Slaughterhouse worktops use the event cell for damage. The whole prop on that cell breaks together. A projecting cap or saucer adds no invisible barrier on a neighboring tile. Rewinding restores the same page and its collision. Winter chests and metal chests keep their original opening sequence. A mimic or moving trap still runs its encounter.

At Sick Clock Tower, take one step from the “Time required ahead” message toward the portrait. Face the painting and press **E** or **Enter**. In VR, point at it and flick the right stick down. Watch the picture while the clock runs. Close it with **X** or **Esc** on PC or **B** in VR. The adjacent number input still requires you to walk up to it.

In solo play, hit the swinging axes in the Atrium and Chaos Dungeon or the moving saws in Sick Clock Tower. Aim at the visible blade, even on the backswing. A weapon strike, Cleave or a blast can break it at **1.2 accumulated wear**. A chipped blade still hurts. A broken blade disappears and stops dealing contact damage for this visit. Each trap breaks separately. Rewind can bring it back once its current and destination tiles are clear. Attack costs and stat scaling are unchanged.

At Sick Clock Tower, aim at the wheel's hub. Its support disappears with it and rewind brings both back. A turning wheel still occupies its original cell. A stopped saw can also break. A wheel rim over the path adds no collision.

In Queen’s Castle, each throne takes damage separately. Aim at either arm or the cushion. A completed family portrait, university gate, telescope or hanging cage breaks as one piece. The cage includes its chain. The nearby cauldron and lectern are independent targets. Rewind restores the active drawing. A quest can still replace a drawing or open a passage through its original event.

At White Castletown, aim above the passage to hit the wooden span. A low swing underneath should miss it. Breaking a stored cot leaves the cabinet and wall behind it. The beds in the dark part of the graveyard do not create a new floor. At the forest ponds the painted surface lies beneath the reeds and lily pads. Original movement limits still apply. These scenery changes add no skill costs or rewards.

The striped tent and the hoist behind it can be hit separately. Aim at the winch or the hanging load to break the hoist. In the Ship Graveyard the posts belong to the edge of the pier. The centre lane stays open. On HMS Erebus the mast, braces and planked base break together. The aisle in front remains walkable. At the Pumpkin Base the inkwell, letter and desk break together, while the next counter section has its own target. Floor cushions allow passage.

In Queensland a high cut can remove the trim over the notices. The two posts still offer the original dialogue. The speaking tree and the choice to fell a tree still use their original events. Breaking nearby scenery cannot make that choice for you.

Beds, tubs, shelves and tools follow their original footprints. A two-tile bath breaks as one piece. Each shelf carries its own contents. A switch, a readable notice or a scripted jail lock still requires its original interaction. The house in the Backyard is part of an encounter. Its roof and doorway move together. Neither part gives scenery damage a way to skip the fight.

At Ripon Grand Cathedral, a statue and its pedestal break together. The log chapel in Mushroom Village, graveyard mirrors, palace lattice and snow gate also take damage as whole objects. Aim at an exposed section of iron fence or a single grave marker to make a narrower cut. A cart in front can still take the hit. Rewind restores the cut pieces and their original blocking events. A story switch can replace a statue, clear a mirror or raise a gate. Only the active event pages control those changes. Cutting a gate gives no quest credit.

In Winterbell, a stationary bell falls out of view with its supporting courtyard wall and returns when you rewind the break. Each flowering hedge has its own target. The stone frame around a tunnel can break while its original entrance still handles travel.

In Fuming Forest, each leaf pile breaks as a single heap. You can cut one strip of stone steps without removing the next. Breaking a bank leaves the original lava bed in place. The green pool remains shallow and the cave still uses its original entrance. Rewinding past a water impact clears that hit's spray and cancels its remaining steam.

On HMS Erebus, cannons, shot racks, tables, bunks and cargo break separately from the hull. Table settings go with their table. Cutting a furnishing exposes deck boards. Breaking the hull over water leaves the sea underneath. Ladder damage belongs to the head of the ladder. Its approach and the original transfer events keep their movement rules. Decorative chests give no extra loot.

At the Ship Graveyard, a prow and its rigging break together. Aim at a support or the high fold of a hanging sail. A low strike between the posts can pass underneath. Adjacent rail sections and banks of stranded fish have independent damage. Wheel stands can break separately from cargo. Wheels, lamps and pulleys mounted on a wall go with that section of wall. Breaking the scenery gives no extra loot or permission to travel.

In Billingsgate, the produce counter, posts and canopy break together. The merchant keeps the original dialogue and trade conditions. In the dungeon markets, chests remain separate from the stall. A low strike through the centre lane can miss the canopy. In Mushroom Village aim high to cut the laundry or hit a post. You can still walk under the washing.

At the Pond of Blood Tears each short section of the stone lip breaks separately. A cut leaves the drop between pools in place. Rewind restores the broken sections. The small island under the character keeps its original approach directions.

In the Crypt and Deep Sea, aim at a pier or raise your swing to hit the arch above the opening. A low attack through the gap can reach the other side. Each complete arch breaks as one object. At the Pond of Bloody Tears the stone crown sits above a separate event gate. Breaking it leaves the gate's original requirements in place.

Loose papers, tracks and coils sit close to the floor. Walkable boards keep their original route. Broken timbers stranded on land can take a hit as a single wreck. A bookcase set into masonry breaks with its wall, while a freestanding shelf can break on its own. Breaking a decorative treasure pile awards no currency.

In the Mental Ward the benches support the seated characters. Breaking a bench lowers its occupant to the floor. Rewind brings the bench and its occupant back to the original height. The character keeps the same event, position on the map and dialogue. The long red seats keep their original approach directions.

In the Witch's House, adjacent barrels and crates can break separately. A sink or stove breaks with its own cabinet. Tea sets and dishes on a counter can break separately from the counter. Mounted equipment goes with its wall. The display pieces give no extra loot.

In Upper Lutwidge Town, aim high for a bracket lamp or knock down the wall holding it. The bridge rails break in sections. A blow to the boards can splinter and dent the deck while leaving a route across. Rewind restores the damaged sections. Breaking a door frame leaves its original event in charge of entry.

Field tents have one breakable frame. You can walk through the opening or strike the canvas above it. Shrubs and supplies break separately from the bank beneath them. Climbing plants on a cliff come down with that wall. Log crossings and ladder landings take shallow damage up to 0.28 units where terrain damage is allowed. The original event and slope restrictions still apply. Rewind puts the scenery and damaged surface back.

At Liddell Cemetery, you can cut a side roof separately from the cathedral tower. The original door still controls entry. A high strike in Lutwidge or Red Castle Frissel can bring down a raised iron grate. A low strike passes under it and can hit the stonework beyond. In the narrow Lutwidge alley the tiled awning is a separate target above the path. Rewind restores the damaged sections. These targets use the usual skill costs.

In the Crimean Nursing Graveyard you can break a single bay of wire fencing or hit a trolley without breaking the shelves behind it. Aim high for wall racks and low for the cartons on the floor. The boxes on a rack break with it. Wall trim comes down with its section of wall. Petals on the ground stay flat. Rewind restores damaged objects. The original events still control doors and travel.

In White Castletown you can strike a bridge rail separately from the paving. The street below passes under an overhead span. On the upper route the paving takes up to 0.28 units of damage where digging is allowed. A raised gate leaves clearance down the middle. Aim at its bars or side posts to break it. Market goods break with their stall, while the neighbouring counters and signs take separate hits. Rewind restores the damaged scenery. The original events still control travel.

In Little Girl’s Nightmare, a hit can break the rooted amber crystal or the stone table without removing the wall behind it. The raised webbing across the passages can tear under a hit. Each section has a damage limit of 0.28 units so the crossing stays usable. The gate and its destination still belong to the original event. At the edges of Love, pods can be hit even where the map only shows part of their shell. Passable edges stay open.

In the Slaughterhouse, one tank includes its feet and fittings. Adjacent tanks, worktables and supplies can take separate hits. At the nursing graveyard the basin and its mirror break together. Loose papers, cracks and stains lie on the surface beneath them.

## World state and quest boundaries

In the mansion, aim low to cut a web on the floor. Its entire pattern breaks together and the path stays open. Webs on a wall, window frames and garden arches follow damage to the wall beneath them. A cut through a hanging sack takes its wooden support with it. Adjacent racks are separate targets.

In the garden dungeons each lily cluster can be hit separately. The pond remains when you cut a flower. Its water uses the same finite supply as other lakes. A painted garden pool gives no new swimming route. The original events still decide which portals work. Rewind brings back damaged scenery without changing the cost or power of a skill.

In the crypts, either end of a coffin hits the same casket. Aim low to break a single one. The gold arch has two solid feet and a high span. Walking through the middle leaves it intact. Treasure mounds sit on their original blocked row and scattered minerals on a path stay walkable. Breaking scenery grants no extra treasure or quest credit.

At Ship Graveyard the sails and mast share a damage target. Aim above the deck to cut the cloth or hit the mast at its foot. Rails, cargo, gratings and hull sections can break independently. The overhead canvas leaves the deck lanes open.

In the Chaos Dungeon pasture the low wooden fence breaks one section at a time. The gate still uses its original event. Pails and tubs can break separately from the fence and from each other. Their contents do not refill the surrounding terrain.

In Mushroom Village the walls own their pitched roof sections. The racks, counters, fences and small markers have separate targets. In Winterbell a parasol, its table and the seats under it break together. The supporting terrace has its own damage state. Breaking any of these objects leaves event checks, dialogue and travel permissions with the original map.

Each carved grave, flower marker or wooden cross has its own damage state. A precise hit lets you remove one monument without clearing the entire row. In Little Girl’s Nightmare a root mound takes hits across its footprint as one object. Breaking a mask pillar, bone pile or equipment stand leaves the masonry behind it in place. A wall carving or raised eye belongs to its wall section. Rewind restores that section and its attached relief together.

The frames along the high ledges leave the passages below open. Destroying scenery never substitutes for a transfer, a dialogue or a puzzle answer. These changes use existing damage, material and skill rules.

At Red Castle, aim at a suit of armor to break it separately from the wall. Each half of a curtained arch has its own support. The lane in front stays open. A section of palace railing belongs to its ledge. At the Pond of Bloody Tears, a single hit can target a pillar or section of masonry without claiming the doorway.

In the Crimean wards, the IV trolley and the adjacent cot can break separately. Bookcases and medicine cabinets stand on the floor. Cartons on wall brackets break with their wall section. A patient, pickup or encounter at the bedside still follows the original event. These objects use existing material damage, attack costs and rewind rules.

In the forest, follow the gap through a hedge or spend an attack on a section of the bank. The roots, trunk and leafy edge break together. A newly exposed tree belongs to the next intact section. Rewind closes the breach and restores the original edge. A field scarecrow and an ivy-covered stump each take one place in the damage system, even when their drawings span several tiles. These changes leave skill costs and quest conditions alone.

At Hanover, walk between the supports of a web or vine arch. A low swing through the open lane can miss. Aim high at the span or hit a support to break the whole frame. A wagon carries its load with it. Separate trees, bales and pumpkins can take individual hits. On HMS Erebus, breaking cargo or cabin furniture exposes the deck. The original event still controls any pickup or interaction.

At Ox Ward University, Winterbell and aboard ship, raised trim belongs to its wall section. A breach removes that section's details and rewind brings them back. Striking the decoration gives no extra damage, rewards or quest credit.

On the long timber bridge, a narrow hit can break one rope section or end post. A stronger area hit can damage several sections and splinter the deck. The edge of a damaged plank stays connected to its neighbours so the crossing remains usable. Lake mist disperses on a positive hit and leaves the water, chests and encounters beneath it alone. Rewind brings the mist back. No extra MP charge applies to scenery.

In the forest, aim at a palm's trunk or crown. A complete flytrap patch shares one damage target. A ground carrion flower can break separately, while flowers growing on a wall come down with the masonry. Small wildflowers follow the meadow's scorch, terrain and rewind effects. Fallen leaves and scattered pebbles stay on the ground. The sweet shop distinguishes loose sweets from wall decorations. Gullet ladders keep the original climb and event rules.

In the miniature town, houses, hedges and the windmill can be broken separately. A large keep breaks as one building. Real castle walls and their mounted panels still share damage. Breaking a panel does not open a story door. In Queensland, aim low to hit a cabinet or a ride support and high to hit suspended seats or fabric. The open lanes and tent entrance stay clear. A broken counter does not change the original talk-across flag. Deep Sea picks have a narrow handle and a wider head. Removing a pick leaves its rocky support intact. These objects use the usual attack costs, damage and rewind rules.

In the gardens, a flower box or letter box breaks with its section of railing. You can cut a single section without spending MP on a wider blast. A gap in the rail can still have a wall or drop behind it. In the castle and university, each complete stone pier or bookcase takes one hit per impact, even where the original drawing spans several rows. Drapes, ledges and wall fittings come down with the wall. Rewind restores them. Damage, MP, passage and quest rules stay the same.

On the Winterbell coast, a windmill and its moving sails take damage together. Aim at the tower or the area swept by the sails. Bare towers have no sail target. Each jetty rail section can break separately from the walking lane. A low strike can pass through an arch while a high strike hits the stone above it. These targets use the usual damage and MP rules. Breaking them grants no quest progress.

In White Castletown the cart, wheels, cargo and attached handle break together. Nearby pottery, wooden racks and planters have separate targets. A wall can shield them, so try the open side. Inside the igloo, ice blocks break by wall section. On Brothel Street the upper windows and pitched roofs belong to their supporting wall sections. The original doors still control entry.

At White Gate, aim high to cut the bell directly or break both ends of its support. One surviving tower can hold it. The roadway and its story events stay separate. In White Castletown you can aim through the arch, cut the stone overhead or hit a lamp on its own.

On White Beach each section of the snow bank breaks separately. Breaking the lip leaves the water beneath it. In the woods, snow figures, ice sculptures, the igloo, tents and decorated fir are individual targets. A painted group of snowmen falls together. Rewind restores the group and its scenery collision. Characters and animated effects keep their own behavior.

In Lutwidge Town and Rabbit Kingdom you can break a lamp separately from the building behind it. Pitched roofs come away with the wall section you hit. Doors and transfers keep their event conditions. In the nightmare maps, intact pods, cracked shells and stone slabs each have their own target. The skulls and the bears lining the maze are part of the wall. Rewinding a broken section brings its surface back with it.

Winterbell's striped shades hang above the street. Aim high for the canvas or cut an edge post. Swinging through the open space beneath the fabric leaves the shade intact. Dropping it cannot open the building behind it. Chairs, lamp stands, beds and round tables in the blue dining rooms and wards break separately. You can still walk across the painted shadows at the foot of the beds.

Iron pickets, their stone end posts and grave markers take separate hits. A recessed grille belongs to its section of masonry. Parked wagons and parasols with no scripted interaction can break and rewind. Regular and gilded loot chests keep their original opening sequence and reward conditions. Breaking nearby scenery cannot collect or reset a chest.

With solid artwork enabled, Billingsgate's market stalls break and return as complete structures. Separate crates, barrels and boats remain individual targets. The original map controls the paths between stalls and the shop interactions. A prop standing in shallow water keeps the water level even with the street.

Aim high to cut a furled sail or low to hit a cannon. The gangway stays open at its painted end. Fish bins, grills, ice blocks and stacks of books break separately from their neighbors. Books on a table follow its height. The bonfire and hanging animals retain their original animation, and scattered bones lie on the floor.

At Carroll River, the intact crossings meet the banks at deck height. You can break a rail without breaking the boards beside it. Rewind returns the rail and leaves any gaps present on arrival in place. Breaking scenery never grants a ferry ride or completes a crossing event.

On Dodgson and Tenniel bridges the stone sides stand 1.02 m above the deck. You can aim over them or spend an attack opening a section. The coping, stonework and any pier beneath that section break and rewind together. These solid sections use the wall threshold of 4 accumulated wear. The stonework on either side and the walking lane have separate damage. A broken edge over empty space does not create a new crossing.

At Red Castle Frissel each hooded statue is a separate target. A tower roof or battlement belongs to the wall section below it. Breaking the facade leaves the original door event in charge of entry.

Billingsgate's seafood displays break with their supporting counter. You can smash one display without clearing the one beside it. Baskets, barrels, oar chests and freestanding cargo have their own damage. Loose fish, bones, shells and rope drawn on the walking surface stay flat and do not add collision. In the Chaos Dungeon, neighbouring stone figures can be struck separately. Combat costs and the conditions for travel are unchanged.

At Billingsgate, cut the wall behind a mounted fishing rod or harpoon to break that section of the rack. Wall-mounted anchors, life rings, repair boards, pipe valves, window frames and vines follow the same rule. The fitting and the wall share the wall's 4 wear. Rewind restores them together. A hit on a sloping ladder can strip a section of its rungs at 1 wear. The climb still works, including on routes to a quest exit.

At a town arch, aim at either stone pier or the arch above the lane. A low shot down the centre can pass through to a target beyond. Breaking the stonework leaves the gate event in control of passage. The gallows platform, post and rope share a damage target. Each pillory and planter is separate. Chapel windows, balcony rails and smithy trim break and rewind with the wall section behind them.

The enclosed wooden passage above the Lutwidge street can break from a direct hit or when the last of its four supporting wall sections falls. The lane underneath stays open. Rewind restores the passage and its supports.

In White Castletown, aim high to hit the snow bridge from the street. From the upper route, the rails and walking boards have separate targets. A broken wall takes its window, sill and flower box with it. In the Mountains of Madness, break a frozen column or the rock at the edge of a tunnel. The path through the tunnel and the original cave transfers keep their own rules. Rewind can restore an overhead span while you stand beneath it. A solid object at your feet waits until you step clear.

In Lutwidge Town, walk under the roofed timber passages or aim above the lane to break the gallery. A wall section carries its windows and eaves with it. The tackle stand in Chaos Dungeon can break separately from the roof under it.

In the Garden of the Heart, hit a trunk or its crown to break one tree. Hitting a playing-card ornament leaves the hedge standing. Breaking its supporting hedge section takes the ornament down too. Rewind restores the scenery. Card Knights still use combat rules, and small mushrooms painted on the path stay underfoot.

On the Suspension Bridge, aim high at a trestle, along the side at a cable section or down at the planks. Each side section breaks separately. At 1 wear the deck splinters, with a maximum dent of 0.28 metres. The edges stay level so you can still cross. Hits on the boards leave the water below alone. Occupied event and exit squares are protected from deck dents. Rewind restores the planks and walking height together.

On the Slaughterhouse catwalks, a hit on the rail takes its steel leg with it. A hit on the grate bends the centre at 1 wear, up to 0.28 metres. The edge stays level. Rewind restores the grate and its walking surface. On ship decks, rail sections and individual cargo boxes can break independently. Destroying a lookout over a gap leaves the gap in place. The sea visible between the Ship Graveyard wrecks is background scenery.

In the Ship Graveyard, cut through one section of the stern or aim higher for a mast. The spars and shaft break together. The crow’s nest has its own support, and a porthole comes away with its wall. A stacked crate breaks as one load. The rails at the lip of a wall leave the approach open. In Oysters’ Rotted Sea, coral, driftwood, pots and barred gates can take a hit. A hollow in the seabed remains scenery. Breaking its rim grants no new route or quest progress. These changes use the usual attack costs and rewind rules.

In Spore Forest, aim high for a broad cap or low for its stem. Both damage the same mushroom. A shoot underneath can break separately. Tiny growths leave the path open. Shelf fungi, mine braces and nightmare eyes come away with the wall that supports them. Wells, crystals and flasks break individually. Breaking a well leaves the pool underneath in place. Rewind restores the scenery with its original footing.

In the Torture Chambers, each iron maiden or suit of armour can break on its own. The flagstones underneath stay in place. Free-standing statues are separate targets. Mounted figures, bars, window frames and planters break with the wall section holding them. At White Gate, the booth roof follows its walls and the recessed entrance stays open.

In the Snowfield, a stone bank between two walkable tiles can break at 1.2 wear. You can cross the damaged section where ordinary travel rules permit it. Rewind restores the edge once the crossing is clear. Hitting a bank leaves the rest of the ledge intact.

In Queensland, the carousel and its horses break together. The cups, teapot, carts, parasols, turrets and benches are separate targets. Aim at a post or high at the garland of an arch. A low shot through the open lane can reach a target beyond it. The original moving balloons keep their animation. Breaking a stationary balloon over a drop never creates a shortcut.

The paved crossing in the Atrium follows the same wear, depth and passage rules. Stone chips away with the edge of the paving. The route stays open over the gap. Aim at a railing in Jubjub’s Nest or the Sick Clock Tower to break that section. On a high parapet the railing belongs to the wall below it. In White Castletown each section of a snow roof breaks with the supporting wall. Flowerpots and shrubs are separate targets. Rewind restores each damaged section and its original movement rules.

White Castletown uses the same damage rules on its walkable winter boards. You can cut the snow-covered rail on either side separately. Where a bridge crosses a street, its overhead span and the masonry supporting it stay above the lower route. The original map decides which approaches are open.

In the Crimean Nursing Graveyard, a low cut can hit a folding chair or a pallet stack. Stone posts and iron fence sections are separate targets. Grilles, locker doors and boards mounted on masonry break and rewind with their wall section. A freestanding screen has its own damage state.

At the Pond of Bloody Tears and in Winterbell, you can break individual railing sections. The original drop or one-way edge still governs movement. Stone heaps break separately from the ledges or walls beneath them. These targets use the usual skill costs and stat scaling.

In Oysters’ Rotted Sea you can break a coral fan, a cluster of plate coral or an oyster separately from the seabed. Breaking one leaves the underlying ledge in place. Scattered skeletons and freestanding stone pillars also break as individual objects. Columns built into a wall follow that wall. On wooden decks, aim at the boards to damage the surface or at the railing to open the side. Ground flowers, grass and kelp react to terrain damage and rewind without blocking your path or taking a separate hit.

You can shoot through the open space under a wide awning or aim higher to cut the canvas. The posts and cloth break together. Overturned boats rest on their hulls and can be cut separately. On buildings with connected shingles, each roof section, its wall and the attached trim break and rewind together. These targets use the usual damage, reach and MP rules.

Aim Cleave through the hull of a map boat, a crate or a wooden wall. The blade can split several objects along the same stroke. Timber walls break by section. Removing the last piece can reopen an existing flooded street. Deep water, empty space, roofs and quest boundaries keep their own collision rules.

Boats that move or take you somewhere use the original event square. Strike the hull at that square. Decorative boats disappear in splinters once their accumulated wear reaches 1.2. A ferry leaves a broken keel at the boarding point. Use the same action there to travel. Breaking the boat never runs the transfer. Rewind restores the hull on the same event page. These changes use existing attack strength, reach and costs.

The installed game's new-game event runs on Map 185 and transfers to Map 7 at (10, 9). The opening garden has a grass base and a weathered stone ring under the character choices. Its grass, paving and broken turf use the player's own tileset. Map 185 has no walkable floor.

`world/ground-backing.js` fills transparent lower layers on ordinary flat ground. It uses local floor art when possible. The same pixels feed the terrain mesh, grass, crater colors and loose pieces. The original tiles, flags, exits and event positions stay intact. The two star panoramas keep the sky visible through a silver lattice. The ship tileset with a missing A1 sheet borrows the installed outdoor water sheet.

| Situation | Behavior |
| --- | --- |
| Supported solo maps and sandbox | Chaos is permanent. It starts automatically on arrival and after rest, and resumes when solo play is available again. Old off settings are ignored. Open **R → Cheat magic** for the solo spell list. |
| Fallback terrain where Chaos is unavailable | Normal wall breaches and cleared props use the existing two-way route checks. A visibly damaged wall can remain impassable. |
| Empty floor in solo play | Walk across unmarked tile edges and blank stationary placeholders without attacking or spending MP. The crossing needs dry ground on both sides, no physical obstruction or protected event and at most 0.8 m of height difference. Rewind leaves these paths open. |
| Walkable water beside a broken wall | At Serpent God's Altar and other shallow channels, walk through a demolished wall from either side if the original shore allows a step toward the opening. Deep water still requires its usual crossing. |
| Trapped after taking a step | If all four exits close, hold movement for 0.8 seconds. When the previous square is still safe, the game steps you back onto it. This requires a recent ordinary step on the same map. Loading or teleporting clears that step. |
| Timber and iron rails | A crossing between ordinary dry cells takes 1.2 accumulated wear from either side. Breaking one span leaves the adjacent spans intact. A height difference above 0.8 m, a switch, an exit or a protected event can still prevent passage. |
| Stationary scenery events | Eligible tile decorations and recognized physical props with no commands take 1.2 wear. A destroyed overlay stops blocking player movement and shots. Any underlying wall, event or gate still applies. Changing the page or moving the event cancels its old damage. |
| Scripted invisible barrier | Damage belongs to one event, page and position. Breaking collision preserves interaction, touch, battle and transfer logic. If a two-way route around the gate cannot be confirmed, only the approach side can open where the ground permits it. |
| Water | In solo play with the water simulation active, a blast or blade can carve a lakebed up to 6.5 m deep. In walkable water the extra depth is capped at 0.65 m. The water fills the cut and keeps its original travel rules. |
| Stairs and slopes | With solid artwork enabled, recognized flights have individual steps textured with the map artwork. You walk smoothly up the incline, including on sideways flights. A strike breaks the steps in the affected tile into rubble. The cut follows the incline, reaches at most 28 cm and tapers to zero at all four edges. Steeper slopes take a smaller cut. Time restores the steps. Landing heights, passage rules and transfer events still control the route. |
| Drops, exits, switches and arena fog | Their passage rules still apply. Shattering a barrier above water does not build a bridge. Boss boundaries stay enforced. |
| Looping map | Copies share the same damaged surface. A cumulative impact of 1 opens a 22 cm dent. Strong hits and repeated strikes deepen it up to 6.5 m where there is room to walk out. Connected cuts share a rim across the seam. Exits and active event tiles stay out of deep excavation. |
| Sandbox | Uses isolated state. Free Magic is available. Story saves, achievements and co-op stay out of the sandbox. |
| Co-op or scripted stage set | Solo Chaos, cheat magic and Time Fracture are unavailable. Preserve shared combat and scene ownership. |

Fire can spread, frost can extinguish it and lightning can conduct through water. Field burns use 12% of the originating blow and conducted hits use 35%. Player and companion damage is capped at 5% of maximum HP for a burn and 8% for conduction, with a 1 HP floor. These protections apply to the ground field. Boss pools have their own rules.

A demolished cell is temporary. Saving in it uses a safe return point. Rewinding destruction does not rewind HP, loot, switches or quests. A barrier hit alone must never start dialogue or award a battle result. Crossing or interacting with the original trigger can still do so.

Aim at the section you want to cross. Cleave can open a narrow route and a blast can take out several spans. A solid building wall still takes 4 wear even when it produces wooden splinters. A single stroke counts once per section. Rewind restores previous wear on a crossing or scenery event. A rail waits to reappear while a player or living enemy occupies the gap.

On outdoor maps with a generated sky, distant ridges, woods and towers are scenery beyond the playable boundary. The original map connections and authored panoramas remain in place. Near the player, wildflowers, broad leaves and reeds share the grass response to wind, burns, frost and excavated ground.

See `combat/chaos.js`, `combat/breach.js`, `combat/breakables.js`, `world/rail-damage.js`, `entities/event-scenery.js`, `combat/ground-magic.js`, `world/gamemap.js`, `world/clearings.js` and `game/sandbox.js`.
