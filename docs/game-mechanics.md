# Game mechanics

[Contributor guide](../AGENTS.md) · [Balance and playtesting](balance.md) · [Engineering notes](developer-notes.md)

This guide describes the current client. Source paths below are relative to `apps/client/src/`. The balance guide gives suggested experiments and acceptance checks.

## Painted character art

Living enemies show the original 2D artwork and face the viewer. The field sprite option uses the original walking sheet for roaming enemies. Solid artwork still controls the painted 3D models for map characters, companions, remote players and scenery.

On supported solo maps and in the sandbox, a confirmed kill turns the drawing into textured 3D pieces. A lethal Cleave separates the pieces along the strokes. Other kills scatter smaller fragments. Blood follows the cut or sprays out from the body, lands and disappears within three seconds. Pausing freezes the effect. Rewinding clears the spray.

Grit, automatic revival and nonlethal hits leave the enemy intact. Enemies without visible art and encounters with destruction disabled retain their existing death behavior. The effect adds no MP cost and leaves targeting, hit radii, HP, enemy scaling, quest triggers and rewards unchanged.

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
- **Defend.** Guard with the right mouse button or present the shield with the left grip in VR. A well-timed guard has its own payoff. Attacks, guarding a blow, dodging and combat running compete for stamina. Exhaustion delays recovery. Walking gives the player a way to recover.
- **Break.** On desktop hold F or the middle mouse button and attack. In VR use the left trigger and swing with the right hand when the loadout allows it. The weapon-tip cue indicates readiness. Preparing Break by itself cannot stagger a foe. A real hit must land.
- **Use a native skill.** R opens Skills on desktop. Learned skills and owned weapon arts use their own requirements, effects, repeats, resource costs and cooldowns. A borrowed weapon art uses the selected weapon for that action, including delayed effects. A valid cast into empty space can still consume resources.
- **Resolve the result.** Let the normal hit, resistance, damage, state and death checks finish. Respect Grit and revival. Only confirmed deaths can release body pieces. Rewards and scripted battle outcomes belong to combat and the event interpreter.

Start in `combat/combat.js`, `combat/menu-weapon-skills.js` and `game/state.js`. Check `entities/player.js` for movement, dodge and interaction.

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
| Cheat book | On starting a cast unless the entry specifies another payment point | Equipping is free. A spell can require full charge, upkeep or all remaining MP. Co-op and scripted stage restrictions still apply. |

Native entries retain their database IDs, damage formulas, repeats and effects. Book spells have separate IDs. Basic swings and the dedicated Dodge command keep their existing stamina rules. Sandbox Free Magic only waives costs for the sandbox party. It never grants enemies free casts.

## Cheat magic and MP

**B** opens the solo spell book. Select a spell to see its normal recovery in seconds. For damaging spells, the footer shows the favored offensive stat and the defense it faces. Spells with an expanding blast also show the maximum wave radius at your current stats. This is the outer reach against props. A small shot, partial charge, early pulse or protected terrain can produce a smaller result.

Equipping is free. Switching away and back preserves the recovery already running for that spell. Each spell recovers separately during unpaused play. The book and quick slots show the remaining wait. The book, held hint, quick slots and cast all quote the same price through `combat/cheat-cost.js`.

The table lists base prices for all 49 book spells. The book quotes the cost for the current character.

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
| `time` | 25 | 6 | Stop time and rewind destruction |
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
| `punch` | 40 | — | All remaining MP in one blow, 40 at least |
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

The base payment covers the first second of a sustained spell. Each additional second started costs upkeep. At the standard cost rate, 2.5 seconds of Frost costs 12 MP. Vermilion charges for each shot. Explosion checks affordability at the start and spends MP at full charge. Early release fizzles. Resuming Time Stop is always free, even at zero MP.

The actor's MP cost rate applies separately to the cast and upkeep. Each paid amount rounds down with a minimum of 1 MP. Constellation costs 30 MP per drawing before modifiers. Its darts launch 0.045 seconds apart, and the next drawing must wait 0.4 seconds after release. Vermilion and Lightning can repeat while held. Each new shot pays separately.

### The ten powers

`combat/power-magic.js` holds the rules and `world/power-view.js` the looks. They are off in co-op and on a stage, like the rest of the book. Leaving the map clears them all.

- **Void** hits each foe once. What it takes is gone until rewind or repair, not thrown aside. Unbreakable walls stop it.
- **Armory** draws on the bag and the equipped weapons. Each different weapon adds 5% damage, up to 30 of them. Axes and clubs smash, the rest stick. The sandbox lends every weapon in the game.
- **Flash** moves 8 to 26 meters by charge, along ground you could walk. Nothing is hurt until the blade is sheathed 0.5 seconds later. A foe is hit once however many cuts cross it.
- **Mind** takes the foe you look at, then a loose piece, a tree, the top of a sandbox building or a boulder, in that order. With none of them it makes a stone. Bosses cannot be held.
- **Arise** raises foes that fell within 24 meters during the last two minutes, or your own shadow when there are none. A shadow takes six blows and enemies can target it.
- **Punch** scales from 35% to 100% by the share of maximum MP paid, and again by charge. Aimed at the floor it digs a crater instead of a lane.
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
- **Weightless** lifts foes without harm and hurts them on release. A foe that floated takes the full blow, others 60%. It releases itself after eight seconds.

### The ten legends

`combat/legend-magic.js` holds the rules and `world/legend-view.js` the looks. They are off in co-op and on a stage. None moves or holds a boss. Only Dissection Room moves the player.

- **Worldbreaker** reaches 16 to 46 meters by charge, before the caster's strength. It spreads as it goes and hits each foe once, from 100% down to 60% at its far end. Loose pieces and foes that are not bosses sway sideways for about three seconds. The camera does not tilt.
- **Guardian Giant** takes 0.8 seconds to stand. A tap sweeps everything ahead within about 12 meters. Holding for 0.45 seconds brings the sword down for 1.7 times the damage and a crater. It stops enemy blows for 6 MP each and leaves when you put the spell away or cannot pay. Blows marked as certain pass through.
- **No Mind** leaves your hands free for weapons and other spells. Each blow it slips costs 4 MP and gives 0.28 seconds of safety. A foe within 4.5 meters is struck back, at most every 0.35 seconds. Cast it again to end it for free. Certain blows and damage over time still hurt.
- **Rubber World** leaves a bouncing field 5 to 13 meters wide for 6.5 seconds. Foes in it are thrown up three times and hurt a little at each landing. Enemy shots that enter go back.
- **Bomb Touch** holds up to six bombs for 45 seconds. A bomb on a foe moves with it. A seventh sets off the first. Holding for 0.4 seconds sets off all of them, 0.13 seconds apart.
- **Dissection Room** grows from 6 to 15 meters by the first press and lasts 14 seconds at most. Cuts part scenery at once, but foes only take up to six stored cuts when it closes. Holding for 0.4 seconds trades places with a foe or a loose piece. You land only on a cell you could have walked to, or the trade fails.
- **Undying Black Fire** keeps up to 26 patches for eight seconds each. It clings to a foe for six seconds and burns twice a second with dark damage. Water, ice and wind do not end it. It eats props and stone slowly.
- **Thunder Coin** flies 45 to 90 meters and hits each foe on its line once, from 35% to 100% by charge. Walls do not stop it. The ground and the edge of the map do.
- **Stone Shaping** gives thorns below 0.5 seconds, a fist below 1.3 seconds and a cannon after that. The cannon fires four shells where you look. All of it falls apart after seven seconds. It never makes a bridge, because damage must not open a way.
- **March of Giants** sends five giants, 13 meters tall outdoors and 4.5 meters indoors, for 48 meters past you. Each footfall hurts the foes under it and digs a pit, though not under your feet. A foe can be stepped on again after 0.6 seconds. The giants do not block movement.

The extra MP for a stopped or slipped blow follows the actor's MP cost rate. It is the one price in the book that is paid per event.

### Rewinding scenery with Time

Tap to stop time. Hold the cast button for 0.3 seconds to start winding back. It begins near normal speed and accelerates as you hold. Release to inspect the frozen scene. Tap again or cast a different spell to resume. Time costs 25 MP plus 6 MP per second before modifiers. Upkeep continues during the stop, including after you release the button.

Loose masonry, ground chunks, airborne props and chips still in the scene retrace recent motion. Resume partway through a fall and the surviving pieces keep their recorded momentum. Rewinding past a break restores the original structure where safe. Large ground repairs can take several frames. Motion history is limited to 128 samples per piece. Older breaks can still be repaired, but discarded fragments and every stage of a re-cut are not recreated. HP, items, rewards and story progress stay unchanged.

## Damage and destruction use different numbers

**Against an enemy**, `blowOf` builds a formula from the individual hit's share and the combatants' stats. Cleave, Shrine, Armory, Flash, Punch, Heaven's Sword, Thousand Petals, No Mind and Dissection Room use `(4 × ATK + MAT) × 240 × share / (100 + target DEF)`. Other damaging book spells swap ATK and MAT and use target MDF. A boss receives 0.4 times the normal share and resists forced movement. These are intermediate calculations. The normal combat pipeline still resolves the hit.

**Against scenery**, `combat/impact.js` uses a weighted offense. Physical hits favor ATK, magical hits favor MAT and untyped hits favor the higher stat. The favored stat contributes 80% and the other 20%.

`raw = 0.24 + weighted offense / 165 + level / 180`

In solo Chaos, impact equals raw up to 1.25. Above that it grows as `min(4, 1.25 + ln(1 + raw - 1.25))`. The radius multiplier equals impact up to 1, then grows as the square root of impact up to 2. Individual spells, terrain geometry and simulation limits can reduce the actual reach. Outside Chaos the previous caps of 1.25 impact and 1 radius still apply.

Impact controls wear. In Chaos, the leader's eligible native damage and drain formulas with no caster reference also get impact scaling. Formulas already using the caster keep their own scaling.

**Blast destruction.** Explosion, Singularity, Gather, Zenith, Spear, a large Vermilion shot, Gaze, Nadir, Mind's heavy landings and a downward Punch use the same expanding wave for the animation and the scenery. Punch uses physical impact. The other nine use magical impact. Charge, pulse or thrown size and the caster's impact set the radius, up to 56 meters. The inner half can excavate a crater up to 28 meters in radius and 6 meters deep per blast. The inner three quarters strike masonry. The outer band hits props and trees. Material strength still matters. Gaze starts with surface blows before it breaks masonry. Enemy damage, MP and charge time keep each spell's own rules.

At full charge, Explosion starts from a 34-meter wave before stat scaling. At level 1 with 10 ATK and MAT, the wave reaches 10.4 meters and the crater can reach 5.2 meters. At level 30 with 100 of each, they reach 34.2 and 17.1 meters in solo Chaos or 34 and 17 meters outside Chaos. In solo Chaos, the full crater includes foundations exposed by the inner wave. Exits and events keep their triggers. Uneven floors can change the shape of a crater. Stairs, looping ground and underwater beds use the rules below.

**Worked example.** At level 1 with 10 ATK and 10 MAT, impact is about 0.306. One Cleave stroke deals about 1.225 wear to each intersected Chaos tile. A simple invisible barrier needs 1.2 and masonry needs 4. The first breaks in one stroke. The wall needs four strokes. One drawing holds up to three strokes, so that wall needs at least two drawings at these stats. Each stroke charges a given tile once, regardless of its width. Each ray stops at its first wall while physical impact is below 1.

**Overworld buildings in solo Chaos.** Cleave costs the usual 22 MP per drawing before cost modifiers. At physical impact 1 or higher, each ray can split up to `floor(4 × impact)` consecutive eligible wall cells, from 4 to 16. Its reach still limits the stroke. The blade stops at a gap. It can slice the facing masonry at an event, exit or switch gate, but the ray ends there. The result depends on the line you draw. A level cut lifts the upper section, a vertical one separates the sides and crossing lines can quarter the same section. Each released cell takes wear once per stroke. Cross-cuts on a loose piece give no extra damage or rewards.

The map supplies the facade and roof textures. Hidden sides and the cut faces are closed before pieces fall. Neighboring cells travel together in sections up to three tiles wide and three deep. You can cut the pieces again. Masonry above a doorway can fall while the door and transfer stay in place. Solid structures over water can split without creating a crossing. If an event, exit, switch or water-only base controls the route, the wall releases pieces and the map retains the original collision and interaction rules. Props on the same tile as a visible event can also break. The event keeps its own graphics and commands. Rewind removes fragments from the restored section. Leaving the map restores the building.

Cleave can also split buildings, loose pieces and defeated enemies. Its final appearance follows the drawn planes. Enemy HP and death checks decide whether a body separates. Damage and rewards must never be inferred from how many fragments appear.

### When a spell breaks the world

Travel follows the same clock as the moving spell. Slowing the world slows scheduled impacts, including prop hits, while a pause or time stop holds them. Explosion, Singularity and Cleave keep their deliberate windup before release. Rewinding or fully repairing the scene cancels pending hits. Support, defensive and restoration spells keep their existing roles.

Explosion's descending spark reaches the ground at 0.42 seconds. Sandbox buildings lose their central support at impact. Outer sections, trees and overworld walls are struck as the wave reaches them. Rail advances at 260 meters per second and contacts enemies, props and building sections along that path. Absolute Zero shatters ice and hits targets with the expanding ring after a 0.12 second windup. A lightning bolt strikes the floor on the same update as its flash.

On eligible dry ground, a large cheat spell opens its whole permitted crater on the impact update. Shock craters can reach a radius of 28 meters and other great craters can reach 16 meters. These are limits on the bowl. The raised rim and travelling wave can extend farther. The GPU draws the bowl from the same heights used for walking. The detailed ledges, long trenches and falling sections can still take multiple updates. Only the completed edit enters rewind history. These timing changes leave MP prices, spell damage, maximum reach and story conditions unchanged.

### Debris from large blasts

When a pool has more than 420 moving chips, the game automatically uses hardware WebGPU if its startup check passed. Gravity, spin, water drag, bounce and nearby chip contacts can run on the GPU. Smaller groups use the CPU. If the device falls behind or becomes unavailable, the CPU takes over. Individual chips may settle differently between devices.

Large cuttable pieces still use Rapier. A sandbox blast with a scaled radius of at least 18 meters pushes loose slabs immediately and can split them over the next few physics updates. Neither the GPU nor the timing of these secondary fractures determines spell damage, MP, blast reach, enemy rewards or quest access.

On exposed dry ground, a travelling blast throws up to 32 chips at impact from the crater's existing debris allowance. Water, protected cells and quiet blasts skip this spray. Ordinary queued digs start with up to 1.65 meters of radius. A trench starts with up to 1.4 meters on each side of its center. In the overworld, standing foundations and protected cells stay intact at impact. The final pass accounts for foundations that the wave cleared and updates the shoreline with the water. Looping maps keep their separate excavation rules. A new shock with a crater radius of at least 14 meters can go ahead of waiting radial cracks and their loose turf. An edit already in progress finishes first. The final scorch pattern can appear later during overlapping hits.

Waves with a radius of at least 28 meters can splinter dense groups of props directly once a hit breaks them. A large shock can also pulverize the center of a collapsing sandbox building. Outer sections can still fall as slabs. Craters at least 14 meters in radius throw fewer loose pieces of turf from their radial cracks. Every crack still cuts the ground. Cleave keeps its detailed cuts. Damage, MP cost, reach, protected terrain and rewind follow the same rules as before.

## Enemy difficulty and solo Chaos

The original map events and troop lists determine which enemies appear. Each form uses its database stats and the original difficulty table read by `data/scriptdata.js`. In the installed game, variable 60 selects the column, including the increases as you descend the Chaos dungeon. `EnemyBattler.paramBase` in `combat/combat.js` applies those rates once. A repeated enemy has the same base stats on any map at the same difficulty. Hidden members, reinforcements and boss transformations use the same rule.

Changing the player's level, gear or stat settings leaves enemy stats unchanged. The mod adds no regional, cycle or player-based multiplier. Original rewards, buffs, phase conditions and co-op boss rules still apply. A player's improved defenses can reduce damage taken and stronger attacks can defeat earlier enemies faster.

Each new attack uses the enemy's current stats. For each relevant stat, intensity is `max(0, stat - 25) / (150 + max(0, stat - 25))`.

- ATK extends ordinary physical reach by up to 35% beyond body size. MAT extends ordinary magic radii by up to 60%. The warning and collision use the same plan. Sure hits, straight shots and special boss patterns keep their geometry.
- AGI raises recovery pace by up to 45% in addition to its existing movement, combo and windup effects. Extra-action traits still apply.
- Enemy blasts and projectile impacts use the attacker's stats for destruction. Damaging heavy physical attacks can break masonry from 100 ATK. Enemy demolition leaves invisible edges and event tiles alone. Rubble from an enemy's wall collapse never deals a player spell hit.

## World state and quest boundaries

The installed game's new-game event runs on Map 185 and transfers to Map 7 at (10, 9). The opening garden has a grass base and a weathered stone ring under the character choices. Its grass, paving and broken turf use the player's own tileset. Map 185 has no walkable floor.

`world/ground-backing.js` fills transparent lower layers on ordinary flat ground. It uses local floor art when possible. The same pixels feed the terrain mesh, grass, crater colors and loose pieces. The original tiles, flags, exits and event positions stay intact. The two star panoramas keep the sky visible through a silver lattice. The ship tileset with a missing A1 sheet borrows the installed outdoor water sheet.

| Situation | Behavior |
| --- | --- |
| Supported solo maps and sandbox | Chaos is permanent. It starts automatically on arrival and after rest, and resumes when solo play is available again. Old off settings are ignored. **B** opens the spell list directly. |
| Fallback terrain where Chaos is unavailable | Normal wall breaches and cleared props use the existing two-way route checks. A visibly damaged wall can remain impassable. |
| Scripted invisible barrier | Damage belongs to one event, page and position. Breaking collision preserves interaction, touch, battle and transfer logic. If a two-way route around the gate cannot be confirmed, only the approach side can open where the ground permits it. |
| Water | In solo play with the water simulation active, a blast or blade can carve a lakebed up to 6.5 m deep. In walkable water the extra depth is capped at 0.65 m. The water fills the cut and keeps its original travel rules. |
| Stairs and slopes | A strike can break the surface down to rubble. The depression follows the original incline, reaches at most 28 cm and tapers to zero at all four edges. Steeper slopes take a smaller cut. |
| Drops, exits, switches and arena fog | Their passage rules still apply. Shattering a barrier above water does not build a bridge. Boss boundaries stay enforced. |
| Looping map | Copies share the same damaged surface. A cumulative impact of 1 opens a 22 cm dent. Strong hits and repeated strikes deepen it up to 6.5 m where there is room to walk out. Connected cuts share a rim across the seam. Exits and active event tiles stay out of deep excavation. |
| Sandbox | Uses isolated state. Free Magic is available. Story saves, achievements and co-op stay out of the sandbox. |
| Co-op or scripted stage set | Solo Chaos, cheat magic and Time Fracture are unavailable. Preserve shared combat and scene ownership. |

Fire can spread, frost can extinguish it and lightning can conduct through water. Field burns use 12% of the originating blow and conducted hits use 35%. Player and companion damage is capped at 5% of maximum HP for a burn and 8% for conduction, with a 1 HP floor. These protections apply to the ground field. Boss pools have their own rules.

A demolished cell is temporary. Saving in it uses a safe return point. Rewinding destruction does not rewind HP, loot, switches or quests. A barrier hit alone must never start dialogue or award a battle result. Crossing or interacting with the original trigger can still do so.

See `combat/chaos.js`, `combat/breach.js`, `combat/breakables.js`, `combat/ground-magic.js`, `world/gamemap.js`, `world/clearings.js` and `game/sandbox.js`.
