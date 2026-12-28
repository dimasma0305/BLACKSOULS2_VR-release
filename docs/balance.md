# Balance and playtesting

[Contributor guide](../AGENTS.md) · [Current game mechanics](game-mechanics.md)

**Make the first hit satisfying and the next choice meaningful.** A level-one player should see a crack, a stagger where appropriate or a clean cut through a fragile object. A developed character should recognize how their build changed that result. Even a powerful character should have a reason to watch a boss, choose a target or save MP.

The following are design goals and evaluation methods. The [mechanics guide](game-mechanics.md) records the rules currently in the game.

## Combat HUD and loot checks

Try finding Cleave through All, Cheat magic and Favorites. The cost, recovery, quick slot and cast should agree across all three. Try a free preparation while short on MP. Verify that releasing the spell still checks the price. With native actions queued, selecting a spell must leave the plan and the remaining Bonus Actions intact. Check co-op and scripted stages for the normal restrictions.

With 28 MP at base prices, prepare Cleave. Check that the highlighted 22 MP leaves 6 MP visible and that Explosion at 32 MP is dim. Cancel and confirm the player still has 28 MP. Repeat at 25% HP, with several enemies in line and with the wheel open. Check that the cues for guarding and dodging remain visible.

Defeat two enemies with the same guaranteed drop. Check the total against the bag and storage, then repeat with both full. Verify that only actual increases appear. Pause in dialogue while a notification is visible and check that the remaining time resumes afterward. Repeat at 720p and on the wrist.

## Dodge timing and feints

An early dodge offers safety. A late dodge pays for the step and leaves up to five extra stamina points on a full scale of 100. Try dodging sideways to stay in weapon range. A backstep buys distance but can put a melee counter out of reach. A guard still makes sense when a second hit will catch the end of the step.

In the synthetic timing test a basic hit deals 100 damage and removes 80 stagger points. The counter deals 150 and removes 160, then the repeat returns to 100 and 80. Compare a 150 ms dodge with a 151 ms dodge. Both evade a normal hit, only the former earns the opening. An overlapping group should pay only once. Retry after missing, after an early shot and with a weapon art armed.

Compare the first two eligible boss swings. Dodge on the pale hold and the 0.35 second protection should expire before contact. Step out of the fan instead, or wait for the final advance. Check that pausing during the hold never changes the aim or adds a strike. Test in a headset as well as on desktop, especially with the warning below eye level.

## Enemy pursuit

Use the approximate level to pick a target, then compare DEF and MDF to decide how to attack. Check the same enemy with a fresh character and a high-stat character on the same difficulty. Its estimate should match. Buff its attack and check that only the live ATK changes. Step behind a wall or turn away and check that the stat card disappears. Repeat with grouped enemies, a transforming boss and both control schemes.

Walking backward should buy aiming time. Sprinting costs stamina and should let you outrun an ordinary pursuer. Against a group, decide whether to keep an escape route open or finish a flanking enemy. Drop a boss below half health, bait its next committed move and use the full recovery window to counter. Check that reducing the wait after recovery leaves the attack warning and Break duration intact.

In the 60 Hz combat simulation, a 50 AGI melee enemy starting 15 m away began its first warning in 2.55 seconds, down from 6.37. Against a target walking away at 3.2 m/s, the same enemy now starts a warning in 7.62 seconds. Previously it never caught up in the 12-second test. These are times to the start of the warning. They exclude the windup and do not predict damage or time to kill.

## Ranged openings

Compare a single arrow with an area spell against a distant group at Carroll River. The arrow should hurt only the target in its path. The spell can hit every exposed member in its footprint for its usual MP cost. Approach after each attack and compare the count and remaining HP. Repeat behind cover, while stealthed and with two nearby groups. Seeing the group early should reward careful aim without increasing its detection radius, adding enemies or awarding extra loot.

## Passive recovery

The [passive recovery rules](game-mechanics.md#passive-hp-and-mp-recovery) make equipment choice matter. Waiting alone restores nothing. With 1,000 max HP and 100 max MP, 3% HP regeneration gear restores 30 HP every six seconds. A 5% MP regeneration ring restores 5 MP per tick. Replacing the 32 MP spent on Explosion takes seven such ticks without other spending.

Check the same wounded character standing still, moving 20 tiles and fighting. Turn off sandbox Free Magic. Verify that increasing max HP or MP alone gives no recovery. Equip HP regeneration gear, then replace it with an MP regeneration ring and verify that only the matching resource recovers. Verify that Time Stop still pays upkeep while timed gear recovery is suspended.

## Comparing the spell book to an ordinary swing

Fast, cheap attacks can stay near a basic hit. Aim for roughly 0.5–1.5 swings for quick hits, 2–4 for standard casts or a second of sustained contact, 2–3 per Cleave stroke, 5–10 for heavy casts and 10–25 for finishers. These are tuning targets. Gear, charge, defense, area coverage and the number of contacts change their value. A single soldier strike or defensive shove can be weak. Check a whole summon or the protection bought with that MP before raising individual hits.

[All 49 spell comparisons at levels 1, 30 and 99](benchmarks/spell-damage.csv) use the same weapon and a neutral target with 20 DEF and MDF. At level 1 with 45 ATK and 10 MAT an uncharged swing still deals 140. Full Explosion rose from 60 to 930 for 32 MP, one Cleave stroke from 76 to 346 for a 22 MP cast, and ten Final Light ticks from 40 to 400 for a 52 MP cast. Lightning still trades power for speed and range at 134 damage for 5 MP. A boss with the same defenses takes the same damage. Check a real boss with phase changes and an elemental resistance before drawing conclusions about kill times.

Keep Free Magic off. Compare early releases, misses, held costs and a full 100 MP pool. Check for early one-shots and whether a second heavy cast leaves room for defense. These contact totals exclude extra damage from fires, falls and collapsing structures.

## Checking the renderer

Compare WebGPU and WebGL 2 with the same view, display scale and character. Check the reticle against targets behind a wall, windup visibility through fragments, blood and Cleave edges, reflections at the bank, the transition into stopped time, and the first frame after release. Rewind across a collapsed building. Compare the restored stones and collision surface. Frame rate is useful only if geometry, lighting and spell timing are still present. Repeat on a headset before claiming VR parity.

Check the same target behind a wall before a hit, through the new gap on impact and behind the restored wall during rewind. Turn away during a second hit and turn back at the rim. Look for missing tree parts, floating grass and mismatched collision. Repeat with the camera inside a sliced prop and with the reflection visible. Use [the culling benchmark](developer-notes.md#visibility-under-destruction-and-rewind) for stress testing with Free Magic. Keep ordinary combat tests separate.

Walk toward a forest and back across both detail transitions. Fell trees at both distances, rewind half the cut and check that only restored trees reappear. Test a partial Cleave on a tower edge beside an untouched chunk and a full rewind. Look through the slit while a glow passes behind it. Check fine text, aiming marks, distant leaves and shallow banks while resolution changes. A faster frame that hides a threat or changes a playable silhouette is a failed test.

## Checking impacts and rewind

Compare the same camera and shoreline strikes in both orders. Record input-to-impact behavior, frame intervals, and time spent waiting for the next physics result separately. Kick a falling piece, remove its support, slice it and rewind while pieces are still moving. Look for a second impact on release, a fragment returning to its future position, a newly solid wall enclosing the player or a chip visible through a nearer wall. Check short holds and a stroke that crosses all three impacts. Keep the same playback speed and destruction radius in both runs.

## Painted art checks

Keep stage, equipment, distance and lighting fixed. With solid artwork both on and off, circle a living enemy and check its original drawing, windup, hit flash and break cue. Repeat with field sprites enabled. Circle a talking NPC and a walking companion. Check the original front, side, back and step frames with both settings. A single-pose character should remain visible. Start a conversation, change the event page and summon an ally. Check that the face, dialogue target and health bar still line up. Doors, chests and other scenery should retain their depth with solid artwork enabled.

Compare hits that remove 1%, 10% and 50% of maximum HP. The spray should grow with the wound while leaving the windup readable. Repeat on a boss with a larger health pool. Grit should limit the spray to HP actually lost. Automatic revival should skip it. A lethal strike or crossed Cleave should produce one death burst with fragments. Watch for a duplicate image on the kill frame and confirm one reward. Reverse a Cleave stroke and watch the main spray follow the new direction. Compare the first bounce of an enemy fragment with a piece of stone. Pause during the spray, rewind, then reset the sandbox. Check several simultaneous kills for frame time and readable enemy cues. Repeat in a headset to judge stereo depth.

For performance comparisons, replay the same hits and cuts before and after the change. Include a full 192-drop pool, one light hit and a crowd of recurring hits. Check the draw count, CPU frame time and ground queries. Time the actual fragmentation and physics separately from the spray. Compare indexed and expanded versions of the same model with a fixed random seed.

## Decide what a move is good for

Before adding or tuning a move, write one sentence in the player's voice. For example, “I spend 22 MP on Cleave because I can line up three enemies, but if the group spreads out I would rather save MP and use my sword.”

| Move | Reward to protect | Reason to choose something else |
| --- | --- | --- |
| Basic attack | Reliable pressure without spending MP | Reach, stamina and recovery expose the player |
| Guard, dodge or Break | Reading an attack creates an opening | Poor timing leaves less stamina or loses the opening |
| Lightning | Quick, inexpensive response to a distant threat | A crowd may justify a larger cast |
| Cleave | Precise lines reward aim and positioning | A miss wastes a paid drawing. Stone and defended targets can survive. |
| Explosion | A large payoff against clustered targets | Charging creates risk. Moving targets may escape. |
| Time Fracture | Spend earned actions to rescue a bad position or execute a planned sequence | Using one charge now gives up the chance to bank a longer window |
| Time Stop | Spend MP to reverse enemy movement, incoming shots, water and scenery damage | Upkeep competes with the next spell. HP loss and completed kills stand. |

If a move is fastest, safest, cheapest and strongest at once, first identify which advantage makes it fun. Keep that advantage and adjust one of the others. If a move is rarely chosen, watch whether the player noticed it, understood it and could aim it before increasing damage.

## Preserve the game's difficulty curve

Test solo destruction with an old settings file that disabled Chaos. Verify that the spell book starts on a spell and that wall damage works on arrival, after rest and after returning from co-op. Use the same stats and target for each comparison.

Keep the original encounters and difficulty table in charge of enemy power. A returning player should feel the advantage of leveling up. In solo Chaos, a strong enemy can destroy cover and force the player to react to wider attacks. Derive those effects from the attacking enemy's own stats.

Compare the same enemy at a fixed difficulty against a level 1 and a level 99 leader. Verify identical enemy stats, attack warnings and terrain damage, including after respawn and in hidden troop slots. Use the same target defense when comparing raw damage. Then change only the original difficulty column and verify its rates apply once. Check that the player's Explosion radius stays fixed during this second test. Check boss phase triggers, fixed damage and a heavy swing beside a scripted gate.

## Destruction under load

Choose between a narrow, aimed cut and a broad, expensive shock. A large blast should destroy supported targets out to its visible front as that front arrives. An aimed cut should preserve its line through a structure and leave sections that can be struck again. Keep the skill's cost, damage, reach and story consequences identical across detail levels.

1. Run the same cast at levels 1, 30 and 99 with Free Magic off. Swap ATK and MAT. Check a blade, a magic wave, a native area skill, a healing skill and an enemy cast. The attacker supplies the stats. A healing action should never inherit an offensive burst.
2. Compare a short wall and a loaded tower. Damage the supports, then repeat with a clean plane. Check that heavy pieces tip toward the break, dust appears at the support and landing, and a protected event remains usable.
3. Run three direct Explosion impacts in the isolated sandbox at ticks 0, 24 and 48 with level 99 and 100,000 ATK and MAT. Check the crater on the first simulation tick, the number of standing stones, valid poses, rewind through both later impacts and release into another cast. Include a shoreline and an overlapping small dig in separate runs.
4. Step across the 8 m and 25 m boundaries. Check visible chips at the moment of impact, large pieces that remain cuttable and a clear view of enemy cues. Keep trails readable on a moving enemy, then remove a stained wall and rewind. Verify that drops, marks and trails leave together.
5. Compare median and 95th-percentile CPU time under identical map, camera and hardware conditions. Include GPU render time and dropped headset frames in device tests. The [benchmark notes](developer-notes.md#destruction-library-and-performance) describe the limits of the automated measurements.

### Repeatable CPU stress check

For the [rendering and water comparison](developer-notes.md#shoreline-rendering-and-rewind), keep the impact frame, wave rate, shoreline and history length fixed. Check the first blast separately from sustained play. Count indirect debris draws during Time and confirm that they stop for unborn chips. Check a stationary view, turn the camera, lower the lake and rewind through the original waterline. Reflections may reuse a recent image, but the moving surface, lake level and collision must reflect the sampled time.

For the [Rust comparison](developer-notes.md#rust-destruction-and-rewind), record the actual execution mode. Check private SIMD, shared SIMD and JS against the same inputs. Compare the stones hit and dropped in order, cut hulls and mesh attributes, terrain contacts, wave state and chip poses. Rewind across a partial cut, cast again and verify that a queued worker response cannot undo the branch. An isolated CPU timing cannot establish displayed FPS.

For the [rewind comparison](developer-notes.md#rewind-and-shoreline-frame-times), compare against both the previous candidate and the installed game. Record typical and worst terrain queue calls separately from displayed frame intervals. Verify a second cast after a partial rewind, including a changing shoreline, a discarded worker reply and reuse of the same debris slot. Check for leftover geometry by comparing GPU visibility before the blast and after restoration.

For [overlapping explosions](developer-notes.md#explosion-frame-pacing), record the work of each cast and the first crater preview independently. Compare frame intervals over the entire burst, including water and delayed collapse. An earlier return from a cast is only useful if support loss and the crater are still visible on impact. Verify the original lake volume and terrain again after releasing rewind with work still queued.

For the [shoreline comparison](developer-notes.md#comparing-the-shoreline-runs), start rewinding at the same frame even if debris is still falling. Check the six slowest frames and the physics worker separately. Verify a partial rewind and a different follow-up cast, especially where two lakes connect. The earlier cut should stay, the discarded cut should disappear and newly connected ground should share the remaining water.

For the [terrain and slab comparison](developer-notes.md#terrain-queue-and-detached-slab-spikes), count queue calls over 16.67 ms and record unbuilt slabs at the last blast frame. Check for unfinished jobs again after rewind and release. Compare the slowest frames alongside average FPS. A faster run should preserve the crater, shoreline and cut geometry.

For the separate [999,999 ATK and MAT comparison](developer-notes.md#cpu-work-during-destruction-and-rewind), leave the camera facing the tower and check three overlapping Explosion impacts at the lake. Confirm the six terrain probes drop, all 10,686 stones disappear, and no rigid body has an invalid pose. Rewind 8.91 seconds, release and check that the lake, ground, standing stones and empty physics scene match their starting values. Repeat a partial rewind through a Cleave cut and hit the restored section again. A speedup that loses a support, changes a cut or makes a quest barrier passable fails the check.

### Preserve impact under load

Keep the first visible crater, collision surface, cut plane, offensive stats, MP and enemy result aligned with the cast. Spend less time on tiny debris and distant collision detail first. Keep large pieces available for a follow-up cut. Test at both low and high load. Dust can differ between runs, but the spell should remove the same supports in both runs.

In the sandbox, drop a large wall section onto a loose prop and repeat over an anchored prop. Check that one landing can damage the loose target once, that a bounce cannot charge another hit and that story interactions remain available. Test on a shoreline, freeze the wave, rewind, then cast in a different direction. Check for floating turf, dry gaps, stale water heights and fragments resting on the old floor. Repeat with workers and GPU compute unavailable.

### Check extreme-stat impacts

Use sandbox map 9990 at level 99 with ATK and MAT set to 100,000. Hit the same structures with Explosion three times, 24 simulation steps apart at 60 Hz. Compare the first hit and the two overlapping hits at a fixed viewpoint. Record the slowest step and the 95th percentile over 270 steps. Check both terrain and physics separately. Including a cold run catches the first crater stall.

Check that the hole appears with the blast and the player can walk down and back out before detail finishes. Keep a nearby plate in view and try to cut it. A distant piece may use a simpler collision shape. Check that no piece waits suspended in the air, the last wall falls, work queues drain and a time stop followed by rewind restores the scene. Repeat near a protected event and a shore before drawing conclusions about story maps.

### Check a partial rewind

On Map 104 or 207, freeze disturbed water, let the ice form and hold Time until the ice gives way. Release, inspect the frozen image, then resume. The wave should continue from the chosen moment. Repeat past the strike to remove the hollow and delayed ice. Check a falling tree, a live projectile and a moving enemy. Rewind past launch and confirm no explosion, damage or item refund. Check a defeated foe and a boss separately. Neither should re-enter combat or award loot.

Stand inside a destroyed prop or scripted gate, rewind, then step out. The object should return without starting its event or closing around the player. Repeat with a roaming enemy, a menu pause, headset removal and a transfer.

## Check jumps and environmental contact

Try the same approach walking, jumping once and jumping again near the apex. A crate should need one jump and a 4 m wall should reward timing. Break the support and check the fall, then walk through a doorway below intact overhead stone. Approach a sealed route from both sides. Check the return path, transfer triggers and save position.

Compare walking, wading, floating and crossing ice. Test a current against a solid wall and jump out of the flow. Keep control in a collapse by limiting repeated shoves, with a shorter distance in VR. Repeat with knockback disabled and during rewind. The cost of a missed jump is position and time, with no extra HP or MP charge.

## Check ground support

In the sandbox, chip one foot of a chess piece, then cut under the entire base. A shallow chip should spare the piece. Once the base goes, the piece should fall. Repeat beside a second piece and confirm it stays upright on intact ground. Surround a patch of grass with overlapping craters and leave a narrow connection. Break the connection, rewind the last hit, then rewind the whole sequence. Check for hovering grass, slabs that stay asleep, duplicate props and invisible collision. Repeat next to an exit and an active event. Their triggers must still work.

The 0.30-meter threshold gives shallow strikes room to chip the surface. Requiring every foot of a prop to lose support rewards aiming at the base. Compare the same spell and stats on each pass. MP and direct damage should be unchanged.

Compare the same missing supports under a wood roof and a heavy stone upper floor. The heavier load should give way first near the failure threshold. Use the same cut across both next. A clean cut should still follow the plane exactly. The player can aim at a loaded support to cause a larger collapse or cut a precise section to retain cover. Check that neither choice changes spell price, damage or permission to travel.

For performance comparisons, measure the first large hit on a fresh map as well as repeated impacts. Measure the slowest frames and count completed terrain edits. A fixed frame count covers more simulation time on a slower build. Use the fixed-step test for matching work, then compare the playable shoreline and rewind separately.

## Check water coverage

Measure the water in the lake and its connected craters together. Dig twice, move the wave window away, return and rewind. A larger hole in a closed lake should lower its surface without increasing the settled volume. A dry bank should stop producing splashes and buoyancy. Check that a second lake across an intact ridge is unchanged and that the original passage and event restrictions still apply.

In sandbox map 9990, open a 28 m radius crater on the lake edge. Stand near ground level and look across the boundary between moving and still water. Check once during a wave and once after it settles. Extend the basin with a second hit inland. The surface should reach the submerged part of the connected depression at the new waterline. An intact ridge keeps an isolated pit dry. Use a blade and frost to check that deliberate water displacement still works. Rewind through both blasts.

## Check sandy shores

On sandbox map 9990, aim at the sand at tile (13, 23). Compare a small blast, a wide blast and a blade cut along the shore with the same attacks inland. A sandy edge should give way before nearby rock, with the same MP spend and blast reach. Hit the flooded patch again and rewind across both impacts. Check a protected exit and verify the beach never provides a shortcut past a locked route.

## Check map damage

For terrain changes, walk from the center of the opening ring to every character choice. Break a tree, hit the paving, and check that the crater stays inside the playable area. On a looping map, strike across a seam, cross it and rewind. Check the floor height and the wall from both copies. A damaged floor should change footing while the original rules still decide where the player can go. Keep scripted rooms, hidden paths, backdrops and untiled transition scenes distinct from missing terrain.

Use Map 46 to check submerged masonry, Maps 104 and 207 for shallow lakebeds, and Map 320 for objects under visible events. On a stair, compare the landing heights before a blast and after rewind. Repeat a cut across a loop seam and rewind one strike at a time. A stronger hit should remove more ground where the player has room to climb out. Breaking scenery should never fire a trigger, grant loot, move a quest forward or disable the original interaction.

## Tune the smallest relevant rule

| Playtest observation | First experiment | Check for collateral effects |
| --- | --- | --- |
| Level one erases a room | Compare the radius and hit count with a single-target cast. Reduce the contributor that dominates. | A single hit still feels responsive. Developed builds keep their payoff. |
| A wall feels invincible | Show the hit location and accumulated wear. Verify that the full stroke reaches the wall. | Wider strokes still count once per tile. Quest triggers survive. |
| One spell wins every encounter | Compare total damage, control time and targets per MP over the whole cast. Try a price, upkeep or recovery change. | Another build has a useful answer. The spell remains worth equipping. |
| A boss never gets a turn | Check repeated control, forced movement and bonus generation before increasing boss HP. | A well-timed interrupt or saved charge still matters. |
| Players never spend Bonus Actions | Check the charge indicator, input and remaining time in combat. Ask what they were waiting for. | Both a one-charge escape and a planned sequence are useful. |
| Destruction makes fights unreadable | Shorten dust, move debris away from the eyes or reduce flashes first. | Enemy windups, hit confirmation and the next safe step stay visible in VR. |

Compare total effect over a real opening. A five-hit spell, a lingering burn and a falling wall can all contribute to a single cast. Record those contributions separately. Radius changes deserve special attention. On open ground a 20% radius increase covers about 44% more area.

For a blast, aim at the same street at starter and advanced stats. Look for cracks at low power and collapsing buildings at high power. Check that the dust reaches nearby walls first and distant props last. The crater should continue under demolished walls and bend around protected tiles. Check for flat paving over the hole, duplicate hits during a second cast and late damage after rewind. The 56-meter wave cap bounds the area the simulation has to process.

For an extreme load test, give the sandbox leader 100,000 ATK and MAT at level 99. Cast Explosion near the spire, then repeat twice nearby as the previous wave ends. Check when the crater appears and whether the last props break by the time the wave passes. Check that rewind restores the ground and buildings. Reduce loose debris before reducing the reach a player earned. Compare a smaller blast and a Cleave cut for detail.

For overlapping hits, measure the first dirt spray separately from the finished hole. In a stress test, trigger three Explosion impacts 24 simulation ticks apart at 60 Hz. Each should throw dirt on contact with dry, exposed ground even if the last crater is still forming. Check a wet tile and a protected exit for stray dirt. Rewind before the burn finishes and check that it stays gone. Keep normal MP and charge checks in the separate playtest.

Check the playable surface too. For a maximum shock, probe the center and exposed ground 12 and 18 meters away. All three heights should drop on the impact update, even with an older dig in the queue. Put probes on an exit, a stair and outside the rim too. They should stay level. Check that the visible surface agrees with the probes and that the detailed mesh adds no second hit. Record contact time separately from background work. A full crater can still arrive on a slow frame. Repeat over an existing crater, rewind while the cut is still forming, and verify that the original height and mesh return together. At extreme stats, slow time as a shock crosses a tree and a building. Check that Rail passes a nearby target before a distant one. Time the main hit separately from falling pieces, detailed ledges and scorch marks.

Compare the same blast with and without hardware acceleration. Keep the level, stats, charge, target and camera fixed. Check the slowest frames and the time spent on rubble separately. A faster average can hide a pause on the first impact. Check a kick, a pull, water, a second Cleave and a partial rewind before and after the cloud settles. The same structures should break and the same gates should stay protected.

### Time spell checks

Cut a tower, stop it mid-fall and hold briefly. Release, inspect the angle, then resume. The section should keep falling in its original direction. The slower initial speed gives the player time to choose that instant. Holding longer accelerates through older damage while the usual MP upkeep runs. Repeat with just enough MP to start, with Free Magic off. Losing upkeep must resume play.

After a large Explosion, rewind past several overlapping craters. Compare the longest update with the same camera, level and stats. Check that the floor matches its mesh, remaining chips disappear at their own breaks and a gate still needs its original quest. Repeat while a crater is still forming and after changing maps.

## Run a repeatable comparison

Test the [shared skill rules](game-mechanics.md#shared-skill-rules) on every new entry. Record resources before preparing, immediately after committing and after the final hit. A multi-hit skill should charge once unless its declared rules include upkeep or repeat casts. For an armed Break, compare a miss, a hit and a hit with a discounted borrowed weapon. For a state-selected skill, remove the required state while aiming and verify that nothing fires or charges.

Swap ATK and MAT while holding level and equipment fixed. At level 30, try 100 ATK with 10 MAT, then 10 ATK with 100 MAT. Repeat both Punch trials with 60 MP and a full bar at the normal cost rate. Damage and crater size should match for the same charge and stats. A downward Punch should reach farther in the first build, Explosion in the second. Compare each wave to its own book preview on open ground. Equal offensive stats can hide a reversed scaling rule.

Use the book's spell details to check the favored stat, recovery and maximum shock radius after changing gear. Verify the price in the book and quick slot against the resources actually spent. Switch away and back after casting Tornado. Its two-second recovery should still be running, and an unpaused second should count the same with either spell equipped. Check a native skill that changes with a state as well. A sealed second stage must prevent use from either menu or slot.

Choose a background before measuring early-game balance. Actor 1 only represents the opening. At level 1 the corrected opening actor has 450 HP, 90 MP and 16 in both offensive stats. Its full-charge Explosion radius is about 11.65 m, down from the 56 m cap. With starting equipment the Knight goes from 11.4 m at level 1 to 26.3 m at level 30. The Sorcerer goes from 14.9 m to 29.8 m. Keep the background and equipment fixed across the comparison.

Use **Mod tools → Settings → Player stats** to test a build at the current level. Set both ATK and MAT when comparing destruction because each contributes to impact. Revisit the same encounter after editing offense to check that enemy stats stay fixed. Max HP and MP edits preserve the current fraction, so record the actual points available before casting. Keep Free Magic off. Reset all stats and apply before checking earned progression again.

For a quick level comparison, enter the sandbox from the character you want to test. Turn off **Free Magic** to measure costs. Under **Sandbox → Player stats**, try levels 1, 30 and 99 with the same equipment. Clear any manual adjustments with **Reset all stats** before applying the level. Reset the field between trials to restore resources and buildings while keeping the test build. Check overworld destruction separately because sandbox buildings use their own physics.

Use the same encounter, difficulty, enemy defenses, equipment, starting position and resources before and after. Change one thing per comparison. Run each scenario at least three times when practical. Record the median and keep any unusual failure. For random bonuses, use deterministic test rolls for correctness and longer play sessions to judge frequency.

Use these **synthetic test builds** to isolate scaling. They are examples for tests, not claims about actual saved characters. Also try a real early and late loadout with its normal MP pool.

| Build | Level | ATK | MAT | What to look for |
| --- | ---: | ---: | ---: | --- |
| Starter | 1 | 10 | 10 | Cheap choices work. Heavy destruction takes commitment. |
| Blade specialist | 15 | 80 | 20 | Cleave and Shrine improve with physical investment. |
| Spell specialist | 15 | 20 | 80 | Magic improves with the same total investment reversed. |
| Developed hybrid | 30 | 100 | 100 | Larger attacks feel powerful. Boss cues and resource decisions survive. |

Keep Free Magic off for economy tests. Give the blade and spell specialists the same MP and cost rate for the controlled comparison. Then repeat with representative gear to see what the player actually experiences.

### Five short playtests

1. **The last 32 MP.** At a normal cost rate, offer a group of enemies and a second threat just beyond it. The player can afford one Explosion, one Cleave plus two Lightning casts, or six Lightning casts with 2 MP left. Try each route. Count surviving enemies, incoming hits and resources left for the second threat. This is a test budget, independent of starting MP.
2. **The wall and the enemy.** Put a fragile prop, a simple invisible blocker, masonry and an enemy in view. Compare a narrow cut with a wide one. Count strokes and paid drawings separately. Try a survivor, a lethal hit, Grit and revival. Check which rewards fired. A wide cut should reward lining up targets.

   Test the same facade at 10 ATK and 10 MAT at level 1, then at 100 of both at level 30. The starter needs four strokes. The stronger character can split four consecutive wall cells with one ray. Aim at a thick wall, a doorway and a second building across an alley. Power should reward lining up a cut through the first structure while the alley limits collateral damage. Draw a cross, cut a fallen half again and rewind. Check for floating lintels, duplicate debris, blocked transfers and changes to the quest page. Repeat beside water and across a looping seam.
3. **One charge or four.** Spend one charge to escape a telegraphed attack. Then bank four and combine movement and attacks. Test early release, a missed cut, insufficient MP and a transfer. Look for duplicate hits, free actions, frozen enemies after release or a charge earned by a bonus action.
4. **The quest gate.** Hit a dialogue event, a touch battle and a transfer. Compare switches, variables, self-switches and active pages before and immediately after damage. Interact or enter deliberately. The correct event should start once. Check an isolated corridor, a route already joined both ways, a replacement page, rewind, save and reload. Check adjacent demolition for an unintended route around the gate.
5. **The crowded room.** Combine a moving enemy, water, fire and a collapsing structure. Try a guard or dodge while debris falls. Repeat on desktop and in VR when available. Record the longest frame, any obscured attack and whether the player could tell what hit them. Check co-op and stage restrictions separately.

### How to judge a change

Treat duplicate rewards, an unreachable quest, missing payment, an invalid save position or a permanent freeze as correctness failures. Fix those before tuning. For fun, ask the player what they noticed, what they chose to save and what they would try differently next time. If the answer is always “repeat the same move,” compare the alternatives again.

A faster clear can be a good result if it came from better timing or a deliberate build. Track the tradeoff. A useful report explains why the stronger option still leaves room for another choice.

### The ten powers

Each power needs a moment when it is the wrong choice.

- **Serious Punch** costs 60 base MP. A 100 MP bar buys one punch with enough left for Cleave or Explosion. The player risks a weak hit if forced to release early. At the normal rate 59 MP must fail without spending anything. A full charge at 60 MP should hit as hard as one at 100 MP.
- **Return** costs 40 MP before you know whether you need it, and one minute passes quickly. If players keep it up at all times, shorten the minute before raising the price.
- **Infinity** deals little damage of its own. It is best against archers and casters and weak against a lone brute. Watch whether holding it through a whole boss fight is worth its upkeep.
- **Illusion** needs two foes to be worth its MP. Against one it buys a few seconds with a false image.
- **Arise** needs kills first. Compare time to clear a second group with and without it.
- **Mind** is cheap because aim and swing speed do the work. A slow swing hurts no one.

**Before the spell damage update.** Measured in the sandbox with the starting sandbox build: four Card Knights under Illusion lost two of their number in seven seconds. Three shadows took a fourth knight from full to 46% in about nine seconds. Six returned shots took two knights to 4% and 51%. Story balance and boss fights still need play.

### The eight wonders

- **Final Light** costs the most of the eight and turns slowly. Against one quick foe it wastes most of its ticks. It is best down a line of foes or through a building. At equal level and charge, swapping 120 ATK and 10 MAT for 10 ATK and 120 MAT should widen its trench and narrow a Cleave cut, unless both hit the radius cap.
- **Great Tide** moves foes away from you. That is wrong when you want them in reach, and right when you are surrounded. Watch whether carrying foes away trivializes doors and narrow halls.
- **Sea of Trees** buys time and pays off over four squeezes. It hides foes from you as well. Fire ends it, so it does not combine with fire spells.
- **Black Flame Dragon** needs you to hold still in attention, not in place. A tapped cast is a poor bargain.
- **Absolute Zero** is centered on you, so it asks you to stand among foes. Letting go early gives up more than half its damage.
- **Heaven's Sword** can miss entirely. A foe that steps two meters aside is safe.
- **Thousand Petals** is the cheap one. If players hold it through whole fights, raise its upkeep before touching its damage.
- **Weightless** rewards catching targets before release. A boss remains grounded but takes the full hit when caught early.

**Before the spell damage update.** Checked only with the sandbox build on foes with a large HP pool, where no blow took more than 2% of HP. Damage against story foes, and the value of each spell beside the older ones, still need play.

### The ten legends

- **Guardian Giant** and **No Mind** turn MP into safety. The toll per blow is what keeps guarding and dodging worthwhile. Raise the toll, not the upkeep, if players stop defending themselves.
- **Worldbreaker**, **Thunder Coin** and **March of Giants** are for places more than for foes. The march costs the most, starts behind you and is slow. Quick foes walk out of its way.
- **Rubber World** also throws foes out of your reach. It is best against archers.
- **Bomb Touch** rewards preparation. Six bombs cost 54 MP, more than an Explosion, and need time to place.
- **Dissection Room** risks everything on its end. Watch whether six stored cuts at once finish strong foes too easily, and whether trading places gets players past fights they should face.
- **Undying Black Fire** is slow. If players burn a foe and run in circles, shorten how long it clings.
- **Stone Shaping** is three tools for one price. The fist should win against one foe, thorns against a line, the cannon against buildings.

**Before the spell damage update.** The shares are first guesses. In the sandbox each cast took 1-3% from foes with a very large HP pool. Story foes, bosses and long fights still need play.

## Record the result

Copy this table into the change description. Use measured values or mark a check untested.

| Observation | Before | After |
| --- | --- | --- |
| Build, equipment, difficulty, map and input device | | |
| Time to defeat a target and hits taken | | |
| MP, stamina and Bonus Actions spent or earned | | |
| Targets hit, strokes to breach and route opened | | |
| Boss response, death effects and reward count | | |
| Trigger, quest flags, safe return and reload | | |
| Worst frame and missed or obscured cues | | |
| Which move the player chose next and why | | |

Finish with the intended choice, the one rule changed, the evidence for keeping or revising it and the remaining risks.

## Automated checks

Run the relevant group from the repository root. Add a regression for each new failure. Automated checks verify the rules. Playtesting tells you whether those rules produce interesting decisions.

```sh
node --test apps/client/tests/skill-library.test.mjs apps/client/tests/skill-menu-use.test.mjs apps/client/tests/weapon-skill-runtime.test.mjs apps/client/tests/timing-economy.test.mjs apps/client/tests/companion-effects.test.mjs
node --test apps/client/tests/cheat-magic.test.mjs apps/client/tests/power-magic.test.mjs apps/client/tests/wonder-magic.test.mjs apps/client/tests/legend-magic.test.mjs apps/client/tests/combat-hit-rolls.test.mjs apps/client/tests/ground-magic.test.mjs
node --test apps/client/tests/bonus-action-combat.test.mjs apps/client/tests/time-fracture.test.mjs
node --test apps/client/tests/breach.test.mjs apps/client/tests/breakables.test.mjs apps/client/tests/destruction.test.mjs
node --test apps/client/tests/enemy-death-lifecycle.test.mjs apps/client/tests/event-death-continuation.test.mjs apps/client/tests/sandbox.test.mjs
```
