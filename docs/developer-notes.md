> Historical engineering notes. Start with [AGENTS.md](../AGENTS.md) for current guidance.
> Earlier entries describe previous builds. For current MP costs, Time Fracture and Chaos, see [Game mechanics](game-mechanics.md).

# Developer notes: BLACK SOULS II VR

## Chaos Dungeon Depth milestones

The original layer transition calls common event 283 after incrementing variable 119. Its first check was a one-in-five roll from layer 10, with later thresholds and odds varying by Depth. The client now builds a short replacement command list at lookup time for active Chaos Dungeon runs (switch 675 on, 676 off). See `game/chaos-depth.js` and `tests/chaos-depth.test.mjs`. The original event data stays intact.

Use one step per ten completed layer numbers, limited by switch 860 at Depth 9 and by the existing ceiling of 19 for both Depth (117) and difficulty (60). Apply only positive differences. Catch-up uses normal variable commands for the extra steps, then event 284 for the final step, sound and translated message. The hub record (866) retains its highest value up to eight. Suspension, difficulty restoration, restart and the cycle reset remain with the original events. Saving or loading alone grants no steps.

## Moving blade traps

The installed 410-map inventory contained 27 pendulums on map 142, 32 on 214 and 16 traveling saws on 157. Previously, moving events with commands were excluded from scenery damage, and Cleave skipped the pendulum's nonblocking frames. Keep their original animated art. `bladeTrap` in `entities/event-scenery.js` recognizes the repeated contact routes by graphic, slot and command list. Only the pendulum switch 94 signal and the saw HP hit followed by common event 56 qualify. Keep scene actors, forced routes, changed command lists and replacement pages out of this exception.

Chaos tracks wear by event and page. Aim at the rounded live position, since the route's logical destination can be one tile ahead. Cleave holds the selected event until impact and checks its page again. Broken blades pause their autonomous route and cannot start a touch event. Rewind checks both positions before resuming. No event erasure, switch write, route unlock or extra save field is needed. See the pendulum and Clock Tower tests in `apps/client/tests/breach.test.mjs`.

## Scene playback and picture placement

On desktop the picture canvas is a 4:3 plane on the camera. Keep it outside the dialogue root. The desktop layout fits and aligns that root to the visible text, name and choice panels on each page. Including the picture in those bounds moved it vertically between pages. In VR the picture returns to the existing world anchor. Command 232 still moves the drawing within the canvas.

`ui/scene-skip.js` binds the button to one map interpreter execution. It closes ordinary messages through the UI, leaving event commands and child interpreters in order. A timed picture must still belong to that execution. Only shorten explicit waits before another presentation command and finish a waiting picture move at its destination. Leave forced movement, parallel clocks and input to their original owners. The Clock Tower viewer uses a separate autorun and is not a timed cutscene.

## Sick Clock Tower portrait

Map 160 paints the portrait above action event 9 at (14, 20). A player at (14, 22) has a better view than someone pressed against the wall, but the ordinary 1.7-tile reach stops short. With built-in rules enabled, the action cone accepts an aim through the clear square at (14, 21) onto the portrait face. It still starts the original page. Keep the floor message, adjacent event 13 and unlocked door 14 at their original reach.

Event 11 advances the clock in two 900-tick intervals. Event 10 displays the changing picture and handles cancel. The viewer does not unlock the door. Test a fresh room with the clock running and repeat after solving the puzzle. Do not set quest switches from the interaction code.

## Reviewing scenery across maps

### Quiet Windows capture checks

`apps/client/bench/sandbox.ps1` runs silently in the background by default, including `-Preview` and paired client runs. For timing comparisons with earlier visible runs, use `-Foreground` for both builds when it is safe for a game window to take focus and play sound. The normal game launcher is independent of this setting.

Use `apps/client/bench/quiet-probe.ps1 -ProbeDirectory $root` in place of starting a temporary Electrobun capture probe directly. The capture harness must supply its own `probe.exe`, app copy, unused port and isolated saves under a temporary `souls-eb-test-<guid>` directory. Have the probe close its own host and write results there before it exits. The helper does not bundle a probe or any game data.

It starts the probe below normal priority on a private Windows desktop with its own muted WebView2 profile. The sandbox also sets `mute=1` on the test page before the game loads. Check for `"muted": true` in the report to confirm the game mixer is silent. It never switches the user's desktop. The helper restores the caller's environment when it returns. If desktop creation fails, stop the capture. Do not retry on the interactive desktop. Occlusion throttling is disabled for these visual checks. Measure foreground performance separately.

### City streets and raised objects

The audit of all 410 maps counted 134,981 fixed upper tiles, 992 tile event pages and 12,758 character graphic pages. All fixed cells now have a recorded treatment. No rows remain in the generic blocking, passable, overlay, tile event fallback or object sheet categories. The inventory retains 1,203 character sheet pages, 2,919 moving pages and 2,605 animated pages under their original handling. Check the active page in play before deciding what can be struck. A classified cell may form part of a larger model, a surface detail or an intentional gap. This inventory does not establish that every possible view or story state has been seen.

#### Final scenery review

The previous inventory left 5,999 cells on 69 sheets across 121 maps. These counts refer to source cells. A fitted prop may span several cells, and a cell may instead belong to a roof, wall, deck or floor.

| Area | Cells reviewed | Placement and damage |
| --- | ---: | --- |
| Forests | 754 | Tree houses, cliff edges, crops and remains share their actual supports. Preserve 77 blank markers over existing terrain. Eighteen on otherwise open ground need visible stone models. |
| Academy and archive | 648 | The 28 interactive bookcases on map 181 combine a fixed top with a lower event. Only join the matching active page. Breaking a case grants no page change or reward. |
| Giant rooms | 542 | Fit the original portrait to the front wall in paired strips. The support owns both strips. Leave the recessed entrance open. |
| Heart Garden | 268 | Target the arch sides and crown separately from the path. Fallen trunks follow their diagonal footprint. The lily pads leave the bed and water in place. |
| Circus and fairground | 516 | Keep the stage lip, transparent floor masks, stairs and paving. Attach stalls, signs, boats, stools and rides to their own supports. |
| Castle and tower | 425 | Red roofs require the matching gatehouse and surrounding courses. Keep walkable gaps clear. The giant clock on map 159 uses ten wall owners, including the narrow rim over the service slot. The puzzle on map 160 is a separate event. |
| Caverns | 145 | Keep the ladder and its landing continuous. Five metal grates on map 239 and a plank on 294 have floor ranges independent of the water below. |
| Winter and harbour | 756 | Preserve transparent mask cells, reflections and walking surfaces. Four cliff crests on map 353 are already breakable masonry. Removing their tiles would drop the cliff by 22 tiles. |
| Playrooms, ward and shops | 938 | Keep chalk, blood, floor marks and window light on their surfaces. Use furnished beds, toys, kitchen equipment, lockers and decorated trees. The shop portrait uses the installed picture. |
| Courtyard and banquet rooms | 284 | Keep the path below the beams and washing line open. Give plants and table settings physical depth. Climbers and sconces belong to the wall. |
| Seabed and station | 254 | Fit the arch ribs above the walkway on 197. Preserve the eye mosaic on the floor. Separate wagons, counters and grouped cargo on 45. |
| Towns and mines | 469 | Reserve complete roof footprints before placing loose ends. Preserve floor tracks, leaves and marks on the lift floor. |

For a static prop the presence of a rendered mesh can establish a hit target even when the source marker has no opaque pixels. Never use that exception on an empty tile without a model. Check the graphics and actual hit response in the installed art pass. Opaque test textures alone missed all 18 transparent rock markers on map 305.

Keep actors, moving scenery and page-driven effects in their existing event paths. The mixed body sheet uses slot 0 for body poses, slot 1 for blood and slot 2 for messages. Keep floor numbers, sigils, the eye overlay and the fountain frame legible. The chess pieces have battle and movement pages. Preserve the victims and changing blades in the execution scenes, the changing presents on 323, the phonograph states, the wheelchair scene and speaking snowmen. The hotel silhouettes are actors. The audit labels these cases without rewriting event conditions.

#### Verification

All 2,896 client tests, lint and the production build passed. A separate mesh check on the 410 cached map layouts used placeholder textures. All 802,466 floor samples and 30,707,572 vertices were finite. The check verified 270 event links. On map 57 the four narrow posts of each fairground awning take low hits. Check all four directions of travel underneath the cloth. A passable square can support an overhead prop.

The Windows development checks used a muted copy of Electrobun with WebView2 and WebGPU. Across five capture runs on 39 maps, 934 direct prop strikes covered 898 distinct placements. Each target broke and the rewind stroke restored its original geometry indices or instance transform. A further 17 wall checks exercised tile removal and undo. The captures show the red castle gate, fairground carts, station wagons and other samples before and after the changes. These checks exercise the destruction and rewind systems directly. They do not measure foreground frame rate, headset play or full quest routes. The old and new Windows probes both logged a rejection with an empty method name and `remoteObjectId` 0. Its origin is unresolved. Check the captured images, map identity, break counts and restored buffers separately.

#### Inns, station, forest and dining rooms

This pass reviewed 1,938 previously unclassified cells across 57 maps. The counts include projected artwork, deliberate floor details and shared props. A single model can occupy several cells.

- The inn and clinic sheets (`ラドウィッジ下層 (4)` and `クリミア (4)`) account for 411 cells. The last margin of a sleeping mat can be passable. Anchor its model one row back. The top drawings of the hob, screen, lockers and fridge over empty space on maps 318 and 324 do not create extra floor.
- `do8` has 199 cells. Fifty are canopy edges on the floor. The bank uses 32 wall reliefs, and 16 vine cells use the ladder path. In the forest on map 161 the branch at (71,63) crosses from elevation −8 to 9. Its roots sit on row 64. Keep the opening below the branch clear.
- `雪国 (10)` has 136 rock cells, 33 stair and landing cells and 16 windows. Keep the painted ground beneath small stones on otherwise empty tiles. When a rock sits above a separate event, keep the two owners distinct.
- `かぼちゃの家Ｂ` and `オイスターＢ` have 391 cells. Frame 73 beneath the writing set belongs to the compound desk when its page is present. The 27 transparent sea lanes stay open. The two rails on map 116 flank a level carpet.
- `RoyalTileset-TileE` and `廃駅３` have 381 cells. Their 76 props occupy 271 cells, 39 cells project onto wall courses and 71 belong to the floor, including stair edges and window light. Keep the palace arch and carriage openings clear. The five pickup pages still use live supports.
- `食肉園 (8)` has 188 cells. The bed on map 83 uses nine floor cells and six art cells above them. Separate mattress, post and canopy hit regions belong to a single damage key. The pastry cabinet, sweets and blue bookcase have independent models. The end of the vanity on map 244 is built into the partition.
- `tileb_interior` has 183 cells across five maps. There are 45 props covering 124 cells, 51 direct wall fittings and eight projected cells. On map 148 the blocked edges of the kitchen counters and cupboards sit at the same −2 level as the adjoining kitchen floor.

The muted Electrobun comparisons used WebView2, WebGPU and isolated saves on 32 map loads. The first run struck 387 matched props. Rewind immediately returned the original render data on 386. At Pumpkin Base the player stood in the last object's footprint at (4,17), which deferred the restore. The installed client recheck on nine maps returned all 125 prop meshes and nine sampled wall sections. At Pumpkin Base the final object returned after moving to (5,19). The baseline and recheck both recorded a WebView message with an empty method name and call ID 2. It carried no stack trace, and no sampled rewind remained pending. Of the sampled upper tiles, only 13 blocked upper margins in the clinic changed to void and five blocked kitchen cells changed floor height. All 410 scanned layouts also built with placeholder textures. These checks cover selected views and destruction, leaving headset play, complete quests and foreground frame rates untested.

#### Garden, library, city and shoreline

This pass reviewed 1,579 cells on 51 maps. The shared matcher in `tile-drawing.js` reserves only a complete pattern. Its bottom rows define the footprint. Painted rows above it never decide the height of the base. Movement still uses the source flags for walkable drawings.

- `City_TileD` covers 246 placements. The six affected maps have 126 pitched roof cells, 48 walkable tips adjoining the gables, 50 curtain wall cells, four parapet corners and four timber assemblies across 18 cells. Two returns on map 130 keep the original height of their masonry.
- `オイスターＣ` covers 244 cells on 13 maps. There are 63 props across 103 cells, 136 relief and architectural cells, four transparent margins and one passable opening. On map 124, keep the original centre frame 100 on the lintel above 108. Moving that painting to the deeper wall exposed a strip of rock across the opening. The jambs and projecting trim stay in their own wall damage ranges.
- `地中海Tile_B` covers 224 cells on seven maps. There are 155 cells with physical owners, 45 fitted courses, two doorway frames, 20 rug tiles and two window highlights. Keep the passable door on map 354 open. The original rug and light drawings follow the floor.
- The library sheet `f35a7904…` has 157 cells in 119 independent props, 28 wall details and 37 transparent margins. Retain clipped sets of spines over the walking lane and leave the 46 stools already identified by the furniture system with that system.
- The web sheet `781c035d…` has 117 cells in 66 objects, seven transparent or single-pixel margins and 94 additional stain tiles. The four exceptional spill cells on map 276 follow the slab even where the original layer has a star or directional flag. Keep all original passage bits.
- `RoyalTileset-TileD` covers 210 cells in 139 props and five walkable deck tiles on the Croquet Grounds. Reeds and terrestrial grass skip recognized bridge decks. The water continues to simulate underneath.
- `PirateShipInv-Cove` has 115 props across 158 cells and 52 wall courses, including two original crystal frames around an open doorway on map 252. The only art over 25 walkable seabed cells is the scatter itself. Preserve their floor in the mesh when the drawing becomes an independent object. The same rule applies to three shale cells in the silk rooms.

The muted WebView2 runs used WebGPU and isolated saves. They struck and restored 698 matched props in 25 map loads including existing books and ship debris. The comparison found no change in floor height or void status at the sampled cells. Two doorway probes hit open tiles and a third was covered by an active linked event. A follow-up cleared and rewound both jambs and the lintel on map 124, with the transfer still open. The gallery and garden checks are visual and functional checks. They do not measure foreground FPS or verify headset play or a complete quest route.

#### Stained glass, indoor furnishings and winter towers

This pass reviewed 1,196 more cells on 42 maps.

- `Inside_B` has 99 new independent props from 117 cells. Count 155 more wall and cap tiles for the new profiles. The wine shelves can be six courses high and the dungeon organ wraps a stepped support. Project each visible section onto its own wall. Preserve buried cabinet backing inside solid blocks, the rope foot’s ladder flag and the void behind each basement grille. Adjacent boards still form connected fence sections.
- `フリッセル` has 221 pieces of glass and tracery in the restaurant, castle and restored throne room. Each light breaks with its support. Keep the 26 translucent white floor highlights on the floor. In the castle, the joined throne pages at the foot of the central glass protect their cells until the matching prop breaks. Never erase a page or open a quest route as part of a wall hit.
- `TileE_interior2` uses 68 conventional wall courses, 134 fitted courses and five independent frames assembled from 22 cells. Keep the east and west recesses clear. Inspect the library from the walkable terrace above the void.
- `リポン２` supplies 72 objects from 227 cells across four maps. Each pew, statue, organ or altar has one target across its footprint.
- `雪国 (1)` accounts for 226 roof and masonry cells. Six previously recognised tower pairs on maps 347 and 409 also needed their full height above the cliffs. Synthetic builds found 48 affected cells, with no change to neighbouring heights, blocking, pits or floors.

The isolated Electrobun WebGPU checks covered the 176 new freestanding targets across 28 sampled maps. All 176 broke and recovered their draw data after rewind. At 28 distinct wall sites, check that the affected geometry disappears and its original indices return. At two of those sites on map 170, a wall strike correctly stops at an intact throne. Breaking the throne releases six matched event tiles, allowing a second strike to remove the exposed wall. The previous guard kept blocking this second strike. Recheck the throne after a page change and after rewind. Headless mesh checks use placeholder artwork. None of these checks measure foreground performance, headset behaviour or full quest routes.

#### Winterbell, shoreline, underwater ruins and fairgrounds

This pass reviewed 1,310 additional cells across 17 maps. Of these, 1,275 form 452 objects. Five deck cells use the floor damage path, 19 window cells use the wall fixture path and two wheel tiles belong to an existing cart. The remaining nine cells are documented margins. No other sheet gained unreviewed cells.

- `地中海Tile_E` on 353 and 356 has 58 objects across 273 cells. Check the entire arch drawing and open lanes before claiming any tiles. Only the piers have solid feet. The moving bell frames come from the original sheet. Their mounts follow one damage owner per structure. The perched character remains on the terrace when the tower breaks. No event coordinates or pages change. Count the projecting quay feet when fitting the adjacent cloister wall so that the beach stays at its original elevation. In the isolated desktop scene, map 356 row 9 measures 3 tiles high at x25–31 and 0 at x32–34. Losing that junction raised the beach to 7.25. Fit the stair edges to the existing slopes and keep the jetty landings and crossings walkable.
- `嘆き` on 7, 26, 113 and 201 has 204 objects across 262 cells, including seven beached boats and fourteen mangroves. Four clipped tips at the south edge have no lower trunk on the map.
- `do3` on 117, 118, 122, 123 and 124 has 73 corals and four temples across 263 cells. Preserve the lanes beneath the lintels and the original battle and transfer events.
- `クイーン・ランド (5)` on 46, 57, 167 and 374 has 80 objects across 244 cells. Keep the bench interaction and the side lanes beneath hanging pennants. The cart takes two more wheel cells. Five transparent corner cells on frames 160 and 162 have no geometry.
- `古い羊の店２` on 32 and 304 has 33 objects across 233 cells. The shop fronts share a runtime atlas made from the installed tiles. Sample only the merchandise under the new roof. Match the 19 remaining window cells to existing walls.

For the next interior review, check the `Inside_B` wall pairs first. Inspect the bar runs beside the three-cell opening on maps 19 and 81 separately from the counter on 261. Confirm the original art before grouping the organ on 255 or assigning the water and roof fragments on 375. Preserve the adjacent door, bookcase and flame events.

#### Stations, court interiors and towers

This pass reviewed 1,488 additional upper tiles. Comparing the sheet, frame and treatment counts with the preceding inventory found no increase in unreviewed cells on other sheets.

- `廃駅` has 229 cells grouped into 24 breakable objects on maps 45, 163 and 164. Match the entire vehicle and its passage flags first. On map 45 the boarding lane under the left end of the carriage is open. Aim above 3.13 m to hit the canopy there. The passenger and steam events stay separate. Mount the two plates on the exposed face, four courses from the original drawing. The 48 rail, turntable and platform cells are floor details. The transparent train margin retains its native collision.
- `Outside_C` has 19 towers across 219 cells. A cropped shaft keeps only its surviving foot. The 47 golden roof cells on map 240 form 36 panels and 11 projecting crest tiles. Fit these before generic roofs. Fourteen other cells form seven breakable pieces including the two gargoyles and the snow-covered hay. Keep the two-cell Billingsgate entrance in the wall and leave its threshold open.
- `RoyalTileset-TileB` has 99 objects across 279 cells, 44 stair treads and six dark thresholds. Use the installed portrait images on the frames. `ウィンターベル (7)` gains 135 objects across 300 cells, a planter cap, two deck ends and a threshold.
- `TileE_exterior` has 59 objects across 252 cells and 12 mounted details. Preserve 29 transparent markers, a floor crack and a threshold glow. The clock tower crossing has two narrow supports outside the lane. Keep its high targets separate from the passage.

Muted Electrobun WebGPU checks with isolated saves hit 273 objects on 22 maps and restored all 273 instance transforms. Twelve wall checks hid and restored their geometry. The probe starts each scene directly and exercises the damage and restore paths. Test normal progression, timed play and headset controls separately.

#### Ward interiors, plants and white terraces

- `world/office.js` joins 134 cells into 68 furniture pieces on `クリミア (3)`. Keep the 27 rug cells flat. `world/ward-fittings.js` recognizes 81 stair cells and 97 deck cells including the one-board threshold. The reach mask could previously turn part of the stairs on map 313 into a wall. Only complete passable rows qualify. Doorway detection must leave the board under the animated door on map 328.
- On `クリミア (6)` fit the original images to their supporting wall columns. Map 318 uses six independently supported sections for the coffee awning. Map 316 has two window drawings that extend above the wall. Check the entire drawing before hiding any source tile. Keep 99 wall stencil cells and five street litter cells painted. Map 324 has two complete background drawings outside the room, 14 cells without a usable front or floor. They supply no freestanding prop.
- `world/botanics.js` gives 299 cells on `treesrestaffmar11_soruve` 209 breakable models. Ten transparent lift markers and three transparent planter margins keep native passage. Check the lever behind the palm on map 228.
- On `地中海Tile_C`, fit the event shade before the steps on map 353. The empty center at (58, 38) is fully transparent. Turning it into a rim would produce a model that cannot be struck. Keep both open portal thresholds and the eight sloped stair cells separate from the rails. The 194 standalone pieces use five model families. Inspect wall returns in the mesh as well as the inventory.

The 348 outstanding `City_TileC` cells were on maps 2–5, 130 and 132. In `world/townhouses.js`, fit the foundation that wraps across the sheet before fitting regular houses, then extend the eaves into cropped columns. The inn on map 132 stands over hedge tiles. The houses at the southeast corner of map 5 use blocked vertical courses on a water bed. Leave the water, stars and connectors underneath intact. Attach each roof segment and its trim to its wall's index range. A porch takes the two masonry cells behind it as supports. Its artwork covers ten cells but only the four under its roof accept overhead hits.

Frame 80 is transparent. It belongs to the inn stair when frame 88 follows it. The 20 remaining copies around the wagon yard, and the 12 blank dormer corners at frames 139 and 147, must not extrude into buildings. Keep the original passage data. On map 181 the 21 archive piles sit on individual shelves above the event row. On map 242 the 19 rooftop angels use the supporting height at the plinth. Their damage keys come from the original base coordinates, separate from event graphics and adjacent props.

### Town details and the Slaughterhouse machinery

The 357 outstanding `VXTileC` cells included 115 cells for 38 props, one bracket on a garden fence, 157 potential wall fittings, 12 wooden thresholds and 72 upper gable projections already absorbed by connected roofs. `world/parish.js` checks the drawing and distinguishes the blocked maze foundation from the rooftop supports. The individual terrace inlays sit at the local surface height. The bracket on map 41 belongs to the end post south of the opening. Door trim on the lintel shares its damage range. Existing animated doors and transfer pages keep their own lifetime.

On `InsideEhai2`, 95 of the 118 outstanding cells form 26 props. Six are floor stains, 16 are wall details and one is a fully transparent margin. The conveyor uses frame 35 for the standing height. The centre of its housing has no low hit target. The retort stops on the last blocked row before the interaction in front. Keep the supply counter underneath its contents and the original pickup effects on their event pages.

### Industrial rooms, cabinets and catwalks

`InsideBhai2a2` and `InsideDhai2` accounted for 712 of the previous 16,446 outstanding cells on maps 30, 95, 96, 102, 103, 105, 216, 323, 325 and 396. Of these, 419 form 76 props. Others include wall fittings, grilles, cabinet feet, ten rail sections and one missing grate. Papers, grime and steel treads stay on the floor. The audit counts potential wall fittings even where an adjoining wall hides the face.

`world/foundry.js` separates source art, supports and targets. Require the entire drawing and check each obstructed foot before merging it. The partial pump base leaves its lane clear. Cabinet feet fold onto the front of a matching wall only when both upper courses are present. The catwalk returns use the last intact walking surface for height. Keep the clipped grate out of the rendered deck and preserve the original map for passage and scripts.

The muted WebGPU Electrobun probe used a temporary profile and isolated saves. It struck and rewound all 76 prop instances across the industrial rooms and checked removal and restoration at 33 distinct wall, railing and duct sites. These are functional checks. They do not measure foreground frame rate, headset behaviour or complete quest routes.

### University, station, clock tower and dungeon exteriors

The 370 outstanding `TileD_exterior1` cells included 253 prop cells, 64 roof candidates, 23 balcony courses, two sign fittings, 12 patches of straw, five landing cells and 11 empty fence margins. Roof panels require solid support at mesh construction. Balcony courses and signs keep the installed artwork on exposed faces. Clipped or hidden fittings can stay inside a wall. Ground details remain with the underlying surface.

`world/quad.js` matches the complete gate, tunnel or scaffold before consuming its drawing. The middle lane and the two sides of Hanover's tunnel have no ground-level hit target. Each of its six cross sections can break separately. The two posts of the pointed arch stand on the last row. Its missing centre cells carry independent scenery. On map 24 the three actors and their interaction pages are independent of the timberwork. Keep the original on-wall offsets and platform lip when testing different story states.

The muted Electrobun WebGPU run covered maps 9, 24, 45, 142, 159, 164 and 251. All 86 sampled stands broke and recovered their original draw data through rewind. Nine wall and roof sections passed separate removal and undo checks. At the university, check that the side ornaments rest on the landing while the transfer stays open. On map 251 the stock supports differ by 2.5 tiles. Both sockets must follow their own support height. No headset or full story run was performed.

### Castle interiors, Ox Ward and the restaurant

The 379 remaining `tilec_interior` placements consisted of 177 prop cells, 157 wall fitting candidates, 36 rug cells, eight portrait cells and one finial. Mounted paintings, trophies, panels and pennants retain the installed artwork and belong to their exposed wall columns. The two-course Chaos Dungeon altarpiece on map 287 folds the two upper rows onto the backing. On map 148 the eight portraits at the scripted drop move onto bare masonry in columns 36 and 37. This changes only the mesh view. The original drop through row 11 and the landing at row 17 still use the authored events.

`world/regal.js` also matches 70 cells of `tileb_interior`. Frames 236 and 237 are the tops of opposite-facing chairs. Frame 243 belongs to a planter only with 251 below it. Do not turn the chair backs into saplings. A reversed pair at the Sea Turtle Restaurant stands on its upper cell. A two-cell chair painted entirely on wall courses at (6,19) and the isolated 243 above other art at (98,6) in Ox Ward remain in the review queue, along with the rest of that sheet.

For the Queen's Chamber and House for the Princess check the occupied front row before, during and after a break. The stand owns only the furniture. Character height uses the existing seat lookup and falls back to the floor while the stand is broken. Never replace a talking character, an item sparkle or a transfer page with a furnishing.

### White Castletown and the Dueling Grounds

The 410-map audit after the ice hall pass found 17,265 generic upper tiles on 112 sheets. Of these, 9,954 block movement, 3,752 are passable and 3,559 are overlays. The largest remaining groups are `tilec_interior` (379), `TileD_exterior1` (370), `InsideBhai2a2` (358), `VXTileC` (357) and `InsideDhai2` (354). Fixed tile and event page totals are unchanged.

All 384 placements of `ウィンターベル (9)` on maps 345, 351 and 352 have a treatment. The 69 props use 328 cells. The other 56 are 33 potential wall fittings, 16 stair tiles, six carpet tiles and one landing detail. A wall fitting only renders on an exposed course. On map 351 inspect the foot of the supporting wall at row 3 when testing the banner at rows 0 and 1.

`world/frost-hall.js` matches complete drawings and movement flags before claiming a footprint. The gate centres at (12, 5), (12, 13) and (12, 39) on map 352 have no low collision cylinder. Keep the original events and the lower masonry. The two canopies sit on four supports each above the timber walls. The penguin on map 345 is passable and its event stays on the source cell.

The built-in rules for map 352 require the 25 × 40 layout and tileset 124. The two cross flights and front flight meet at 0.9 tiles above the plaza. Use the A5 ice surface for the side steps to keep the painted diagonal and railing out of their texture. The rail geometry shares the terrain damage range. Check a dent on each of (6, 8), (18, 8) and (12, 11), then compare the original index ranges after rewind.

### Banquets, storerooms and galleries

Run `node apps/client/bench/scenery-audit.mjs PORT --by-map` against the isolated service. The 410-map inventory covers 134,981 fixed upper tiles, 992 tile event pages and 12,758 character graphic pages. The earlier interior pass reduced generic placements to 17,649 on 113 sheets.

The remaining 399 generic placements on `Inside_C` spanned 21 maps. The new rules cover 359 cells with free or supported props, 34 with wall fittings, four with the transparent boiler margin and two with masonry fragments on the ground. Retain the original wall relief, stains, books and event page rules. A fitting is a candidate until its supporting face renders. Interior frames can come from different slots. Check the sheet, flags and lower layers in `world/inside.js` before claiming cells.

Compare the counters in Stomach (42) with the displays in Storeroom (359). Tableware on a counter uses the support height. The same dish on a blocked floor has its own low stand. The stand and dish take damage together. On the four library layouts the gallery post has one foot below two wall courses. The terrace on 236 uses passable caps and directional sides. Check both the walking lane and the impact position at the edge. Wall tools, the boiler and cracked piers share wall damage. Verify the original wall indices after undo as well as the prop transforms after rewind.

On map 236 at (11, 12), the railing and a bare tree share world coordinates. Use the interior anchor for both the instance lookup and damage state. Reusing just the centre position merged the two models. Verify 23 terrace sections, leave the tree standing when striking the corner, then rewind. The synthetic fixture also checks two objects with the same base height.

### Mansion, maze and dungeon scenery

The earlier manor pass reduced generic upper-layer placements from 18,578 to 18,048 on 114 sheets. A zero generic count alone cannot verify a scene.

The two manor sheets previously had 394 generic `evilcastle_B` and 136 generic `evilcastle_E` placements. Check maps 19, 75–81, 227 and 276. Keep 32 shadow tiles, five soot tiles and nine ritual circle tiles on the surface. The six instances of frame 204 are fully transparent over existing masonry. The 92 wall fitting candidates need their original wall to render. Compare actual captures with the audit, including previously classified art. For example, 48 cells marked flat were parts of twelve silver coffins. Complete groups now match before the flat furniture fallback.

Match fixed scenery in `manor.js` after event structures. The iron cages use both sheets. Match the two blocked feet before consuming paired chain rows, and keep a neighbouring shadow when the chain is clipped. On map 77, the loose chain crosses a blocked A2 layer. Use its exposed front for support and keep the underlying layer. The separate event cage, cauldron and book remain under page control. The floor chain in Mystery Maze follows the original passable row beside the scripted events.

### Palace and snowfield scenery

The palace and snowfield scan covered 134,981 upper-layer tiles, 992 tile event pages and 12,758 character graphic pages across 410 maps. The generic tile count fell from 19,367 to 18,578 across 116 sheets. Event candidates need separate page checks. Leave character drawings, motion, interactions and effects with the event.

* On maps 165, 167 and 168 the 404 previously generic `クインランド` placements include 120 stair cells and 28 transparent side margins. Build each sloped handrail into the floor range of its tread. Match the vertical gallery rails separately. Keep the real gate event behind its painted surround.
* On maps 336, 337, 338, 342, 343, 344 and 350 the 385 previously generic `ウィンターベル (6)` placements include 210 walkable snow patches. Preserve directional bank collision and fit complete arches before treating rock fragments as individual formations. Frame 205 above 213 is the narrow cave mouth. Its side piers stand on row 8 in Windless Valley. The original transfer stays clear and the map edge behind it stays blocked. Water and walkable shoots retain the original surface underneath.
* For the quiet desktop check, record original part indices and instance transforms. Strike each selected model with 600 wear, wait three frames, rewind three seconds and compare the restored parts after five more frames. Also dent one outer tread on each of map 165's six flights and compare the floor ranges. These checks exercise restoration and ownership. They do not play the quest events or measure foreground frame times.

### Infirmary furniture and fittings

The earlier infirmary pass reduced generic upper-layer placements from 19,758 on 119 sheets to 19,367 on 118 sheets. All 391 previously generic placements on `FW_Horror_Tile-C` now match a model, a support or a surface treatment. Generic counts include intentional art and transparent margins. They do not measure visual correctness.

For the quiet Electrobun check, use disposable state on maps 67, 16, 229, 105, 63, 225, 22 and 323. Compare intact and restored part indices or instance transforms after striking the selected props with 600 wear. Check for duplicate keys, missing parts and pending restorations. This forced hit checks ownership and rewind independently of skill tuning.

Match complete chair, piano and cabinet drawings before the smaller patterns in the scenery catalogue. Keep the front feet on the floor and leave the original passage underneath any overhanging artwork alone. For wall-only shelves and hanging tools, add the relief to the south face of the same damage column. The short top course above the inset cabinet should be plain masonry. Preserve the original paintings and mirror art. Floor stains and scattered eyes are intentional surface details. The raised shears on map 225 use the ledge as support.

### City chapels, timber galleries and gatehouses

The 410-map scan had 496 remaining generic City_TileE placements on maps 2, 5, 8, 33, 36, 58, 130, 132, 153 and 221. Of these, 91 are transparent margins and five define collision around the animated fountain. Preserve those flags and the event pages. That pass left 19,758 generic placements on 119 sheets, including 756 transparent cells. The audit counts candidates. Only the live map knows which roofs have solid support.

`city-fronts.js` matches the complete nine-column cathedral across the sheet boundary. On 33 the event door at (36, 8) sits in front of the nave. Its side aisles have independent slopes. The cemetery gate farther south uses a changing event page. Keep its lane clear of the painted battlement rows. At the south edges of 2, 130, 132 and 221 the belfry faces north. Do not infer a second entrance from the cropped drawing. The hall on 5 keeps its original Gothic window wall below the new roof.

The three raised grates share the same centre courses. One omits the threshold. Track the six flanking cells as stone supports and the bars as a suspended metal target. Retain the underlying floor, original event tests and passage flags. Preserve the projecting awning's four brackets on the wall side. Compare the gate from the aisle at (68, 59) on 5, (20, 15) on 36 and (14, 7) on 153. Check the alley from (18, 37) on 5.

### Crimean Nursing Graveyard and Graveyard

The 410-map scan found 437 remaining generic tile uses of クリミア (5) on maps 310, 312–314, 316, 318, 319, 321, 322, 324, 327, 328 and 358. They now have specific treatments. Four fallen petal tiles stay on the ground. The global count fell from 20,691 to 20,254 generic references on 120 sheets, including 852 transparent cells. These counts describe tile placements. A rack can use six placements and have one damage target.

`clinic.js` matches complete drawings in the upper tile layer. Check the backing and the passage flags before treating a cropped edge as a fence. The rendering copy can omit a painted upper course while preserving the original wall, feet, event and passage data. Clip wire diagonals to the posts of each bay. Desks, bins and racks each own their contents. Wall trim and inset grilles use their wall column's damage state.

For shelves, compare the supply room on 321 with the standing racks. Two shallow tiers hang from the wall above the controls. A floor rack has three tiers. Use the same height for the top of the model and the hit range. On 318 the moss along the pool uses A2 kind 12. Keep this local bank at 0.18 tile high. A full wall there hides the statue and the waterline.

For camera checks on 312, view the bin from (52, 36) before returning to the records desk at (20, 44). Teleporting directly to (55, 36) puts the player on an unreachable wall top. `checkReach` then rebuilds the map to provide a route out, changing the room around the desk. Check mesh identity after a teleport before comparing damage ranges or captures. Keep the recovery path available to cutscenes.

### White Castletown and White Gate

The seven maps using ウィンターベル (1) share drawings across different routes. Match the full span and check the star and passage bits before removing any artwork. The lower route on 347 has an overhead bridge. The upper route on 409 uses the same drawing for paving and two rows of rail sections. On 410 the six coping tiles at (29–34, 30) are already part of a cliff. They need wall damage even though frame 60 can mark a walk elsewhere.

Keep each stall and its wares together. The fence behind a canopy can use a static tile or a separate event page. Leave the event versions to the event assembler. The clipped bars and transfer lights at the northern edge of the Dueling Grounds keep their original backing. The wall fixtures use the supporting column's mesh and damage state. In a mesh test, exercise the early wall fixture branches before relying on colours initialized later in the function.

Reviewing 471 general tile references on these seven maps brought the 410-map inventory from 21,162 to 20,691 general references on 121 sheets. The remaining count includes 852 transparent uses and repeated placements. The next groups include クリミア (5), City_TileE and Inside_C.

### Nightmare passages and cropped pods

The do5 sheet serves as both A5 terrain and upper art. Look for the upper slot starting at index five. The amber crystal uses fifteen painted cells and five feet. Leave the blocked corner of the cliff and the three transparent ceiling cells in place. Complete clipped pods only at the right or bottom map boundary. The eastern pod has a real foot. The southern fragments have no blocked foot and must not close the lane.

Only fit the raised rim to an exposed supporting wall. Leave the portal backing on map 194 to its event pages. Pit edges, thresholds and the ritual circle stay on the original surface. Match a complete passable three-by-three web before raising its strands. Register each section with the crossing damage path. In the first desktop test only the 18 cells on the looping map could take dents. After registration all 81 cells on the five maps took shallow damage and restored their original indices after undo.

Reviewing 437 general references on eleven maps left 21,162 general references on 277 maps and 122 sheets, including 852 transparent uses. The next large groups include ウィンターベル (1), クリミア (5) and City_TileE. These counts include repeated placements and intentional artwork.

### Outdoor camps, riverbanks and crossings

On Outside_B, match the entire three-by-three tent and its passage flags before claiming the nine cells. Five feet support one frame. The centre opening stays walkable and the lintel can take a high hit. Snow tents keep their roof bed. A shrub on a bank must not turn its foot into a parapet support. Run `bankPlant` after elevation resolution so a flat A5 bed gets a free-standing plant and an exposed cliff gets an attached fitting. The meadow already batches dry grass. Keep the small white marking at (28, 21) in the Witch’s House as an inlay.

Frames 16 and 17 cover 53 log deck cells. Keep the water below them independent of the boards. Frames 244 and 245 finish ten ladder ends. Check the preceding rungs before assigning a landing. Test the damage limit from a reachable approach, since a start in water can change the reachability mask. A live event can still prevent a dent.

The 410-map inventory covers 134,981 upper tile references, 992 tile event pages and 12,758 character graphic pages. Reviewing the 474 general Outside_B references across 27 maps left 21,599 general references across 283 maps and 123 sheets, including 855 transparent uses. These are placements to review, not a count of visible defects. The next large groups include ウィンターベル (1), クリミア (5) and do5.

### Slaughterhouse equipment and Upper Lutwidge Town

`millPieces` matches complete drawings by sheet, local frame and passage flags. Only the feet determine the base height. A walkable shadow can finish a drawing. The same striped panel is a low plate on the university floor and a tall stack on blocked cells. The nursing graveyard puts a washstand on InsideBhai2a2 directly above a second basin on InsideChai2. Only that complete four-cell combination uses the combined model. The six separate wall sinks stay with their walls.

For the Lutwidge bridges, check both the adjacent rail frame and passage before assigning a deck. The floor owns the recessed board seams and the rail owns the post and bearer. Keep the paving and channel lining outside the removable rail range. Check the lower wall faces across the channel at eye height. The terrain sheet depicts a dark channel, so this change adds no water volume. Wood decks use the existing shallow damage limit to keep the original route open.

This pass accounted for 498 previously generic InsideChai2 references, 480 on ラドウィッジ下層 (3) and seven basin tiles on InsideBhai2a2. The combined model also absorbs one previously mounted mirror. Door backings, papers, small chips, cracks, stains and 13 empty ceiling margins are intentional surface treatments. A wall candidate needs an exposed face to draw. At that point there were 22,073 generic tile references on 293 maps and 124 sheets, including 855 transparent references.

### Furniture and individual storage props

Run `interiorPieces` and `storagePieces` in the market pass before general picture stacking. A B–E tile with a `model:` hint can still become a wall when surrounded by matching tiles. Inspect the final mesh and its breakable owners, especially inside a solid cluster. In the Witch's House a row of Outside_B barrels used to become a wood wall with several barrel images on each face. Floor barrels now keep one damage key per tile. Beds, attached wall decorations and images without valid footing stay with their own handlers.

VXTileD uses the same kitchen drawing on several cabinet bases. Match both rows and keep the wall behind the counter. The chair uses its existing open model. Directional middle tiles on sofas retain their passage flags. The Mental Ward benches have a separate seat-height lookup for event sprites. Recheck the broken state each frame so rewind changes the visual height without relocating the event. Crash Chamber has a vertical shaft with deliberately wall-mounted furniture. Keep that art on its original courses.

The 410-map audit removed 533 generic VXTileD references, including 37 transparent passage tiles in the Sewer, and 12 Outside_B signs. Another 39 storage tiles with existing model hints now have explicit owners. The inventory has 23,058 generic tile references on 295 maps across 126 sheets, including 868 transparent references. Review InsideChai2, ラドウィッジ下層 (3) and Outside_B next. Continue checking grouped images even when they already have a model hint.

### Dungeon arches, salvage and fittings

`cryptPieces` handles VXTileE after the earlier matches in `marketView`. Check the drawing, passage bits and support together. A complete span owns its posts and upper courses. Only the blocked rows support it. The central pier in Deep Sea already belongs to the masonry pass, so both returns join that owner. At the pond, the crown projects forward to the gate between the piers. Its collision starts above the lane. Keep the gate event independent.

Walkable deck sections keep their passage flags. Two blocked timber arrangements on land are wrecks. The end rail beside the offset landing uses the adjoining deck height. Wall fittings follow the exposed face and share its damage range. A buried course can be a fixture candidate without emitting visible geometry. Inspect the original artwork before interpreting an audit count as a visible defect.

The 410-map audit moved 550 VXTileE references across 22 maps out of generic handling. The new totals include 139 wall fitting candidates, 16 deck candidates and two ladder candidates on this sheet. Across all sheets 23,603 generic references remain on 301 maps and 127 sheets, including 905 transparent references. Continue with VXTileD, Outside_B and InsideChai2. The geometry sweep uses proxy textures. The separate Electrobun strike and rewind check samples existing and new models together.

### Outdoor stalls, gardens and the pond lip

Run `commonPieces` after the more specific matches in `marketView`. Match VXTileB by sheet slot and local frame. Check the full drawing and its passage bits before consuming any cells. Frames 172–183 can sit on the warehouse wall in Billingsgate or extend the stall on open ground. Only the solid feet determine the depth. Keep the two middle columns open under the roof and leave the original event pages alone. On an exposed wall, plaques and reliefs share the wall's damage range. Buried courses need no freestanding copy.

The pond uses a vertical lip beside the lower basin and a waterfall between wall faces. If the elevation flood fill crosses either, both pools become one level and a wall appears above the upper water. The upper bank owns the lip. Preserve the drop even after damage. The three directional tiles on the small landing keep their original passage checks. Check the lower walkway from both sides and look for the character against the water.

The 410-map inventory moved 572 VXTileB placements out of generic handling across 31 maps. The changes include 31 deck candidates and 26 wall fittings. Four former garden candidates now use individual fern models. Use the installed game for appearance and interaction checks.

### Ship Graveyard, wharves and ship fittings

In `quays.js`, match the remainder of `mapc_01` after the complete hull and stall patterns. A cropped prow still needs all its surviving courses. Its upper spar may overlap a second map layer. Keep the footprint separate from the overhead drawing. Test the folded sail at both posts and above the centre lane. The camera can see the other side of a rail, so close the ends of each breakable section. Use the wall's own damage range for fittings on exposed wall courses. Check for a continuous support before projecting roof art onto the front.

On the wreck sea, blocked autotiles 3008–3055 on the second layer of オイスターＡ２ were becoming tall solid strips. The 291 standalone placements form 197 low fish banks. Another 30 share a mast drawing and keep its owner. Preserve open floor paint in other rooms. The underlying sea remains a backdrop and provides no new water source.

Inspect the dungeon above the normal camera height. On map 217 an extra layer of blocked tabletop under the mast once grew into a tower. Match the surviving counter corners, sides and base together. Preserve flagged interaction counters and marked regions. The mast owns the middle table and three adjoining tables have separate hits. On map 405 the lookout sits on a connected A4 cabin roof. Sample the wall planks for its top without duplicating the portholes.

The 410-map inventory moved 639 tile references out of general handling across ten maps. These include 186 boards, 140 potential wall fittings, 32 nearly empty margins and four walking surfaces on the existing dungeon stair. Fitting visibility depends on the exposed wall. The fish layer is counted separately. The remaining queue has 24,725 tile references across 311 maps and 129 sheets. Start the next review with VXTileB, VXTileE and VXTileD. Check the actual drawings before merging repeated references or converting decals. Counts describe uses of art, not a count of broken objects.

### HMS Erebus

The two ship interiors use different sheets and foundations. In `cabins.js` match whole drawings before claiming any cell. Map 14 uses blank, black and curved A5 bases under its furniture. Restore frame 1596 in the render grid. Map 15 retains its A2 planking. Keep the upper drawing of a rope locker and the lower edge of the chart off the blocking footprint. Ladder heads own the model, with two directional squares leading to the open landing. Preserve the source map for events and travel.

Sample hull materials from the corresponding bow sheet, including the narrow opaque strip of the dark hold. Blocked hull art over water joins adjacent solid walls. Exclude the transparent margins, including frames 10 and 17. Keep the A5 stern in the parent wall damage range. The four ladders and the gun, mess, cabin and hold fittings use the existing prop damage and rewind paths.

This review moved 916 references out of the general queue on maps 14 and 15. There are 130 tile references for 67 new props, 336 potential wall faces, 170 transparent masks and 280 deck, carpet and rim drawings. Wall classification still depends on exposure and solidity. The 410-map inventory retains 25,364 general tile references on 313 maps. A reference counts one use of a tile, not one broken object.

### Fuming Forest and Bandersnatch’s Dwelling

The forest uses `do2` for A5 ground and for upper drawings in different slots. Match the actual slot, bed and passage bits. A two-by-two drift needs all four pieces. Each step column needs both courses with matching directional flags. A bank on lava retains the original bed after a cut. Project the rim and rock facets into the parent wall's damage range. The roots over the cave use the lintel. Keep the transfer picture separate.

On 128, 118 plain green A5 cells, 38 upper shore drawings and two A5 end tiles form 158 shallow cells. Use the green frame for the whole water surface and keep floating leaves as overlays. Exclude opaque shore drawings and meadow grass from the pool. Preserve the dry shadow gradient on 127. Source frame 101 is a dark ravine floor. Its colour alone cannot identify water.

The 410-map audit moved all 705 remaining general `do2` references into specific treatments. Of these, 155 drawings form 117 props on 47, 126, 127, 128, 133, 182, 311 and 395. Another 79 are candidates for relief on exposed rock faces, two form a doorway and 38 are shoreline. The intentional surface art covers 291 trail borders, 98 ravine shadows, 29 floating leaf or ripple drawings and 13 root edges. Leave scripted books and animated enemy symbols with their event pages.

The general queue now holds 26,280 references across 315 maps and 135 sheets, including 1,095 transparent uses. Of the total, 15,036 are blocking or directional, 6,129 are passable and 5,115 are overlays. These counts track references to review, including repeats and intentional surfaces.

Water impact particles and pending steam use the same birth time as the strike. Rewind removes the erased batch even with the effects clock paused. The map 128 test invokes the water impact path directly at a radius of 3.55 m. Check the bed, visible spray and future steam separately. Before the fix, the bed reset while the steam remained visible.

### Winterbell courtyards and retaining walls

On 353, 356 and 360, match the white walls by their three painted courses and the passage flags under them. The two upper drawings can occupy walkable ground. Only the foot blocks travel. Keep the elevated bed at a terrace drop in the existing wall mesh. Its front uses the correct half of the source sheet and its coping belongs to that column. Replacing the bed with a freestanding prop removes support for the street above.

The arch on 353 and 360 is split across two jambs and a separate lintel. Frame 241 shares the lintel damage range above transfer frame 249. The doorway retains the original dark gradient. Keep the two stationary bells on 360 attached to their own wall supports. Animated and alternate event pages still use the source art.

Across 410 maps the general tile count fell from 27,449 to 26,985. The new props cover 153 references. Another 132 are candidates for wall fittings and 192 are upper courses over matching blocked feet. The district wall candidate count fell by 13 as columns changed treatment. These categories describe source drawings. Exposure and final solidity still determine which wall faces appear. The remaining 321 maps with general entries contain 15,223 blocking or directional, 6,647 passable and 5,115 overlay references, including 1,095 transparent uses.

### Mansion webs and garden ponds

`silk.js` reads source layers before the market view removes artwork. Match full frames and passage flags for floor webs, garden props and hanging sacks. Keep wall paintings on masonry. Attach the raised window trim, web strands and portal frames to their wall quads. Keep the light gradient in the underlying composite. An incomplete object stays on its original path.

The connected components seeded by lily art contain 1,363 pond cells on 232, 234 and 235. The A2 rim shares a layout with the Outside water autotile. The 52 unseeded pits on 235 and 256 retain the dry drawing. The blue A5 sheet uses individual frames. Sampling it as a 48-frame autotile reads an empty picture and leaves sky gaps at the bank. Pass the real frame to the water renderer, keep the original passage flags and exclude these pools from swim routes. Extend only the visual horizon at the map edge.

Across 410 maps the general tile count fell from 28,682 to 27,449. Of the 1,233 references that changed category, 511 match prop drawings and 461 are potential wall fixtures subject to exposure. The other 261 are reviewed margins, stains and light spill. The remaining 321 maps with general references contain 15,415 blocking or directional, 6,647 passable and 5,387 overlay references, including 1,095 transparent uses. These are review counts, not a count of broken objects. The event inventory remains at 992 tile events and 12,758 character pages.

### Crypts, vaults and mine debris

`vault.js` matches Dungeon_B, Dungeon_C and the ossuary sheet by name in any upper slot. Coffins require both halves and one shared damage owner. Arches require seven cells, including both blocked feet. Never consume the two centre openings. Keep the gold mound's blocking row at the rear, unlike the bronze heap. Split mounds at map edges or across differently blocked beds. Leave the transparent ossuary corners on the source grid. Furniture still handles individual remains on open ground. The vault pass can mount remaining bones on solid beds. Exposed fractures, vents and pilasters stay with their wall segments.

The scan of 410 maps moved 905 references out of general handling, from 29,587 to 28,682 across 324 maps, including 1,130 transparent uses. The remaining groups contain 16,120 blocking or directional, 7,156 passable and 5,406 overlay references. Keep reviewing the grouped sheets in `apps/client/bench/scenery-audit.mjs`. Repeated art, ground details, alternate event pages and hidden masks are counted separately from distinct broken objects.

The mesh sweep uses placeholder textures for finite floor, vertex, support and event checks. Before adding the Court and ground foliage, reducing subdivisions on ore and small rubble lowered the sum of position counts in that sweep from 42,447,750 to 28,903,710 with the same props in both runs. The default detail for standalone boulders stays unchanged. Measure frame rate separately in the client.

On map 307 the Dungeon_B pillar pair is passable at both ends. Use shallow inlays there and leave the blocked pair on 289 standing. Check the Court on 144 for both embedded and freestanding columns. On the ossuary sheet frame 15 is a transparent margin with three faint pixels. They fall below the damage mask threshold. Never create a visible prop from that margin.

### Ship Graveyard, Mushroom Village and Winterbell

`shipwreck.js` checks the three ship sheets, mast, deck and two continuous stern courses. Match each tile again before hiding its original projection. The static duplicate sail event can join the rig only on a matching drawing. A changed, moving or scripted page keeps its own lifetime. Damage checks on the rig use separate heights for the mast, crow’s nest and sails.

`village.js` matches 16 elevation patterns for 17 buildings including a shorter cottage by the cliff. Each blocked cell carries its own roof geometry. A walkable entrance stays clear of the generic doorway pass, which would otherwise hang a strip of floor texture over the door. Keep the support flag on Winterbell’s parasols even where the umbrella crosses a second elevation. The socket determines the mounting height. Check the table on map 353 and the single shade on 356.

The 410-map scan classified 1,352 upper-layer references across 13 maps in this pass. Of these, 563 were building candidates, 271 were deck or projected ship art and 518 were prop tiles. Four were previously classified as transparent sea overlays. The general groups went from 30,935 to 29,587 references across 329 maps, including 1,130 transparent references. These are counts of repeated tile uses, not individual defects. The source totals stayed at 134,981 tiles, 992 tile events and 12,758 character pages.

Keep VXTileB frames 210–212 independent from 229. Map 198 places a water pail immediately behind a tub, each with a separate pickup event. The contents of these containers are local mesh details and do not supply water to the terrain simulation. Check the same frames in groups on maps 285 and 295.

The geometry sweep used proxy textures over 802,466 cells, with 11,428 modeled props and 242 linked event tiles. Check appearance separately in Electrobun with the installed textures. The desktop checks use isolated starts, direct 600-power strikes on props and gameplay rewind. Compare instance matrices and index buffers after restoration. For the village also clear and undo individual wall cells, including the corners of each roof. This does not test player aim, event completion or headset controls.

On map 295 the fence is on layer 1. Grouping it with the contents of the pasture changed its height when the pails were removed. The 251 bare fence cells on grass and the central path now use the low rail builder with timber impact material. Each cell follows the adjacent run and owns closed ends. An upper decoration and the raised variants on map 129 keep their existing support. These layer 1 cells are outside the upper-layer counts above. Check both sides of the gate at (27,19) and keep the event separate.

### Cemetery and nightmare drawings

`memorials.js` checks the sheet, full drawing, ground and passage flags before consuming any art. A blocked pair of rows may be a single grave, a frame above a passable opening, or an upper drawing projected onto a separate wall. Keep the original grid. The render copy removes only matched overlays. The lower footprint supplies support and damage ownership. Ledge props take their height from the solid top. Puzzle text, stains, webs, directional masks and out-of-sheet cemetery references keep their original roles.

The matched library scan covered 410 maps and 134,981 upper-layer occurrences. Of 1,258 reviewed references, 815 formed 451 props across 11 maps, 190 were candidates for a raised eye or wall fixture, and 253 were reviewed markings or masks. The general groups went from 32,193 to 30,935 across 330 maps, including 1,228 transparent occurrences. These counts include repeated tiles and surfaces. The 992 tile-event and 12,758 character-page counts stayed unchanged.

Use maps 33 and 327 for the two layouts of the carved markers, 49 for elevated frames and individual pillars, 178 and 373 for split eyes, and 273 and 390 for large roots. The Chaos Dungeon cases include 238 for mixed water and floor supports, 239 for a wheel, 257 for a face column, 286 for chained doors and the console, and 290 for piles against a wall. The inventory marks candidates before the final wall exposure check. A sweep with substitute textures checks mesh construction and ownership, while the installed game supplies the artwork for visual checks.

Windows Electrobun checks used isolated sessions on WebGPU at 1264 × 761. A direct power-600 strike on each of 451 distinct targets hid its recorded geometry. Gameplay rewind restored every original index range or instance matrix. A separate strike at (24, 18) on map 33 broke only the red-scarf figure and left the other 224 markers intact. Fifteen wall cells passed scripted removal and index restoration checks. These tests bypass controller aim and do not cover a full quest or headset run.

### Castle, pond and ward drawings

Armored guards and IV equipment were reaching the tree classifier. Match the original sheet, contiguous tiles and passage flags before guessing a shape from pixels. The render grid consumes the drawing. The feet determine which cells damage can open. Keep the original wall behind a suit, the lane beneath an arcade and the passable end of a bed outside its footprint. Check clipped columns against the map edge or the matching wall. Leave patient and doorway events independent.

The 410-map audit counted 134,981 upper-layer tile occurrences. This pass assigned 671 to nine model types and identified 91 palace rail and 10 wall fixture candidates. Of these 772 occurrences, 119 already had a flat treatment and 84 had the older moss wall. The outstanding generic count fell from 32,762 to 32,193 across 330 maps, including 1,228 transparent occurrences. These are tile references, not unique props. The 992 tile-event and 12,758 character-page counts stayed unchanged. Keep the outstanding list open for review.

For regression checks, use the paired chamber guards on 137 and 398, the wall guards on 143, arcade on 148, stair gaps on 135 and 144, and both edges of the enclosure on 65. Wards on 310, 314, 318, 319, 321, 324 and 328 cover wall projections, floodwater, interrupted drawings and edge crops.

On 319 the cartons sit on wall-mounted trays. On 324 the bookcases and medicine cabinet stand on a single tile each. Destroying a case should expose the wall and any mounted supplies. The isolated Electrobun checks use WebGPU on RDNA 3 at 1264 × 761 with direct power-600 hits and the gameplay rewind path. Compare instance transforms or geometry indices before and after. Check wall fixtures separately with a quiet breach and undo. A map mesh sweep uses substitute textures and cannot establish visual quality.

### Forest walls and first breaches

The per-map scenery audit keeps A4 forest candidates separate from upper-layer object totals. The original VXTileA4 crown and bark drawings occupy 18,797 cells on maps 161, 162, 213, 220, 264, 285 and 309. The live views classified 18,696 as solid. Map 213 has 101 other cells that must retain their existing passage rules. Treat a matching index on a different sheet independently.

Use the banks and drop edges as fixed heights. Propagate the support level inward from those edges and blend only the interior. On Hanover the built-in floor hints already include the cornfield drop. The eastern corner follows the lower slope for four rows. Leave player-authored rules alone. A final bark course at the foot of a chute stands on the landing. The ladder remains a separate path.

The forest relief shares the wall's atlas, index range and damage owner. When a buried neighbour becomes visible, the temporary rubble plot draws its exposed edge. Always prepare the rubble shader at map entry. Previously only wrapping maps and bridges did this. On map 285 an ordinary first breach could leave a hole for several frames while WebGPU prepared the material.

The 410-map review found 17 two-tile scarecrows and one eight-tile stump. Their 42 references bring the upper-layer generic count from 32,804 to 32,762 of 134,981 across 330 maps. There are 19,168 blocking or directional, 7,573 passable and 6,021 overhead references left to review. These counts include 1,228 transparent references. The separate 992 tile event and 12,758 character graphic page classifications stayed the same. Counts describe review work and include intentional decoration.

On the installed Windows Electrobun build with WebGPU at 1264 × 761, Hanover's maximum forest top dropped from 22 to 12 tile units. Adjacent solid canopy pairs differing by over four units dropped from 918 to 44. The remaining pairs include real drops and still warrant inspection. The three towers at the vine landing went from 15 to 1. Map 285 showed the new ground in the first capture three frames after the breach. Direct power-10 wall clears on 306 sections and power-600 prop hits on all 18 new props restored the sampled indices or instance matrices after gameplay rewind. This isolates rendering and ownership from combat balance. The full mesh sweep uses proxy textures and cannot check final art or progression.

### Hanover groves, HMS Erebus and district walls

The grove matchers require a complete sheet drawing, the original overhead flags and independently supported feet. The two arch drawings have one open middle square. Test the raised span separately from the blocked feet. A hay wagon occupies two rows. The deck under some Erebus cargo uses the blank tile 1585, while the cabin bunks replace their floor entirely. On PirateShip-A5, supply tile 1596 only in the render grid after checking its passage flags. Event pages remain independent.

District materials apply to solid masses outside doors and existing roof panels. Sample plaster beneath the curved art instead of letting transparent pixels read as black. Only the corresponding front course carries the ornament. Keep the base material on every side, including faces hidden until the next cell falls. The audit reports candidate walls because it runs before mesh construction.

The 410-map scan moved 1,483 tile references out of generic handling. That includes 880 references in 30 prop styles and 603 wall candidates. Of 134,981 fixed references, 32,804 still use generic handling across 330 maps. These include 19,189 blocking or directional references, 7,573 passable and 6,042 overhead. The 992 tile events and 12,758 character graphic pages are counted separately. The new rules leave event classification unchanged.

The installed Windows Electrobun client rendered the test scenes with WebGPU. A direct power-600 strike on each of the 340 props across four maps broke every target. Rewinding restored all sampled index ranges or instance transforms. The deck and pickup stayed visible after the barrels disappeared. On map 360 the west windows are independent breakable props, while the east side uses solid wall ranges. Use the corresponding damage path on each side. The scan counts both as candidates.

The root heap occupies two lower squares of a six-square drawing. The eastern lane can overlap a chest or a pickup. Never expand the collision box to the width of the painted leaves. In a geometry-only comparison across all 13 maps using the affected sheets, originally passable cells retained their floor height, solidity and top height.

### Timber crossing, mist, carnivorous plants and sweets

Nine small plant variants use the existing instanced meadow. The scan found 232 potential beds. In the installed client, 225 matched the floor and visibility checks on maps 161, 44 and 220. A direct scorch, burial and restoration cycle returned all 1,006 sampled plant instances to their original heights. Seven candidate drawings did not generate beds in these sessions. Leave their original floor art intact where the mesh cannot supply a suitable surface.

For a room-by-room review use `node apps/client/bench/scenery-audit.mjs PORT --by-map`. The optional `mapIds` includes rooms with no drawings. Each row's `locations` records the count and first x and y for each map using that drawing in that role. Keep candidate and generic roles separate even if the frame is identical.

On map 403, match both rails, the projected near edge and all three passable deck cells before replacing the artwork. The end posts also require the far cap. Keep the original deck in the bridge damage path. Map 207 needs all four star overlays of a World_B cloud and at least one water cell. Only the water cells supply its footprint. The cloud is a passable target without rubble, a shadow or a collision release. Handle dispersal before the generic ledge case. The horizon keeps its original collision and wall damage ranges.

On maps 44 and 161, the outer tiles of a fan palm remain passable. A complete drawing has one trunk. On map 220, do8 frame 196 can be a flower on a bank or part of a wall. The latter uses the exposed wall course. On map 42 only a passable checkerboard from the correct A4 sheet can carry a loose bean on a wall autotile. Without that check consuming the overlay can leave a tall block behind. In Gullet, model the rungs on slopes. Preserve the flat landings and the water at their feet.

The inventory across 410 maps moved 1,942 fixed references out of the generic review queue, including transparent masks, leaves, wrappers and candidate garden, wall and ladder drawings. This leaves 20,269 blocking or directional, 7,597 passable and 6,421 overlay references across 330 maps. These are review counts, not confirmed defects. The placeholder texture sweep built 802,466 cells, 10,186 scenery props and 242 event links. Comparing 21 maps found no change to floor or solid heights or blocking on previously passable cells in that fixture. Its flat elevation setup cannot verify actual ladder slopes.

Windows Electrobun with WebGPU on RDNA 3 at 1264 × 761 used isolated saves and the installed art. All 49 individual direct strikes across 18 styles passed. In a separate run, striking every new target at power 600 per map hid all 335 across ten maps. Rewind restored the original mesh indices or instance matrices. Twelve wall cells passed removal and undo. Three bridge cells and three ladder cells passed deformation and undo. Start Gullet on a valid landing such as (5, 27). Starting inside the blocked wall at (12, 18) gave a different elevation solve and no damage ranges for those ladders. These direct tests do not measure manual aim or an actual quest route.

### Miniature town, fairgrounds and arcade piers

The 410-map geometry sweep used placeholder textures for 802,466 cells, 9,851 scenery props and 242 event links. The desktop check used isolated Windows Electrobun sessions with WebGPU on RDNA 3 at 1264 × 761. The 20 new paired views used installed art. Across the two builds in this pass, 86 individual direct strikes covered 27 styles and 17 distinct wall cells passed removal and undo. The final simultaneous test struck every new prop on each map at power 600. All 340 had distinct keys within their maps, hid immediately and recovered their original mesh indices or instance matrices after rewind. This tests geometry ownership, not aim, quest completion or headset play.

On map 202 the blocked drawings on a passable black board were producing tall chain walls. The miniature matcher requires the original sheet, ground and flags, including all four quadrants of a large keep. The render grid waits for the elevation solve before removing a false wall. Original passage rules stay on the source grid. Real walls retain their damage ranges. On map 309 six isolated three-course arcade piers used to spawn as trees. A matching full wall with a lintel stays with the masonry handler.

On maps 260 and 275 match the complete ride drawing before splitting its footprint into projected cells and blocked feet. Keep the clipped carousel on its ledge. Cart drawings mounted on a true wall become bracketed stock displays. On map 141 the paired frames 104 and 112 of VXTileE depict a pickaxe. Only the map edge may clip the handle. Keep the rocky support separate from its tool.

The comparison also exposed eight free-standing roof fragments along the two walkable approaches on map 309. They now form shallow, breakable slate inlays. Only the isolated pair on the arcade floor qualifies. Keep connected roof courses, adjacent shingles and pieces over walls separate.

The map scan moved 835 fixed references out of the general groups, including 71 candidates for wall fittings. Actual attachment requires a suitable exposed wall face. The remaining 36,229 general references include 20,663 blocking or directional, 8,365 passable and 7,201 overhead tiles. The counts include architectural surfaces and transparent cells. Comparing maps 61, 65, 140, 141, 202, 245, 260, 275 and 309 with placeholder textures showed unchanged floor height, solidity and solid top on previously passable cells.

### Garden rails, court piers and wall fittings

The Windows Electrobun checks used WebGPU on RDNA 3 at 1264 × 761 with isolated data. All 273 targets across ten maps had distinct damage keys within each map. Hitting each directly at power 600 hid the intact parts and rewind restored the original geometry indices or instance matrices. The 23 individual checks affected just one of the new targets at a time. All 21 wall sections tested restored their original indices. On map 208 the shelf at (17, 11) disappeared when the projected wall at (17, 12) broke, while the bottles at (17, 17) remained visible. These diagnostics bypass manual aim. They do not verify headset play or full quest routes.

The placeholder mesh sweep covered 802,466 cells, 9,511 props and 242 event links. The 22 paired desktop views use the installed textures. Among the remaining general tile references, 1,542 had transparent source frames in this edition. The subsequent miniature town review identified the paired drawings on map 141 as pickaxes.

Match the complete VXTileC rail in `walkways.js`. The front and back have different feet, and a return can be clipped at the edge. The gate threshold remains a walking surface. Preserve wall cells under edge strips. Defer removal of the artificial mass until the elevation solver has placed adjacent ground. The 238 sections include mailbox and planted variants. In `market.js`, the repeated shaft occupies three blocked rows, a short pillar has two overhead courses and a bookcase has two wall courses. Only a matching pair of ornaments joins the case. There are 23 piers and 12 cases. Comparing the 17 affected and neighbouring maps with placeholder textures showed unchanged floor height, solid top and solidity on previously passable cells.

Wall fittings are batched on the exposed face and use the wall section's damage ranges. The cellar uses both fixed tiles and 36 bottle or goblet events. Only the exact jump-in-place route qualifies for moving glassware. A stationary shelf on the projected face hides when its supporting cell breaks. A piece on a horizontal surface needs no shelf. Keep routes with displacement, scene commands and encounters on the original event path.

Across 410 maps, 134,981 upper tiles now include 21,281 blocking or directional references, 8,393 passable references and 7,390 overlays under general rules, down from 38,364 combined to 37,064. Of the other changes, 820 more references are wall fitting candidates. Exposure and support still determine whether a fitting is drawn. The inventory also checks 992 tile event pages and 12,758 character graphic pages. Counts include repeated artwork, terrain, decals and transparent frames. Review the remaining sheets by family before assigning more models.

### Winterbell coast

The installed Windows Electrobun build ran with WebGPU on RDNA 3 at 1264 × 761 and isolated saves. All 35 walkable samples matched the prior floor and solid top, including repeat visits. Thirty individual strikes across ten styles passed. In batch tests on maps 353, 355, 356 and 360 all 82 targets had distinct damage keys per map, hid after direct power-600 hits and restored the original geometry indices or instance matrices on rewind. All five moving rigs hid and returned. These checks bypass aim and do not cover VR or full quest routes. A forced camera on an inaccessible cell can start below a raised terrace in both builds.

Match the full C, D or E sheet drawing in `coastal-town.js` before removing any art. Only a mill may lose an outside column at a map edge. Keep the shore end of the jetty open and match both rails and the centre together over water. The original animation page sets the mill angle. Five moving rigs share their tower's damage state and use a swept area for hits. Two towers have no rig. Unpaired animation pages keep their original art.

Keep blocked clusters in the elevation solver until neighbouring street and foundation heights are known. Clearing them early raised one district by three tiles. Remove only the artificial mass under the new model. Preserve real walls even beneath overhead drawings and the centre of a raised doorway. Comparing the seven coastal maps with placeholder textures found no change to floor height, solid top or solidity on originally passable cells.

The 410-map geometry run with placeholder textures covered 802,466 cells and 242 linked event tiles. Assembled scenery increased from 9,154 to 9,236 pieces. Of 134,981 fixed references, 38,364 still use generic handling, down from 38,959. That includes 22,435 blocking or directional tiles, 8,403 passable tiles and 7,526 overlays. The 992 tile event pages kept their classifications. Five of 12,758 character graphic pages moved from generic movement to mill sails. The coastal sheets still have 1,620 generic references including facade strips, shutters and partial drawings. These counts include intentional art and repeated tiles.

### White Castletown and the Mountains of Madness

The geometry sweep used placeholder textures on 802,466 cells, with 242 linked event tiles and 9,154 assembled scenery pieces, up from 8,956. In isolated Windows Electrobun sessions at 1264 × 761 on WebGPU (RDNA 3), 154 single hits across 27 styles passed, including repeat visits. Seventeen wall sections restored their original indices after undo. In 11 map batches, all 231 targets had distinct keys per map, hid on a power-600 hit and returned with the original instance matrices or indices. This includes existing props that share the updated styles. One ice shelf waited for the player to step away. These checks applied damage directly. They do not cover aiming, VR or full quest routes.

The inventory covers 410 maps and 134,981 fixed tile references. This pass reduced generic references from 40,438 to 38,959, including 22,612 blocking or directional tiles, 8,442 passable tiles and 7,905 overlays. There were no classification changes across 992 tile event pages or 12,758 character graphic pages. A drawing can use several references. A wall candidate still needs a compatible, exposed face. The audit does not establish visual correctness.

Winterbell sheets 8 and 10 have no remaining generic fixed references. On sheet 8, keep the paired entrance pictures (77/85 and 78/86), tunnel paving (137) and shore pebble (87). On sheet 10, two edge tiles (89) carry the snow path. Preserve the original passage across submerged plants and rocks. The flower box and wall scars attach to their own wall section. The same scar on open ground becomes loose chips. Sheet 7 still needs review, including timber strips and partial drawings.

The two front posts carry the White Castletown awning. Its rear courses must leave the wall and upper path intact. Keep rail frames 201–203 separate from their support. On map 349 at (31, 36) the wall beneath the rail stays three tiles high. Treating it like a prop on a walkable riverbank reduced it to one tile.

Match a complete span before placing boards. Maps 347 and 409 show different routes through the same crossing. Only the lower route uses a suspended span. Restore it above the player's head without bypassing the occupied-footprint check for ground props. Keep the top right post of a complete hoist with the hoist. The ice and basalt walls use opaque patches of their own sheet, including on water, and keep the underlying terrain for destruction. The transfer marker stays on its original passable tile.

### Town roofs and the Garden of the Heart

The synthetic mesh sweep covered 802,466 cells and 242 linked event tiles. In isolated Windows Electrobun sessions at 1264 × 761 with WebGPU on RDNA 3, 81 single strikes across 20 styles passed, including repeat visits. Thirteen sampled wall sections recovered their indices after undo. Eight hedge supports brought down their ornaments, which returned with rewind. A separate test struck all 277 new props in seven map batches at power 600, with 202 targets in the largest batch. Each target had a unique key on its map. Every part hid and returned with the same instance matrix or triangle indices. These are direct damage checks. Desktop aim, headset play and complete quest routes still need playtesting.

Across 410 maps, generic fixed tile references dropped from 42,806 to 40,438 of 134,981. The remaining groups contain 24,011 blocking or directional tiles, 8,483 passable tiles and 7,944 overlays. Counts include repeated parts of a single drawing. Event classifications stayed unchanged across 992 tile pages and 12,758 character graphic pages.

In `townhouses.js`, fit complete houses first. A clipped house needs consecutive rows in adjacent blocked columns on the right sheet. Fold only matching upper strips into its roof. Keep the windows, sills and eaves in the wall damage batch. This identified 1,134 tenement references and 337 additional overhang candidates. Three timber walks span 57 star tiles over open lanes. Map 217 now uses one freestanding tackle rack for four frames, two previously handled as wall fixtures.

In `heart-garden.js`, require matching frames down to a blocked root, including when a drawing ends at a map boundary. Keep a raised hedge as the support and preserve the original path under the canopy. On maps 35, 36, 211 and 212 the 793 fixed frames became 273 props. The 45 small mushroom scatters on walkable ground remain decals. Check a broken support against the current mesh after a scene refresh. Reacquire the prop by its damage key before inspecting instance matrices.

A separate alpha check on 150 installed sheets found 1,544 fully transparent references still in the generic groups, including 246 with passage flags, 502 overlays and 796 passable stamps. Test all 32 × 32 pixels of an in-bounds frame before classifying it as blank. Asset editions may differ. Do not delete a collision mask or infer a visible object from its flags. Continue reviewing those positions with adjacent events, including the wagon and fountain in Lutwidge Town. The largest remaining blocking groups with visible artwork are the seventh Winterbell sheet and VXTileD.

### Wrecks, coastal cargo and reefs

The 410-map audit covered 134,981 fixed references. Generic handling fell from 44,208 to 42,806 (25,724 blocking or directional, 8,528 passable and 8,554 overlays). The net change includes 1,208 references assigned to grouped or individual props, 32 porthole candidates subject to wall exposure and 162 reviewed surface details. The latter include 70 coin scatters, 36 starfish, 30 seabed pebbles, 16 lift grates and 10 shell scatters. The 992 tile event pages and 12,758 character graphic pages kept their classifications. Counts measure source references, including repeated courses of a single drawing.

Match the complete mast, rail or hull bay before claiming a single frame in `market.js`. Frame 79 on `mapc_01` is transparent padding in the basket. Treating it as a mast produced a visible post with no damage pixels. Cropped lookouts need the surviving basket rows and a real foot. Keep walkable cells under the rigging open, including directional tiles. Lip rails attach to the higher wall beside the approach. Portholes share the wall batch and its damage history. In `reef-models.js`, use the original drawing’s first frame for colour and orientation. Keep dark hollows shallow and retain original collision and transfer rules.

The automated mesh sweep built 410 maps with synthetic textures, covering 802,466 cells and 242 linked event tiles. Isolated Windows Electrobun runs used the installed client at 1264 × 761 with WebGPU on RDNA 3. The sample covered 1,035 props across 25 maps, including adjacent cargo and pre-existing models. Each had drawable parts and a distinct key on its map. All 234 direct strikes across 31 styles broke one sampled target and rewound cleanly, counting repeat visits. Eight supporting wall sections lost their geometry and recovered their original indices on undo. Check aim angles, VR and quest conditions separately.

Keep the per-frame inventory local and use the original maps to distinguish printed floor art from props.

### Spore Forest, mines and nightmare walls

The scan covered 134,981 fixed references on 410 maps. Generic handling fell from 47,893 to 44,208 references (26,648 blocking or directional, 8,707 passable, 8,853 overlays). Of the 3,685 reclassified references, 2,652 form 701 props on 16 maps. These include 623 mushrooms made from 2,407 tiles, 45 wells, 17 crystal formations, 15 flasks and one stone. Another 624 references are candidates for wall fittings, subject to face exposure. The 409 remaining references are reviewed surfaces and fragments. They include 301 pieces of veined floor, 74 transparent passage tiles, two clear margins, four small floor stones, four upper margins of shelf fungi, 20 cap fragments clipped by a map boundary and four cap tiles over ledges with no stem. Leave the unrooted drawings in the source layer. The 992 tile event pages and 12,758 character graphic pages retain their previous classifications.

The installed client ran in isolated Windows Electrobun sessions at 1264 × 761 with WebGPU on RDNA 3. All 701 props had distinct keys on their maps and drawable parts. Direct damage probes covered each style once per sampled scene, including a second visit to map 74. All 299 strikes across 151 styles changed one target and rewound to zero broken targets. Eight wall probes checked removal, index changes and restoration. This tests damage ownership and rewind. It does not test every aim angle, event condition, headset or quest route. The automated mesh check covered 802,466 cells and 242 linked event tiles.

`spore-forest.js` groups source cells by sheet slot, drawing and origin. Missing corners belong to whichever plant was painted there. Only authored feet determine support. In `market.js`, share one damage key between stem and cap, retain walkable margins even over a blocked bed and keep the original grid for event scripts. `spore-models.js` builds the silhouettes and gills procedurally. Wall fittings use the wall’s geometry batch and removal history. Limit repeated mass artwork to the real row and keep the eye’s two halves aligned. The geometry sweep uses synthetic textures. Check colour, placement and seams in the desktop renderer as well.

### Ward furnishings, outdoor markers and snow banks

The 410-map scan of 134,981 fixed references moved 1,909 out of generic handling. These comprise 531 references to props, 304 potential wall fittings, 559 directional bank cells, 507 potential rampart cells and eight booth walls. Several cells can belong to one model. A bank needs an exposed crossing and a wall fitting needs a visible face. The remaining 47,893 generic references comprise 28,257 blocking or directional tiles, 9,252 passable tiles and 10,384 overlays. They include ordinary surfaces and repeated art. The separate inventory of 992 tile events and 12,758 graphic pages kept its prior classifications.

* Match the two rows of each iron maiden or armour stand in the same sheet. Keep the foot as the sole damage owner. On map 63 the four cabinets at (19–22, 20) replace the floor artwork. Extend paving between matching flagstones only under a continuous blocked row with matching upper halves and backing walls. Keep the original passage data. Props over a solid ledge leave the ledge in place. Poses for fallen dolls are deterministic so rebuilding the room restores their appearance.
* Reuse the edge damage record for each exposed Snowfield crossing. Stone, ice and snow share that record in both directions. Preserve the event, occupancy and height checks in RailDamage. Incomplete cabinets and directional art with unsuitable flags keep their existing treatment.
* At White Gate, only the complete three by three booth with an open front centre uses the timber frame. Attach the middle roof pitch to the lintel above the original entrance. Check the jamb and the wall behind the door separately. Keep the door art and event out of the lintel damage range. Full winter towers take precedence over individual brick cells.

The offline mesh check uses placeholder pixels. It checked 802,466 cells and 242 event links for geometry and ownership. It cannot check appearance or quest progression. For the visual comparison, use isolated Electrobun sessions with the original assets at the same position, angle and resolution. Include maps 37, 63, 85, 223, 236, 241, 336, 339 and 347. Compare the original foot, wall and crossing damage ranges with their state after breaking and rewinding.

### Fairgrounds, ship decks and steel walks

The 410-map audit moved 1,962 fixed references out of the generic categories. The 134,981 fixed references now include 30,023 blocking or directional, 9,252 passable and 10,527 overhead references awaiting review. Those 49,802 entries include normal architectural surfaces and repeated artwork. The scan also covered 992 tile events and 12,758 graphic pages. The 55 swaying balloon pages retain the original animation.

* The 773 matched fairground tiles form 155 objects on maps 46, 57, 165, 167, 168, 224 and 374. Match a complete drawing and validate its blocked footprint. Treat the two styles of overhead gate separately from the ground between the posts. Keep the sign beside the flower cart independent. Another 125 garden and 152 wall references need the appropriate lighting or exposed wall in the renderer.
* On maps 96 and 103 the scan found 287 steel walking surfaces and 267 rail and leg tiles belonging to 40 extended supports. Check the rails at (10, 18) and (33, 24) and dent the decks two rows north. The skirt requires a continuous matching pattern above untiled space. A region, a walkable tile or a lower drawing cancels the match.
* A further 358 references on mapc_01 gained specific treatments. Check the shortened mast from (48, 34) on map 11. Where the cropped lookout occupies a void without a panorama, use the original VXTileA1 water as scenery below empty cells. Keep it outside floor damage and simulated water. The wide sail on map 405 includes a solid lower row and a mast. Check the open variant independently. A repeated crate lid above another solid lid has its own damage target.

The geometry check used stand-in textures and 802,466 cells across 410 maps, including 242 event links. It checks finite geometry and ownership. Use isolated Electrobun captures with real assets to check the silhouettes. Review the remaining stern corners, chains and hull decorations, plus the other Queensland sheets with different names and layouts. Do not infer a shared frame layout from similar filenames.

### Courtyards and winter streets

The courtyard and winter pass classified 2,423 more fixed references on 410 maps. Of 134,981 fixed drawings, 30,777 blocking or directional, 9,640 passable and 11,347 overhead references still need review by sheet and location. The totals include ordinary scenery. The 992 tile events and 12,758 graphic pages kept their earlier roles. Of the newly reviewed references, 673 passable blood pools and 179 patches of nest litter stay flat. The remaining 1,571 comprise 670 railing candidates, 264 paving cells, 398 roof candidates, 181 rampart candidates and 58 planters. A candidate needs the appropriate position, support and exposure in the final mesh.

For regression checks, inspect the railing at (10, 14) on map 43 and the lower one at (42, 6) on map 157. Map 351 keeps its tall wall beneath the lattice. On 347 compare the roof ridge at (27, 51) and the staggered blocks at (15, 60). The mortar recedes inside each block so the two lower edges meet the upper one without gaps. Check the clipped house at the western boundary on 349. Ignore a snow drawing if a course is missing. Keep the window or vine in front of its wall and retain scripted openings.

Maps 142 and 214 share the three-wide stone crossing. At (12, 32) check the floor indices, wear and walking height before damage and after rewind. The two approaches and all intermediate rows must match before assigning a bridge surface. A separate pass checks all maps for finite geometry with placeholder textures. It cannot detect transparent texture samples, bad art direction or page changes during play. Use the original art in isolated Electrobun sessions for those checks.

The graveyard and Castletown pass moved another 967 fixed references out of generic handling across 410 maps. Of 134,981 fixed references, 31,998 blocking or directional, 10,786 passable and 11,403 overhead references still use flag-based classification. The 992 tile-event references and 12,758 graphic pages kept their classifications. The remaining 54,187 references include ordinary architecture, decals and parts of larger pictures. Count a wall fixture or grille as a candidate until an exposed face is confirmed.

On the Crimea sheet, check the post and scroll fence on map 312 and the folding chairs at (16, 15) on map 321. Match a complete drawing before removing an upper tile. The wall behind a marble column remains solid. Give the green bars on directional wall tops to the exposed wall, including its damage range. A wall-mounted screen shares that range while a freestanding screen has its own stand.

Check map 347 and 409 at (32, 47) and map 410 at (17, 33). The plank and each rail have separate owners. A lower layer of wall tiles must not create a flight of stairs. On map 349 approach the overhead bridge from the street at (21, 34). Keep the lower route open. Check both the active bridge event and its fixed landings when changing the board or wall rules.

The town review moved 1,339 more fixed references out of generic handling on the 410 maps. Of 134,981 fixed references, 32,727 blocking or directional, 10,911 passable and 11,516 overhead references remain grouped by flags. These include floor details, architecture and partial drawings that still need review. All 992 tile-event references and 12,758 graphic pages retained their previous classifications. A candidate in the inventory still needs compatible ground and exposure at runtime.

Match the complete City_TileB through E elevations in `townhouses.js` before the counter and hedge rules run. A clipped shop needs two paired rows of shingles and matching windows. Keep the actual counter flag. The smithy loses its western columns at the map boundary. The cooperage leaves its southwest corner open. Emit raised trim inside the owning wall range. Sample the chapel on map 132 at (18, 9), the truncated shop on map 5 at (87, 16) and the recessed corner at (69, 32).

On map 2 the animated flames at (30, 53) and (32, 53) belong on the front stones of the arch. Leave the independent event at (31, 54) in place. The nearby roof crossing the lane is a separate wooden structure. Its drawing includes a trailing bracket on the right. Require all 22 overhead tiles, a clear strip six tiles wide and solid abutments. In an isolated Electrobun check, removing the walls at (55, 56), (62, 56), (55, 57) and (62, 57) broke the passage only on the fourth cut. All 12 lane cells remained passable throughout. Rewind restored the walls and the passage. The ground-level flower balcony on map 132 has its own wall sections and cannot trigger this rule.

The suspension bridge, railing and rubble pass moved 1,639 fixed references out of generic handling across the 410-map inventory. Of 134,981 fixed references, 33,894 blocking or directional, 10,920 passable and 11,679 overhead references remain grouped by flags. These include ordinary surfaces. No event pages changed classification. The largest remaining blocking groups include City_TileD, クリミア (5) and City_TileB. Check individual drawings and neighbouring tiles before interpreting counts as defects.

On map 342 the repeated rope drawing runs along the path. Match complete seven-tile rows before scanning vertical stacks. Treat a bank as one trestle only with the full pattern of painted and blank cells. The two trestles and 140 cable sections have separate damage targets. Five walking lanes span 370 floor cells including the unpainted approach cells. Capture all eight floor quads of each plank tile. A deck impact uses the local floor mesh with a fixed rim and split fibres, including above A1 water. Leave traversal on the source grid. Test at (22, 25) with a radius of 3 metres and a footprint multiplier of 1. In the isolated desktop check 21 cells dented and all returned to their original state on rewind. The original passage stayed open and the terrain crater list stayed empty.

On maps 37 and 65 distinguish consecutive iron rail sections from a single two-tile post. Winterbell balcony corners target both edges without blocking the square. For VXTileE stone heaps, anchor on the front row only. Cropped pieces require a matching map edge or the pair of loose stones beside the Crypt ledge. Check map 63 near (24, 25) where two smaller piles abut the larger one. Drawing a floor under these stones must leave the original data and event permissions intact.

The geometry check built 802,466 cells on 410 maps with placeholder images and checked 242 event links. The image comparisons used original assets with isolated saves in Electrobun on Windows. The automated direct strikes test breakage and restoration independently of aiming and MP. They do not cover headset controls, quest sequences or every camera angle.

The garden and seabed review moved 7,409 of 134,981 fixed references out of the three generic categories on 410 maps. There are 34,719 blocking or directional references, 11,302 passable references and 12,111 overlays still grouped by flags. This includes ordinary surfaces. Of the newly classified references, 3,812 match scenery treatments or candidates, including 497 underwater references. The other 3,597 are reviewed ground details, lettering, transparent masks and empty slots. The inventory still covers 992 tile-event references and 12,758 graphic pages. Individual art and placement checks remain necessary even when a rule matches.

On the oyster tilesets, the A4 seabed can be walkable right up to a directional edge. A shell or coral on it can make a generic wall detector raise an entire block. Match a complete drawing on supported ground in `marketView`, preserving the A4 flags underneath. Use the first frame to select the model colour. Keep partial drawings, solid cliffs and animated tentacle pages separate. A two-cell table of plate coral has one damage owner. Check map 28 at (17, 22) and (18, 22), the row of open shells near (11, 18) and the blue fan on map 123 at (18, 8).

Use `gardenTile` to identify supported ground drawings and `sowBeds` to place roots at the sampled height. Reserve their instances before thinning ambient grass. Leave submerged, flagged and unsupported drawings in the original layer. Complete pillars require the matching crown and foot. Repeated courses built into masonry use wall relief instead. Keep deck grooves inside the cell perimeter. Ladder and deck geometry can have multiple floor quads without being stairs.

Isolated Electrobun checks on Windows with WebGPU at 1264 × 761 used scripted impacts and rewind. Checks included one prop at a time on maps 24, 28, 118, 122, 123, 126, 135, 227 and 297, the vine wall in Park of Fog, the ladder in the Sewer and terrain scars on maps 28, 31, 37 and 350. One short rewind in Carroll River left the crater. Two longer probes there restored both crater and scar counts. The automated map build uses placeholder pixels and cannot verify appearance, controller aim or quest progression.

Park of Fog wraps horizontally. Test (42, 6) against the local dents, since the continuous crater count stays at zero. A 1.9 m fire probe changed eight cells and rewind cleared all eight. Keep the old floor until the replacement mesh is attached. Prepare the rubble material with its actual vertex layout at map start. Use the meadow instance height to hide roots in the dug cells across all copies. A later scorch update must preserve that cut and rewind must reveal the correct plant height.

The wall and ladder pass identified 1,439 candidate wall drawings and 100 candidate ladder drawings. The generic groups now contain 36,096 blocking or directional, 16,863 passable and 12,582 overhead references. These counts are from 134,981 fixed tile references on 410 maps. They include ordinary surfaces. A candidate can be hidden, consumed by a larger structure or used somewhere that cannot support the fixture. The 992 tile-event references and 12,758 character graphic pages kept their existing treatments.

Use `world/wall-fixtures.js` for fittings on a complete, exposed south face. Read the art from the matching source course, then emit each fitting inside the supporting column's recorded range. Keep the backing, including directional collision. Do not repeat the artwork around corners or over door lintels. The pipe table uses the original port centres in pixels. Check the end caps after cutting a neighbour and check both the valve and the pipe after rewind. Window frames and ivy retain the original glass and leaf cutouts. For ladders in `world/stairs.js`, require a recognised drawing, the ladder flag and an eligible incline. The flag alone would convert ship decking and climbing ropes. Record the full set of quads in the floor span so a crater cannot leave the rungs behind.

Windows Electrobun checks used isolated sessions on WebGPU at 1264 × 761. Eleven wall sections across eight maps hid their entire recorded ranges on a scripted cut and restored their exact indices on rewind. The adjacent cells remained intact. On Sewer map 56 the same check covered the 21 floor quads at (39, 14) with a scripted dent. The original ladder flag and base walking height persisted. These checks exercise section ownership, not aim or a full quest run. The separate all-map build used synthetic image stand-ins to check finite positions and heights, with 242 links to scenery event pieces. It cannot confirm visual quality.

After the city and waterfront changes, the three generic fixed-tile categories contain 37,524 blocking or directional, 16,939 passable and 12,617 overhead references. The reduction across both passes was 3,737. This includes 1,583 reviewed walking-surface references on the Billingsgate sheet (1,256 fish, 124 bones, 67 shell clusters, ten rope details and 126 dock boards). They remain part of their ground or water surface. The rest are candidate model and architectural references. No artist assets were added.

Check the largest drawing first in `world/market.js`. The right edge of the blue canopy uses the same frames as individual cargo. On supported seafood displays check all three layers. Only remove the lower counter art from the rendering grid when the tray is present over a walkable base. A matching apron shares the display's damage. Leave marked tiles and occupied neighbouring cells intact. Some wall-mounted equipment, edge crops and upper sections of crates still need review. Keep tracking the generic treatments separately from reviewed floor details.

The city and bridge pass moved 1,974 of the 134,981 fixed tile references out of generic treatments across 410 maps. The audit recorded 437 stone sides and 313 painted lane details, 1,115 potential curtain wall cells, 59 additional town roof cells, 40 castle roof cells and ten halves of five statues. These counts describe source cells. Runtime geometry also depends on nearby surfaces, passage, exposure and active events. The remaining 37,643 blocking or directional, 18,522 passable and 12,678 overhead references include ordinary walls, ground and decoration. Review them by sheet and location. The separate inventory of 992 tile-event references retains its prior coverage.

- In `world/bridges.js`, resolve the walkable lane before suppressing paint. Fold a pier under its blocked side only when both columns match the full drawing down to the map edge. Retain marked rows and unrelated banks. The render view delegates passage to the original grid.
- In `world/mapmesh.js`, a low bridge side exposes walls beside blank scenery. Close those faces down to the base. Match the castle wall sheet before treating masonry over the moat as a wall. Preserve the water and the original route checks. Merlons use the upper 0.34 tile of the existing collision height.
- In `world/castle-roofs.js`, keep the paired red towers and the three-column gatehouse separate. In `world/market.js`, match both halves of each cloaked statue before claiming its footprint. Animated actors, incomplete pairs and door events keep their original handling.

For live damage checks, reacquire the current mesh after camera setup and confirm that Chaos references it. A room refresh can replace the mesh after the first frame. Compare the actual index range before damage, after clearing one section and after rewind. Check the neighbour separately. The 410-map placeholder build checked finite geometry and 242 event links. It cannot confirm how every texture, dialog or quest state looks in play.

The follow-up review of 410 maps assigned the remaining 72 generic tile-event references to models or reviewed roles. All 992 tile-event references now have a treatment in the audit. This includes alternate page candidates and intentional art. A movement script can register an encounter even with an empty command list. The audit identified 38 such tile pages, including a cake in Foodproduction Organs. Preserve the original actor. Other retained artwork includes tower column caps, castle wall insets, branch and snow overlays, switching reliefs, a battle statue and the through-page weapon in the tableau.

Of 134,981 fixed tile references, the three broad fallback groups fell by 692 to 39,295 blocking or directional, 18,695 passable and 12,827 overhead. These are references to individual cells, including normal floors and walls. They still need review by sheet, neighbourhood and exposure. Building all 410 maps with placeholder pixels checked finite geometry and 242 event links. This check cannot assess textures, dialogue flow or switch combinations.

- In `world/event-structures.js`, check the source layer of each part. The tent can overlap the winch, the floor lamp can overlap a sofa and the palisade gate uses two sheets. Only remove fixed tiles a model owns. In `world/market.js` distinguish the physical feet from raised or offset hit targets. An isolated missing shadow under a winch must leave the approach clear.
- In `world/field-models.js`, use procedural geometry and existing material finishes. Keep the original art on the joined tree sections. The paired trunk uses one radius at the seam. The two event pages continue to control the dialogue and tree choice. Do not turn the walkable deck apron or a passable cushion into a barrier.

The interior and water review counted 134,981 fixed tile references, 992 tile-event references and 12,758 character graphic pages on 410 maps. Of 407 previously generic tile-event references, 154 now match model rules (including alternative pages), 181 have a reviewed art or interaction role and 72 across 30 sheets still need work. The fixed layer still has 39,863 generic blocking or directional references, 18,705 passable references and 12,941 overlays. Many are ordinary map surfaces. Counts alone cannot establish that a room looks right. Run `apps/client/bench/scenery-audit.mjs` against the isolated local service and filter the report by source, treatment, sheet and frame. Check the example coordinates in the live client.

- `world/event-structures.js` matches complete drawings across active pages and underlying tiles. For a cage require both chain links, the base and shadow. For the family painting sample only the original nine tiles of the active version. Keep the portrait texture local to its grove. A cropped fort snowman qualifies only at the left edge of a non-looping map. The two adjacent thrones have independent owners.
- `entities/event-scenery.js` matches single event tiles by sheet, priority and behaviour. A moved actor or an animated page keeps the original presentation. `world/interior-models.js` builds the solid parts. The station clock has different hands on its two pages. Preserve dialogue, transfer panels, tableau art, puzzle letters, moving stains, interactive locks and the original curtain sequence.
- The two forest pool drawings have 60 water cells arranged in pairs below matching banks. Draw these directly on the ground while retaining the blocked tile flags. This is painted water and has no additional liquid volume. Four wall cots have separate targets from the cabinets below them. A bed above an empty tile must leave that tile empty.
- White Castletown’s wide and narrow spans use 12 and three overhead pages respectively. The narrow one includes two through pages. Restore the assembly above an occupied passage when every page has overhead priority and no physical block belongs to it. Keep the occupancy delay on gates and other blocking pieces. In the Electrobun test, rewinding from under the narrow span previously cleared the event damage while leaving the model broken.

Continue with the joined snow tent at map 347 (26, 81), ship fittings on 13, the notice board on 57, and the fallen trunk and speaking trees on 161. Review fixed sheet families independently of the event counts, especially city walls and the remaining hospital and winter fixtures. Avoid changing every frame of a sheet based on a single example.

The clockwork and fixtures review covered the 264 pages previously grouped as `object sheet` across 410 maps. Of those, 162 match model or tabletop rules and 102 retain original art. This includes alternate pages of a single event. Original art covers actors, moving entrances, paired mirrors, lift platforms, canopy and bell overlays, the ship backdrop, portraits, floating skulls and floor or item cues. See `originalEventRole` and `originalFrameRole` in `entities/event-scenery.js`. Only the exact reviewed frames of mixed sheets qualify. A new unmatched page should still appear in the audit. Actual rendering also depends on the current page, scene ownership and solid art setting.

Before the interior review, the tile inventory included 407 generic tile-event references, 39,934 blocking or directional tiles, 18,710 passable tiles and 12,941 overlays. The bath and pail pass matched nine two-tile baths and 23 pail tiles. Three pails remained on wall or unsupported cells. The map-wide mesh check uses placeholder pixels. Use live captures for texture, frame and placement checks.

The Clock Tower routes turn in place using facing changes and waits. `world/clockwork.js` uses the live direction for the phase, so turning never rebuilds the geometry. Its fixed bearing shares the wheel material and visibility group. Reject translating routes, scripts and active hazards. For the Backyard scene, the two rows of the original drawing belong to separate events that jump and fade during a battle sequence. Keep both events and align the roof above the lower drawing only while the pair matches. The graphics and their original event coordinates remain separate.

### Earlier joined scenery pass

The joined scenery pass reduced the generic tile-event inventory from 919 to 407 references across 410 maps. Of the 512 reviewed references, 151 matched complete structures on the default pages and 126 matched potential alternate arrangements, including conditional grilles. The other 235 keep their existing behavior. They include 84 battle props, 36 moving dishes, 62 interactive shelf pages, 35 cathedral window pieces and 18 reflections. The audit compares the default and last pages, so it cannot prove that all switch combinations occur in play. The remaining generic character graphic count is 264. The map layer has 39,957 generic blocking or directional, 18,710 passable and 12,941 overhead references. These include architectural surfaces, cropped artwork and pieces still awaiting inspection.

Use `world/event-structures.js` for a drawing assembled from stationary tile events. Match the full pattern, priorities and local sheet slots before claiming any cells. Include a fixed upper rail or arch corner only when it matches the expected tile. Leave the stall underneath, the opening of a gate and any unrelated event alone. A missing or scripted piece keeps its own drawing. For an intact match, `market.js` assigns a distinct instance key even if another model shares the same centre. Damage uses a separate key including the page indices. The model takes one stroke. Its break releases only the matching inert pages. Check page changes that reuse the same tile ID, including a late hit while the old scene is still visible.

In White Castletown the 98 snow-covered headstones and crosses across maps 347, 349, 409 and 410 once contributed to inferred building walls. Each stands on its own tile now. The alternate maps block the normal street while opening roof routes. Zero-height mound hints keep that ground at street level without editing passage flags. Check a cut across one marker in a row, an exposed iron rail, and a stroke obstructed by the building in front. Test both sides of the gate, the active statue and its replacement, and the six pairs of mirror pages. Rewind should restore the original collision, event visibility and instance shadows.

The event pass compared 410 maps and 12,758 character graphic pages with the town and castle build. With the same classification rules, 116 generic pages and eight previously grounded pages gained specific geometry. That covers 59 chest pages, ten worktop sections and 55 other prop pages. The audit then split out battle actors, animated traps, vases, floor poses, directional actors and potential doors. This reporting change reduced the remaining generic object-sheet count from 755 to 264 across 36 sheets. It does not represent another 491 model conversions. This earlier scan left 919 generic tile-event references for the joined scenery pass. Gear mechanisms, wall attachments, overhead mushroom pictures and switches still need inspection. Door candidates include names containing “gate” and require a live placement check.

Use the sheet, slot, row and pattern in `entities/event-scenery.js`. Check adjacent frames before adding a match. The Slaughterhouse worktop spans different slots on one sheet. A lower row on the same sheet contains floor art. Freestanding caps use the event cell for damage and collision, even when the cap spreads over a path. The three-dimensional shapes in `world/event-models.js` use the existing indexed prop builder. Check both the model base and the support selected in `CharacterSprite.place`. Opening chests use the direction for the lid pose and a separate yaw for facing. The original drawing stays upright when an iron maiden or guillotine switches to its nonblocking animation page. Preserve the vase's broken floor drawing and the mimic's original combat art.

Run `node apps/client/bench/scenery-audit.mjs PORT` with the local launcher's service port. Redirect stdout to an untracked JSON file. The scanner reads the manifest, tilesets and maps without loading a save. Each row gives a source, sheet, local frame, treatment, map count, occurrence count and one [map, x, y] example. Compare like sources across runs. The tile scan covers the B–E picture layer. The page scan includes inactive alternatives, so a chest can appear multiple times. Base terrain, pictures created by scripts and the final live page selection need separate checks.

The 410-map inventory included 134,981 picture tiles on 157 sheets, 992 tile graphic pages and 12,758 character graphic pages. The generic blocking category fell from 66,890 to 63,853 cells. It includes partial passage flags and wall decorations. A new foliage or grille match is a candidate until placement and exposed wall faces are known. These counts cannot establish that a rendering defect exists or that every model looks right.

| Family | Placement and damage check |
| --- | --- |
| Nameless Forest strips | Plant from the tree sheet on blocked ground. Leave the path through the stand open. |
| TileD_exterior1 fences and monuments | Keep the optional star cap with its picket. Each marker or post owns its own foot. |
| InsideBhai2a2 grilles | Keep the six bars and two crosspieces in the wall section's damage range. Skip door openings. |
| Winterbell shades | Match mirrored strips and repeated middle rows. Include an inert overhead event only when it completes the drawing. Leave unmatched and scripted pieces live. Keep shade targets out of the floor clearing index. |
| Blue furniture | Rotate chair seats and backs as a unit. Claim passable foot artwork with the drawing and restrict damage ownership to the blocked rows. Check the shorter beds against the south wall on map 377. |
| Chests, wagons and parasols | Keep lid progress separate from facing. Leave moving, scripted or animated variants on their own pages. Never assign scenery damage to the loot page. |
| City_TileB through E | Scan from the bottom up. D205 includes the shorter D189 tower. Require two adjacent columns with at least three solid rows each. A walkable opening ends a run. Each section owns its roof. Keep the shopfront facing the street and use local masonry on the sides. |
| City lamps | Check both the single and triple lights. Cut the post without opening a hole in the wall behind it. |
| ウィンターベル (8) and (6) | The dark fill behind the border is intentional. Back the transparent edge with rock on vertical walls so ground cannot show through. Leave the bright entrance picture intact. |
| do5 and Inside_C | The skull pattern and the Chaos Dungeon bears form walls. Give exposed faces depth, with the edges flush against adjacent cells. Match both upper rows before claiming a pod. Intact and cracked drawings share some frames. |

After the town and cave pass the inventory has 46,288 generic blocking or directional cells. The change in category includes 10,504 cave background cells, 4,474 potential relief cells and 2,157 potential town roof cells. These are source references, not a count of repaired objects. The isolated mesh check covered 802,466 cells on 410 maps with stub textures and no live event selection. It checked finite floor heights, vertex positions and prop bases. Aggregate vertices rose from 33,179,260 to 34,194,864 across the inventory. This does not measure frame time.

Windows Electrobun with WebGPU at 1264 × 761 on RDNA 3 was used for matched views. The direct blade and restore checks covered seven lamp cuts and five pod or slab cuts. Removing and restoring a wall at (25,54), (24,27), (30,12), (3,1), (9,2) and (22,36) on maps 2, 5, 132, 218, 273 and 340 respectively changed and then restored the original index ranges. Test in a separate profile. This checks restoration at the mesh layer, leaving player input, full quest progression and headset checks separate.

### Mixed city roofs and winter streets

The 410-map rescan after the winter scenery pass reduced the generic blocking or directional category from 45,814 to 40,101 references. The town roof candidate count went from 2,157 to 5,588. The scan also found 824 possible turret cells, 192 associated tips and 74 possible snow rim cells. These are picture matches. The renderer checks the actual solid type, elevations and openings separately. Mixed roofs, shortened facades and wall ornaments still need visual review, particularly where a street ends against an arch.

* Brothel Street combines two sheets in a single facade. Look for consecutive shingle rows on neighboring solid columns. Give complete drawings priority. Replace repeated upper street doors with the same sheet's window panels. Keep the original lower entrance.
* Castle roofs match pairs of columns across ordinary masonry and autotile walls before the generic roof pass. The original star rows above the street remain passable. Each cell owns its closed roof section. Skip interrupted crowns and hand-set elevations.
* On the winter cart sheet, 87 and 100 are optional shafts. Include a matching supported extension in its cart's damage footprint. The 109, 117 and 125 stack forms one wooden rack. Check the carts at (3,77) and (3,80) on map 347.
* Both C-sheet passage markers in the reused A5 sheet have zero visible pixels. Keep the backdrop on maps 173, 174 and 274 (197 references), the white corridor on 195 (840) and the horizon boundaries on 17 and 207 (240). Map 341 uses 53 of the same markers around the igloo. Only this interior gets staggered blocks with snow sampled from World_B.

The geometry smoke test used placeholder textures across 802,466 cells and returned 34,523,339 vertices, up from 34,336,011. This does not measure frame rate. Isolated Windows Electrobun sessions on RDNA 3 at 1264 × 761 with WebGPU checked 16 direct blade hits and 11 wall removals across maps 3, 4, 339, 341, 345 and 347. Verify restoration of instance seats and wall indices separately. Three props required a different approach direction. These checks use the combat restoration functions directly and leave interactive rewind, full quest runs and VR to playtesting.

### Winter scenery

The next inventory has 45,814 blocking or directional cells and 919 generic tile event references, down from 46,288 and 963. The 44 event references reassigned here are 20 overhead bell pieces, ten floor shadow pieces and 14 parts of three snowmen. Count pages separately from physical targets. The map-only geometry check returned 34,336,011 vertices across the same 410 maps. A separate live test is required for event assemblies.

| Drawing | Match and exception |
| --- | --- |
| White Gate | Match all 20 inert overhead tiles between two tower fronts. Suppress the original dark road shadow only with all ten shadow pages and both corner tiles. Leave a changed or scripted page alone. The towers own their roof sections. The bell uses independent overhead targets and two anchors. |
| White Castletown | Match a complete three-column snow arch and keep the original passage between the pillars. Use only the lamp foot for collision. Leave alternative map versions with different passage flags to the original rules. |
| Avalanche Woods | Separate each painted pair of firs by the original trunk positions. For snowmen assembled from events, keep the original page IDs and direct the removal only to their inert tiles. Accept the right map edge or the exact overlapping fir corner. Keep command, movement and alternate pages out of the group. |
| White Beach | Put the original panorama's shore at eye height. The 117 sections of snow have separate closed ends and never replace the water bed. |
| Unicorn’s Forest | The decorated fir uses a sparse outline. Keep independent actor graphics and animated effects in place. Tents use only the complete four-column camp drawing. |

In isolated Windows Electrobun sessions with WebGPU at 1264 × 761, direct blade checks cut and restored 20 props across maps 332, 333, 334, 339 and 347. On map 339 the span remained after clearing (9,9), fell after clearing (14,9) and returned on restore. On map 333 the three groups of 3, 6 and 5 event tiles passed from blocked to cleared and back. This exercised the damage and rewind functions directly. It does not cover a quest playthrough or headset input.

Continue reviewing unmatched City sheet fragments, winter roof and snow sheets, A5_おばけ改編① curtain borders and mixed tile-event decorations. Inspect passage and page conditions before replacing any repeated design. Keep people, animated effects, hanging art and intentional floor markings in their original presentation. Compare fixed cameras in Electrobun with an isolated profile, then test cuts and rewind. A finite-geometry run with stub textures cannot catch a wrong silhouette or an inverted picture.

## Debris at the edge of shallow water

Gather can fling a fragment beyond the map. On Billingsgate (86), the predicted floor position sent to `RubbleGPU.send` could point one column beyond the east edge. The flattened cell index then matched dug shallows on the west edge one row down. `Water.still` correctly returned null for the original coordinates. Reading its height aborted the combat update.

`Breach.floorAt` wraps coordinates on looping axes first and checks both water grid bounds before looking up a lowered lake or a dug bed. An absent sample falls through to normal terrain handling. Keep the distinction between a shallow bed and a lowered deep lake. Clamping off-map positions to shore would give fragments false support.

To check the fix, hold Gather for about 5.8 seconds per cast on map 86. Target (17, 48), then (2, 75), then (68, 80). Check that debris and combat continue updating after release. The automated breach tests also cover both edges, restoring and re-digging a shallow bed, and horizontal loops.

## River crossings and layered drawings

The former map 31 slopes ended two and four tiles below level banks. At 1.5 m per tile that made drops of three and six metres. Follow the connected deck height instead. Include both ends of the damaged span in the view's walk analysis so an isolated landing cannot turn into cliff faces. Keep the blocked cells in the source map. `world/bridges.js` matches the deck next to each side and assigns the geometry to the blocked cell's damage range. Only the original deck is walkable. Check VXTileE in both orientations and InsideDhai2 beside the metal walkway.

In `world/market.js`, match the full ship drawing before fitting rectangular props. The gangway's last row and the furled sail are passable overlays. The latter uses raised damage targets. Book stacks have irregular overlay rows and can sit on a table. Always match the sheet as well as the tile number. Leave event pages alone. In `entities/sprites.js`, keep the bonfire smoke and suspended animals on their original animation frames. The bones on !Map1_a occupy only direction 8 of slots 2 and 3.

## Roofs and overhead scenery

In solid artwork mode, match whole drawings before the generic vertical stack pass. `world/market.js` recognizes both ends of a variable-width VXTileC awning and checks the canvas rows in between. Only the original blocked supports enter the floor index. The extra raised hit volumes in `prop.targets` let a shot or blade reach the fabric even when neither post is in the nearby cell search. Never use those extra volumes to clear floor collision.

`world/roof-lines.js` checks adjoining shingle rows and their backing sheet, then builds a shared eave over the blocked footprint. Keep window tiles and unrelated fragments out of the match. The separate A3 pass needs consecutive roof and facade pairs on eligible walls. Skip authored height overrides, paths and door openings. Each roof prism and the raised timber trim belong to the wall's existing geometry range. Separate neighboring trim ends so a breach leaves a clean edge. Mounted weapon displays retain the original tile art.

To compare both views on map 86, look north from (47, 19) toward the striped awning and south from (12, 54) toward the gable. Also check the overturned boats on map 25, the awnings on 41 and 210 and the shingle runs on 20, 70 and 217. Compare the same camera angles after restoring the breakables and terrain. Keep original game sheets and map extracts out of the distribution.

The 410-map check built geometry from 802,466 cells with map hints and a stub canvas. It checked finite positions and floor heights, not texture quality or active events. The painted roof pass matched 676 cells on seven maps. A separate isolated Windows Electrobun WebGPU run loaded 16 maps with game artwork. Direct power-10 blade hits hid all five wide canopies and eight overturned boats, including distant models and shadows. Six wall sections lost their recorded geometry after a power-10 clear. Direct restore calls returned the affected geometry without changing the sampled event pages, command lists, through or erased flags. These checks did not exercise headset controls or complete quests.

## Billingsgate stalls and cargo

In solid art mode, `world/market.js` matches complete drawings on the Billingsgate sheet before the map renderer groups vertical strips. Check the sheet name and each tile relative to the bottom left. The west-edge canopy, small anchor booth, east-edge boat and two overlapping decals have explicit layouts. Unmatched fragments stay in the normal rendering path.

The render grid hides only matched artwork. Keep the drawing cells separate from the blocked feet used for hits and clearing passage. A canopy can extend over a wall and a gold stall has a walkable opening. Market models need the measured footprint, so keep them out of the single-sprite model list. Fixed instances share geometry without randomized size or rotation. The near mesh, far mesh and contact shadow belong to the same breakable.

Desktop check with isolated saves on Windows Electrobun and WebGPU loaded maps 11, 25, 86, 91, 93, 94 and 217. Reproduce the flooded street on map 86 at (21, 68) facing south. The seven maps loaded 25 booths and 103 cargo groups in total. On maps 86 and 91, a horizontal blade hit hid all three parts of the targeted stall. Restoring the breakables and terrain brought them back without changing the local event pages, command lists, erased flags or through flags. This exercised the restore calls directly.

## Stair geometry and damage

`world/stairs.js` divides the solved incline into roughly 17 cm rises, capped at ten per tile. End treads meet the landings. Treads, risers and side faces share the floor atlas and occupy a single run before terrain chunking. Record its full length in `floorParts` so hiding a tile and rewinding it affect every chunk. The camera follows the continuous incline. The simplified artwork setting uses the same walking heights.

Use `stairFloors` for verified inclined rectangles. Keep the forest clearing smooth. Terrace flights use the solved walkable connections. Only interpolate across a sideways run when its two neighboring grades agree. Keep turns and level transfers at their solved heights. In Chaos, sample the rise along the flight axis and use that axis again for the replacement surface. Tread fragments share the rubble mesh and need no physics bodies.

Windows Electrobun check with WebGPU, RDNA 3 and isolated saves covered maps 1, 57, 60, 101, 155, 165, 184, 313, 346, 353 (both directions) and 356. On map 60 at (19, 9) the original single quad became 19, including four risers. On map 165 at (14, 9) the side flight went from rejecting damage to accepting it. At all 12 locations a direct Chaos dent of power 10 changed the floor indices and undo restored the exact original values. The steep sample on 356 reached 10.3 cm, the others 28 cm. The first cold capture on 60 had a dark patch eight frames after the hit. The longer repeat showed the rubble. These probes call damage and undo directly and do not exercise quest completion or headset movement.

## Matching scenery to artwork

Reserve `Inside_C` 28 and `FW_Horror_Tile-C` 207 for ground stains. Earlier matching incorrectly extended the bottle models to the spill next to them. Use the original floor composite for these tiles. Test map 42 at (27, 37) and map 85 at (10, 32). Only the upper decoration's full block flag is ignored on unmarked dry ground. Tile events are checked separately. Settled combat drops stagger their first support probe, then sample every 120 ms of simulation time with a 2.5 cm tolerance.

`world/timber-walls.js` pairs autotile kinds with the actual A3 or A4 sheet. Use the signed board count for orientation, zero for a known non-timber surface and the existing colour fallback for unknown sheets. The grooves are 24 mm deep. Keep them in the recorded wall quad range so section removal, Cleave and rewind handle every facet together. Synthetic tests cover both joint directions and cropped faces.

`world/scenery-catalog.js` identifies drawings by sheet, local top-left tile, width and height. Use the half-sheet stride of eight. Verify the whole drawing, its support and its passage flags before adding an entry. `marketView` checks the lower-left cell and claims a complete footprint once. Leave incomplete drawings, unsupported void decorations and passable decals alone. The original grid remains available to events. For passable roof tiles built as solid cliffs, place the mesh and hit volume at the solid top. Map 122 at (2, 8) exercises this case.

`world/scenery-models.js` builds indexed meshes shared by style and footprint through the grove. The procedural texture and physical surface can differ. A metal rail uses the stone noise texture and metal debris. Near, far and shadow instances share the same destruction owner. Add a catalog fixture in `market.test.mjs` when introducing a new layout rule.

Event props use `entities/event-scenery.js`. Check the sheet, slot, frame, movement and commands. Include animated state in the sprite key so a lid can turn on the same page. An interactive prop remains protected even on an empty completion page. Do not infer eligibility from the object prefix alone. Check the new event with `character-props.test.mjs` and `breach.test.mjs`.

The exposed sides of a breach sample the surviving neighbour on each edge, including across a looping map seam. In `world/ruins.js`, timber edges get courses of cut boards with bevelled edges. A neighbouring masonry face keeps its broken stone. Test the opening to the right of the door at (17, 1) on map 26 and restore the section.

## Boats and timber walls

The waterfront pass extends the earlier Billingsgate check above. A scan of 410 installed maps matched 851 model placements on 25 maps, including the earlier stalls and cargo. The 45 boat drawings comprise 28 rowboats, 9 skiffs and 8 wrecks. The counts describe tile patterns, not a playthrough. The three boat character sheets are separate from that count.

`world/market.js` indexes drawings by sheet and bottom tile. Check every tile in a run before replacing the drawing. Keep cropped variants restricted to their map edge. `world/boats.js` supplies the hull geometry for both map props and character events. The map renderer suppresses the extra block behind plank walls and the room wall that would otherwise appear behind timber at a deck edge. The original map grid stays intact. Only an unobstructed shallow floor can enter the existing clearing checks. A vertical blade tests the projected width of the tile before cutting the mesh on the actual stroke.

`entities/event-scenery.js` recognizes the two rowing sheets and the sailboat. Event boats use the existing barrier wear and rewind history. Only the inert autonomous dinghy can carry wear as it moves. Replacing its page resets damage. A ferry with a transfer has a separate visual wreck state. Keep the original interaction, position and blocking behavior. Never apply the ferry rule to a scene actor, forced move, enemy or arbitrary command list.

An isolated Windows Electrobun WebGPU check loaded maps 11, 25, 31, 32, 33, 86, 107, 120, 217 and 304. A vertical blade at power 10 split a rowboat and plank wall on 86, timber on 11 and a wide crate on 33. Each target lost its near, far and shadow instances and regained all three on restore. The ferry checks on 31, 32 and 304 retained the command list and collision. The ferry page on 107 was inactive in the fresh state. These checks called the hit and restore methods directly. They did not complete the ferry quests or exercise headset input.

## Matching multi-tile furniture

The Elevator, Mental Ward and Chaos Dungeon use the same tall upholstered chair. In solid art mode, `shapeOfPicture` recognizes one complete VXTileD column, tile 76 at the foot and 68 above it. The sheet occupies different slots on different maps. Check the artwork and column order before overriding a shape. Leave unrelated fragments and wider pictures to the existing renderer.

`props.js` samples the frame, trim and cushions from the installed artwork. Keep the model facing the room and use its actual height for impact tests and debris. The two tiles still form a single breakable prop with the original foot and event cells. Window and curtain tiles on that sheet use thin panels. The client does not ship the original tile sheets.

Checked the pair against 410 installed map records. In an isolated Windows Electrobun WebGPU session, a horizontal blade hit broke each chair on maps 12, 129 and 250. Calling the restore routines brought back all chair instances without changing the local event page, command list, through flag or erased flag. This check did not run the full quest paths or headset controls.

## Menu artwork and input

`ui/game-trim.js` resolves optional `Graphics/System` sheets from the player's installation during UI loading. Keep these files out of the mod package. The battle ornament uses the lower-left section of BTFR. Actor_bg1/2/3 supply the neutral, ready and danger diamonds. NumberL supplies shortcut digits. Reserve gauge_bg for enemy HP. If an optional sheet is absent or has an unfamiliar layout, use the existing drawn fallback.

Menus use the Window skin's toned card suits, corners and cursor. Cache the repeating pattern by its toned source. The long edges use thin gold rules so wide screens never stretch the filigree. The pause menu selects seven decorative IconSet cells by command ID. Equipment, skills, items and effects continue to draw their database icons. To check a skin change, compare an empty menu, a full shortcut strip, an unavailable slot and a prepared spell with its MP preview.

`ui/gilded.js` draws shared panel frames, rules, icons and selection bands in canvas pixels. The game font remains a fallback for localized text. `core/main.js` reads `title1_name` from the game database and loads the player's artwork from `Graphics/Titles1` at runtime. If the image is unavailable the title commands still work. Keep AI-generated images out of the game. `ui/desktop-layout.js` positions the title commands on the left on desktop. Keep the headset menu in world space and preserve the external browser's WebXR controls.

Keep drawing and pointer targets on the same row and cell metrics in `ui/ui.js`. The title, ordinary lists, story choices and pause commands reuse panels with different geometry. When leaving the title, reset the list layout before displaying save slots. `menu-drawing-state.test.mjs` checks the seven-command layout at four aspect ratios, safe clicks on empty areas and the inventory Back button. `classic-menu.test.mjs` covers the party overview. For visual checks, compare the sandbox with Free Magic enabled and disabled so the price and resource preview can be checked separately.

## Solo scenery and crossings

The owner of a blocker matters. A long upright picture uses `combat/breakables.js`. Both sides of each column must own the same physical interval, even when the back reads the art in reverse. A single blade stroke can submit several strips. Charge each prop once for that stroke. Search the actual footprint for blast targets. On a short looping map, stop scanning after one period on each axis and measure distance to the nearest copy.

`world/rail-damage.js` stores wear by crossing. Exact boundary traversal catches a glancing shot between two near-simultaneous grid crossings. Each post and bar belongs to one span in the static atlas. Invalidate collision, shadow and reflection caches on removal and restoration. The warm colour test on the wall art selects sounds and chips. It cannot tell wood from every brown stone and must never decide strength or travel permissions.

`entities/event-scenery.js` shares the prop allowlist with sprite placement. The ! prefix alone also occurs on people. Keep event objects serializable and their original pages, route flags and command lists intact. Player movement and combat queries include live damage to blocking lower-layer overlays. Scripted movement keeps the original tile flags. Check the current event page again before applying any stored opening. Preserve detour checks for controlled props and scripted barriers.

`world/skyline.js` builds a wrapped 4096 × 192 RGBA strip (3 MiB) for a generated horizon, seeded by map and sky. Dispose it on a sky change. Keep the shared cloud texture alive. Relief outside dry maps has no collision. Flowers share existing meadow batches by patch. Cattails use a separate shore batch and the same scorch and excavation fields. Derive WebGPU visibility bounds from each patch's tallest plant and its bend. The sandbox comparison kept 46,042 instances and went from 102 to 107 patches.

The monitor view can still be compiling a map's shaders when a prop is destroyed or a new map arrives. In the eight-map check the WebGL compiler's scheduled readiness check twice read a missing program. `vr/spectator.js` now polls the live material programs at idle, drops disposed materials and abandons a stale map revision before uploading. Keep new work off headset frames.

### Scenery verification

- A metadata sweep of 410 installed maps found 839 eligible decoration pages on 733 events across 82 maps. The page fixtures used simplified terrain, a quiet 1.225 wear hit and restoration. These counts include alternate story states. Of these pages, 672 could block movement. The sweep cannot establish a playable route through every map.
- Isolated Windows Electrobun runs on WebGPU sampled Maps 2, 31, 45, 38, 47, 7, 5 and 161. Direct hit and undo checks covered 55 props, seven invisible barriers, the east fence at (11, 3) on Map 47 and wood-classified walls on Maps 45, 5 and 161. The monitored event positions, pages, command lists, erase, through and start flags stayed unchanged across the prop and barrier checks. These injected hits test demolition independently of aim and MP. The spectator view completed preparation after all eight maps. The baseline and changed client both reported an intermittent unhandled host message with an empty method name and call ID 2. Its cause remains unresolved.
- Run `apps/client/bench/sandbox.ps1` with `-Game` pointing at the original game and `-Deep -Water -Visibility` for a separate high-stat check. Three Explosion impacts at 999,999 ATK and MAT with Free Magic took the standing count from 10,686 to zero. The first run recorded 28 craters and the final build recorded 24 at the sampling point. In both runs deep rewind restored the standing count, all six sampled floor heights and the original measured water volume. No craters, slabs or pending work remained in the sample. This check covers restoration. It does not measure VR performance or complete any quests.

## Skills and solo spells

Desktop R opens the same Skills view as the main menu. Desktop B has no book binding. Keep the VR controller cancel binding and the Mod tools route to the book. The Skills browser stores numeric native IDs and validated string spell IDs together in the per-actor preferences. A quick slot still needs both its kind and ID. Never add book entries to the actor's learned skills.

`ui/skill-browser.js` reads native rows inside the equipment preview and spell rows outside it. `ui/cheat-menu.js` supplies display metadata from the skill library and the live price. `CheatMagic.take` owns preparation, and the cast owns payment. Ignore previews as authority. A spell selection must leave a draft or executing native chain untouched. Resolve the controller ray target before checking trigger confirmation.

Run the skill browser and profile integration tests after changing panel sizes, input or category filters. Include search composition, per-actor selection, quick-slot return, controller ray confirmation and the pause clock.

## Field HUD and drop notifications

The desktop layout now anchors vitals at the upper left, effects underneath, spell help and assigned slots at the lower left, and the currency counter beneath the lower-right pickup feed. These anchors supersede the earlier bottom-left resource panel. The VR wrist keeps its own layout. The in-game menu retains its existing navigation.

`ui/quick-hud.js` samples the ring's `entryStatus` at 8 Hz and on a change of prepared action or game state. Read the default bottle and saved macros without initializing slots or repairing a save during rendering. Spell instructions reuse the cost quoted by `CheatMagic.say`. Cache the rendered panels between changes. Desktop enemy labels can shift vertically using sprite centers, leaving the body transform, depth test and shot trace intact.

`CombatSystem.onBattleEnd` measures inventory and storage before and after the existing award. The notification only reads the difference. The same applies to capped currency. `ui/reward-feed.js` handles source names, merging, pacing and fading. It never awards items. The queue holds 24 pending entries plus a summary of any overflow. Rendering pauses when hidden and unchanged rows reuse their texture. Check `reward-integration`, `reward-feed`, `desktop-layout`, `desktop-hud`, `hud-layout` and `combat-labels` when editing these paths.

## Enemy levels and inspection

The v0.2.61 game data checked for this feature had 523 enemy records with artwork and no authored levels. Keep the combat formula value in `EnemyBattler.level` unchanged. In `ui/enemy-profile.js`, a positive integer `data.level` takes precedence. Otherwise the UI compares the current form's difficulty-adjusted base stats, excluding extra co-op HP, against unscaled enemy records with artwork and positive HP.

The score is `3 log(1+HP) + 3 log(1+max(ATK,MAT)) + log(1+DEF) + log(1+MDF) + 2 log(1+AGI)`. Weighting survivability and the stronger attack helps compare physical and magical enemies. Logarithms limit the influence of exceptional HP pools. The first matching rank maps linearly to 1–99, with ties sharing the lower rank. Omit the estimate if the reference roster has no spread. Scripted moves, resistances and group size can change the danger of an encounter.

Sort once per roster and cache labels by form and difficulty. Inspection samples the weapon sight line every 80 ms and repaints one shared card only when the displayed values change. Guests use the received buff levels on a read-only view. See `apps/client/tests/combat-labels.test.mjs` for sight lines, hand selection, live stats and formula isolation.

## Desktop defaults in v0.2.61

Fresh Windows installs start in PC mode. The launcher maps automatic PC selection to Electrobun with WebView2 when the desktop component is installed. VR and SteamVR still use the external WebXR path. The Linux preview uses Electrobun with bundled Chromium.

`LauncherConfig` stores PC selection in `browser` and headset selection in `vrBrowser`. On the first load of a legacy config without `vrBrowser`, the shared choice becomes the VR preference and PC starts on automatic. The next settings save writes both keys. Switching modes swaps the active selection before launching the game or editor. Existing mode, save locations, map rules and ports are preserved.

## Walking across empty ground

On Map 62 the walkable animated floor uses A1 tiles such as 2528 and 2544. The excavation filter correctly excludes these from dry digging but also isolated demolished walls from ordinary floor. In `Chaos.edge`, check the untouched bank's original direction flag facing the opening. Do not apply the exception to a demolished structure over water. A Windows Electrobun WebGPU check used seven crossings on the west and southwest walls. Each blocked movement before destruction, admitted the player in both directions after scripted damage and blocked movement again after undo. All five south transfer tiles remained reachable in the movement scan.

On supported solo maps, `Chaos.freeEdge` checks an otherwise blocked crossing against the live 3D scene. Keep the original grid and the scripted movement rules intact. Physical rails use the mesh's rail finish. Stationary, single-page blank events with only comments or an end command have no body. A new event page invalidates cached combat paths. Guarded ruins, exits, region scripts, switch gates, arena closures and physical props retain their own checks.

`Player.checkEnclosed` remembers one adjacent entry step and checks the current map and both cells again before moving the rig. Never search across a wall for a shortcut. A teleport resets the record. Test both a fully enclosed square and pushing against a single wall with another way out.

## Final hits and escape timing

In `CombatSystem.update`, a dying enemy leaves `Battle.alive` before its 1.1-second collapse finishes. The old distance check passed on an empty list and counted real time during a freeze. After 1.5 seconds it could select escape, leaving the event free to spawn its group again. Clear the retreat timer when no visible enemy is alive and let the existing collapse and victory checks finish. Otherwise advance retreat with the same scaled delta as the battle clock. `enemy-death-lifecycle.test.mjs` covers a frozen kill, a last hit during retreat and escape from a living enemy after slow motion.

## Dodge and boss timing

`entities/player.js` reports an accepted step before moving the rig. `CombatSystem.playerAtImpact` checks the original position against the locked shape at release. Target previews use the side-effect-free `playerInPlan`. The first queued strike preserves a step that already evaded it. Subsequent hits check separately. Enemy hits, companion targets and enemy shot launches use the world delta in `GameplayDelay`. Player action tails use the active player clock.

`dodgeReward` belongs to the leader and battle. An attack captures its token once at the beginning of a desktop swing, VR stroke or burst. Only a successful primary weapon hit consumes it after avoidance checks. Scaling runs through the existing damage formula and groggy cap. The focus period uses the same world speed as spells and scene motion, with Time Stop and stronger slowdowns taking priority.

Pause an earned counter during Time Fracture or Time Stop. Clear it on the first rewind step. Rewind restores motion, leaving stamina, spent projectile rewards, boss decisions and battle results authoritative. The feint in `combat/pursuit.js` uses the enemy's remaining windup time for both the marker and the enemy flash. The swing lasts at least 0.75 seconds plus the hold. No independent timer can release it while stopped.

Run `node --test apps/client/tests/timing-economy.test.mjs apps/client/tests/bonus-action-combat.test.mjs` for boundary timing, input ownership, overlap, stale projectiles, cancellation and marker progression.

## Solo pursuit and boss tempo

`combat/pursuit.js` sets movement speed from enemy AGI, distance and the boss's own HP. Movement eases from 6 m to 2 m and retains the ground movement modifier. Ordinary pursuit caps at 5.25 m/s, just below the default desktop sprint of 5.44 m/s. Mobile bosses cap at 5.7 m/s, rising to 6.1 m/s at half HP. Group spacing uses elapsed battle time. Fallback pathfinding still takes priority over flanking.

After normal recovery, the previous randomized wait is multiplied by 0.50 for ordinary enemies, 0.38 for bosses and 0.26 for bosses at or below half HP. Boss special moves first become eligible after 0.8–1.4 seconds. Subsequent special waits use the original 2.5–5 second interval multiplied by 0.78 or 0.58 before the usual action pace adjustment. Skill cooldowns, costs, attack warnings, guard and stagger times are separate. The original action rating cutoff still applies.

The pursuit cases in `apps/client/tests/timing-economy.test.mjs` use synthetic 50 AGI fighters, a 0.3 tile body radius, a 1 second initial cooldown, fixed midpoint random rolls and 60 Hz updates. They stop on the first windup. Basic boss timing cases disable special moves to isolate pursuit. A separate test gives the boss a leap and checks its skill seal.

## Roaming groups and ranged openings

In v0.2.60 one field body represented the first troop in a symbol event. Carroll River map 31 event 37 then randomly selected troop 133, 134 or 135 during battle startup. An opening attack could only hit the first body. Other members appeared at full health.

`combat/field-enemies.js` recognizes complete random tables on respawning solo events. It chooses once per spawn without writing game state. The symbol interpreter applies that value at the original variable command and uses it only for the matching branch checks. This prevents a concurrent encounter sharing the variable from selecting a second troop. Unrecognized scripts keep their own timing. Preserve one interpreter per event and match the bodies by original troop index, including when several entries use identical art. Rewind tracks movement separately from the choice and battle results.

The isolated Windows WebGPU check used an Explosion damage pulse on a three-member Carroll River group from ten tiles away. All three went from 4,200 to 4,166 HP and entered one fight with the same identities. The synthetic tests in `apps/client/tests/enemy-death-lifecycle.test.mjs` also exercise a 21 m arrow at 50 ms per frame, hidden slots, simultaneous variable changes, controller aiming and rewards.

## Passive recovery in v0.2.60

`CombatSystem.regenerate` advances a leader-specific six-second clock during active solo play. Neither pool has a baseline or fractional accumulator. A positive equipment feature (code 22, data ID 7 for HP or 8 for MP) moves only that resource's net positive regeneration onto this clock. The clock clears on reset and leaves save data and spell prices unchanged.

`regenerateNow` checks equipment at payout so the gear and native clocks cannot both award the same bonus. Without matching gear, native effects retain the existing battle and walking schedules. Drains, co-op and scripted stages also retain those schedules. The regression cases are in `apps/client/tests/defensive-effects.test.mjs`.

## Shoreline rendering and rewind

### What changed

The WebGPU loader now compiles examples of the live ground marker, glow batch, airborne chips, logs and chunk shaders. The samples cover the main view, planar reflection and selected shadow variants. A one-chip sample is excluded from the live pool registry. Consecutive draws can keep already bound vertex and index buffers. A new render pass resets the bindings, and indirect streams bind their own offsets.

The indirect chip shader applies the world tint after fog and conversion to display RGB. Time can keep using the GPU launch buffers with a decreasing clock. A branch still invalidates future launches. Screen noise and the stage transition mask retain their direct paths. During rewind the capacity of a partially emptied debris pool no longer forces a multisample depth reduction. Large scenes retain the ordinary visibility thresholds. The optional wall depth prepass stops during rewind. Opaque draws still write depth and all visible pieces remain eligible to draw.

The Rust surface solver finds wet extents four nodes at a time. Flux work retains a one-node border in all four directions so a dry donor cannot leak water. Integration still covers the whole grid. SIMD playback mixes four samples using double-precision pairs. The surface display skips neighbour searches only beyond the wet extent of all three affected rows. Repeated playback of the same discontinuous shoreline can reuse the texture while restoring the recorded physics fields and clocks. Rebuild with the existing [surface module procedure](#earlier-electrobun-desktop-performance-and-distribution).

The lake can refill an equal-sized bed mesh and keep its index buffer, with new bounds and updated attributes. Dense normal stencils use up to 512 KiB of reusable scratch. Sparse cuts use a map. For lakes of up to 1,024 cells, fully exposed rock and clay colours can use up to 300 KiB per retained strike list, at most three lists. The cache never supplies the current bank height, silt admixture or waterline. The stationary reflection reuse interval changes from 78 to 90 ms under load and 105 ms in water playback. A changed waterline invalidates it. Waves, input, damage and physics continue on their previous clocks.

### Comparing builds

Use the [paired shoreline procedure](#how-to-repeat-the-test) with the Rust SIMD client (`index-CTJPcz7t.js`) preserved before edits. The [intermediate four pairs](benchmarks/shoreline-render-pairs.json) compared `index-D9UQhlH-.js` to that baseline. They gained 7.45% median paired FPS during blasts, with worst frames falling from 166.8 to 133.5 ms. Rewind was essentially flat in pooled FPS (91.33 → 91.32), with median paired change −1.72% and worst frame 41.7 → 49.8 ms. This motivated the extra changes to rewind passes, repeated uploads and clamped chip poses. Two other attempts timed out without a measurement file, one in each order. Fresh profiles supplied both replacements.

The next client had two completed candidate-first sessions and two baseline-first timeouts. To avoid the unreliable reload, we switched to separate profiles for both sides. In [four fresh pairs](benchmarks/rewind-render-pairs.json), `index-QfPH4vEQ.js` gained 1.26% median paired blast FPS but lost 5.61% during rewind. Rewind terrain work took 120.65 → 204.75 ms per run at the median. The amount of pending work differed when playback began.

The final version builds scorch sheets in independently growing typed arrays, uses a cheap cell lookup when only bank membership matters, and still samples the exact bank at each vertex. The WebGPU view collects lights, LOD and objects in one walk. Shadows keep their own layer checks. The last reduced-resolution world pass can discard the multisampled colour after resolving it. The scaler still receives depth and the full-size overlay keeps its attachments.

### Final recorded comparison

[Four alternating pairs](benchmarks/water-replay-pairs.json) compared `index-CTJPcz7t.js` with `index-DedaW_6E.js`. Each of the eight Windows sessions started a fresh Electrobun WebView2 159 profile. The machine used a Ryzen AI 9 HX 370 and Radeon 890M. Both clients used WebGPU at 1920 × 1080 with adaptive resolution and private SIMD. The host reported no shared buffers. The isolated map 9990 shoreline test set ATK and MAT to 999,999 with Free Magic. It drove three seeded Explosion impacts directly at frames 0, 24 and 48. The fixed view had 240 warm-up, 240 stationary, 180 destruction, 180 rewind (8.91 simulated seconds) and 30 resume frames. It did not exercise player aim or the MP menu.

Use the [shoreline procedure](#how-to-repeat-the-test) with one `-Client` per launch, omitting `-Second`. Pass eight logs in chronological AB BA AB BA order to `python apps/client/bench/culling.py` with `--separate --cpu --in-flight --detail --diagnostic visibility.log --webgl gl.log --save results.json`. FPS pools frame counts and elapsed times. Paired changes use the median of four ratios. Percentiles use medians of per-run percentiles. Worst includes every measured frame. Overlapping CPU timers include submission and exclude GPU execution.

| Phase | Pooled FPS | Median paired change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 137.48 → 138.47 | +6.07% | 8.15 → 6.30 | 8.80 → 8.70 | 14.55 → 16.55 | 128.80 → 141.60 |
| Blast | 32.34 → 33.96 | +6.84% | 27.05 → 25.00 | 62.60 → 54.20 | 93.85 → 85.45 | 158.50 → 137.50 |
| Rewind | 79.04 → 85.12 | +6.38% | 12.45 → 10.55 | 23.05 → 20.85 | 37.40 → 33.30 | 50.10 → 54.10 |
| Resume | 116.56 → 103.57 | -5.91% | 8.40 → 10.20 | 12.75 → 12.80 | 20.75 → 18.65 | 20.90 → 24.80 |

| CPU work | Median total ms | Median peak ms | Worst call ms |
| --- | ---: | ---: | ---: |
| Blast rendering | 1232.70 → 1147.05 | 20.75 → 14.90 | 21.90 → 15.20 |
| Reflections | 208.85 → 178.05 | 12.00 → 8.40 | 13.90 → 10.30 |
| Water strikes | 45.90 → 41.35 | 25.05 → 22.75 | 26.70 → 23.30 |
| Wave updates | 336.90 → 234.55 | 7.25 → 5.75 | 7.90 → 6.10 |
| Terrain queue | 517.35 → 475.05 | 32.95 → 30.40 | 34.60 → 31.70 |
| Water flow | 395.70 → 279.45 | 17.85 → 15.85 | 18.70 → 16.60 |
| Craters | 68.95 → 69.60 | 27.90 → 26.55 | 34.60 → 28.40 |
| Rewind callback | 412.95 → 364.75 | 13.75 → 12.80 | 15.50 → 15.30 |
| Rewind queue | 131.40 → 78.65 | 17.70 → 15.95 | 19.40 → 18.50 |
| Body playback | 256.40 → 233.60 | 5.50 → 5.65 | 5.80 → 6.70 |
| Rewind bed mesh | 29.50 → 19.05 | 10.65 → 7.35 | 11.40 → 10.20 |
| Rewind rendering | 994.55 → 959.50 | 9.60 → 8.95 | 11.50 → 10.10 |
| Rewind reflections | 133.60 → 125.90 | 5.85 → 5.20 | 7.20 → 6.60 |
| Rewind water | 29.95 → 19.55 | 10.65 → 7.35 | 11.40 → 10.20 |
| Rewind lake repair | 11.00 → 10.10 | 6.35 → 6.15 | 7.20 → 8.00 |

The first impact's median cast fell from 52.2 to 46.1 ms, and new pipelines at impact dropped from four to one. The longest blast interval occurred at frame 2 in every run. Water flow calls over 16 ms fell from three to zero. The candidate made 97–112 indirect debris draws during rewind, up from zero. Three pairs gained FPS in both destruction and rewind. One pair lost 2.08% and 1.61% respectively. The worst rewind interval rose to 54.1 ms at reverse frame 46 in pair three. No single instrumented callback there accounts for that interval. Resume slowed in two pairs. Stationary FPS changes ranged from −16.29% to +9.24%. Restricting the comparison to the three pairs within 10% stationary FPS gives blast 32.13 → 33.74 and rewind 79.71 → 85.89 FPS.

All eight runs removed and restored 10,686 stones, all six floor samples and the original lake center. Water volume drift stayed below 0.000007. At most one terrain job and 27 unfinished slabs were outstanding at rewind start. All release queues drained. The separate visibility diagnostic found no missing pixels, six small differences on the restored view and none on the other two views. The WebGL 2 smoke run passed. The existing empty-method host message persisted. No headset, installed build, Linux, Steam Deck or full quest run was tested.

For the Node CPU fixtures, set `SOULS_BENCH_PREVIOUS` to the saved client src directory and `SOULS_TEST_PRIVATE=1` before using the preload below on both clients. Eleven water and physics snapshots, nine debris snapshots and 24 splash snapshots matched. Median wave work fell from 15.285 to 11.593 ms, lake repair from 6.104 to 4.251 ms and 180 frames of 2,000-chip playback from 19.75 to 18.35 ms. Masonry rose from 0.213 to 0.289 ms and the physics worker from 1.560 to 1.698 ms. These fixtures do not measure FPS.

## Rust destruction and rewind

### What runs where

The playable client loads [destruction.rs](../apps/client/src/world/destruction.rs) through [destruction-cpu.js](../apps/client/src/world/destruction-cpu.js). Rebuild both checked-in binaries with `python apps/client/bench/build-destruction.py` after installing the `wasm32-unknown-unknown` target. The build used Rust 1.100.1 and fat LTO. That compiler warns that the shared module's atomics target feature is unstable. No native desktop prototype is required.

- Rust builds support links and propagates support through masonry, using the existing material mass, reach and overload rules. JS still applies loss in order, resolves contact across partial cuts, updates collision and owns permissions and effects.
- Rust selects the worker queue, places urgent terrain work and decides when to stop waiting. JS owns the generator, its frame budget, cancellation and worker lifecycle. An obsolete reply cannot replace a more recent world.
- Rust emits grouped uncut masonry triangles, clips polygon batches against each blade plane and computes surface normals. JS retains the shared corner lattice, seam sorting, cut-face material handling and Three.js geometry. Small jobs, oversized inputs and unsupported attribute layouts retain the JS path.
- SIMD handles broad blast queries and swept collision patch lookups before Rapier steps. Near-boundary hits use the original distance comparison. JS still samples the live floor and dispatches physics.
- Rewind pages store 64 tracks of up to 128 poses each. Rust packs chip quaternions, rewrites the history cursor, and interpolates translation, velocities and age. The 56-byte chip and 64-byte body formats are unchanged. Quaternion interpolation stays in Three.js. A page reserves 448 KiB for chip samples or 512 KiB for body samples plus module overhead. Unlike JS tracks that grow gradually, a page reserves full-length history immediately.

The local service requests isolation for the WebGPU game document and sets the worker embedder policy. The normal external browser and VR document retain their existing headers. A runtime reporting cross-origin isolation and shared buffers can use shared SIMD. Physics sends the worker a reference to its state page on the first tick and after each resize. Later ticks reuse that reference. Swept contacts have their own scratch range. The main thread waits for the reply before reusing the page, even if a rewind invalidates the result. Large terrain and slab job inputs are immutable snapshots. They are never detached or written back into live history. Fresh job outputs still transfer. A client without shared memory loads private SIMD and transfers physics buffers. If the module is unavailable, existing JS paths remain.

### Measurement procedure

Use the [shoreline procedure](#how-to-repeat-the-test) with four alternating pairs. Both pages use the same rebuilt service. Save the old client source separately before editing. For CPU fixtures, run `node --import ./apps/client/bench/load-destruction.mjs apps/client/bench/cpu-destruction.mjs <previous-src>` and repeat for `terrain-slabs.mjs`, `water-physics.mjs` and `rewind-debris.mjs`. The preload initializes the new module only. Set `SOULS_TEST_PRIVATE=1` to test private SIMD. Run `node apps/client/bench/physics-mailbox.mjs <previous-src>` to time shared and transferred Rapier packets on real worker threads. The scripts use isolated fixtures and never load a player save.

### Desktop results for Rust SIMD

The [final four pairs](benchmarks/rust-destruction-pairs.json) compare the pre-migration client (`index-oyUUKezK.js`) with `index-CTJPcz7t.js` on Windows, Electrobun, WebView2 159, Ryzen AI 9 HX 370 and Radeon 890M. Both used WebGPU at 1920 × 1080 with adaptive resolution. Sandbox 9990 used the fixed shoreline tower view, ATK and MAT of 999,999, Free Magic, seeded direct Explosion impacts at frames 0, 24 and 48, 240 warm-up and 240 stationary frames, 180 blast frames, 180 rewind frames covering 8.91 seconds and 30 resume frames. These are frame intervals during automated gameplay. The stationary test does not cover walking a map or fighting enemies.

WebView2 reported cross-origin isolation and shared buffers unavailable on both builds. The new client recorded private SIMD, including support loss, blade clipping, triangle generation, swept queries and pose recording and playback. Shared jobs and shared physics were zero. The desktop comparison therefore includes transferred buffers. Check `isolated`, `sharedBuffers` and `destruction.mode` on each target.

FPS uses all timed frames divided by total time. Paired changes are the median of the four individual FPS ratios. Percentiles are medians of run percentiles and worst is the maximum. CPU timers overlap and include dispatch on the main thread. They do not measure GPU time or the worker's entire step.

| Phase | Pooled FPS | Median paired change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 136.01 → 147.89 | +8.39% | 8.20 → 6.30 | 10.60 → 8.60 | 14.65 → 14.60 | 120.90 → 120.80 |
| Blast | 30.69 → 31.83 | +4.72% | 29.15 → 27.10 | 62.45 → 58.40 | 91.75 → 85.50 | 154.30 → 137.50 |
| Rewind | 76.93 → 73.39 | -3.33% | 12.50 → 12.50 | 21.00 → 27.10 | 35.45 → 39.60 | 58.20 → 46.10 |
| Resume | 103.87 → 99.95 | -2.83% | 8.45 → 8.65 | 12.80 → 12.85 | 18.75 → 18.70 | 21.00 → 20.80 |

| CPU work | Median total ms | Median peak ms | Worst call ms |
| --- | ---: | ---: | ---: |
| Physics prep and dispatch | 178.85 → 186.20 | 8.65 → 6.95 | 11.10 → 8.50 |
| Slabs | 66.75 → 101.25 | 7.55 → 9.00 | 16.50 → 11.40 |
| Terrain queue | 503.40 → 486.10 | 36.05 → 30.30 | 37.60 → 31.20 |
| Water flow | 406.10 → 408.55 | 16.70 → 15.80 | 17.00 → 16.40 |
| Craters | 64.40 → 64.80 | 24.65 → 24.95 | 34.50 → 27.80 |
| Rewind callback | 476.70 → 484.70 | 14.60 → 15.55 | 14.90 → 16.50 |
| Rewind queue | 212.65 → 170.35 | 14.80 → 16.55 | 15.00 → 18.30 |
| Body playback | 304.85 → 298.75 | 5.60 → 5.60 | 5.80 → 6.90 |
| Scene playback | 105.20 → 107.10 | 3.15 → 2.65 | 3.20 → 3.90 |
| Rewind rendering | 965.30 → 1050.20 | 8.90 → 9.05 | 10.00 → 9.80 |
| Rewind reflections | 126.00 → 144.00 | 5.75 → 5.80 | 6.00 → 6.80 |
| Rewind water | 26.85 → 34.10 | 9.55 → 10.35 | 9.80 → 11.20 |
| Rewind lake repair | 11.05 → 10.55 | 6.05 → 6.75 | 7.00 → 7.30 |

Blast FPS improved in three pairs. Rewind FPS fell in three pairs. The worst blast was frame 2 in each run. The median first cast fell from 49.4 to 46.6 ms. The terrain queue had 16 calls over 16 ms before and 17 after. During rewind, body playback and the queue took less total time while rendering, reflections and water took more. The worst queue call also rose. These observations cannot isolate the cause of the pacing change.

Stationary FPS varied from −4.35% to +24.71% between matched runs. Keeping only pairs 1 and 3 with stationary FPS within 10% gives 30.30 → 31.16 blast FPS and 78.86 → 72.19 rewind FPS. The [first four pairs](benchmarks/simd-destruction-pairs.json) used the same baseline and an earlier worker protocol that sent the shared reference every tick. They also ran private SIMD. Median paired changes were +1.89% during blasts and +10.12% during rewind, with a single +82.82% rewind outlier. Across the two builds the median changes over eight pairs were +3.92% and +0.35% respectively. There is no consistent rewind speedup.

Every WebGPU pair destroyed and restored 10,686 stones and returned the six floor samples and lake center to their original state. Sampled water volume drift stayed below 0.000007. Rewind began with up to 30 unbuilt slabs and one terrain job. All release queues emptied. The WebGPU visibility diagnostic and the WebGL2 smoke run passed separately. Both builds logged the existing empty-method host message. No headset, quest or installed-build testing was performed.

### Simulation and worker measurements

Node 24 CPU fixtures compared the previous source with shared SIMD. All fixture comparisons passed, including nine chip draw snapshots, 24 splash snapshots, 32,016 stones, 22 swept patches, 88,884 fracture triangles, 16 detached bodies and 11 water and physics snapshots. These times cover different amounts of work per row. The swept query already has a packed input, while dispatch includes preparing bodies and cloning commands.

| Fixture | Median CPU ms before → after |
| --- | ---: |
| 2,000 chips, 180 rewind frames | 25.48 → 19.13 |
| 180 splash frames | 5.11 → 4.03 |
| Crater preview / terrain | 6.161 → 6.259 / 20.895 → 20.830 |
| Collapse / restore | 7.749 → 6.877 / 3.241 → 3.108 |
| Swept patches | 1.121 → 0.932 |
| Trench / scorch | 5.983 → 6.030 / 9.604 → 9.663 |
| Fracture / colliders | 10.551 → 6.829 / 5.468 → 4.136 |
| Water strike / bed | 8.994 → 9.501 / 7.402 → 7.609 |
| Waves / lake repair | 15.027 → 15.161 / 5.996 → 6.031 |
| Masonry restore in water fixture | 0.289 → 0.310 |
| Physics prep / synchronous step | 0.622 → 0.905 / 1.540 → 1.562 |

A separate Node worker ran real Rapier with 192 bodies, ten warm-up ticks per run and four alternating pairs of 120 measured ticks per side. The full state matched immediately before the branch, on the branch at tick 60 and at the end. Transfer → shared round trips in ms were 0.401 → 0.530 median, 1.325 → 1.490 p95, 1.955 → 2.033 p99 and 3.106 → 11.199 worst. This workload showed a regression even with the persistent shared page. This test measures worker communication and simulation together. It cannot establish desktop FPS or performance on another runtime.

## Rewind and shoreline frame times

### What changed

During a hold, debris playback keeps the surviving slot indices and history references together. It removes an index when the chip reaches its birth time and avoids rewriting a pose clamped to the same sample. A fresh capture, forward simulation or replacement invalidates this list. Visual debris that has yet to spawn in the sampled timeline skips its draw. Water reflections of a stationary view use the existing busy interval during rewind. A changed waterline still forces a refresh.

WebGPU packs terrain and grass before moving objects in the visibility buffer. Only an unchanged prefix with matching attributes, versions, instance counts and grouping can stay on the GPU. Matrices, depth, indirect counts and culling are recalculated every frame. Precompilation of the single-sample reflection pass now targets the explosion cloud group and crater grid. Other spell variants compile when required.

The terrain queue can give a basin worker one frame to return while the contact surface remains live. A late worker still has a synchronous fallback. An immutable Land and its water owner identify a reusable connectivity result. Lake levels, wave heights and ground permissions remain live. Rewind abandons obsolete repairs, and scorch sheets reuse the bank sample and vertex index they already computed.

For up to 1,024 authored water tiles at four subdivisions, each of three recent strike histories can hold up to 32,768 aligned samples. Each sample keeps both raw excavation and visible depth as doubles, up to 1.5 MiB in total for the dense arrays. Only an exact ordered prefix can supply raw displacement for an appended strike. Thresholds, pinned edges and shallow rules are applied afterward. This preserves the contribution of very small strikes. Larger lakes and irregular probes keep the bounded map path. Extreme blasts scan no farther than the map and can visit only authored water in row order.

Small lakes also prepare fixed bank interpolation weights during loading. For a dry grid node on an edge the wave reader checks the three offset samples in the original order. It uses the neighbouring pool's floor directly where possible. Authored water retains shoreline interpolation. Splash crowns reuse the angle table and the seeded shape along each column. Their time-dependent rise, thickness, alpha and normals still follow the sampled clock in both directions.

### How to repeat the test

Save the previous client distribution and source separately. Use the [paired procedure](#reproducing-the-comparison) with `-FullHD -Deep -Water` and four pairs per baseline in AB, BA, AB, BA order. Each pair shares a WebView and an isolated temporary profile. Keep the `-Visibility` diagnostic and WebGL2 smoke run separate. Validate each cohort using `python apps/client/bench/culling.py AB.log BA.log AB2.log BA2.log --cpu --in-flight --detail --diagnostic visibility.log --webgl gl.log --save results.json`. Run `node apps/client/bench/rewind-debris.mjs <previous-src>`, `water-physics.mjs` and `terrain-slabs.mjs` separately for CPU measurements.

### Results with three overlapping shoreline blasts

Electrobun on Windows used WebView2 159, a Ryzen AI 9 HX 370 and the RDNA 3 adapter (Radeon 890M). WebGPU rendered to a 1920 × 1080 canvas with adaptive resolution. Map 9990 used isolated data, the fixed tower view, 240 warm-up frames and 240 stationary frames. ATK and MAT were both 999,999 with Free Magic. Direct Explosion impacts at frames 0, 24 and 48 used a fixed random seed. After 180 blast frames, 180 rewind frames traversed 8.91 seconds of history. Resume covers the first 30 frames after release.

FPS is total frames divided by total elapsed time. Paired change is the median of the four within-pair FPS changes. The percentile columns are medians of each run's frame intervals at that percentile. Worst includes all frames. These measure desktop animation callbacks with rendering enabled. Timings include scheduling delays and do not measure headset presentation or GPU execution time in isolation. CPU measurements are nested and cannot be added together.

#### Compared with the previous workspace

[Four workspace pairs and diagnostics](benchmarks/rewind-shore-pairs.json) compare `index-B-4NepPK.js` with `index-oyUUKezK.js`.

| Phase | Pooled FPS | Median paired change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 188.28 → 187.97 | -0.39% | 4.20 → 4.20 | 8.35 → 6.45 | 12.60 → 12.70 | 108.40 → 145.70 |
| Blast | 42.95 → 46.41 | +7.12% | 18.70 → 16.70 | 43.65 → 37.50 | 71.00 → 52.10 | 100.10 → 112.50 |
| Rewind | 109.16 → 117.74 | +8.49% | 8.25 → 6.45 | 16.45 → 14.60 | 24.95 → 23.05 | 41.70 → 45.90 |
| Resume | 141.79 → 143.15 | +3.35% | 4.45 → 4.50 | 12.50 → 10.45 | 14.60 → 12.60 | 16.80 → 20.80 |

| CPU work | Median total ms | Median peak ms | Worst call ms |
| --- | ---: | ---: | ---: |
| Terrain queue | 370.90 → 283.40 | 23.70 → 18.25 | 39.30 → 32.50 |
| Basin update | 50.60 → 41.05 | 18.85 → 13.75 | 28.80 → 21.80 |
| Water strike | 29.95 → 23.45 | 16.30 → 12.40 | 27.40 → 22.80 |
| Wave grid read | 34.35 → 24.90 | 8.50 → 5.80 | 14.70 → 9.70 |
| Water flow | 208.55 → 190.85 | 9.30 → 7.90 | 14.90 → 15.40 |
| Lakebed mesh | 23.25 → 22.45 | 5.70 → 5.25 | 9.10 → 8.90 |
| Craters | 44.95 → 43.45 | 16.75 → 15.00 | 22.50 → 23.90 |
| Rewind callback | 268.05 → 225.85 | 10.40 → 12.00 | 16.30 → 14.40 |
| Rewind queue | 61.80 → 50.35 | 12.65 → 12.00 | 15.80 → 14.60 |
| Body playback | 148.95 → 134.50 | 4.20 → 4.45 | 5.20 → 6.20 |
| Scene playback | 78.45 → 48.35 | 2.30 → 2.25 | 3.20 → 2.60 |
| Rewind rendering | 534.45 → 504.90 | 4.90 → 5.10 | 11.80 → 9.10 |
| Rewind reflections | 152.55 → 71.75 | 3.95 → 3.75 | 4.40 → 5.00 |
| Rewind water | 16.70 → 16.80 | 6.65 → 6.95 | 8.40 → 9.10 |
| Rewind lake repair | 8.10 → 8.15 | 5.95 → 5.30 | 8.40 → 8.20 |

All four blast runs and three rewind runs gained FPS. One rewind lost 2.27%. Stationary changes ranged from −10.2% to +17.0%. Even the unchanged baseline ranged from 31.0 to 51.8 blast FPS. In pairs 3 and 4, where stationary FPS differed by at most 10%, blast FPS was 38.62 → 41.59 and rewind FPS was 96.26 → 101.13. Rewind p99 rose from 25.05 to 29.15 ms in that subset.

Across the four blast phases the number of terrain queue calls over **16.67 ms** dropped from 12 to 6. Calls over 8 ms rose from 24 to 25. No rewind terrain call exceeded 16.67 ms. The median first cast fell from 37.75 to 25.10 ms and the median initial preview from 16.50 to 13.95 ms. The second cast rose from 5.95 to 6.90 ms. The third fell from 4.90 to 4.35 ms. Median pre-impact pipelines fell from 315.5 to 215 and new pipelines rose from 3 to 4.5. Median entry time fell from 2.99 to 2.48 s.

The largest stall in every blast phase occurred at frame 2. The slowest pair still had a worse maximum blast interval (100.1 → 112.5 ms) and rewind interval (41.7 → 45.9 ms). The latter occurred on frame 60 during masonry restoration. Water flow and crater previews also had slightly larger worst calls. The traces do not establish a single cause for the frame 2 delay. A frame interval can reflect work submitted in earlier callbacks.

#### Compared with the installed client

[Four installed-client pairs and diagnostics](benchmarks/rewind-shore-installed.json) use a separate copy of `index-CJQcZqIO.js` against the same new client. Compare the builds within this cohort because machine throughput varied across runs.

| Phase | Pooled FPS | Median paired change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 238.40 → 203.97 | -11.50% | 4.20 → 4.20 | 4.30 → 6.25 | 4.45 → 18.95 | 8.30 → 170.90 |
| Blast | 51.51 → 55.02 | +6.40% | 16.70 → 16.65 | 41.60 → 35.45 | 62.50 → 54.20 | 108.40 → 96.00 |
| Rewind | 133.67 → 152.84 | +11.38% | 8.15 → 4.25 | 12.65 → 12.55 | 27.10 → 20.80 | 45.70 → 33.30 |
| Resume | 166.39 → 172.36 | +2.37% | 4.35 → 4.30 | 8.40 → 8.40 | 12.55 → 10.50 | 12.70 → 12.80 |

All four pairs gained blast and rewind FPS. The queue exceeded 16.67 ms on 11 calls before and 3 after. Both runs with the new build first lost stationary FPS (−27.63% and −22.61%). In the other two runs the stationary difference was within 1%. Those two pairs gave 51.58 → 56.89 blast FPS and 132.85 → 162.02 rewind FPS. The startup stalls remain unexplained. The installed comparison includes prior changes in the workspace.

### Correctness and limitations

All 16 timed runs destroyed and restored 10,686 stones, recovered the six floor heights and the lake centre, and cleared the remaining terrain work, contact previews, craters, slabs and rigid bodies after release. Some runs entered rewind with work pending. The greatest measured resting-volume difference was below 0.000007 m³. WebGL 2 passed a separate desktop recovery run. A WebGPU diagnostic measured zero missing objects across the three visibility checks and five small pixel differences after restoration. These checks exercise a scripted sandbox sequence. They do not cover manual play, a headset, other platforms or a quest run. The existing empty-method notification from Electrobun appeared on both builds.

An earlier candidate before the seam and splash changes delivered 75.58 → 85.24 rewind FPS but 31.54 → 31.49 blast FPS in four other workspace pairs. Its median basin peak regressed from 28.90 to 34.50 ms. Baseline throughput varied substantially between sessions, so the two experiments cannot isolate the effect of those last two changes.

### CPU fixtures

Node 24, previous workspace → final code, median **milliseconds per fixture**. Seven measured repetitions of 180 frames gave 51.34 → 48.77 for reversing 2,000 chips and 38.97 → 10.15 for one splash crown. All nine debris snapshots matched. All 24 splash snapshots matched in height, position, colour, alpha and normals across time reversal and seed changes.

The 11 water and physics snapshots also matched. Three strikes took 31.91 → 18.71 ms, bed updates 24.00 → 15.22, 30 wave steps 31.80 → 31.02 and repairs 18.07 → 12.14. Masonry went from 0.58 to 0.65 ms, physics preparation from 1.70 to 1.64 and the worker from 3.15 to 3.44. The terrain fixture produced 88,884 triangles and 16 bodies. Scorch work fell from 33.62 to 18.64 ms. Trenching rose from 11.05 to 12.67, fracture from 18.62 to 20.59 and colliders from 8.50 to 8.69. These fixtures do not measure displayed FPS.

## Explosion frame pacing

Large shocks visit occupied prop cells in tile order on non-looping maps. Looping maps still use the wrapped scan. Sparse protected cells index the nearby tiles that can change the slope. Denser sites use the previous local search. The live preview packs old heights, hit flags and displacement samples into the existing WebAssembly scratch. A synchronous call interpolates each tile, limits slopes across tile boundaries and packs the changed tiles in order. History owns a copy of the result. No wave, rewind or worker operation can borrow those arrays mid-call. Grids above 52 tiles on either axis, startup and devices without the module retain the previous implementation.

Water reads one 4 × 4 block at a time for aligned probes. Changed boxes can start or end partway through a block. The wave solver applies the volume constraint after the full read. A wide radial impulse reuses its distances and exponential weights between fixed steps. Each step still reads the current water depth and foam. Recentring the patch changes the origin, and history restoration replaces the impulse objects. Both cause a fresh lookup. Lines, renewed sources and swirling forces use direct sampling.

WebGPU caches pipeline variants by vertex layout, format and draw state. It warms the single-sampled lake variants of blast effects and displaced ground with the main view shaders. This costs additional pipelines at load. The resolution controller samples again sooner under sustained pressure, with the same scale levels, three slow samples to decrease and six fast samples to recover. The cloud interpolates the broad lighting gradient over its folded surface and still shades fine noise per pixel. Ring and shell fragments with zero contribution skip noise evaluation. Debris rendering uses the same orientation axes as collision and rewind.

### Measuring overlapping impacts

Use the [paired procedure](#reproducing-the-comparison) with `-FullHD -Deep -Water` and four pairs for each baseline in AB, BA, AB, BA order. Use `python apps/client/bench/culling.py AB.log BA.log AB2.log BA2.log --detail --cpu --in-flight --webgl GL.log --save results.json` for each set. The harness records the first six frames as frame number, inclusive combat, render, crater preview, chips, Rapier and flow milliseconds, total pipeline count and resolution level. The cast timer starts in the benchmark callback. Its CPU time and the preview can show up in a later animation interval. Nested timers overlap.

The Windows tests used the same Electrobun/WebView2 159 host, Ryzen AI 9 HX 370, Radeon 890M, WebGPU, 1920 × 1080 output and adaptive resolution. Each isolated run used the same sandbox tower view, 240 warm-up and 240 stationary frames, 999,999 ATK and MAT, Free Magic and three seeded direct shoreline Explosion impacts at frames 0, 24 and 48. After 180 blast frames, rewind covered 8.91 seconds in 180 frames, followed by 30 frames after release. These are animation callback intervals, including scheduling delays. FPS pools elapsed time. The paired column gives the median of the four individual FPS changes. Percentiles are medians of per-run percentiles and worst is the longest single interval.

[Pre-change workspace runs](benchmarks/explosion-pairs.json) compared `index-B2EH4wYk.js` with `index-B-4NepPK.js`.

| Phase | Pooled FPS | Median paired change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 138.12 → 173.40 | +24.90% | 6.25 → 4.20 | 8.65 → 8.55 | 14.75 → 12.50 | 225.20 → 108.30 |
| Blast | 30.74 → 34.30 | +10.37% | 29.10 → 25.00 | 66.70 → 60.45 | 104.25 → 85.40 | 154.30 → 120.90 |
| Rewind | 78.04 → 88.03 | -0.98% | 12.50 → 12.45 | 20.95 → 21.05 | 35.50 → 35.25 | 54.20 → 50.10 |
| Resume | 109.86 → 118.94 | -1.46% | 8.35 → 8.40 | 12.60 → 12.60 | 20.80 → 18.70 | 21.00 → 20.90 |

Blast FPS improved in all four pairs by 5.5% to 21.0%. Only pair two had stationary FPS within 10%. In that pair blast FPS rose 10.1% and rewind rose 0.7%. One unusually fast rewind (+85.6%) inflates the pooled result. The median paired rewind and resume changes were slightly negative. The median first cast fell from 49.75 to 42.85 ms and the first preview from 40.50 to 23.55 ms. The later two casts fell from 13.65 and 11.75 to 9.10 and 7.90 ms. The median number of new pipelines at impact fell from 12 to 4. Pre-impact pipelines rose from 208 to 316. Median sandbox entry time rose from 2.15 to 2.79 seconds. This includes the effect of launch order and host variability. The slowest remaining blast interval occurred at frame 39. The longest terrain queue call still took 42.7 ms, and a lake strike took up to 31.4 ms.

[Installed-build comparison](benchmarks/explosion-installed.json) used the earlier `index-CJQcZqIO.js` against the same candidate in a separate set of four pairs.

| Phase | Pooled FPS | Median paired change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 154.03 → 151.69 | +0.23% | 4.30 → 4.30 | 8.80 → 8.55 | 12.65 → 14.70 | 112.50 → 158.40 |
| Blast | 32.24 → 32.80 | +7.72% | 27.05 → 25.10 | 71.00 → 62.50 | 106.35 → 91.70 | 141.80 → 133.50 |
| Rewind | 81.46 → 76.31 | -5.30% | 12.45 → 12.50 | 22.85 → 20.95 | 37.60 → 37.50 | 66.60 → 50.10 |
| Resume | 115.12 → 109.03 | -5.41% | 8.35 → 8.40 | 12.80 → 12.60 | 18.80 → 20.80 | 20.90 → 20.80 |

Blast FPS improved in three pairs. Rewind and recovery were slower on average against the installed client. All pairs restored the six floor samples, 10,686 stones and lake centre, with less than 0.001 m³ of measured resting-volume drift. Some runs entered rewind with unfinished terrain or slab work. All ended with empty queues and no leftover bodies, slabs or craters. A separate WebGL2 fallback run passed the same recovery checks. Both paths logged the existing empty-method Electrobun notification. This exercise did not cover a headset, quest playthrough or live input.

The Node 24 CPU comparison used `node apps/client/bench/water-physics.mjs <saved-src>` with 11 measured repetitions after three warm-ups. All 11 state snapshots matched. Median totals in ms were 39.03 → 36.51 for three lake strikes, 29.29 → 26.02 for bed updates, 59.38 → 32.82 for 30 wave steps, 19.12 → 18.25 for repairs, 1.43 → 1.14 for physics preparation and 3.44 → 3.55 inside the worker. The separate `terrain-slabs.mjs` fixture produced 88,884 triangles and 16 bodies. Trench and scorch times rose from 11.40 to 12.02 and 29.73 to 36.01 ms respectively. Fracture and collider times fell from 17.88 to 17.55 and 9.09 to 8.56 ms. These CPU fixtures do not measure display speed.

## Water processing, physics preparation and rewind

The active wave patch reads aligned samples by tile, including the current bank weights and crater floor. Irregular samples, seams needing interpolation, slopes and off-map nodes still use the general probe. Dry cells can skip water queries on indexed maps. A custom bed sampler can still supply water without the map index. The CPU wave renderer uses the existing WebAssembly playback kernel at zero interpolation to generate the image, with the JS path retained. This synchronous use of terrain scratch must finish before another terrain or playback operation.

Lake excavation retains up to three ordered strike lists with at most 32,768 sampled depths each. Reuse requires identity of every strike and the same shallow-water rule. Only strike depth is cached. Water level, bank changes and flood connectivity still follow the live land. The last strike's removal restores the hidden bed cells directly. The lake-bottom mesh uses pre-sized vertex and index arrays. During Time playback a reappearing pool uses the recorded wave patch. The stopped scenery update can combine changes to banks and holes into one mesh before drawing. Release flushes pending changes, reads dirty terrain and resumes simulation from the rewound state.

Rapier's worker decides whether a group of small colliders can be replaced with a single hull, using the same volume limits and point order as local physics. The main thread still decides any case that could crumble immediately because all pieces were filtered away. Original shapes stay available for local recovery. Terrain patch offsets are shared across bodies. During masonry restoration, large missing groups mark the union of their crack neighbourhoods in one bounded grid per building. Very sparse buildings retain the per-stone checks.

### Comparing the shoreline runs

The [raw measurements](benchmarks/water-physics-pairs.json) compare `index-CJQcZqIO.js` with `index-B2EH4wYk.js`. Use the [paired procedure](#reproducing-the-comparison) with `-FullHD -Deep -Water` in alternating AB and BA order for eight pairs. Run `python apps/client/bench/culling.py AB.log BA.log AB2.log BA2.log AB3.log BA3.log AB4.log BA4.log --detail --cpu --in-flight --webgl GL.log --save docs/benchmarks/water-physics-pairs.json`. The flag allows terrain processing to still be in flight at the fixed start of rewind. It requires a trace of the six longest intervals, no pending impact previews and all queues empty after release. The default CPU check still requires the terrain queue to drain before rewinding.

Windows Electrobun, WebView2 159, Ryzen AI 9 HX 370 with Radeon 890M, WebGPU at 1920 × 1080 output with adaptive resolution. Each temporary session faces the tower in sandbox map 9990. After warm-up and 240 stationary frames, the benchmark uses 999,999 ATK and MAT, Free Magic and three direct Explosion impacts at the shore on frames 0, 24 and 48. The blast and rewind phases each last 180 frames. Time reverses 8.91 seconds before release and 30 more frames. Stationary means a fixed view. The test bypasses casting inputs and uses isolated saves.

Frame intervals come from animation callbacks. FPS pools frames over elapsed time. The median paired change gives each pair equal weight. Percentiles are medians of per-run percentiles. Worst means the largest single observed interval. The slow-frame records associate inclusive CPU timers with an interval. Those timers overlap, and they cannot isolate display scheduling or GPU execution.

| Phase | Pooled FPS | Median paired change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 191.19 → 178.78 | +2.40% | 4.20 → 4.25 | 6.45 → 8.50 | 8.50 → 8.95 | 112.40 → 112.60 |
| Blast | 39.89 → 35.76 | +1.07% | 20.85 → 25.10 | 53.95 → 62.65 | 77.05 → 102.20 | 120.80 → 133.40 |
| Rewind | 93.71 → 84.28 | +0.99% | 10.35 → 12.45 | 18.80 → 22.90 | 35.45 → 35.50 | 66.70 → 54.30 |
| Resume | 123.78 → 113.29 | -5.94% | 8.35 → 8.40 | 12.55 → 12.60 | 14.65 → 16.70 | 20.90 → 20.90 |

The CPU table gives median total time per phase and the largest individual call across the eight runs. Water flow includes the visible bed updates. A repair can mark the bed dirty for that update. Slab preparation precedes the physics dispatch, which includes terrain sampling and messaging. Worker execution is measured separately in the isolated fixture.

| CPU work | Total ms | Worst call ms |
| --- | ---: | ---: |
| Water flow | 350.55 → 384.75 | 25.70 → 19.30 |
| Bed mesh | 63.75 → 46.75 | 16.60 → 12.20 |
| Lake strike | 43.60 → 56.70 | 34.40 → 37.40 |
| Wave grid read | 51.95 → 63.25 | 19.20 → 20.00 |
| Basin edits | 67.90 → 68.95 | 37.30 → 31.70 |
| Slab preparation | 48.20 → 23.15 | 6.90 → 5.40 |
| Physics bridge | 142.85 → 155.85 | 8.90 → 7.40 |
| Terrain queue | 449.15 → 550.60 | 46.40 → 50.60 |
| Water flow during rewind | 20.80 → 28.55 | 14.90 → 16.40 |
| Lake repair | 28.05 → 11.50 | 40.10 → 11.50 |
| Stone restoration | 33.05 → 28.10 | 17.40 → 11.70 |
| Rewind callback | 373.05 → 482.60 | 44.20 → 19.90 |

Across the eight pairs, median changes in each run's largest CPU call were −21.2% for water flow, −30.6% for slab preparation, −6.1% for the physics bridge and −50.3% for the rewind callback. These are paired changes, so they can differ from the ratios of the separate medians above. Across 1,440 rewind frames per build, calls above 16.67 ms fell from 9 to 2. During blasts, water updates above that threshold fell from 12 to 6. Lake strike peak cost increased by 3.8% in the median pair. The candidate's slowest blast frame coincided with a 30.2 ms lake strike and 17.1 ms water flow update. Its slowest rewind interval included only 5.4 ms in the rewind callback.

The pooled FPS regression is real in this sample. Stationary FPS changed by more than 10% in four pairs before the casts began. Two candidate runs lost over 35% of blast FPS and over 44% of rewind FPS. As a sensitivity check, pairs 1, 2, 6 and 8 start within 10% of their baseline stationary FPS. In these four, pooled blast FPS changed from 40.48 to 40.63 and rewind FPS from 92.50 to 94.89. Blast p99 still rose from 72.90 to 75.15 ms, while rewind p99 fell from 35.45 to 29.25 ms. The full data and this smaller comparison do not establish a general FPS improvement.

Four runs per build still had a terrain job at rewind start. Unbuilt slab counts ranged from 0 to 11 before and 0 to 22 after. The physics bridge recorded 27 late polls before and 9 after. In all 16 WebGPU runs and one candidate WebGL 2 smoke test, the six floor samples, all 10,686 stones and the lake returned to their starting state. The measured volume error stayed below 0.001 m³. No invalid poses, pending jobs, slabs or bodies remained after release. Secondary fractures vary with real frame deltas. Headset, quest and other platforms remain untested.

### Isolated water and physics fixture

Run `node apps/client/bench/water-physics.mjs <before-src>` from the root with a saved copy of the original client source. Node 24 alternates order for three warm-ups and eleven measured repetitions. The first iteration verifies 11 snapshots including mesh attributes and indices, wave fields, restored stone flags, collider counts, volumes, masses and solver output. The fixture uses three overlapping 16 m strikes, 30 wave ticks, three repairs, three towers and a 64-slab batch. It times structured cloning and the solver separately in the same process. These are CPU milliseconds, independent of rendered FPS.

| Work | Before | After |
| --- | ---: | ---: |
| Apply lake strikes | 40.010 | 39.606 |
| Build excavated beds | 55.403 | 25.515 |
| Advance waves | 59.787 | 60.880 |
| Repair lake strikes | 50.573 | 18.371 |
| Restore masonry | 0.557 | 0.708 |
| Prepare and clone physics batch | 3.025 | 1.466 |
| Process batch in solver | 2.091 | 3.554 |

The worker takes on the convex-volume decisions. This reduces synchronous preparation while increasing solver time. Wave stepping and the small masonry case also measured slightly slower. These figures describe one machine and workload.

## Terrain queue and detached slab spikes

The terrain queue checks its budget after a lake strike. A large scar yields between normal passes and uses a bounded local vertex table. Dry cell permissions and neighbouring edges can be reused within a sheet. Wet corners still sample depth individually. The tile drawer caches up to 128 base and overlay combinations and reads the current border separately. Grid-aligned wave samples use the same strike depths as the bed. Rewind rebuilds those depths. Off-grid seams still interpolate. A narrow trench rejects samples outside its maximum noisy, leaning and bowed width.

For slabs of at least 96 stones the geometry worker also prepares collider shapes from the same stones and centre. The main thread checks the layout, consumes the result once and retains local generation for missed deadlines and unsupported workers. Dropping a pending slab clears its prepared shapes. Each physics tick prepares bodies once. The cutting plane rejects untouched cubes before allocating faces. Small cut faces reuse scratch space within one synchronous clip. The support, hit, time and rewind rules stay the same.

### Measuring queue and slab updates

[Raw desktop results](benchmarks/terrain-slab-pairs.json) compare the installed baseline `index-CjKeYX7V.js` and `index-CJQcZqIO.js`. Follow the [paired procedure](#reproducing-the-comparison) with `-FullHD -Deep -Water`, alternating AB, BA, AB, BA in isolated sessions. Summarize with `python apps/client/bench/culling.py AB.log BA.log AB2.log BA2.log --detail --cpu --webgl GL.log --save docs/benchmarks/terrain-slab-pairs.json`. GL is a separate candidate smoke test.

Windows Electrobun, WebView2 159, Ryzen AI 9 HX 370, RDNA 3, WebGPU, 1920 × 1080 output with adaptive resolution. Each run uses the fixed tower view on sandbox map 9990, 999,999 ATK and MAT, Free Magic and three seeded, direct Explosion impacts on the shore at frames 0, 24 and 48. After 180 blast frames the harness rewinds 8.91 seconds over 180 frames, releases and observes 30 frames. Frame timings are animation callback intervals. FPS pools elapsed time across runs. Percentiles are medians of per-run percentiles and worst is the largest single interval. Compare within these pairs because machine load differs from earlier measurements.

| Phase | Pooled FPS | Median paired FPS change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary, 240 frames | 232.61 → 229.36 | −2.37% | 4.20 → 4.20 | 4.40 → 4.45 | 8.30 → 8.45 | 24.9 → 29.0 |
| Blasts | 47.81 → 51.11 | +9.47% | 16.70 → 16.70 | 41.70 → 41.60 | 66.70 → 66.75 | 95.9 → 83.4 |
| Rewind | 133.04 → 136.20 | +2.73% | 8.20 → 6.30 | 12.65 → 12.60 | 29.15 → 25.00 | 37.4 → 49.9 |
| Resume | 160.84 → 165.47 | −0.05% | 6.25 → 4.30 | 8.50 → 8.50 | 12.50 → 12.50 | 12.6 → 12.7 |

The second table uses inclusive CPU timers. Totals are medians per phase. Each tail record contains calls, p95, p99, maximum, calls over 8 ms and calls over 16.67 ms. Different timers may overlap. Slab preparation runs before physics and is timed separately from the subsequent detached slab update.

| Work | Total ms | p95 ms | p99 ms | Worst call ms | Calls over 16.67 ms across four runs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Blast terrain queue | 450.30 → 331.10 | 10.50 → 10.60 | 23.15 → 23.60 | 32.3 → 25.8 | 15 → 10 |
| Detached slab updates | 86.00 → 68.35 | 2.15 → 1.75 | 5.25 → 4.40 | 9.0 → 6.1 | 0 → 0 |
| Rewind terrain queue | 63.35 → 59.45 | 12.30 → 10.25 | 14.35 → 13.70 | 17.5 → 15.2 | 1 → 0 |

Scorch work fell from 171.55 to 101.10 ms per blast sequence. Slab preparation fell from 72.80 to 50.75 ms, though its largest call rose from 7.4 to 14.2 ms. The largest main-thread physics bridge call rose from 6.8 to 14.8 ms. Water strikes and basin changes still took up to 24.3 and 22.5 ms. Three pairs gained blast FPS and one lost 3.28%. Rewind had one 49.9 ms interval in the fourth candidate run. The largest rewind callback fell from 21.2 to 20.3 ms. These aggregate timers cannot identify the cause of that frame.

All eight paired runs and the WebGL 2 check ended the blast phase with empty terrain and contact queues. Unbuilt slabs at that point numbered 0, 10, 1, 0 before and 0, 6, 0, 10 after. Frame deltas affect secondary fractures. After release all three queues were empty, all 10,686 stones and six floor samples were restored, no detached bodies remained, and the lake returned to its initial level with volume error below 0.001. No headset or quest playthrough was measured.

### Comparing geometry directly

Run `node apps/client/bench/terrain-slabs.mjs <before-src>` with a copy of the original client source that can resolve the same dependencies. Node 24 alternates builds for three warm-ups and eleven measured runs. The first run checks the trench grid, all 88,884 triangles and vertex attributes, 16 resulting bodies, their cuts and collider data for exact equality. Median CPU milliseconds for seven 160 × 160 trench samples went from 15.084 to 6.272, one scorch sheet from 22.313 to 17.107 and fracturing five 480-stone slabs from 16.899 to 7.425. Local collider generation was essentially unchanged at 5.965 to 5.985 ms. This fixture excludes rendering, worker scheduling and the Rapier solver.

## CPU work during destruction and rewind

Terrain keeps an immutable grid for each history entry. A hit copies changed tile heights on the first write, retains protected tile metadata and refreshes the bare grass margin when a neighbour changes. The crater sampler reuses noise vertices and edge values. The worker and main thread each have their own WebAssembly slope scratch space. A generator must copy the result out before yielding to another blast or water playback. Large grids and unavailable WebAssembly use the JS solver.

Large blasts walk occupied plots in row order. Complete removal skips the support search. Partial collapses reuse the building's breadth-first queues and mass arrays. Collision updates have a separate dirty set from display meshes. The last remaining timestamp for a missing stone or cut lets rewind skip empty time intervals until a new revision. Replaying a cut must invalidate the collider even if the stone count stays the same.

Within a physics update each swept patch can be reused until it is lifted. Sleeping piles propagate support from fixed ground or a moving body along reverse contact edges. Unsupported cycles wake. Wall heights are shared within a synchronous debris step, with a separate precise probe for cut stones. Airborne fragments discard their forward floor and support cache during playback. Live waves can supply a bed directly over authored water. Flooded land still checks the current bank before accepting a wave.

### Isolated CPU comparison

Save an unmodified source tree alongside the client distributions. Run `node apps/client/bench/cpu-destruction.mjs <before-src>` from the repository root with Node 24. Both builds run in one process, alternating order with three warm-ups and eleven recorded runs per build. The fixture compares all terrain and preview tiles, direct and fallen counts, total restoration and the ordered patch keys. The figures below are median milliseconds for complete workloads. They exclude rendering and Rapier solver time.

| Workload | Before | After |
| --- | ---: | ---: |
| Three 28 m previews | 18.492 | 13.741 |
| Three committed overlapping craters on mixed sand | 61.807 | 45.464 |
| Four blasts, 32,016 stones, 222 secondary falls | 76.421 | 13.564 |
| 180 restoration queries across the four breaks | 54.085 | 9.230 |
| 180 contact sweeps for 256 moving bodies, 22 patches | 6.783 | 2.378 |

### Desktop CPU comparison

Use the [paired procedure](#reproducing-the-comparison) with `-FullHD -Deep -Water` and the original and candidate client distributions. Run `python apps/client/bench/culling.py <AB.log> <BA.log> <AB2.log> <BA2.log> --detail --cpu --save docs/benchmarks/cpu-pairs.json`. The CPU check also requires the post-release world survey to match the starting one. The harness reads six floor heights, counts slabs and bodies, checks finite poses and checks the pending mesh count. Each timer records total, maximum and number of calls. Nested intervals overlap. The Rapier timer covers the main thread's update and worker bridge. It excludes solver execution on the worker.

The [raw CPU pairs](benchmarks/cpu-pairs.json) compare `index-BM866rQU.js` to `index-CjKeYX7V.js` on Windows with Electrobun, WebView2 159, Ryzen AI 9 HX 370 and RDNA 3. The output canvas was 1920 × 1080 with the same adaptive rendering settings. Map 9990, a fixed tower view, Free Magic and 999,999 ATK and MAT were used for three direct Explosion impacts along the shore. The harness seeds randomness before impact. Real frame deltas drive the simulation, so secondary breaks and body counts vary. No player saves are used.

| Phase | Pooled FPS | Median paired FPS change | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 142.22 → 165.08 | +13.1% | 8.15 → 6.25 | 8.65 → 8.60 | 12.60 → 12.55 | 120.7 → 121.1 |
| Blasts | 27.55 → 31.48 | +7.2% | 29.25 → 29.20 | 75.05 → 75.00 | 112.65 → 110.45 | 150.0 → 129.2 |
| Rewind | 70.20 → 83.43 | +10.7% | 12.60 → 12.50 | 27.00 → 20.90 | 45.85 → 45.85 | 58.3 → 50.2 |
| Resume | 112.89 → 124.04 | +6.5% | 8.40 → 8.30 | 12.60 → 12.55 | 16.60 → 16.65 | 16.7 → 20.8 |

FPS pools frame counts and elapsed requestAnimationFrame time. Percentiles are medians of the four per-run percentiles. Worst is the slowest recorded interval. Pair two was unusually fast even while stationary, so the pooled FPS gain overstates a typical pair. Blast FPS changed by +1.0%, +63.8%, +13.4% and −2.0%. Rewind changed by +0.3%, +81.1%, +12.0% and +9.5%. These measurements include rendering and scheduling delays. They cannot establish GPU execution time or headset performance.

| Inclusive CPU timer | Median total ms before → after | Longest call ms before → after |
| --- | ---: | ---: |
| Ground queue during blasts | 536.95 → 550.30 | 59.5 → 57.8 |
| Ground queue during rewind | 256.80 → 244.60 | 26.7 → 25.6 |
| Structural blast | 37.60 → 32.40 | 12.0 → 8.1 |
| Support search | 17.35 → 15.35 | 6.7 → 4.9 |
| Wall colliders | 14.40 → 11.50 | 6.6 → 5.8 |
| Rigid physics bridge | 169.65 → 160.70 | 13.6 → 10.0 |
| Slabs | 103.90 → 111.90 | 12.5 → 15.3 |
| Rubble pools | 1283.95 → 1060.25 | 16.9 → 12.9 |
| Masonry restoration | 56.65 → 43.65 | 16.5 → 19.6 |

The broader ground queue includes work beyond calculating heights. It took 2.5% longer during the 180 blast frames despite faster isolated deformation. Slabs also took longer. The worker reported four late updates across all four candidate runs and zero on the baseline. Every run emptied the field and restored 10,686 stones, zero craters, zero remaining bodies and slabs and all six starting floor heights after an 8.91 s rewind and 30 resume frames. Resting water volume stayed within 0.001 m³ and the original water level and bed returned. Both builds logged the known empty-method Electrobun message.

A separate 1080p WebGL 2 run on the Radeon 890M restored 25 craters and 204 active bodies to the original empty state. Set `SOULS_RENDERER=webgl` for that run and pass its output via `--webgl <log>`. This checks the desktop fallback only. Headset pacing and full quest runs remain untested.

## Fate and lifted limits in the cheat book

`fate: [foe, boss]` in `game/skill-library.js` is the part of maximum HP that a blow of `share` takes. `enemyBlow(c, share, e)` puts it into the damage formula as `Math.max(own, b.mhp * least)`, so `computeDamage` applies elements, rates, guard and criticals and `checkEnemyDeath` handles Grit, revival and immortal phases. No second damage path exists. Callers without a target, such as falling masonry in `chaos.js`, get the plain blow. Validation requires a fate on every spell with a share.

`levy` moved to `combat/cheat-cost.js` so that powers, legends and laws share it. Infinity became a toggle with the same pattern as No Mind and Echoing Moment: `off`, its own upkeep and a cancelled hand. A shot is held for `keep` seconds, then `reflectOntoEnemy` changes its owner, which keeps it from being caught twice.

Return by Death used to seize every foe within 16 meters on waking. `seize` goes through `spellContact`, which engages roaming foes, so a return near a peaceful enemy started a fight with it. It now seizes only foes that already have a battle. On map 47 this had let a wandering Tove kill the player seconds after a return.

Checked on Windows in Chrome with an RTX 4060 Laptop GPU, in the sandbox with Free Magic at level 50, against two 50,000 HP Red Beasts, one flagged as a boss. Common foe and boss lost: Void 100% and 50%, Explosion 100% and 53%, Rift 100% and 19%, Heaven's Sword 100% and 45%, Punch 100% and 100%, Gather 100% and 35%, Tornado 100% and 22%, Wind 40% and 6%, Lightning 15% and 1.4%. Repeated by Echoing Moment, Void ran at 58 FPS and Weight of the Sky at 58 FPS with a worst frame of 100 ms. Four Headless Knights under Illusion lost three within about six seconds, the one flagged as a boss included. No headset, native desktop window, real boss script or full quest run was tested.

## Reproducing the book damage comparison

Run `node apps/client/bench/spell-damage.mjs` from the repository root. The comparison uses the pre-tuning damage rules at `0ab9392` and the updated client. For the old column, run the same script against that revision in an isolated checkout with client dependencies. Omit `--legacy-control` for both. That flag models older v0.2.58 control effects only.

The script sends specified contacts through `CheatMagic.hurt` and `CombatSystem.computeDamage` with neutral element and damage rates. It compares a fixed weapon at ATK/MAT of 45/10, 94/55 and 209/160. Each row lists its own contact pattern. The target has unlimited HP for measurement. There is no critical, guard, variance, aim simulation, collateral damage or real-time DPS measurement. Compare the MP per activation separately from upkeep, blocks, dodges and repeated casts. Serious Punch formerly spent the full pool with a minimum of 40 MP. It now uses the regular 60 MP quote. Its charge determines power independently of the amount paid, including with MP discounts and Free Magic. See the [comparison table](benchmarks/spell-damage.csv).

### Damage per second check

On Windows Electrobun WebGPU, use a fresh isolated level 38 actor 8 with 107 ATK and 67 MAT. Evaluate the leader's normal attack and paid native attacks through `computeDamage` with solo Chaos active and the player skill flag set. Pass book contacts through `CheatMagic.hurt`. Set DEF and MDF to 20, rates to 1 and variance to zero. Divide damage by seconds per action, counting the longer of native recovery and the skill's own cooldown. A swing takes `0.32 / (1.025 × 0.9)` seconds here. For book attacks add full charge and recovery, or use the repeat interval for Lightning.

| Action | Seconds | Before DPS | After DPS | MP |
| --- | ---: | ---: | ---: | ---: |
| Basic | 0.347 | 1,119 | 1,119 | 0 |
| Soul Arrow | 0.9 | 328 | 1,491 | 6 |
| Shockwave | 0.9 | 431 | 1,717 | 6 |
| Soul Discharge, four hits | 6 | 197 | 384 | 28 |
| Lightning | 0.3 | 1,313 | 1,943 | 5 |
| Fire | 1.35 | 809 | 1,800 | 10 |
| Explosion | 4 | 683 | 1,944 | 32 |
| Gather | 7.5 | 526 | 1,944 | 65 |
| Cleave, three strokes drawn in two seconds including pause | 2.3 | 1,119 | 2,426 | 22 |
| Serious Punch | 3.2 | 2,146 | 2,325 | 60 |
| Singularity | 9.8 | 405 | 1,851 | 76 |

These estimates assume every listed hit lands and include upkeep for the specified hold. They omit travel time, missed attacks, exhaustion, bonus effects and time spent switching actions. Soul Discharge rose from 1,180 to 2,304 damage in one cast. The six-second cooldown allows other attacks between casts. Test rotations separately.

### Charged swing comparison

With the same level 38 setup on Windows Electrobun WebGPU, drive a desktop swing from release through its hit window in `updatePlayerAttack`. Use a fresh non-guarding dummy with a 2,000 point stagger gauge. Sample the hit multiplier through `computeDamage`, the weapon's attack-state effect through `groggyHit` and the power sent to props and walls. Supply full stamina for each sample. Use the hold plus 0.347 seconds of swing time to estimate DPS. This comparison excludes bonus actions, backstabs, stagger finishers, criticals, damage variance and stamina exhaustion.

| Hold | Damage before → after | Estimated DPS before → after | Stagger points before → after | Wear before → after |
| --- | ---: | ---: | ---: | ---: |
| Tap | 388 → 388 | 1,119 → 1,119 | 107 → 107 | 1 → 1 |
| 0.50 s | 524 → 970 | 619 → 1,145 | 144.45 → 267.5 | 2 → 2.05 |
| 0.65 s | 582 → 1,261 | 584 → 1,265 | 160.5 → 347.75 | 2 → 2.5 |
| 0.90 s | 679 → 1,746 | 545 → 1,400 | 187.25 → 481.5 | 2 → 3.25 |
| 1.15 s | 776 → 2,328 | 518 → 1,555 | 200 → 600 | 2 → 4 |

The heavy swing used 19.51% stamina on both builds. For physical wall impact, the test actor has a multiplier of about 1.051. In the synthetic four-point stone wall test a full swing now opens the wall in one hit instead of two. A tap still needs four. The same full swing at level 1 with 45 ATK and 10 MAT only chips the wall. See `breach.test.mjs` for wall collision and rewind, `break-ready.test.mjs` for both input paths and deferred VR scenery, and `weapon-effects.test.mjs` for damage and stagger caps.

### Critical chance comparison

On the same level 38 Windows Electrobun WebGPU setup, use 5% CRI, zero critical evasion and the loaded difficulty's 3× critical damage. Force successful contacts with zero variance and pass 1,000 equally spaced rolls from 0.0005 through 0.9995 through `applyEnemyHit` per action. Capture damage before HP clamping. Average those samples and divide by the action times above. These are ideal estimates with full contact and no exhaustion.

| Attack | Chance before → after | Estimated DPS before → after |
| --- | ---: | ---: |
| Desktop swing | 13% → 13% | 1,409 → 1,409 |
| Fully charged swing | 13% → 13% | 1,960 → 1,960 |
| Soul Arrow | 5% → 13% | 1,640 → 1,879 |
| Shockwave | 0% → 13% | 1,717 → 2,163 |
| Fire | 0% → 13% | 1,800 → 2,268 |
| Explosion | 0% → 13% | 1,944 → 2,449 |
| Serious Punch | 0% → 13% | 2,325 → 2,929 |
| Gather | 0% → 13% | 1,944 → 2,449 |

`skillCanCrit` checks eligibility without changing shared skill records. The combat system supplies the source, rolls once after evasion and applies the existing difficulty multiplier. Rubble borrows a Wind contact and must pass `environmental: true`. See `combat-hit-rolls.test.mjs` for the rate boundaries, delayed hits, editor exclusions and book roster.

### Critical hit effects on both sides

Repeat the Windows WebGPU level 38 comparison with a 2,000-point stagger gauge, no critical evasion, 20 DEF and MDF, zero variance and a 3× damage multiplier. Select rolls 0.5 and 0.01 to compare direct hits. For the incoming physical attack, force 0% and 100% enemy CRI against an idle player with a 100 damage test formula. The table compares the critical outcomes before and after. Scenery numbers are additional power sent to receivers before material resistance and stat scaling.

| Critical hit | HP damage on both builds | Stagger before → after | Extra wear before → after |
| --- | ---: | --- | ---: |
| Basic swing | 1,164 | 107 → 214 | 0 → 2 |
| Fully charged swing | 6,984 | 600 → 900 | 0 → 4 |
| Full Fire | 7,290 | 0 → 67 | 0 → 2 |
| Enemy strike | 300 | None → 0.6 s interruption | 0 → 2 |

The desktop comparison recorded calls at the wall, prop and ground receivers. Separate synthetic map tests in `breach.test.mjs` confirm wall wear, protected events, ground deformation and rewind. Use `criticalImpact` only for confirmed HP damage. It sends the enemy battler to every receiver on incoming hits. Queue local terrain work through `criticalDent` so a contact cannot drain the entire terrain queue synchronously.

## Closed lakes after terrain destruction

The former rule kept the original surface even as hollow lakebeds and connected craters grew. Each additional cubic meter of excavation below that plane effectively supplied another cubic meter of water. The error was shared by WebGPU and WebGL 2.

[Lake volume](../apps/client/src/world/lake-volume.js) counts equal-area columns at the centers of 0.375 m squares. It groups same-height water tiles by shared edges, including wrapped edges on looping maps. A non-looping edge with water beyond it is an open supply. The terrain worker still identifies candidate basins using the original shoreline and story restrictions. Each committed terrain change, underwater excavation or repair rebuilds the connected groups and solves for a common level using only the original supply. Lower the plane by excess volume divided by wetted area, exclude exposed columns and repeat. This estimates a settled level from the current terrain. It does not simulate the entire drainage process from one isolated depression to another over time.

[Water](../apps/client/src/world/water.js) updates stationary surfaces, bed shading, reflections, floating art, player contacts and the live patch. The original map elevations remain available for passage and shore detection. The moving grid applies signed changes in resting depth, then limits excess crests after readback or local simulation. Splash, absorption, fire, ice and the moving grid boundary can temporarily change the live measurement. Repairs and rewind recompute the resting level from the restored bed.

Run `node --test apps/client/tests/lake-volume.test.mjs` and add `-Water -Deep` to the isolated sandbox runner below. [Measured runs](benchmarks/lake-volume.json) sampled the original lake plus connected tiles before and after three overlapping shoreline Explosion impacts and after rewind. The Windows WebView2 baseline went from 334.61 to 9,580.92 m³ at the original −0.09 m surface. The new WebGPU and forced WebGL 2 clients both retained 334.61 m³ of settled water, lowered the surface to −6.84 m, and restored −0.09 m after rewind. The moving grid is sampled separately and covers only part of the world. The survey is for water quantities, not frame timing.

## Desktop WebGPU renderer

[Electrobun](../apps/desktop/main.ts) adds `renderer=webgpu` to the playable PC URL. Set `SOULS_RENDERER=webgl` before starting the launcher to force the compatibility path. The external browser path stays on Three.js WebGL 2 so WebXR can take over at any time. The map editor and separate native prototype keep their own renderers. Both the host and client must be rebuilt after changing URL selection.

[GameRenderer](../apps/client/src/core/gpu-renderer.js) traverses the existing Three.js scene, updates LOD, lights and cameras, then submits shadows, mirrors, opaque geometry, indirect chips, translucent geometry, UI and screen effects through WebGPU. The main view uses four samples. The [indirect layer](../apps/client/src/world/indirect.js) culls on the same device and submits one indirect draw per active pool into the same pass as the scene. No second presentation canvas, depth packing, WebGL import or readback is needed. The browser and OS still present the final canvas. Mirrors and the screen noise effect still use render targets.

The [material adapter](../apps/client/src/core/gpu-material.js) implements the material types, lighting and shader insertion points used by this game. It is a game-specific subset, with approximations for specular lighting and shadow filtering. New shader hooks need tests in both backends. [The compiler](../apps/client/src/core/gpu-compiler.js) lowers the shared GLSL through Naga to WGSL and pairs samplers with textures. [Programs](../apps/client/src/core/gpu-programs.js) caches pipelines and packs transforms and live material uniforms into aligned records. One pass uploads those records together. Animated textures, cut geometry, render targets and mip generation live in [GPU resources](../apps/client/src/core/gpu-resources.js). Game state remains independent of the renderer.

To rebuild the checked-in translator, install the wasm32-unknown-unknown Rust target and run `python apps/client/shaders/build.py` before `npm run build`. This also regenerates the bundled dependency notices from Cargo.lock. Run `node --test apps/client/tests/gpu-renderer.test.mjs` for actual shader translation and record layout tests. The WebGL route does not load the translator. Missing GPU support or initialization failure selects WebGL at startup. A runtime failure switches drawing to a WebGL canvas behind the existing input surface, keeping the scene and session alive. Recheck any new material that triggers this switch.

### Scene detail and adaptive rendering

The existing map atlas, material batches, instanced near trees and grass, mip generation and two tree levels remain in use. [Grove atlases](../apps/client/src/world/grove-atlas.js) add a third level on maps with readable tree silhouettes. The threshold is the larger of 58 metres or eight times the tallest source tree height, plus the patch radius. A 10% return margin avoids constant swapping. Each grove draws two triangles per tree in one indexed mesh with a shared mipmapped texture. Each tree keeps its own six indices for destruction, including shared loop copies. Ordinary props stay 3D. Keep billboard bounds wide enough for all camera headings. Missing or oversized atlases fall back to the 3D levels.

The atlas shades covered leaves at map load. A [ground colour grid](../apps/client/src/world/bounce-light.js) samples one location per four-by-four tile region and interpolates bounce tint for moving chips up to three metres above their source floor. These are inexpensive approximations. Buildings and nearby trees retain live cached sun shadows so a collapse can change the lighting. The lake uses its existing planar reflection. A stationary camera can reuse it for 36 ms or 78 ms under load, then the mirror cadence applies with a 110 ms refresh bound while visible. A newly visible lake or a changed surface level bypasses the cache. Breaks and restores dirty lighting and remove the stationary delay.

[DisplayBudget](../apps/client/src/core/display-budget.js) samples queue completion every six frames when needed, with at most one outstanding request. Three slow samples above 18 ms with queue delay above 12 ms reduce resolution one step. Six fast samples below 15 ms or with less than 8 ms queue delay recover one step. Ignore pauses over 120 ms. Queue completion includes scheduling delay and is only a pressure estimate. Main perspective views with at least 1.5 million pixels and dimensions of at least 960 × 600 can use 100%, 87.5% or 75% per axis. The WebGPU upscaler sharpens within the neighbouring colour range and transfers the nearest multisample depth to the full-size target. The first depth-independent overlay with draw order 900 or above and everything after it draw at full size in original order. WebXR and WebGL 2 keep their existing paths.

Only reduced views with four or more eligible masonry draws prefill depth for up to six nearby meshes. Use position-only shaders and disable colour writes. Exclude transparent objects, terrain holes, sprite cutouts and unready pipelines. Avoid the extra pass at native resolution. The same position-only path simplifies shadow casting for masonry. Opaque materials skip unnecessary alpha tests and lamp and back-facing shadow calculations.

The sandbox retains at most 12 MiB of pristine masonry vertex arrays plus their GPU resources. Reuse requires every original stone and sampled neighbour to be present, uncut and undamaged. New construction clears the cache. Terrain uses partial height texture uploads on consecutive versions and full uploads after skipped versions. Chip launches transfer only new ring entries. Rewind branches and pool resets invalidate the generation. Shore weights are static, with all heights sampled anew from the active land history.

#### Measuring scene detail

Use the same [sandbox procedure](#reproducing-the-comparison) with `--detail` added to the Python command. Both versions now require visibility passes. Use the same alternating order, fresh temporary saves, hardware, camera and 1264 × 761 game window. The [windowed comparison and diagnostics](benchmarks/display-budget-pairs.json) include two completed pairs. For the [1080p runs](benchmarks/display-budget-1080p.json) add `-FullHD` to each PowerShell command to force a 1920 × 1080 canvas and matching camera aspect. Use four logs in AB, BA, AB, BA order and omit the separate diagnostics for this second file. The baseline is the previous local WebGPU build `index-CYbJOvk2.js`. The updated client is `index-BM866rQU.js`. All comparisons are relative to their paired controls. The earlier renderer measurements ran at different system loads.

In a preliminary four-pair comparison with adaptive scaling enabled even at 1264 × 761, both versions achieved 49.74 FPS during the blasts. Blast p95 increased from 39.60 to 41.70 ms. The additional resolve, depth transfer and sharpening cost was a reason to retain native resolution in small views. Keep this separate from the final timings. The optional diagnostic forces 100%, 87.5%, 75% and 100% at 1920 × 1080 after the timed phases. It also compares one restored view with and without the third tree level while indirect visibility is disabled.

The 1080p measurements used Windows Electrobun, WebView2 159 and the RDNA 3 adapter. Each phase used the timing and workload described below, including the same 999,999 ATK and MAT and three shoreline impacts. The columns show before → after. FPS pools the elapsed time. Percentiles are medians of run percentiles and worst is the longest animation frame in any run. The candidate could change its internal resolution and the baseline always rendered at full size.

| 1080p phase | Pooled FPS | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stationary | 134.98 → 176.04 | 8.30 → 6.15 | 12.40 → 8.50 | 12.60 → 10.50 | 112.30 → 33.40 |
| Three explosions | 28.27 → 31.27 | 29.25 → 29.25 | 77.05 → 75.00 | 110.55 → 102.05 | 133.30 → 129.30 |
| Deep rewind | 70.17 → 79.77 | 12.50 → 12.50 | 25.10 → 23.05 | 48.00 → 41.75 | 62.50 → 50.00 |
| After release | 105.84 → 116.99 | 8.40 → 8.40 | 12.70 → 12.60 | 18.75 → 16.55 | 20.90 → 20.80 |

| Run order | Stationary FPS | Explosion FPS | Rewind FPS | Reduced frames over the entire session |
| --- | ---: | ---: | ---: | ---: |
| AB | 146.88 → 155.57 | 28.00 → 29.84 | 72.56 → 74.83 | 342 |
| BA | 137.73 → 234.06 | 27.94 → 45.83 | 68.21 → 132.43 | 186 |
| AB | 121.45 → 156.01 | 27.85 → 27.19 | 70.77 → 68.32 | 330 |
| BA | 136.42 → 178.20 | 29.31 → 27.95 | 69.29 → 68.53 | 312 |

The second pair accounts for much of the pooled gain. Median paired FPS changes were +29.5% stationary, +2.1% blasting and +1.0% rewinding. Both stress phases lost FPS in the last two pairs. Median total time on the CPU inside the renderer over 180 frames changed from 1190.80 to 1189.75 ms during explosions and from 892.95 to 920.05 ms during rewind. Treat the stress gains as inconclusive. The worst blast still exceeded 129 ms.

The first windowed pair held similar stationary frame times. During blasts it measured 49.23 → 49.57 FPS and 62.50 → 54.30 ms p99. Rewind measured 158.72 → 155.31 FPS. The second pair experienced a large shift in frame pacing, including a 162.5 ms stationary frame on the candidate and a baseline blast phase lasting over six seconds. Another attempted pair timed out without a report. The pooled windowed result is confounded. Keep the raw data for diagnosis.

The separate 1080p functional check observed both lower resolutions, twelve depth draws over the two reduced frames, then a return to full size. With the original window restored, toggling only the third tree level in the same restored direct-draw view reduced total calls from 203 to 194 and visible tree and prop triangles from 58,731 to 55,339. One grove patch switched. A separate direct versus indirect comparison had identical pixels after destruction and one pixel differed by two channel levels after release. These are diagnostics on the updated client. They do not measure image fidelity relative to the old client.

All completed stress runs verified a lower lake surface after the blasts and restoration of the original resting level and bed. Longer runs can exhaust the moving wave effect before the final blast sample. The script checks drawdown and resting volume separately from transient waves. Desktop WebGL 2 also restored all 10,686 stones with zero remaining craters. The existing empty-method host message appeared on both versions. No headset, Steam Deck or full story route was tested.

### Visibility under destruction and rewind

The [visibility planner](../apps/client/src/core/gpu-visibility.js) leaves near opaque occluders in the first pass and groups compatible trees, meadows and ground plots. The [GPU kernels](../apps/client/src/core/visibility-shader.js) take the farthest of all four depth samples in 4 × 4 and 32 × 32 tiles. They test the entire projected bound with a pixel margin and depth bias. Ambiguous or large bounds stay visible. The GPU packs surviving instances and their colors together and writes fresh indirect counts every frame. Chips share the depth data and displacement map. No old depth survives a demolition, rewind, camera change or resize. Game rendering needs no visibility readback.

The split requires a main perspective view with eligible opaque draws and either active indirect chips, 1.2 million candidate vertex references, 20,000 candidates or 180,000 rigid vertex references. Small scenes, special passes and unsupported devices keep direct draws. Transparent effects retain their order. Closed crate and bin boards and solid chips use backface culling. Keep open cuts and leaves double-sided.

At map build, buffers of at least 2,048 quads use 64-tile regions. Up to 512 quads share a region, over 6,144 split into 16-tile cells and the remainder use 32-tile cells. Original quad indices stay available for destruction and rewind. Fully empty tree patches stop drawing until restored. Repeated impacts on the same displaced grid reuse existing plots when floor and coverage match. An update publishes its last visual displacement once while collision and water retain their update order.

#### Reproducing the comparison

Keep the pre-change and candidate client distributions in separate directories. Use the Windows launcher and desktop build with isolated saves. Run `powershell.exe -NoProfile -File apps/client/bench/sandbox.ps1 -Game "<original directory>" -Client <before> -Second <after> -Deep -Water` four times, swapping the directories on runs two and four. Save each stdout log. Run the candidate alone with `-Deep -Water -Visibility` for GPU readback and same-state pixel comparisons. Separately force `SOULS_RENDERER=webgl` for a single `-Deep -Water` fallback run. Summarize with `python apps/client/bench/culling.py pair0.log pair1.log pair2.log pair3.log --diagnostic check.log --webgl gl.log --save docs/benchmarks/culling-pairs.json`.

The [paired results](benchmarks/culling-pairs.json) cover Windows Electrobun/WebView2 at 1264 × 761. The sandbox faces the tower on map 9990 for 240 warm-up and 240 stationary frames. At 999,999 ATK and MAT with Free Magic, the harness invokes Explosion impacts by the lake on frames 0, 24 and 48 of 180, then rewinds 8.91 seconds over 180 updates and measures 30 frames after release. It seeds the impacts, though real frame timing affects secondary effects. FPS uses total frames over elapsed animation-frame time. Percentiles are medians of the per-run percentiles and worst is the maximum interval. These measure desktop frame pacing. They do not measure GPU execution time or headset presentation.

#### Results on Windows

Four pairs compared `index-DM0HScfK.js` with `index-CYbJOvk2.js` on WebView2 159. WebGPU reported RDNA 3 and the WebGL 2 fallback identified the Radeon 890M. Each cell shows before → after. Times are milliseconds.

| Phase | FPS | p50 | p95 | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stationary | 239.90 → 238.62 | 4.20 → 4.20 | 4.30 → 4.30 | 4.40 → 4.40 | 4.40 → 8.40 |
| Three explosions | 52.27 → 53.27 | 16.70 → 16.60 | 43.60 → 39.65 | 58.45 → 62.55 | 70.80 → 71.00 |
| Deep rewind | 151.09 → 153.65 | 4.20 → 4.20 | 12.60 → 12.55 | 27.05 → 25.05 | 41.70 → 29.30 |
| After release | 233.92 → 231.97 | 4.20 → 4.20 | 4.30 → 4.30 | 8.35 → 8.35 | 8.60 → 8.40 |

Median CPU time inside the renderer over 180 frames fell from 744.85 to 665.75 ms for blasts and 421.40 to 401.10 ms for rewind. End-to-end gains were small. Blast p99 got worse and a ground update still took up to 32 ms. Median cumulative terrain update time changed from 515.00 to 499.35 ms, water flow from 209.75 to 216.35 ms, physics update from 103.05 to 104.30 ms and chip updates from 484.00 to 463.15 ms. Timers overlap and exclude asynchronous worker execution. Avoid extrapolating these measurements to other machines or headset play.

All eight runs destroyed and restored 10,686 stones with zero remaining craters. Sampled resting water volume stayed within 0.001 of its starting value. This check excludes transient waves. The separate WebGL 2 run also restored the scene. An empty-method Electrobun rejection occurred on both builds.

In a separate run, the visibility pass and direct drawing of the same simulation state matched pixel for pixel after the blasts (273 → 186 draw calls). After release, two pixels differed by at most eight channel levels (210 → 117 calls). All 363 patches hidden after destruction contained only zero matrices and none remained hidden after rewind. The stationary comparison used 192 calls on both paths. Synthetic occluder depth applied, cleared and restored at 128 and 131 pixels gave indirect counts of 1, 2 and 1 at both sizes. The third instance stayed outside the frustum.

### WebGPU measurements

The [raw paired runs](benchmarks/renderer-pairs.json) used the Windows Electrobun 2.0.8 host and WebView2 159 on a Ryzen AI 9 HX 370 laptop at 1264 × 761. WebGL identified the Radeon 890M via ANGLE D3D11. WebGPU reported RDNA 3. The RTX 4060 Laptop was also present. These paired runs cover Windows desktop play only.

Freeze the old dist directory before editing. Locally, the baseline entry is `dist/RendererBench/before/assets/index-vWtNr8z0.js`, and the new entry is `dist/RendererBench/after/assets/index-BCp_3DsR.js`. Run `powershell.exe -NoProfile -File apps/client/bench/sandbox.ps1 -Game "<original directory>" -Client dist/RendererBench/before -Second dist/RendererBench/after` and save stdout to a file. Reverse the directory order on alternate runs. Use `-Deep` on pairs three and four. Run `python apps/client/bench/renderer.py <six output files in order> --save docs/benchmarks/renderer-pairs.json`. The optional `-Preview` captures a diagnostic frame instead of timing. Each pair shares one WebView and uses isolated saves. Check the recorded backend and indirect draw counter. The same empty-method Electrobun rejection appeared on both pages in all six pairs.

The camera faced the tower on sandbox map 9990. After 240 warm-up frames and 240 stationary frames, the harness set ATK and MAT to 999,999 and used Free Magic to call the gameplay Explosion impact at frames 0, 24 and 48 by the water. Each 180-frame blast phase removed all 10,686 stones. The shorter hold went back 0.557 s in 45 updates. The extended hold went back 8.910 s in 180 updates and restored 10,686 stones and zero craters in every run. Each release was followed for 30 frames.

FPS pools requestAnimationFrame intervals while the game renders. It measures host frame cadence, not GPU timestamps or guaranteed display presentation. Other columns show median run percentiles and the largest observed interval in ms. Arrows go from WebGL 2 plus the indirect canvas composite to the direct WebGPU renderer.

| Phase | Pairs | FPS | p50 | p95 | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stationary | 6 | 187.8 → 192.4 | 4.20 → 4.20 | 8.40 → 8.40 | 8.45 → 8.55 | 154.3 → 99.9 |
| Overlapping impacts | 6 | 27.1 → 33.6 | 33.40 → 27.10 | 68.80 → 66.70 | 98.15 → 89.65 | 112.7 → 125.0 |
| Short rewind | 4 | 52.0 → 68.0 | 18.75 → 14.65 | 27.05 → 22.85 | 27.15 → 27.20 | 37.4 → 41.5 |
| Short release | 4 | 42.7 → 59.2 | 20.90 → 16.75 | 31.35 → 25.05 | 41.70 → 33.40 | 54.1 → 37.7 |
| Extended rewind | 2 | 76.4 → 87.9 | 12.50 → 10.45 | 22.90 → 20.80 | 35.40 → 39.70 | 50.0 → 58.5 |
| Extended release | 2 | 103.5 → 145.4 | 10.35 → 8.20 | 14.80 → 10.50 | 18.85 → 10.50 | 25.1 → 12.6 |

WebGPU won all six blast phases. Median paired FPS gain was 16.7%. One unusually fast run (+87.2%) raised the pooled result to +23.9%. These are live, frame-indexed inputs. Time-based effects and solver scheduling meant 24–31 craters remained before rewind. Median main-thread render call time summed over the blast phase fell from 1,420.3 to 1,039.8 ms. Median title time increased from 1,341 to 1,403 ms and the map load marker from 2,174 to 2,428 ms. The translator adds 1.11 MB uncompressed. Native browser and OS compositing remains outside this measurement.

The separate 960 × 540 [before](benchmarks/renderer-fixed-before.json) and [after](benchmarks/renderer-fixed-after.json) fixtures use `node apps/client/bench/webview.mjs dist/RendererBench/fixture-before` and `fixture-after` in ABBA order. The old fixture was copied from WorkerBench/fixture-after with WebGL antialiasing enabled to match the playable configuration. Each process warmed up once and measured four 180-frame trials with fixed 1/60 s steps. Each trial requested 4,800 fragments, retained 5,278 standing stones and 192 physical pieces, and gave the same terrain and water probes. The count of completed asynchronous water jobs varied. Indirect draw calls per trial fell from 336 to 168. The center pixel was red with a chip, green behind a wall and black after rewind in both versions. Frame cadence rose from 219.7 to 230.6 FPS, p95 fell from 8.3 to 4.3 ms, p99 from 14.55 to 10.4 ms and worst from 20.8 to 16.8 ms. This small scene checks rendering and simulation together. It excludes the full game and its menus.

For a separate [Linux fallback smoke test](benchmarks/renderer-linux-fallback.json), the newly packaged CEF 156 host under Kali WSLg opened the 960 × 540 fixture using WebGL 2. GPU compute was unavailable. All four trials passed the terrain, water, collapse and fragment checks. This bypassed the Wine game service and used synthetic data. The Windows compatibility override also completed the sandbox blast and short rewind with ordinary instancing. Physical headset sessions, full quest playthroughs, native Linux WebGPU and Steam Deck hardware remain untested.

## Worker physics, indirect debris and rewind

The playable runtime uses [physics.js](../apps/client/src/world/physics.js) as a bridge to [rigid-worker.js](../apps/client/src/world/rigid-worker.js). The worker owns the moving world including body and collider creation, fixed walls and floor patches, walker contacts, buoyancy damping, collision queries, sleep, support checks, thawing and simulation steps. Both execution paths run [the same solver](../apps/client/src/world/rigid-world.js). The game samples local terrain and water, makes exact synchronous convex-volume queries for Cleave and resolves gameplay. The loading rehearsal and fallback can still use Rapier locally.

Only one packet can be in flight. A transferable Float64 buffer holds 20 numbers per body with stable IDs. Topology changes travel as ordered commands. Late frames accumulate up to 150 ms of time with at most 50 ms submitted per packet. A returned pose applies at a forward tick with any intervening impulse or displacement. Deleted IDs are ignored. A rewind branch resets interpolation endpoints, stale hits and the accumulator. A failed worker or three-second timeout rebuilds on the local solver from visible poses and current walls. Exercise this protocol using `node --test apps/client/tests/rigid-worker.test.mjs`.

The pre-migration build used two indirect draws per pool and a WebGL composite. The measurements in this older section refer to that implementation. See the desktop WebGPU renderer above for the current path.

Chip replay writes the new matrix during the history walk and cancels pending GPU simulation results. It skips forward pool updates. Rust/WASM combines water history interpolation and shoreline painting into one synchronous pass. It uses the existing scratch buffers only while borrowed. JS handles unavailable SIMD and nonstandard grids. Exact sampled water, foam, ice, currents and the painted texture are compared in the tests. For the next hold, check that the old branch cannot overwrite a kick or put a cut slab back.

### Matched desktop measurements

Same Windows hardware, canvas, stats, impact positions and frame counts as the earlier sandbox run below. Fresh baseline snapshots live in dist/WorkerBench/client-before and fixture-before. The candidate is in dist/WorkerBench/warm. Use `powershell.exe -NoProfile -File apps/client/bench/sandbox.ps1 -Game "path to original game" -Client dist/WorkerBench/client-before -Second dist/WorkerBench/warm` and alternate order. The two pages share a window, local port and isolated profile. Each reloads the game and its own hashed assets. The extra resume phase measures 30 frames after release. Wall-clock variation remains large and affects how many craters have finished by frame 180.

Four paired runs in AB, BA, AB, BA order. [Before](benchmarks/worker-before.json) and [after](benchmarks/worker-after.json) contain the live results. The table pools FPS and reports the median of per-run frame percentiles in milliseconds, followed by the worst single interval.

| Live phase | FPS before → after | p50 | p95 | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stationary | 209.9 → 188.7 | 4.2 → 4.3 | 4.3 → 6.4 | 6.4 → 6.5 | 16.5 → 16.5 |
| Overlapping shoreline blasts | 29.1 → 28.5 | 35.4 → 35.5 | 54.3 → 73.1 | 93.8 → 100.1 | 120.8 → 137.6 |
| Rewinding 0.557 s | 51.2 → 58.4 | 20.9 → 16.7 | 29.2 → 25.0 | 29.3 → 29.3 | 37.6 → 37.4 |
| Resuming play | 39.3 → 45.3 | 29.2 → 25.0 | 41.7 → 33.4 | 50.1 → 43.8 | 62.6 → 45.9 |

Median time in the main-thread physics call across 180 destruction frames dropped from 840.9 to 164.6 ms. This excludes background solver time. Renderer submission increased from 1,213 to 1,448 ms. Blast FPS improved in two pairs and regressed in two. During 45 reverse frames, median time in rewindFrame fell from 330.2 to 219.5 ms and its longest call fell from 18.7 to 16 ms. Median release cost dropped from 6.5 to 4.9 ms. The user-visible worst short rewind frame barely changed. All runs cleared 10,686 stones and kept water live. The built client grew from 11,650,685 to 16,386,035 bytes, mainly from bundling Rapier for a separate worker.

The earlier five-pair pilot used separate processes before warming the image transfer. [Pilot baseline](benchmarks/worker-pilot-A.json) and [pilot candidate](benchmarks/worker-pilot-B.json) averaged 31.3 → 24.9 blast FPS and 62.0 → 51.8 rewind FPS. Even the stationary control ranged from 139 to 240 FPS. A renderer call reached 58.8 ms on the candidate. The final paired test addressed the first-use transfer and alternated page order in one process per pair. Those two changes prevent attributing the difference between experiments to either one alone.

### Extended rewind and fixed-work test

Add `-Deep` to the paired command to hold the stroke for 180 updates at 1/30 s per input. Two pairs, AB and BA, crossed all three explosions. Every run restored all 10,686 stones and left zero craters after release. [Extended baseline](benchmarks/worker-long-before.json) and [extended candidate](benchmarks/worker-long-after.json) both held 239.9 FPS at idle. These runs have a different performance range from the four short pairs. The extended test includes frames after the destruction has been undone.

| Extended run | FPS before → after | p50 | p95 | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: |
| Destruction | 40.9 → 46.2 | 21.0 → 20.7 | 43.9 → 41.7 | 54.1 → 52.1 | 75.0 → 58.3 |
| Reverse 8.91 s | 129.3 → 151.8 | 6.3 → 4.3 | 14.7 → 12.7 | 25.0 → 22.8 | 33.3 → 29.3 |
| Resume after restoration | 197.2 → 184.5 | 4.2 → 4.2 | 10.5 → 8.4 | 12.5 → 12.6 | 12.5 → 12.6 |

Run `node apps/client/bench/webview.mjs dist/WorkerBench/fixture-before` and repeat with fixture-after. Two processes per version, four measured trials apiece, in ABBA order. The [fixed baseline](benchmarks/worker-fixed-before.json) and [fixed candidate](benchmarks/worker-fixed-after.json) matched standing stones, fragment tiers, tile count, sample depth and water height. This is the 960 × 540 synthetic scene described below. It uses an unblocked frame loop. Worker packets can combine forward ticks and a result can be in flight at the transition to rewind. It checks rendering and scheduling, not deterministic rigid-body trajectories.

* Fixture FPS was 229.2 → 234.8, p95 was 4.3 → 4.3 ms, p99 was 10.4 → 8.4 ms and worst was 16.8 → 16.7 ms.
* Median main-thread work over 180 frames was 369.5 → 260.4 ms. Physics, chips and recording fell from 124.6 to 42.5 ms. Replay fell from 41.1 to 26.8 ms. Render submission rose from 49.5 to 78.0 ms. These measures exclude worker and GPU execution time.
* All eight candidate trials recorded 336 indirect submissions each and 98–107 completed worker packets. The diagnostic starts took 870 and 846 ms before, then 1,048 and 811 ms after. Process-tree private memory after the trials was about 722 → 767 MiB.
* The sandbox benchmark runs without a headset and invokes the production destruction path directly with Free Magic. It is not a playthrough or a spell cost test. The same empty-method host rejection persisted on both versions.

## Earlier Electrobun desktop performance and distribution

Windows PC mode and the rule editor use system WebView2. Linux x64 uses bundled Chromium through CEF. Both display the same localhost client. Game data, saves, map rules and ports stay on the service side. VR continues to use an external browser. The native experiment has its own entry point and build.

### Building and checking the packages

* On Windows, run `npm run build`, `powershell.exe -NoProfile -File tooling/release/build_launcher.ps1`, `npm --prefix apps/desktop ci` and `npm --prefix apps/desktop run build`. Run `python tooling/release/package_release.py --desktop` to create the portable WebView2 ZIP with an explicit runtime file list. Use `--verify path/to/archive.zip` to check its manifest. The default browser-only ZIP remains available. Keep the generated SoulsServer.exe for Linux staging only.
* On Linux x64 with Bash, curl and zstd (or Python 3.14), provide the same client dist and copy the Windows-built SoulsServer.exe to apps/launcher/dist. Install the desktop dependencies on Linux using `npm --prefix apps/desktop ci`, then run `npm --prefix apps/desktop run build:linux` and `npm --prefix apps/desktop run package:linux`. The tarball under apps/desktop/artifacts contains the runtime, licenses, play.sh, the service and the client. Keep symlinks and executable bits. The Linux configuration removes GPU-disabling switches. With those switches enabled our WSLg probe failed to create WebGL 2.
* See [Linux and Steam Deck preview](../apps/desktop/linux/README.md). The data service uses the same pinned engine under Wine with .NET support. An existing localhost service can be supplied by setting SOULS_PORT. Game, editor and manifest returned HTTP 200 on Windows with an isolated saves directory. Removing the readiness flag stopped the service cleanly. The CEF test below used the local fixture server. Wine, SteamOS, controller mapping, headset play and full quests remain unverified.

### What changed in the simulation

Rebuild the checked-in module from apps/client/src/world with `rustc -C target-feature=+simd128 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=3 -C panic=abort -C strip=symbols surface.rs -o surface.wasm`. The module batches 128² CPU water steps with SIMD and limits slopes on large crater grids. Unsupported grids, startup and module failures use JS. WebGPU waves rotate asynchronous readbacks and fall back when the prediction misses its deadline. Reuse local scar textures, avoid redundant shoreline samples and invalidate only affected floor colliders. Overlapping impacts remain ordered.

Support, terrain, basin and mesh jobs use map-owned queues with a second worker for independent heavy requests on machines reporting four or more logical threads. Cache immutable masonry layouts per worker. Share those arrays only in isolated contexts. The measured fixtures used ordinary buffers with transferable batches. The client retains authority over damage, cuts, Rapier, contact and rewind. Material weight affects overloaded supports. See [game mechanics](game-mechanics.md) for thresholds. Sleeping pieces skip duplicate samples. Small chip rotations now use signed 16-bit components, saving 12.5% per sample.

This earlier version used WebGL 2 instancing and per-eye shader rejection for distant visual chips. Interactive pieces retained simulation and collision. At this point WebGPU handled optional compute and Rapier stepped on the gameplay thread. See the worker and indirect rendering section above for the current paths.

### Windows before and after

Ryzen AI 9 HX 370 laptop with Radeon 890M and RTX 4060 Laptop adapters. Active adapter unconfirmed. Electrobun 2.0.8, Edge 159, WebGL 2 and an available WebGPU adapter. Same Windows host and camera per pair. The starting build already had GPU effects, Rapier and worker fallbacks. Results measure the incremental changes.

[Before](benchmarks/webview-before.json) and [after](benchmarks/webview-after.json) include five live runs per version in AB, BA, AB, BA, AB order. FPS pools frames divided by elapsed time. Percentiles are medians of each run's percentile in ms. Worst is the longest single frame. These are requestAnimationFrame intervals under rendering load. They do not measure hardware presentation or GPU execution time.

| Sandbox phase at 1264 × 761 | FPS before → after | p50 | p95 | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standing still | 195.3 → 205.0 | 4.2 → 4.2 | 8.4 → 4.3 | 8.5 → 8.4 | 12.7 → 12.3 |
| Shoreline destruction | 27.3 → 30.3 | 37.5 → 29.2 | 70.9 → 58.3 | 108.5 → 87.7 | 212.6 → 121.3 |
| Time Fracture | 58.5 → 58.0 | 16.8 → 16.6 | 25.0 → 20.9 | 25.1 → 25.0 | 33.3 → 41.7 |

Run `powershell.exe -NoProfile -File apps/client/bench/sandbox.ps1 -Game "path to original game" -Client dist/WebViewBench/client-before` and repeat with client-after. Freeze a new baseline by copying apps/client/dist before editing. The runner instruments a temporary copy with isolated settings and saves. It selects PC mode and enters map 9990. After 240 warmup and 240 still frames, it invokes Explosion's destruction path on frames 0, 24 and 48 of 180 at x = 33, 37, 41 and z = 47. ATK and MAT are 999999 with Free Magic. This bypasses aiming, casting, damage and MP checks. All 10,686 stones fell, water remained active and rewind covered 0.557 s in 45 frames. Completed crater counts varied with elapsed time. Blast FPS ranged from 21.5–40.0 before and 23.8–40.4 after. Four pairs improved. One regressed from 40.0 to 24.2. Median page-to-title was 1208 → 1214 ms and page-to-sandbox 2053 → 2032 ms. All runs recorded the same empty-method Electrobun rejection, also observed without gameplay. The probe completed despite it.

### Fixed-work comparison

Run `node apps/client/bench/webview.mjs` to build and print a frozen fixture directory. Pass that directory as the sole argument to replay it. Local snapshots are under dist/WebViewBench/fixture-before and fixture-after. Trials use 960 × 540, one warmup then four repetitions per process, three Windows processes per build. Each trial draws 60 quiet frames, 120 forward ticks at 1/60 s and 60 reverse ticks. A level 99 stat fixture with 999999 ATK and MAT creates three overlapping craters, a 7.21 m spire cut, 192 Rapier boxes, 4,800 fragments and a 128² water field with pressure, freezing and cracking. Both versions ended with 5,278 standing stones, 2,005 altered tiles, −6.456 m sampled terrain, 4,303 visual chips, 306 full chips, 191 simple chips and the same sampled water height of 0.876 m.

| Fixed workload | Before | After |
| --- | ---: | ---: |
| Rendered fixture FPS | 213.8 | 224.7 |
| p50 / p95 / p99 / worst frame in ms | 4.2 / 8.2 / 14.6 / 25.1 | 4.2 / 4.3 / 12.5 / 25.0 |
| Work across 180 frames in ms | 468.2 | 401.9 |
| Three terrain changes in ms | 15.45 | 15.15 |
| Cut and collapse setup in ms | 14.1 | 8.75 |
| Water and history capture in ms | 167.2 | 126.3 |
| Rapier, debris and motion capture in ms | 126.0 | 127.9 |
| Rewind playback in ms | 44.7 | 45.2 |
| Renderer submission in ms | 60.9 | 60.0 |
| Mesh jobs ready before fallback | 0 / 24 | 20 / 24 |
| First complete mesh frame | 18 | 14.5 |
| Process start to fixture ready in ms | 805 | 827 |
| Process tree private memory after trials in MiB | 721.2 | 717.3 |

Work timings are median main-thread elapsed totals excluding frame waits. They exclude background worker and GPU time. Memory is a snapshot, excluding dedicated graphics memory. The built client grew from 11,618,032 to 11,650,685 bytes. The lighter fixture isolates scheduling differences and cannot predict gameplay FPS.

Under WSLg on Kali Linux x64, run `python3 apps/client/bench/linux.py extracted-host fixture-directory`. The packaged Chromium 156 window ran [before](benchmarks/linux-before.json) and [after](benchmarks/linux-after.json) once each with four measured trials, using the CPU fallback for WebGPU compute. Both held 59.9 FPS, with 16.7 / 16.8 / 16.8 / 16.8 ms intervals. Median work per trial fell from 485.9 to 438.8 ms. This checks the Linux rendering path with synthetic data. It does not establish Deck performance.

## Native GPU migration experiment

The [native test](../apps/desktop/native/main.ts) runs on Windows x64 in its own [GpuWindow](https://docs.electrobun.dev/electrobun/apis/webgpu/) with a Dawn render device. It does not open a webview, read a game folder, launch the game server or use player saves. The comparison mode opens a separate WebView2 window using the same WebGPU workload. Keep the playable desktop and WebXR launch paths until the native host passes feature and frame-time checks.

Install the repository dependencies and run `npm --prefix apps/desktop ci`. Use `npm --prefix apps/desktop run check:native` for both passes. To build just the test, run `npm --prefix apps/desktop run build:native`. The diagnostic executable under `apps/desktop/build/dev-win-x64/SoulsGPU-dev/bin` runs the native test once and closes. The comparison script reads both result markers, checks geometry counts and leaves logs under SoulsGPU-dev. The regular desktop build uses its own entry point and identifier.

The test generates sandbox 9990, cuts the spire at 7.21 m, blasts its base, samples the crater and restores the masonry. These are direct calls to game subsystems. No spell is cast or charged. Both hosts reuse the production stone geometry, atlas and WGSL solvers. The native pass supplies a borrowed device and supports synchronous pipeline creation. A compute failure must leave that device available to the renderer.

| Stage | Standing stones | Triangles per draw of the scene |
| --- | ---: | ---: |
| Initial | 10,686 | 89,487 |
| Cut | 5,278 | 77,701 |
| Blast | 5,003 | 77,087 |
| Restored | 10,686 | 89,487 |

The restored vertex data matched the original. Both hosts agreed with the CPU water solver to within 0.000001 m over 16 steps with a pressure pulse, freeze and crack. The ground uses simplified colors and tessellation. The test draws 15 frames per stage at 960 × 540 with a deliberate delay between draws. It measures neither game FPS nor pixel parity. Detached bodies, spells, enemies, menus, saves, audio and headsets are outside this scene.

Three runs per host on the same Windows PC, alternating which host ran first each pair. The table reports the median of the three run values in milliseconds. Rubble uses 1,024 free-falling pieces, five warmups and 30 timed round trips including upload, dispatch, readback and validation. Mesh timings include CPU preparation for this diagnostic scene. They exclude drawing.

| Operation | WebView2 | Native |
| --- | ---: | ---: |
| Rubble median | 3.10 | 6.04 |
| Rubble p95 | 4.40 | 6.73 |
| Initial geometry | 66.10 | 87.61 |
| Cut geometry | 37.70 | 37.60 |
| Blast geometry | 40.20 | 54.13 |
| Restore and compare | 33.70 | 31.31 |

Electrobun 2.0.8's local `webgpuAdapter.ts` schedules the initial map poll and subsequent polls with a 5 ms timer. This may explain some of the difference. The real client consumes results asynchronously and falls back when late. The comparison uses WebGPU on both sides to isolate the host change. The playable renderer uses WebGL.

### Full migration requirements

- Inventory and port the materials across the 24 client files using custom WebGL shaders or compilation hooks. Compare the same camera, lighting, water, cut planes and damage marks in each renderer. Preserve game logic and the existing skill library.
- Replace browser services behind host interfaces. There are 51 files requesting 2D canvas contexts, plus DOM menus and input, Web Audio, movies, worker loading, local HTTP assets and saves, storage and co-op voice. Test focus loss, alt-tab, resize and reset with both PC control schemes.
- Keep WebXR available until native headset sessions, binocular rendering, tracked input, haptics, spectator mode and loss of tracking pass on an actual headset. Run full story, save/load and co-op checks. Compare frame-time tails in real gameplay under the same load before changing defaults.

## Optional Windows desktop window

The local Windows x64 build can host PC play and the rule editor in [Electrobun BrowserWindow](https://docs.electrobun.dev/electrobun/apis/browser-window/). It uses the system WebView2 runtime. There is no separate Chrome or Edge game window. The game still runs in a webview, with Three.js WebGL rendering and optional WebGPU compute. Moving to [GpuWindow](https://docs.electrobun.dev/electrobun/apis/webgpu/) would require porting the renderer and shaders, DOM interfaces, audio, input and headset integration. The window change makes no frame-time guarantee.

1. From the repo root on Windows, build the launcher using `./tooling/release/build_launcher.ps1`. Build the supplemental window with `npm --prefix apps/desktop ci` and `npm --prefix apps/desktop run build`. The first build fetches the pinned Electrobun toolchain. Unpacking uses Windows system tar with zstd support.
2. For a local PC build, place the unpacked `apps/desktop/build/SoulsDesktop` directory next to the rebuilt `BlacksoulsVR.exe`, alongside the existing engine and app. Keep its bin, Resources and license together. The stable installer wrapper in the platform output is a different artifact. Ordinary release packaging stays browser-compatible and does not add this optional runtime.
3. Select Play on PC and Electrobun in Advanced options. This is the existing automatic preference. Explicit Chrome and Edge choices still work. Play in VR, automatic VR, SteamVR shortcuts and builds without the companion retain the engine launch path. Keep the launcher open during play. Use Play in VR if the desktop window shows VR NOT SUPPORTED.
4. The launcher reuses the engine's game check, configuration and localhost server. Only a numeric port, a known language and a game or editor selection choose the page. The sandboxed window restricts navigation to that local origin. Browser storage is separate, while saves and server settings stay with the existing launcher.

Local verification used a temporary copy with isolated saves. The PC button reached the title and entered sandbox 9990 with 10,686 standing stones. WebGL 2 initialized, WebGPU returned an adapter and the terrain worker returned a support result. The rule editor loaded the map list. The embedded runtime reported one rejected host call on load, also reproduced on an empty HTML page. No game feature was observed failing from it. Check mouse capture, audio playback, controller input and headset behavior manually before general distribution.

## Destruction library and performance

The [destruction library](../apps/client/src/game/destruction-library.js) sits beside [skill registration](../apps/client/src/game/skill-library.js). The former `combat/impact.js` entry point re-exports the same scaling functions for older callers. Use the following steps for a new action.

1. Register a book spell in `CHEATS` with an effect in `DEEDS`. Use `blade` for ATK weighting, `sever` for an authored plane cut and `wave` for an expanding front. Register support with zero share. Keep native definitions in the database. Read `destructionOf(skill)` at the point of use. Pass the actual actor for enemy impacts.
2. For a normal area hit, call `skillBurst(combat, skill, at, radius, props, ground, caster)` once. Coordinates and radii are world metres. The two power arguments default to 3 and the prop power respectively. A specialized form may have different prop, ground and wall shapes. Forward the same rule's type through each receiver and avoid adding a second generic hit to that form.
3. For an expanding spell, pass `waveOf(c, fraction)` to `havoc`. It obtains `blastPlan` and uses `blastProgress` and its inverse `blastArrival` to match the animation. Pass final metres to visual effects and unscaled metres to receivers that apply `footprint`. Keep cut planes and combat callbacks on the simulation clock. Never roll damage or advance an event inside a renderer or worker.
4. Add tests in [destruction-library.test.mjs](../apps/client/tests/destruction-library.test.mjs) and the effect's suite. Test the direct, delayed, interrupted and rewound cases. Update the book count and MP table when adding a spell.

### Work per impact

- `world/fracture-worker.js` prepares one variant at a time for repeated props. It receives a copy of the source buffers and transfers only finished parts. The main thread keeps up to three variants per shared model and fracture family. Unsupported layouts and worker failures use the idle generator. An early hit cuts synchronously. Map changes cancel pending work. Repeated ordinary enemy deaths reuse a template keyed by source shape and exact signed dimensions. A drawn cut always runs against the actual mesh.
- `SURFACES` separates fracture behavior from toughness. Timber splinters along boards. Pottery and glass produce thin shards. Metal bends on the torn fragments and gives off sparks. Earth rebounds less. Stone carries more inertia than wood. Flesh keeps the low rebound and grip used for body fragments. An explicit material tag takes precedence over model skin and inferred colour. Inference can misclassify untagged art, so never derive quest access from it.
- `world/visual-debris.js` packs up to 4,096 chips into one instanced draw per active pool. The shader uses launch data and a reversible clock. It estimates the first bounce at the predicted landing point using the terrain and active wave textures where available. It falls back to the sampled floor and skips position readback and later wall contacts. Ordinary rubble still supports the WebGPU solver and CPU fallback. Each chunk collection retains at most 24 retiring meshes in addition to its active limit. Held pieces skip retirement.
- Large edits with at least 192 terrain tiles keep the GPU height grid after commit. A tile at the same floor can reuse its geometry and normals are sampled in the shader. Small areas, banks, maps too large for the full height texture and devices without vertex texture sampling retain CPU geometry. The walking surface, protected cells, rewind history and per-impact bookkeeping still use the CPU height field.
- Inspect `G.combat.destruction.report()` in a developer session. Median and p95 cover the latest 240 combat update samples from spell processing through great spells, including enemy updates. Counts of full, simplified and visual launches and fracture cache hits accumulate since reset. The pressure signal smooths samples above 6 ms on desktop or 4 ms in VR. Above 0.55 it can route tiny middle-distance chips to the shader. These samples exclude rendering and cannot predict headset frame rate.

### Workers, water and rewind

- `world/earth-jobs.js` scopes jobs to one map. Send packed copies of terrain, support networks, bank seeds or detached stone layouts. The worker computes terrain and loose patches, flood connectivity, support links, masonry geometry and terrain history. Only the consuming generator may publish a result. Keep protection checks, combat and actual support removal on the main thread. A missed deadline, worker error or unsupported browser uses the local computation. An urgent commit can finish locally.
- Breach keeps up to 20 terrain snapshots with a combined limit of 24,000 tiles. Match the exact edit sequence before reuse. A full undo clears it. Discard obsolete jobs and water predictions on reset. The visual clock runs backwards for small chips. No worker may advance a quest or replay a hit.
- `world/wave-gpu.js` predicts one unforced step. CPU and GPU read all neighbor currents from the previous step. A disturbance or missed prediction runs locally. In a 70-step headless Chrome check including pressure, freezing and thawing, 64 predictions were consumed and the largest height difference from the CPU was below 0.000001 m. Two worker checks agreed with local heights and flood connectivity for 646 and 770 wet cells.
- `DestructionStats` enters the busy state above 0.62 pressure and leaves at or below 0.32. The shared work allowance targets 7 ms on desktop and 5 ms in VR, subject to per-job minimums. Distant terrain collision patches can start with eight subdivisions per side instead of sixteen. Approaching restores the fine patch. Keep these costs separate from physical or magical strength.
- The installed database check covered 999 native entries (630 default, 274 physical, 95 magical) and all 49 book profiles then in the book. It compared rule dispatch and ordinary burst eligibility. A profile check does not exercise every authored animation, target, story event or input path. Check staff bursts and ground contacts with unequal ATK and MAT to catch lost type information.

### Three overlapping Explosion impacts

Isolated headless Chrome sandbox 9990, level 99, 100,000 ATK and MAT, fixed viewpoint, Rapier, WebGPU available and water flow active. Call `havoc` directly before the loop and at steps 24 and 48. Measure 270 forward steps at simulated 60 Hz followed by 165 rapid rewind calls including the idle tail. The first cast is timed separately. Values below are ranges across two earlier runs and three updated runs, in milliseconds. The harness excludes rendering, AI, inputs, player updates, spell dispatch and some secondary effects. These are simulation timings and cannot establish headset FPS.

| Measurement | Earlier | Updated |
| --- | ---: | ---: |
| First cast | 47.0–57.4 | 43.7–48.1 |
| Forward mean | 17.4–18.1 | 13.8–14.1 |
| Forward p95 | 33.0–34.6 | 26.7–29.4 |
| Slowest forward step | 72.6–81.4 | 71.5–73.0 |
| Rewind p95 | 6.9–8.5 | 5.7–6.0 |
| Slowest rewind call | 17.2–18.7 | 20.4–23.5 |

All 10,686 stones fell by step 37 and returned on rewind. Queues drained and poses stayed finite. A separate run with earth jobs and wave prediction disabled also restored all stones, with 32.4 ms forward p95. Slow rewind calls worsened in this sample. Terrain updates still peaked at 46.5 ms and water flow at 29.1 ms in the updated runs. Profile those individually before raising detail. Earlier dry benchmarks below used different workloads.

### Support after excavation

The sandbox used to exclude a whole tile from a crater whenever any stone remained in its column. This left eight pads at the chess layout even in overlapping 28- and 15-meter blasts. Breach now records candidates as it plans a crater, trench or lifted slab and checks the committed Land once. The preview can displace the ground without changing object history. The shared support rule lives in destruction-library.js. Stones.take resolves connected masonry. Breakables uses existing prop removal and rewind paths without excavating a second root hole.

A blast on previously dug ground reuses the blade flood fill. It checks for a newly severed perimeter, records the patch at the time of the blast and yields during large searches. Four loose patch meshes and six whole uprooted props per edit limit extra physics work. Quiet hits skip the loose patch meshes. Further terrain changes still apply. Terrain wake bounds include the offset of each cut and the radius of resting chunks.

### Water across overlapping craters

The moving surface uses 128 nodes at 0.375 m spacing. Its 47.625 m span can be smaller than a crater. The static surface is hidden inside that patch. Formerly, a connected basin could start empty inside the patch and full outside it. The static pool also used separate bounds for each direct hit on the shore.

Water.dig now uses floodBasin to visit excavated tiles through submerged common edges at the same shore elevation. Water.lying and the static mesh use the same flooded tiles. Fully submerged interiors more than 3 m deep at the tile center use one quad. Near the waterline the pool uses the terrain's resolution. This is tile connectivity and can merge narrow cuts inside a single tile.

Waves.read adds the newly connected depth while preserving displacement relative to rest. Moving the grid carries rest with the water. The wet outer row meets the static surface at its resting level. Small channels can still start dry. Repeated edits refresh the active bed even if they leave the flooded area unchanged.

In a desktop terrain test on sandbox map 9990, a 28 m shock centered at (33, 39) connected 703 dry-land tiles to the lake. A second 15 m shock at (56, 38) extended this to 801 tiles. Both static and moving samples along the flooded parts of the test line agreed at −0.09 m after 24 simulation steps at 60 Hz. The test isolated terrain edits from spell forces, flying debris and enemy combat.

### Sand and shoreline excavation

Breach.soilOf takes a material sample per tile type and stores a compact mask only on edits that touch sand. The impact grid, final surface and rewind share the mask through dipOf. Keep the local protection mask after the material response. A same-level deep lake cell beyond the bank clips a great crater locally. Other heights, unrecognized water, stairs and drops retain their existing checks.

Water.previewBanks updates existing bed and surface attributes from the pending Land. It restores them on cancellation. Both ground renderers omit those wet tiles so a second sheet of sandy ground cannot cover the lakebed. Water.dig owns pool creation on commit. A flooded floor can receive another soil edit while the original lake keeps its own damage path.

In an isolated desktop check on map 9990 at world coordinates (20.25, 35.25), a radius 8 m ordinary great blast originally contracted to 3.95 m. It retained 8 m after the change. The depth at the aim point went from 0.48 m to 2.07 m at contact and from 0.85 m to 1.86 m on the detailed height grid. The same setup exercised a 28 m shock, a second hit through the pool, and full restoration. These are terrain probes using scale 1, with spell delivery and cosmetic effects excluded.

### Extreme-stat terrain and physics

- Prepare the first wide bowl during loading with `warmImpact()`. Only synchronous contact interpolation borrows the scratch height field. Each edit owns a separate buffer for its changed tiles. Never lend scratch memory to an in-progress generator or a saved surface. The shock planner records protected cells and banks in one pass. It still consults the map for every intersecting cell.
- A wide impact gets the live surface first. If hits keep arriving, `advanceGround` alternates that priority with a short slice of queued work. Terrain and masonry drawing each target at most 4 ms per update, superseding the earlier 9 and 14 ms limits. These are cooperative budgets. A generator step, contact update or physics solve can take longer. Ground meshes yield every four plates and large masonry batches yield before building their buffers.
- `Solids` tracks frozen bodies separately for support checks and wakes. Keep this set in sync when freezing, thawing, removing or clearing bodies. Distant ejected plates use at most `LIMITS.plateBodies` new boxes per collection per update. Overflow uses ordinary floor and wall motion until it gets a body or settles. Slabs, enemy pieces and nearby plates retain their original collider path. The fixed simulation step is unchanged.
- `CheatMagic.recordMotion` staggers chip history across up to four updates for pools of 256 or more. A forced capture still visits all pieces. This spreads routine work but can cost more total recording time. One run still spent 10.7 ms in a single capture.

#### Repeated Explosion check

Three paired headless Chrome runs per version, alternating order, used sandbox 9990, level 99, ATK and MAT 100,000, Rapier and WebGPU rubble. The first direct Explosion was launched before the loop, then repeated at steps 24 and 48. Each run measured 270 destruction updates at a simulated 60 Hz. These are medians of per-run CPU timings in milliseconds.

| Measurement | Before | After |
| --- | ---: | ---: |
| First update | 38.5 | 19.3 |
| 95th percentile update | 19.8 | 13.2 |
| Slowest update | 38.5 | 28.9 |
| Peak terrain update | 27.2 | 13.3 |
| Peak physics update | 10.3 | 5.6 |

Each run had a live crater on the first update, no standing sandbox stones or nonfinite chip poses at the end, and idle terrain, masonry drawing and Chaos queues. The one-time loading rehearsal took a median 12.5 ms outside the measured loop. Rendering, input, enemy AI, the first cast dispatch and real headset timing were excluded. Peaks can occur on different updates. The second hit remains the slowest in the new runs.

### Measurements and limits

Run `node apps/client/bench/destruction.mjs` from the repository root with Node 24. The fixture compares forced full detail and automatic detail in the same code. It reports medians of nine runs after three warmups. It launches 1,200 pieces on a flat floor, advances 90 steps at 60 Hz with rewind capture and plays back 45. No renderer, hardware physics, combat or map scripts run in this fixture.

| Mixed blast with 20% large pieces | All simulated at full detail | Automatic |
| --- | ---: | ---: |
| Launch CPU time | 1.080 ms | 0.702 ms |
| Simulation and capture per step | 0.302 ms | 0.092 ms |
| Rewind per step | 0.137 ms | 0.050 ms |
| Full / simplified / visual chips | 1,200 / 0 / 0 | 254 / 209 / 737 |

In a separate headless Chrome check, 1,200 far chips used one draw and 4,800 triangles. The fracture worker returned nine parts for an indexed box. The installed database resolved 999 native records, including 614 with damaging types. All 49 book entries matched their registered effects. This check covered linkage and classification.

A sandbox simulation on map 9990 used WebGPU and Rapier, level 99, 100,000 ATK and MAT and three direct Explosion impacts at ticks 0, 24 and 48. The comparison disabled both distance tiers and the committed GPU terrain grid in the control. Both configurations displayed the live crater on tick one and removed all standing stones. Over the last three runs per configuration the automatic path finished the terrain queue within 270 ticks in all three runs. The control finished twice. The range of p95 simulation times was 14.9–25.4 ms with automatic detail and 14.5–22.2 ms in the control. Scheduling and secondary debris varied between runs. Rendering was checked separately at the end. The fixture excludes input, audio and continuous scene rendering. This test does not establish a whole-game frame rate gain.

## Enemy artwork and death effects

`ActionEnemy.build` always displays the original battler texture on a camera-facing plane. Keep it independent of the solid artwork setting. Roaming events with `fieldLook` use their flat sheet. The sculpt profiles below remain available for other artwork and previews.

`combat/enemy-death.js` builds a normalized volume from the alpha mask while loading the cached battler texture. It uses at most 32 cells along the longest dimension of the skin. Only `Breakables.shatterEnemy` instantiates the volume for a confirmed death. Scale a copy to the current pose and give the fragments their own texture lifetime. A visible texture with no usable silhouette uses a shallow segmented box. U of -1 selects opaque cut faces. Torn interiors encode the original U as `-2 - u` so the fragment shader can recover the silhouette and shade the exposed edge.

For direct hits, call `Breakables.bleedEnemy` with HP lost after mitigation and before the death check. Skip targets at zero HP so automatic revival and confirmed kills keep their own effects. Weapon, spell and companion strikes share `applyEnemyHit`. Gun Break and reflected attacks resolve separately. Periodic damage and scripted HP adjustments do not trigger hit sprays.

Blood shares one instanced mesh per breakables system, capped at 192 drops. Nonlethal hits emit `3 + round(17 × sqrt(HP lost / max HP))` drops, up to 20. The square root keeps small hits visible. Use the impact height or the supplied cut planes, and keep the spray on the visible side of the drawing. An ordinary kill emits 24 and Cleave emits 32 across the strokes. Advance these on the destruction clock, clear them on restoration and dispose them on transfer. Keep the existing death and revival checks in combat. Exercise `enemy-death-lifecycle.test.mjs`, `breakables.test.mjs` and `combat-hit-rolls.test.mjs` when changing the handoff.

Each tapered drop uses 32 triangles. Reuse particle slots and write their velocity basis directly to the shared instance buffer. Skip settled stains between spreading and shrinking. Sample floor height less often at altitude. The spray has its own random sequence to avoid consuming combat rolls.

`world/fracture.js` computes fracture adjacency directly from indexed positions. The outer surface keeps the source UVs. Enemy fragments carry `own.flesh` through subsequent cuts and use reduced rebound in Rapier and the fallback solver. Ordinary props and building sections use fragment size to adjust launch or spin. Keep the number of pieces and physics bodies within the existing limits.

## Map NPCs and companions

Map characters use the original sheet even when solid artwork is enabled. CharacterSprite.graphicKey excludes NPCs before the asynchronous geometry request. Some actors have the RPG Maker object prefix, so check the per-slot actor profiles before treating that prefix as scenery. Preserve the event's selected pose for incomplete direction sets. Keep door, tile, furniture, remains and co-op avatar handling separate.

Companions draw the configured artwork on camera-facing planes. Only the selected sheet frame or face crop is visible. Changing scenery detail should leave active companions and their actions in place. The historical sculpting notes below cover the earlier implementation and the remaining preview and co-op paths.

## Painted bodies

The client reconstructs artwork at runtime. Keep original artwork, reference renders and local preview pages out of the release. With solid artwork enabled, apply paintedArt before worldFx so the latter can preserve the material hook and cache key. The finish modifies diffuse lighting in object coordinates and keeps stage clipping, fog, transparency, emissive effects and hit tint in the normal pass.

- The four original models in `world/painted-profiles.js` retain their own geometry. The two battlers project the original painting onto separate parts with side and rear pigment.
- `world/sculpt-cards.js` assigns 419 more sheet slots. Each entry carries the visible reference frame's signature, a design and optionally a frame number for sheets missing the usual standing pose. Round fractional frame dimensions and origins exactly as `frameOf` does. The character signature uses the sum of RGB shifted right four bits plus one for alpha above 200 and zero elsewhere, folded with multiplier 31. An unknown drawing keeps the general renderer.
- `world/miniatures.js` builds 260 of those slots. A design specifies the head, garment, four palette keys, optional parts, proportions and detailing. Proportion digits are centred on 5 and control head width, head length, forward tilt and shoulder span. Arms, gloves, folds, fasteners and the edges of visors are modelled in local space. A missing walk direction borrows its standing view. Empty poses stay empty. Paired figures use a shallower depth ratio.
- The 153 entries starting with `!` select one of 47 creature designs in `world/beast-miniatures.js`, four pigments and any special equipment. Preserve equivalent poses for color variants. These creatures and the other miniatures use one indexed mesh per pose with a nearest-filtered palette. Six entries starting with `@` are projected object or effect frames with a separate reverse view.
- `world/sculpt-volumes.js` builds 404 battle designs keyed by dimensions and a mask signature. The mask folds bits for alpha above 200 with the same multiplier. Hue swaps share geometry. Each space-separated path names a section profile followed by XY pairs in tenths of the occupied bounds, measured at cell centers from the upper left. For example, `k51` positions a helmet, and `*a326472` mirrors a bent arm. Place the knots on the actual design, checking both near and far arms. Profiles specify changing widths, depth, forward offset and grooves. Unknown images retain general reconstruction. Preserve intentionally transparent images and portrait panels.
- Each sweep has closed ends. Project original ink onto the front and sample pigment around the path for its sides and back. An underlying surface carries outlines and loose threads. The coat attribute records this distinction and coverage. Keep projected UVs and the 12,000-vertex budget for these models. The normal and coat arrays must align with positions across each join.
- Run `apps/client/tests/sculpt-profiles.test.mjs` and `painted-art.test.mjs`. Compare the worker and synchronous paths on idle and both steps. Test a real color variant, paired actors, a sparse sheet, a dense swarm and a Cleave cut. A synthetic bake verifies geometry and indexing only.

## Full crater at impact

Breach.openGround runs the crater planner with the scaled radius, depth and shock flag. Land.impact samples the pending displacement every 0.75 m, interpolates onto the existing 0.1875 m grid and uses the same bed and slope limits as the detailed pass. Only the new displacement is interpolated. Older cuts keep their detail. The GPU reads dugMap in the vertex shader to displace and light an instanced tile grid over the affected plots. Walking and floor clipping use the same heights, with half-float precision in the texture. The WebGL path is independent of the optional WebGPU rubble simulation. Without vertex texture support the CPU builds the live mesh.

Overlapping hits extend the current surface. A commit invalidates that surface and the remaining hits reuse their sampled displacement over the new ground. The queued edit still plans against the newly exposed foundations, updates the banks and builds the permanent plots. Its finer samples can change individual ledges. Only this edit enters history. Water, looping maps and trenches retain their own timing.

A headless Chrome run on sandbox map 9990 used level 99, 100,000 ATK and MAT and direct Explosion impacts before tick 1 and at ticks 24 and 48. With both the normal budget and a forced 2 ms queue target the floor 18 m away dropped to -2.60, -4.17 and -5.10 m on those same updates. With the forced target, detailed plots committed at ticks 40, 86 and 131. Publishing the live surface took 15.8–32.5 ms on the three impact updates in that run, outside the queue target and excluding planning. Those simulation timings exclude rendering. A separate WebGL render drew the live crater in one call and showed soil at the center, 12 m and 18 m. This checks the terrain shader in isolation. It does not measure headset frame time.

## Earlier spell impact timing across the 49-spell book

Use CheatMagic.after for travelling hits. It follows worldTime, which advances with the simulation. Reserve cue for a windup played at full speed during deliberate slow motion. Use blastArrival for a shock's distance and share the start time with the rendered front. New spells should keep speed and reach in the skill library. Rail uses one distance for the beam, prop ray, bore samples and target hits, plus a shared set of props already struck.

Breach.openGround checks a small contact patch against the normal floor planner. At the end of the update, showContacts publishes its mesh, height texture and collision surface together. This also works while a previous impact is rebuilding its plots. The final edit uses committed heights and replaces the contact patch without adding a second crater. Rewind and cleanup discard pending patches and restore hidden plots. The overworld wave still decides when newly exposed foundations may be dug. Sandbox masonry tracks chunks awaiting replacement slabs, so unrelated holes can be shown immediately.

The extreme-stat regression in cheat-magic.test.mjs casts all 52 spells on a synthetic floor with one target. The level 99 caster has 100,000 ATK and MAT. It advances just one queued terrain step per update and compares sampled walkable heights with the live land. Separate tests cover Rail, pause, slow motion, contacts over deep holes, protected exits, rewind and adjacent trenches. This checks gameplay and effect state without rendering a frame. Some spells only damage terrain in particular modes or with a suitable target.

A headless Chrome sandbox run used WebGPU, map 9990, the same stats, and direct Explosion impacts at ticks 0, 24 and 48. The first impact preceded the first update. The floor changed at ticks 1, 24 and 48. With the adaptive budget the full bowls committed at ticks 14, 39 and 66. Forcing the queued terrain work to its 2 ms target gave ticks 46, 94 and 141. The foreground patch runs outside that target and took up to 9.5 ms in these samples. Time varies with hardware and load. The runs measured simulation timing and excluded headset rendering.

## Earlier overlapping explosion timing

CheatMagic.havoc calls Breach.impactDirt on contact and passes the number of chips forward to digging. The overworld foundation callback queues the bowl first, then schedules the radial cuts with any time remaining from their original 0.15 second delay. The wave still owns masonry hits and the game still checks terrain permissions.

Breach.queueGround preserves the current terrain operation and the order of primary hits. Wide shocks can pass pending radial cuts and their turf. Keep one optional paint job at the end of the queue. A new edit can discard a suspended scarSheet because it only holds scratch arrays between yields. Completed sheets stay in the cache and scarring checks their terrain references again. Never abandon a partially committed terrain edit to start the next impact. Rewind and map cleanup still own cancellation.

A headless Chrome simulation on sandbox map 9990 used WebGPU, a level 99 leader with 100,000 ATK and MAT, and three direct Explosion impacts at ticks 0, 24 and 48. The harness advanced the simulation at 60 Hz, including mesh work and physics, without drawing frames. With terrain limited to its 2 ms target, the third crater committed at tick 245 before the change and tick 100 afterward. The new dirt bursts started at ticks 0, 24 and 48. Under the normal adaptive budget the final test committed the three bowls at ticks 12, 39 and 66. These are sample timings that vary with load. The harness bypassed player input, charge and MP for this stress case.

## GPU rubble and large blasts

The client starts `loadRubbleGPU()` during map preparation. It compiles a compute pipeline and checks a falling particle through the same buffers used in play. The WebGL renderer stays in place. No browser switches or separate installation are required. The reference for the hybrid approach was the [Patch description of Small Magic](https://patch.gg/blog/threejs-destructible-buildings). Our solver uses the existing debris shapes and map queries.

`world/debris.js` keeps the CPU path and the instanced meshes. `world/rubble-gpu.js` submits one batch per busy pool with live terrain samples, water currents and a spatial hash. `world/rubble-shader.js` resolves gravity, angular motion, ground contact and bounded neighbour contacts. The shader reads a shared starting pose and writes only its own result. Contacts are approximate. Keep damage, support, permissions and re-cuttable slabs independent of those chips.

Readback is asynchronous. While waiting, draw a short prediction and carry elapsed time into the next step. After at most three pending updates or 1/30 second of carried time, use CPU simulation and discard the late result. A zero-step update during rewind cancels the pending batch. Reused pool entries and chips that moved or changed size while in flight must reject their old poses. Tests in `rubble-gpu.test.mjs` cover the handoff with a simulated driver. A hardware check also exercised wall and floor impacts, water, chip contact, a recycled slot, rewind, resume and device loss.

Large sandbox blasts skip support calculations for fully removed structures. Further slab fractures share a 1.5 ms work target per physics update. Terrain and masonry mesh queues account for time already spent in the combat update, with a minimum of 2 ms each to keep making progress. A single operation can exceed these targets.

An isolated level 99 Explosion near the sandbox spire used 100,000 ATK and MAT in headless Chrome on an AMD RDNA 3 adapter. Three runs per path used 180 simulated 1/60-second updates each, with the other changes enabled in both paths. Median total CPU time on debris was 586.7 ms without GPU compute and 471.3 ms with it. Median total measured update time was 1,582.4 and 1,508.8 ms respectively. Median 95th-percentile update time was 26.5 and 24.7 ms. The median longest update remained 48.5 ms. All runs removed the same standing structures and drained the work queues. These measurements cover a scripted simulation with mesh updates and exclude frame presentation. Load varied across runs. Headset play, a full story run and other adapters remain untested.

## Player contact with the world

The former camera-only jump remains on restricted maps. In solo play, entities/footing.js samples the player's current world height before movement. Player.updateHeight keeps airborne feet at the same world height when support changes. Map events, AI and forced movement retain the grid. On story roofs a Reach search checks both directions of the existing breach route from the approach tile, processing 160 cells per step. A valid return to the approach tile remains available. Check the approach before saving or starting a forced route.

In the sandbox use Stones.under for local body clearance, Stones.at for overhead clearance and the resting slab heights from Stoneworks.lay before nearby horizontal blockers are removed. Reuse the near-camera tests in Slabs.spare and Chunks.spare for impacts. Swim.sample reads live depth, ice and velocity at the player. Apply drift through player collision and suspend it during time stop. Older descriptions of purely visual water and jumps predate this change.

## Time spell playback

Held Time pairs [fragment history](../apps/client/src/world/rewind-motion.js) with [scene history](../apps/client/src/world/rewind-scene.js). Record positions of ordinary living enemies, falling logs and shots in flight on the first phase of each motion sample. Use up to 128 samples per object. Take a final sample at the stop. Resume discards future positions. Existing combat and event state remains authoritative. A shot removed before launch uses mesh disposal only. Do not call the normal impact path. Return still uses its own immediate restoration rules.

[Water history](../apps/client/src/world/water-history.js) saves up to 64 solver samples at about 8 Hz while waves are active. Reuse typed arrays and share unchanged bed, depth at rest and blocking data. Interpolate within one patch only. A different origin or changed bed switches snapshots. Restore any pending ice and pressure impulses with the sampled state. On resume only dirty terrain needs another probe. The 128 × 128 patch uses about 20 MiB for five moving fields at capacity, plus up to 9 MiB if every snapshot needs a distinct bed. Splash drops follow their recorded launches with a cap of 1,800 launch records and 900 visible drops. The water shader and animated map tiles use reversible clocks.

Test with `node --test apps/client/tests/rewind-water.test.mjs apps/client/tests/cheat-magic.test.mjs apps/client/tests/breakables.test.mjs apps/client/tests/breach.test.mjs`. Headless Chrome checks on Maps 104 and 207 used an isolated game state, a synthetic moving foe and an ice strike with lakebed damage. A partial rewind resumed the waves and a full rewind cleared the strike. Map 46 had no simulated water patch in that setup.

The earlier path synchronously drained digging work, rebuilt surviving crater surfaces and scorch marks, removed every sandbox slab on the first step and swept loose debris after 1.5 seconds. The held spell now samples live objects in `world/rewind-motion.js` up to 16 times per simulation second, or eight for simplified chips. Distant visual chips use the reversible shader clock. Each track grows from eight to 128 samples, with no repeated samples at rest. A weak map allows discarded objects to leave history. Position, rotation and velocity are interpolated during playback. `Solids.heed` resets both Rapier interpolation endpoints when simulation resumes. The instant Return effect retains its own restoration path.

`Breach.rewind` keeps a single pending terrain target. Unfinished forward digs are cancelled. The visible floor and collision commit together from a private tile cache. During Time Stop, the shared work queue gets a 3 ms budget per active frame. One generator step can run longer. `Stones.restore` recalculates cracks and support only for affected buildings. Keep occupied cells and event checks in the normal undo path.

In an isolated headless Chrome sandbox test at level 99 with 10,000 ATK and MAT, a high-power Explosion left seven crater records, 35 slabs and 243 prop records. Across 156 simulated updates, the longest measured update fell from 355 ms to 14 ms in the final repeat. The original run spent 267 ms rebuilding earth and 117 ms on scorch marks across multiple updates. A separate physics pass exercised 3,460 debris slots and restored all 10,686 standing stones. These timings cover script and mesh work, exclude frame presentation and vary with machine load. No headset or full quest run.

The public [Small Magic Time guide](https://smallmagic.gg/spells/time/) describes resuming a falling piece. The [Patch physics article](https://patch.gg/blog/threejs-destructible-buildings) discusses sleeping connected structures and GPU simulation. This implementation keeps the existing Rapier engine and records local motion.

## Skill library

Use the [shared rules](game-mechanics.md#shared-skill-rules) for every new native skill or cheat spell. Earlier sections that describe free cheat magic or unpaid Break hits predate this rule.

`apps/client/src/game/skill-library.js` owns the book definitions and shared resource rules. Native skills stay in the original database. Resolve slots with `skillOf`, check live costs with `skillCosts` and `canPay`, and pay once with `spend` through the existing actor or casting path. The native menu can preview a borrowed weapon. Quick slots use the current equipment. Both check the source and any state-selected skill in `CombatSystem.skillUseStatus`.

For a book spell, give its definition a unique stable ID, input mode, MP price, recovery, stat choice, per-hit share, element and translated text. Use `blade` for ATK, `payOnFull` for a charge that can fizzle, `all` for all remaining MP and `upkeep` for each extra second. `defineSpells` checks these entries and freezes them. Keep live timing on the cast. Register the matching effect in `combat/cheat-magic.js` or `combat/power-magic.js` and its appearance in the view. The registry rejects missing or unknown effects. Route enemy hits through `CheatMagic.hurt` and the regular combat pipeline.

For expanding waves, define `wave` as base radius, lifetime and height, with optional `waveGain` in meters at full power. Pass a fraction to `waveOf` and give the result to `havoc`. The book uses the same profile at full power. Carry `spellType(c)` for cheat spells and `destructionOf(skill).type` for native skills into props, masonry and craters. Apply impact and radius limits once through `game/destruction-library.js`. Keep passage and event checks in the world systems. Check `skill-library.test.mjs` for three synthetic stat tiers, then test the cast, effect, localization and allowed modes.

### When a skill commits

- Use `nativeBlock` for cost, seals, equipment and cooldown. A menu or slot also needs the actor to know the original skill. Carry the actor and original entry on prepared actions. `preparedReason` cancels the action if the current form differs from the one aimed. Macros pass through the same slot checks.
- Call `commitPlayerSkill` once for payment, cooldown and stage recovery. Keep follow-up effects in their own handlers. A projectile carrying an armed Break references the same preparation as the weapon. A second impact cannot charge that preparation again. Use the borrowed equipment context when rechecking the cost.
- Companions recheck eligibility when they act. Enemies use `skillCosts`, `canPay` and `spend` with their own battler and action rules. Keep scripted forced actions, dedicated combat commands, ordinary attacks and item consumption separate.
- Use `every` for automatic paid casts, `volleyInterval` for spacing within a single Constellation cast and `wait` for its recovery. Add or change the MP table alongside the entry. The library tests compare the documented prices with the registered spell definitions.

## Destruction and quest routes

`Chaos.removed` tracks broken geometry. `Chaos.cell` reports only openings that can affect movement, aiming, floor height or a save position. Keep a guarded wall in the first set alone. A strong cut can split its mesh and release debris, but the original event or switch still controls entry. A hidden prop does not erase its event. Preserve the physical block under a scripted counter and the independent barrier routes for invisible triggers.

Map meshes record signed floor quad references for slopes and wrapping ground. `excavation` in `world/ruins.js` samples a shared surface at half-tile spacing and limits depth by nearby intact or shallower terrain. Collision follows the same triangles as the mesh. Ramps keep the original rise and a fixed rim. Rewind recovers earlier depths before restoring the original floor indices. Dirty plots include the opposite side of a looping seam.

Water strikes from solo play can reach walkable shallows. Their depth attenuates near banks and across the shallow-to-deep boundary. Water remains in place. Rewind rebuilds the submerged surface and restores the hidden mesh.

Desktop validation used new-game event conditions on all 410 installed maps and the sandbox. The 1,367 previously excluded structural cells each released at least two pieces in a mid-height split and rewound cleanly. The checks compared event pages, lists, positions, through flags and erased flags. All 14,335 drawn props passed the eligibility check. The ramp scan damaged 3,075 surfaces on 46 maps. Test blasts on Maps 104 and 207 lowered walkable lakebeds and rewind restored them. These checks do not cover every quest state or headset play.

## Cleave on overworld structures

`mapmesh.js` records wall and lintel quads separately from doors. When a cut releases a cell, `masonry.columns` reads the saved indices, closes the hidden sides and restores the original facade UVs. An opaque wall over an animated water tile uses the first frame on loose pieces. The material belongs to the map and must outlive the debris.

`combat/chaos.js` runs the same wear and live event checks as other demolition. Only a connected run of eligible solid cells carries a strong cut. `world/building-cuts.js` clips each closed column and merges matching sides into sections up to three cells across and deep. The sandbox uses its own stone grid. Both paths use the shared physics system. Extra lines in a drawing are applied to newly released geometry before it moves because the next line arrives in 70 ms and loose debris normally has 80 ms of protection. Re-cut fragments keep their source tiles for rewind and map changes.

The desktop audit used isolated state on 410 installed maps. It split each eligible structural cell at mid-height and sampled a strong Cleave and rewind on each map with at least one eligible cell. Counts include walls and other solid masses as well as houses. The Beach of Grief sample used a non-walkable position since no eligible face touched a walkable tile. Desktop physics checks covered Lutwidge Town, Map 47 and Garden of the Heart. Headsets and a full quest run remain untested.

## Bonus Action and Time Fracture (unreleased)

Solo combat banks up to four earned Bonus Actions. Press Y, or hold left
grip and click the right stick in VR. Each charge grants two seconds and
one action. Press again to end early. Activation commits the entire bank.
An explicit skill menu chain can also spend charges. Co-op and stage sets
retain the earlier recovery rules.

combat/time-fracture.js owns the window and deferred impacts. Let movement,
hand input, resource costs and charge animations continue while map logic,
enemy timers, physics and delayed effects wait. On resume, direct hits and
drawn Cleave cuts resolve together. Projectiles still travel. Reset and
transfer discard pending impacts. Time Stop cannot nest. Test with
tests/time-fracture.test.mjs and tests/bonus-action-combat.test.mjs.

## Permanent solo destruction (unreleased)

Chaos is part of supported solo maps and the sandbox. Map arrival and
bonfire rest call Breach.startChaos(). If the player arrives swimming,
in co-op or on a stage set, retry on the same map when eligible. Keep
the current damage when a scripted stage temporarily covers the map.
The spell book opens directly to spells. applySettings drops the old
chaos key from both browser and server settings. Fallback breaches and
prop clearings retain planBreach and allRound.

combat/chaos.js tracks demolished tiles separately from normal tunnels.
mapmesh.js records wall and rail index spans. world/ruins.js draws newly exposed
faces and floors in 8 × 8 plots. Cleave traces the width of each drawn
stroke and charges wall wear once per tile. Invisible barriers have separate
wear tied to the current event, page and position. Remove player collision
only. Keep action, touch and battle events live, including underfoot.
When allRound cannot confirm two-way access around a scripted gate, only
the approach side opens until the page changes. Keep switch rules, exits,
NPCs, arena boundaries, drops, water and void intact. The return point
for a demolished tile is the player position recorded when solo destruction
starts. Looping maps share damaged walls and excavations across visible copies.

Chaos no longer guarantees kills or demolition. combat/impact.js uses live
ATK, MAT and level for destruction and for player skills lacking their own
stat scaling in Chaos. Walls and invisible blockers accumulate wear. Native
stat formulas keep their own scaling. The book's share now weights caster
stats against defence. Cleave and Shrine favour ATK, other spells favour MAT.
A wall collapse or falling trunk also strikes nearby targets.

Cleave sends the drawing through applyEnemyHit, checkEnemyDeath and killEnemy.
Only confirmed deaths split, after Grit, death resistance and revival.
Breakables.cutEnemy applies each intersecting plane to the same pose before
releasing physics chunks. The drawing identifier prevents the same strokes
from cutting them twice. Later strokes can cut the pieces again. The pieces
own their texture separately so a revival can still use the original.

## Ground magic (unreleased)

First step of a sandbox direction inspired by the idea of Small Magic: spells act on
the place, not only on their target. No code or art comes from that game. The setting
groundMagic is on by default and does nothing in co-op, where peers would first have to
agree on what one world does to a shared monster.

world/ground-magic.js holds the rules alone (GroundField: fire, ice, wet, scorch, spread,
caps, conduction), world/ground-magic-view.js draws them with instanced layers and
generated pixel textures, and combat/ground-magic.js connects them to the game. Ground is
read from the original terrain tags (2 grass, 4 water, 7 snow), tree sheets and the first
water autotile. Elements come from database numbers, never names; the borrowed water look
of bites and blows does not count.

The field is presentation and damage only: it never changes passage, events, the map grid
or saves, wakes no dormant monster and is cleared with the map, a stage set or the setting.
Burns are 12% of the skill's own blow each second and lightning through water 35%, through
computeDamage and applyResourceDamage, so resistances and Grit apply. The player and the
companions lose at most 5% / 8% of maximum HP each time and keep 1 HP. An enemy's own fire
spares it, and the player's fire is never lit under their own feet, though it can spread
back. The clock stops with the paused world. Pools that bosses leave (addPool) keep their
own rules and are not part of the field.

Validation: 1,536 JavaScript regressions including 18 for this feature, ESLint, Vite build,
Ruff, 18 Python cases and 13 packaging cases pass. A desktop browser run on extracted data
with part of the artwork missing showed fire spreading over grass, ice on land and water,
lightning through a lake, burns on an enemy and the player, the 1 HP floor and a clean
switch-off, without shader or script errors. Frame rate, headsets and a full story run
were not tested.

## Breakable objects (unreleased)

Setting breakables, on by default, nothing in co-op. world/breakables.js finds the
map's small free-standing pictures and says how tough each is, world/debris.js draws the
pieces, combat/breakables.js takes blows, shots, magic, explosions and ground fire. A
light blow leaves a stump; a stump or log can be hewn away too, and the hardest blows leave
none. The user asked to be able to destroy anything, so what plugs a way breaks
too (whether one can walk there then: Tearing, below), and long rows, fences and shelves go a piece at a time
('row'). Only what an event is seen standing on stays, and blood stains (NEVER). All of it is
whole again when the area is left.

A single drawing that turns to the viewer and is taller or wider than the small things
(up to 4 x 6 tiles) or is a tree is "tall": it is not shattered but falls over whole, away
from the blow (world/felling.js has the motion), a thick mesh of its own drawing at half
the pixels. It rests on what is in its way, throws pieces and gives small things there a
blow; it hurts nobody. At most 14 lie about, the oldest crumbling first. Fire (shots, ground fire) lights
the wooden and green ones: at most 10 at once, 5 s each, and from tree to tree at most
three times (source.pass), so one spark cannot burn a whole forest down.

## Breaking walls and ground (unreleased)

Setting breakWalls, on by default; nothing in co-op or on looping maps. The user asked
for walls that open, which supersedes "nothing opens a way" for walls alone.

The rule that protects the story is planBreach (world/tunnels.js): a hole opens only when
a walk over the live map already joins both sides. That walk may not pass a blocking
event, an event with commands that starts by touch, an exit or a boss. Do not relax it to
the original's static reachability. Neither end nor the wall may hold an event or exit.

The map mesh is not rebuilt. surface.js cuts fragments inside the BREACH uniforms and the dug ground
uniforms and a lining or bowl mesh fills the cut. G.breach is asked by
playerEdgePassable, collision.js, G.floorAt and G.solidTopAt; a hole passes only along its
own line. Saving inside a hole stores the cell before it, since holes are never saved.

A wall to where nobody may go yet breaks as well, but stays choked with its own stones, and a
thick one gets a blind hole. Such holes are never in Breach.cells: to all but the eye they are
wall. Keep it so, or the story opens.

Any other wall is only hollowed (world/bites.js): a round, ragged cut in the BITES uniforms
with a bowl of stones in the wall's own colours behind it, wider with each blow, at most
24. It changes nothing but the look, and keeps to an even stretch of wall so that the bowl
never shows round a corner.

Craters (world/craters.js) are smooth dips (cheat magic: GREAT, up to 16 m and 6 m) up to 4.4 m in radius and 1.7 m deep on flat
floor. What stands in one keeps its cell at the old height (keep) and the ground slopes up
to it; water, slopes and pits are never reached, walls end it. The shader cuts only faces
that look up, or walls would lose their feet. They change no passage.

## Richer scenery (unreleased)

Setting scenery, on by default, looks only. skylook.js picks a palette by area kind and
the map note's tone; livingsky.js draws the sky, surface.js the relief and water, meadow.js
the grass sown from the green pixels of the original's own ground tiles, scenery.js the
sun, shadows, air and the land past each edge (each side goes on with its own rim).
shutIn keeps daylight out of enclosed places that are profiled as towns. Off, every
material looks as before.

## Spell looks (unreleased)

Setting spellArt, on by default, looks only. spellart.js turns a skill number into a
signature (light shape, flight, burst, arms: 1,200 combinations, so none of the game's
skills share one) and a drawn circle; the element keeps its colours. Where a skill has a
look of its own (Blades that strike, below) of the original animation only the sounds are left. Guns and thrown blades stay plain. A co-op peer's shots show
their element's look alone, because the skill number is not sent.

## Great spells (unreleased)

Setting greatSpells, on by default; nothing in co-op or on a stage set, always on in the
sandbox. An earlier version had eighteen spells of the mod's own; the user rejected those
(they are not in BLACK SOULS II) and asked for big destructive and wholesome effects on the
game's own spell list. Do not add spells the game does not have; the only exception
is the separate Cheat magic below, which the user asked for by name.

world/great-forms.js says which skill shows as what and holds the numbers and motion alone,
combat/great-spells.js performs them, world/great-view.js draws them. CAST forms (black
hole, storm, fire, beam...) go instead of the shot, LAND forms are seen where the game's own
blow lands, GIFT forms are about whoever is helped. The form comes from GREAT_FORMS in
game/bs2ids.js by skill number, else from the skill's fields, never its name. 72 of the 138
named skills of the installed game have one; plain blows, guns and throws have none.

A form never changes a skill: blow() deals exactly the skill's own number of blows through
applyUsableToEnemy, and MP, cooldown, element and states are the skill's. Only the moment
may be later. An enemy held by one is marked e.swept and enemyAI does nothing for it then;
heavy() names who is hurt but never moved (bosses, fixed ones, riders, a duel). Nothing is
moved through a wall. met() finds a low enemy in the way that a level look passes over.
Gardens and dawn fill craters and holes; springs and cures put fires out.

A spell's colours are ca/cb: a is a direction, and naming a colour so drew storms black.
world/spell-paint.js declares every uniform it is given, so a shader must not declare them
again. A light round the eye must stay faint: look at each form from inside as well.

## Cheat magic (unreleased)

The user asked for "all magic in Small Magic" as cheats and for destruction as massive as there. This supersedes "no spells the
game does not have" for this one set. Ideas and scale only, from public pages and films: none of its code, art or texts.

world/cheat-forms.js CHEATS is the list (52), combat/cheat-magic.js what they do (DEEDS; ten in combat/power-magic.js, eight in combat/wonder-magic.js, ten in combat/legend-magic.js, the last three in combat/law-magic.js), world/cheat-view.js how they look,
ui/cheat-menu.js the book (B, or Mod tools). They are never in $data.skills: blowOf makes an object with a negative id.
They stay in the hand, the wheel turns to the next, and they fit in quick slots. Nothing in co-op or on a stage set.

All 52 spells cost MP. combat/cheat-cost.js quotes the price after equipment modifiers and sandbox Free Magic.
Charge once on activation, including the first second, and once per additional second for sustained powers.
Explosion checks MP up front and pays only at full charge. Resuming time is free. The stopped clock keeps paying
even with the spell put away. Menus pause upkeep. Never charge per hit, target, secondary explosion or burn. The one exception is `levy` (legend-magic.js): a blow stopped or slipped, the gates of Folded Space and the repeats of Echoing Moment.

Rules for the story: they change no passage beyond what Breach and Breakables allow anyway. A boss now takes the ordinary share and resists forced movement. nadir comes down only where one could walk, never on an event. Time that stops or winds back touches the world's
breakage only, no switches, events or HP. Every spell ends by itself and leaves nothing (tested, tapped and held).

havoc() is the one great blast: a crater at once, then stones, trees and walls outward. Great craters (isGreat) only come with
`great: true`; they keep GREAT.slope, so one can always walk out, swallow smaller ones and never reach water or stairs. The sandbox
has a great tower (spire). Nothing loose stays within CLEAR m of the eyes (Debris.spare, Chunks.spare).

### Ten powers (unreleased)

The user asked for powers of the kind anime heroes have and chose all ten proposed. Ideas only: names in the game, looks and sounds are
our own. combat/cheat-tools.js has the small helpers both deed files share. Things that are easy to break:

- `all: true` in CHEATS makes cheatPrice ask for the whole bar; `mp` is then the least. `me.paid` keeps what the last cast cost.
- Others ask the book through three methods: `lure(e)` and `stand()` (allies.js pickTarget, struckable) and `returns()` (combat.js
  playerFalls, after automatic revival). Whatever `stand()` gives must answer everything struckable things are asked: alive, fx, fy, r,
  worldPos, chest, takeHit, living. `spares(e)` keeps a fooled foe's blows and shots off itself; `decoy` keeps the undeceived from choosing it.
- Void bores with `works.bore(..., quiet)`: no rubble. Loose pieces are taken by `pull(..., { eat })` three times, as walls go on crumbling.
- `slab.gripped` keeps a building's top whole while Telekinesis moves it. Whoever sets it must clear it (release, drop).
- power-view.js must not import weapons.js (a circle of imports); the weapons' shapes come in `s.kit`.
- `lsSplit` in livingsky.js parts the clouds. Zero costs one comparison.
- With Time Fracture on, a release waits in `fracture.defer`; a power that acts from `begin` or `release` has to ask it itself.
- Shadows wear the fallen one's geometry and picture. Neither is theirs to dispose of.

Seen in desktop Chrome on an RTX 4060, without script errors: all ten in the sandbox (51-157 frames a second; Armory and Telekinesis
are the heaviest), four against Card Knights, all ten on map 47, where no switch, variable, item or passable cell changed and every
landing place could be walked to. A boss was tried only in the automated tests. Not tried: headset, Radeon, a full story run.

### Eight wonders (unreleased)

The user asked for more spells of the same kind and left the choice open. Names, looks and sounds are our own. combat/wonder-magic.js has
the rules, world/wonder-view.js the looks. Things that are easy to break:

- Every release goes through `later(...)`, so a cast let go in Time Fracture acts when time runs again. The time-fracture tests cast every id.
- `works`, `breakables` and `chaos` scale radii by the caster's strength themselves. Pass metres divided by `strength(c)`.
- Final Light passes `spellType(s.c)` through the beam, pits, trenches and finishing cracks. Use `s.baseRadius` for digging
  and ignition so each applies its own scaling once. The visible beam uses `s.r` with a bounded width. A trench without an
  explicit type still uses physical scaling for Cleave. The paired ATK and MAT test lives in `tests/wonder-magic.test.mjs`.
- The tide takes up foes between caster and wave during its first 5 m (`s.near`). Without that, foes at arm's length were skipped. It
  must test its full distance before the 1.5 m step check, or a tapped wave never ends.
- `s.bound`, `s.ice` and `s.up` are lists for the looks and timing. `e.swept` alone says who holds a foe; `me.loose(s)` lets go.
- The dragon's body is one tube bent in the vertex shader along `path[26]`. The array is set by hand on `material.uniforms.path`, as
  paint() knows only numbers, colours and vectors. The petals do the same with `path[14]`.
- The final blast of the light goes to the first stone it met (`s.hole`): by then the beam has bored through and ends far behind.
- Weightless tears out at most eleven pieces of ground. Without that limit it was the slowest of the eight (51 frames a second, then 96
  in a second, not identical run).
- The first pictures after a shader change can miss a look while its program is built. Run the check twice before looking for a bug.

Seen in desktop Chrome on an RTX 4060, without script errors: all eight in the sandbox (about 72-164 frames a second), five of them
among foes, all eight by the lake, all eight on map 47, where no switch, variable, item or passable cell changed. Bosses and co-op were
covered by automated tests only. Not tried: headset, Radeon, a real boss fight, a full story run.

### Three laws (unreleased)

The user asked for gravity that flattens a huge area, space that teleports the player and time that loops the same move.
combat/law-magic.js has the rules, world/law-view.js the looks. Things that are easy to break:

- Pressed ground is a great crater with `level: true` (craters.js `bowl`): a flat floor and a steep edge. `havoc`, `pit`, `openGround`
  and `digging` pass it on. It keeps a lake's bank. Without that the lake runs in and the flattened town becomes a pond.
- Buildings are struck from the top as the sky passes them (`crush.top`), five strikes a frame, highest first. One big blast at the end
  left the upper floors hanging in the air.
- Both ways of Folded Space use `POWERS.mark.reach`. A gate is a live entry with `gate: true` and the id `warp`. It works again only
  after the player has stood 1.25 meters away from both ends.
- `cheat.loops(deed, how)` is how a move gets repeated. combat.js calls it where a swing, a shot or a skill is made, after payment.
  `me.looping` is true while a repeat runs: `loops` refuses then, and `swingAtNpcs` too, or a repeat could ask an NPC's kill choice again.
- Repeats go through `echoHit`, not `playerHitEnemy`. That one takes the armed art, spends bonus actions and starts follow-up skills.
- A repeated book spell is a copy of the released one (`repeats`), with `s.by`: a view of the caster whose ray, hand and head are those
  of the first cast. `update` and `over` run its deed with `s.by`. Only spells in `ECHOED` and `BEGINS` are repeated. Check that a new
  one does not write to the caster, move the player or depend on `me.act` before adding it.
- After-images draw a depth-only copy first. Without it every joint shows through the body.

### Ten legends (unreleased)

The user asked for powers like famous anime ones and chose all ten proposed. Ideas only: names, looks and sounds are our own.
combat/legend-magic.js has the rules, world/legend-view.js the looks. Things that are easy to break:

- `enemyStrikePlayer` asks `cheat.meets(e, { certain, delayed })` once a blow is about to land. True means it does not. It must never
  answer true for certain or delayed blows, or grabs and scripted kills would miss.
- `off(me)` ends a spell that is cast again, before any price. `settled(me)` skips the price at the start, and the deed pays itself
  with `me.pay` (Bomb Touch: a tap pays, a press that sets bombs off does not).
- No Mind outlives `me.act` and pays its upkeep in its own step. `me.trance` and `me.armed` are cleared in `rest()`.
- The room trades places through `POWERS.mark.reach`, which only gives cells one could walk to.
- The march queues its holes in `s.due`, one every 0.05 seconds. All of a footfall at once stops the game.
- The giants are one geometry with a `limb` attribute. The shader walks them, so their shadow keeps the resting pose.
- Looks near the eye must fade out or stay thin: the first cracks, fist and cannon hid the whole view.

Seen in desktop Chrome on an RTX 4060, without script errors: all ten at the sandbox tower and lake and nine among four foes
(71-236 frames a second, worst frame 92 ms once warm; the very first cast after a shader change stopped for 158-488 ms), all ten on map 47, where no switch, variable, item or passable cell changed.
Not tried: headset, Radeon, a boss outside the automated tests, a full story run.

## Physics and clean cuts (unreleased)

The user found the physics unlike Small Magic's and Cleave broken by it, and wanted what is cut off to be cut again. They chose
Rapier when asked. Small Magic's own physics was neither read nor copied. This supersedes the hand-written motion of slabs.js and chunks.js
and the stair-stepped cuts of Stones.cleave.

- world/physics.js is the only file that knows Rapier. Solids holds a body for every slab and chunk; the piece keeps p, q, v, w and its flag
  for rest, and what others change there (a blast, a storm, a kick) is taken over before the next step. Without the engine slabs crumble
  and chunks go by their old loop. combat.solids is one heap for all; the ground is felt in patches, only where something moves, and must be
  told with dig() when it changes. Small rubble (debris.js) stays hand-made: 1,500 bodies cost 14-50 ms a step.
- What rests is FROZEN (a fixed body), else a heap keeps itself awake for ever. warn() loosens what lies in the way of something heavy before
  it is struck, stir() what lies against something that begins to move, remove() what lay near something that is gone. Keep all three.
- rehearse() runs behind the loading screen: the first step of a fresh engine took 200 ms. Voxel colliders had such spikes too and are not used.
- world/severing.js: a cut stone has `parts`, lists of planes it lies behind, so a cut is flat and what is above it can slide. shapes() makes
  few hulls of a piece by letting boxes reach past planes that bound all of it; hundreds of small ones were ten times slower and caught.
- Stones.sever: of two halves the one above a slanting cut comes loose, of an upright one the lesser. A great blade that has 0.3 of a
  building goes through all of it. A clean cut crushes nothing (settle's `clean`). Great still pieces shut tiles, in the sandbox only.
- "Its getting sliced but nothing happend": a thing cut through must come apart. Every art now goes on to the other side of what it is
  5% into (Stones.through: what hangs together in space, so one chessman or a whole tower), both sides of a steep cut come loose, a split
  half goes over (Slabs.over), and a piece that has gone nowhere 0.4 s after the last cut is pushed out along the blade (Slabs.urge), for
  that way no crossing cut holds it.
- "Still floating debris" had two reasons. Stones.settle took a stone that a blade went through for whole, so what hung by its other half
  stayed: it now ends with pieces(), which knows cuts. And a frozen piece could miss that its support was gone: Solids.audit asks a few
  a frame what they touch and lets go whatever lost a support, or a heap that hangs together on nothing. Keep both.
- Re-cutting: Breakables.swathe and slice, Breach.swipe, Slabs.part and Debris.cleave part what lies there, down to chips.
- Beyond SLAB.crowd slabs, the small ones crumble and blows break fewer; a crowd of bodies goes by steps of 1/30 s.

Checks: 1,837 JavaScript regressions, ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop browser on the installed
game (read-only), without script errors: level, slanting and upright cuts through the great tower, a hut, a wall and the chessmen, by real
strokes of Cleave too, and again through what fell; a tree and a barrel cut six times each; all 21 cheat spells in the sandbox and five on
map 47, where no switch changed and nothing was left. RTX 4060, Chrome: 174-228 frames a second during four such collapses, the longest frame
25-33 ms (46 in the settling after them); before frozen heaps and larger hulls the same took 15-35 once the pieces lay. The other programs
running differed, so read that roughly. Later, with every art cutting through: seven arts on the tower and the chessmen at 58-140 frames a
second, and 48 arts with blasts among them in three rounds, twice, up to 64 pieces lying: nothing stood or lay on nothing, 52-60 frames a
second. The first art within seconds of entering still costs one frame of 0.3-0.7 s. Headsets, other computers, boss fights and a full story run were not tried.

## The ground is cut too (unreleased)

The user found that the ground "at some point" took no more damage and wanted it sliced like everything else. It had been a list of at
most 24 shapes of which only the deepest showed: what was dug over once hardly changed, and beyond 24 the oldest filled in.

- world/land.js: the dug ground is heights (Land, immutable, by tile, shared when unchanged). Every blow takes its share out of what is
  there, harder the deeper it is (LAND.bed, great spells LAND.great), and no slope is steeper than LAND.slope, so one can walk out.
  Ask landOf(craters) and dip(), never the shapes. PIT.max only says how many blows are remembered for mending.
- The shaders read it from one half-float texture (DUG_PARS, DUG_CUT). The floor is left out where the ground is dug, and the earth drawn
  there must end exactly at the floor's own height: 2 cm lower showed the sky as white lines.
- A blade takes slices off along its way (chunks.js sods, turf on top) and what cuts have gone all round comes out whole (freed, block).
  Both are Chunks and move by Solids, so they can be cut again. They are made a moment after the blow, or it holds the picture up.
- Breach.furrow: a held blade cuts the ground it reaches when one looks down at it, over and over. In VR only by the real blade.
- Passage is as before: water, slopes, pits and what stands there are never reached. Earth is one mesh a plot of 6 x 6 tiles.
- physics.js audit asks only pieces that still have a body: one taken away meanwhile stopped the frame.

Checks: 1,846 JavaScript regressions (9 more), ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop browser on the
installed game (read-only), without script errors at the end: 84 blows on one spot, each changed the ground; five arts and 24 plain swings
of a great sword into grass; a square cut round; a trench at a shore, into which the water ran; three great explosions on one spot, 5 m
deep, walked out of on three sides; all 21 cheat spells; explosion, tornado and fire on map 47, where no switch changed. Everything was
mended. RTX 4060, Chrome, screen limited to 60: 60 frames a second while cutting, making a trench 4-21 ms in one frame. Headsets, other
computers, boss fights and a full story run were not tried.

## The ground breaks in slabs (unreleased)

The user saw Gather on open grass and said "the ground isn't destroyed at all", and that ground behaves too differently from Small Magic. It
was dug metres deep, but nobody could see it: the spell's circle lay flat across the hole, turf plates covered it, the bowl was one even
dark brown. What the ground does there was read from public spell pages and films only; none of its code or art.

- Breach.wrench: the land comes away in slabs, each out of a hole of its own (craters.js planSlab, points as freed uses them), none from
  under who looks on. Gather tears so, wider and wider, and only then deepens the middle; the black hole does so a little.
- Ground breaks, it is not scooped: craters have a broken edge (broken) and a rough bottom, great ones go down by ledges. The jag of the
  edge must fade towards the middle, or the bottom is a star.
- Earth shows how deep one looks (GRAIN with the attribute `down`): humus, clay, beds of stone, stones in its walls. Scars thin out in deep
  holes (LOW in scars.js), and a great fire burns outward in streaks; both hid the earth under one black sheet.
- Marks on the floor lie on the ground as it is (spell-paint.js lying, great-view.js lawn). A new circle on the ground needs flat: true.
  The dug texture therefore holds the true depth and no longer stops at 1 m.
- Plates of a great blast are at most as large as a cart; the jog of their corners is in metres, not in angle. The middle of a blow
  leaves crumbs, no plates, so its hole stays open.
- A great blast that cannot dig where it strikes digs the nearest ground it reaches (nearest), and a puddle one can walk through (map 47)
  is kept as it lies while the ground about it goes: it used to forbid every crater near it. Passage is as before.
- freed() took a third of the worst frames after a blast: it works on a bare array now, and cracks (`split`) do not ask it.

Checks: 1,852 JavaScript regressions (6 more), ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop browser on the
installed game (read-only), without script errors: pictures of Gather, Explosion, Gaze, Nadir, Spear, Zenith, singularity and tornado
while they go and from above; all 21 cheat spells; a 4 m pit walked out of on three sides; the shore and cut squares as before; on map 47
no switch changed and an Explosion that dug nothing before digs now. Radeon 890M, Chrome at 1920x1181, screen limited to 60: Gather
47-48 frames a second on open grass, 55 without slabs, 48-50 at the tower either way; single frames of 70-120 ms remain when it lands.
Cleave's drawn line, headsets, the RTX 4060 after this change, boss fights and a full story run were not tried.

## Water that moves (unreleased)

The user: "area in the water didn't get affected at all". Every blast over water had ended in one small splash.

- world/waves.js: the rules alone. Shallow water on 128 x 128 nodes, 48 m wide, reckoned only while something moves; then the lake is
  drawn as before. press() pushes away, lifts or parts (a line), freeze() holds the waves as they stand, crack() bursts ice.
- world/water.js: one mesh, there from the start for its shaders' sake, is moved in the vertex shader from one texture. The lake's own
  top is left out inside that square. still() is the lake when nothing moves it, at() what is there just now: ask still() (Breach.wet)
  for whether there is a lake, or a blast into an emptied one does nothing.
- Holes in the bed are `strikes`, fading out at the shore, whose own ground craters.js digs. mend() takes them away; undo, fill and clear call it.
- breach.js: douse (a blow), parts (a blade), tug (what draws; ask every frame), wake (what flies low), shards (burst ice).
- Looks only: no passage changes. The swimmer goes up and down with it, loose pieces drift and sink to the bed, stopped time stops it.
- collision.js sightOver: to what the player aims or casts a lake is no wall any more (readyAim, clearWay); beams, breaths and swarms had
  stopped at the shore. What monsters see, walking and lineOfSight itself are as before; what stands in the water or is shut by a fight stops it.
- breach.js jolt: a quake or nova on land sends waves through a lake close by.
- lift() must stay `one`, or a pull asked every frame adds up to a pillar 20 m high.

Checks: 1,864 JavaScript regressions (12 more), ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop browser on the
installed game (read-only), without script errors: all 21 cheat spells let go at the sandbox's lake, Cleave only up to its choosing of
lines (a cut through the lake was made by script instead); blasts, frost, a pull and a cut from above; swimming while it moved; the shore
blown open; everything mended with nothing left. On story map 47 no switch changed. RTX 4060, Chrome at 1920x1181: 85-160 frames a second at the lake;
the water itself takes about 1 ms a step, the first blow one frame of 34 ms (88 before it was gone through while loading); single frames of
70-150 ms were seen in the largest spells there. Of the game's own skills eleven (breaths, rain, beam, moon, swarm, quake, nova, cut,
thrust) were used at the shore: each moved the lake; the long cut costs one frame of 90-165 ms. Later, with sightOver, all 21 cheats
again: 50-221 frames a second. The rest of the skills, the Radeon, headsets, other maps' lakes, boss fights and a full story run were not tried.

## Large shock waves (unreleased)

The old three-prop limit per update delayed destruction in a dense wave. CheatMagic.fallDue now processes due hits in distance order for up to 4 ms per update. Breakables shares pixel data for identical tile drawings on a map and measures distance at the feet. At 28 m or more with over 12 hits, hard impacts can throw splinters directly. StoneWorks.sink samples up to 240 stones for chips when a shock undermines at least 18 m in radius and more than 600 stones fall. The field records every loss for rewind.

Breach.advanceGround gives large shock craters the available extra time immediately. Crater geometry uses local height samples and indexes nearby protected cells. Radial cracks share a smaller budget for flying turf. Leave blade trenches and ordinary collapses intact.

In a desktop Chrome simulation of Explosion at level 99 with 100,000 ATK and MAT, the sandbox crater was ready after 7–12 updates in three final trials, down from 25–31. All 225 queued prop hits finished by update 75. Maps 47 and 101 took 35 and 39 updates respectively, including the wait for the inner walls to break. The simulation stepped at 1/60 s without rendering the whole scene. These counts measure work scheduling, not headset frame rate.

## Speed (unreleased)

The user asked for massive optimization. What was slow was measured first: single freezes of up to 2.3 s, then the number of draws.

- core/bit-by-bit.js: long work is a generator done for some ms a frame. Digging, scars, trenches (craterSoon, trenchesSoon) and the
  drawing of stones go so. Whatever else changes the ground calls works.finish() first; clear() drops it. `crater` is still at once.
- A slab waits in the air (unmade) until it is drawn, and what it came off stands until then, or it would blink.
- masonry() is ONE material: a texture array, the picture told by the attribute `look`. Do not go back to a material a picture.
- world/glows.js draws all sparks that share a picture at once, far ones first. spawnGlow gives an object with a sprite's names.
- The water mirrors only when it is in view and seldom while frames are slow; shadows of falling stones are redrawn every SHADE s.
- Input.tapped keeps a key that was pressed and let go within one frame, as mousePresses does for clicks: slow frames lost quick taps.
- What never moves has matrixAutoUpdate off. Debris finds its neighbours by a spatial hash.
- apps/launcher/GraphicsChoice.cs: Chrome takes the weak chip of a laptop with two. The launcher sets the browser flag
  force-high-performance-gpu once, only in the game's own browser profiles, never the player's. It is called from Program.cs and not
  from EngineHost.Create, because the update tests host the real form and would touch the real profile.
  Checked with copies of the real profiles and the launcher's own arguments: Chrome then draws on the RTX 4060, without the flag on
  the Radeon. Edge stayed on the Radeon either way; Windows holds a power-saving choice for msedge.exe there, which may be why.
  With it the RTX 4060 is about 20-50% busy in play: script on the processor is the limit, so other heavy programs cost frames.

Measured in Chrome at 1920x1181 on one laptop, frames a second and worst frame (ms), before -> after. Compare within one set-up only.

| | Radeon 890M | RTX 4060 Laptop |
| --- | --- | --- |
| standing still | 66 -> 129 | 74 -> 238 |
| explosion | 36 (384) -> 71 (67) | 70 (1067) -> 95 (58) |
| gather | 18 (821) -> 59 (71) | 28 (2264) -> 80 (71) |
| singularity | 28 -> 72 (75) | 32 (488) -> 135 (29) |
| nadir | 25 (842) -> 76 (54) | 29 (1005) -> 90 (54) |
| doom | 23 (450) -> 77 (67) | 51 (529) -> 129 (42) |

Later the user still found it "sometimes just laggy". What stopped the game was first of all the making of shaders: up to 10 s of waiting on a
computer with an empty shader store, 2.7 s in the middle of a fight.

- core/shader-gate.js: whatever is new to the scene has its shaders asked for and is left out of the picture (by its LAYERS: use them for
  nothing else) until they are there, those of its shadow too. What was seen once is never hidden again. Do not call renderer.compile or
  compileAsync elsewhere; samples of what comes later go through G.shaders.ahead.
- main.js shadersReady: an area prepares its spells behind the loading screen. The cheats too, in the sandbox or once one was used or is in a
  quick slot; else while their book is open.
- stains.js takes its noise from a small 3D texture (stainNoise), which halved the time the map's materials take to compile.
- Craters of spells that go on for a while are dug by digOn, which leaves one out while the last is still being made. The crater() that does
  all at once is for single blows only.
- Stones.settle walks a building as rows of numbers (net) and looks again only at buildings that lost something. halve and fracturing work on
  bare arrays, world/normals.js smooth() stands for computeVertexNormals. Breakables.bladeSoon cuts a wood a few things a frame.

RTX 4060, Chrome at 1920x1181, frames a second and the longest frame (ms). The computer was 40-90% busy with other programs, so read them roughly:

| | before | after |
| --- | --- | --- |
| walking in the sandbox | 154 | 232 (13) |
| a fight | 57 (846) | 193 (87) |
| great spells one upon another | 2,714 the longest | 120 (67) |
| the same ground afterwards | 41-71 | 82 (25) |
| story map 47, looking about | not measured | 238 (17) |

What is left: single frames of 50-100 ms in the largest cheats (nadir, gaze, gather), and about 60 ms when a monster's picture is first made solid.
Checks for this part: 1,812 JavaScript regressions (11 more), ESLint, Vite build, Ruff, 18 Python and 13 packaging cases; browser runs in the
sandbox and on maps 47 and 101 left nothing hidden and had no script errors. Headsets, the AMD chip after this change and other computers
were not tried.

Not done: batching trees and loose turf, a resolution that follows the load. A canvas read back in a test costs seconds: never
measure while taking pictures.

Checks for both sections: 1,801 JavaScript regressions, ESLint, Vite build, Ruff, 18 Python and 13 packaging cases, the launcher's native
tests. In a desktop browser on the installed game (read-only), without script errors: all 21 spells on the sandbox's tower, the book
and a quick slot, a crater walked out of, time wound back, everything mended; explosion, tornado and fire on story map 47, where no
switch changed. The key B was pressed on map 47. In that older build a boss in the sandbox lost 40% of the common share and stayed where it was. Headsets,
real boss fights, other computers, the launcher's browser flag on a second machine and a full story run were not tried.

## Solid artwork (unreleased)

Setting solidArt, on by default, looks only; off, every picture is as before. All bodies
are made at run time from the player's own game files: ship none of that art.

world/solidify.js is the maths of things, world/figure.js that of people and creatures. A
sheet whose rows really are four sides of one (bodyKind in entities/solid-bodies.js: mirrored
sides, shared colours) becomes one smooth closed figure: the drawings are made to agree, a
field is made of the front and the side, a surface is drawn round it, and it gets a skin of
its own (geometry.userData.skin, a DataTexture; wear() in sprites.js puts both on). It is
made in world/figure-worker.js, since one takes about 30 ms and the largest 200; bodyReady
waits for a body, askBody gives it or null and the last one stays on. Without workers it is
made on the spot.

The profiles of the game are three-quarter views with an eye of their own, so a figure with
both fronts and profiles had three or four eyes. Rules alone did not find them all, and the
user asked for it by hand: world/face-list.js marks the eye of each profile (EYES), of left
drawings that are not the mirrored right one (LEFT), and those without one (NONE). The mark
is covered with skin and only the front's eyes stay. The same file says which sheets are no
four sides (NO_BODY), which are though they do not look it (FOUR_SIDES), who was drawn from
the front alone and gets a back made for him (FRONT_ONLY: hairOf, plainOf) and which boxes
have a front, so that a lock or a screen is not on all four sides (WITH_FRONT). A new odd one
belongs in these lists; look at it at 0, 45, 90 and 180 degrees.

Anything drawn
once gets its depth from its outline (formOf): 'box' is as deep as it is wide, to a tile, with
its drawing on all four sides; 'round' is turned on a lathe; the rest is thick by its distance
to the edge. Battle pictures and portraits swell (swell) and follow the viewer slowly, never
past 1.05 rad, so their backs do not show. world/picture-bodies.js does the map's standing
pictures: leafy trees on a lathe in four quarters, bare ones with their boughs crosswise about
the trunk. What stands across a way (arches, flat hints) is 'slim', or a gate would be a
block. A map has a budget of squares; what costs most gets coarser first.

One flat drawing cannot tell all of its depth. world/shape-list.js sets single drawings right by
hand, by sheet and number: 'box', 'round', 'block' or 'board'. Correct an odd one there, not
by bending the rules for the rest.

Do not draw a side by stretching the outline's own pixels: outlines are black. MARK in
solid-bodies.js names lights, smoke, blood and floor signs, which stay flat. The user noticed
objects of the wrong width at once: check a new kind of picture at 45 and 90 degrees.

### Six powers by their originals' rules (unreleased)

Explosion, Shrine, Bomb Touch, Undying Black Fire, Arise and March of Giants kept their strength and took on the limits and reach of the ideas they come from. Names, looks and sounds stay our own.

- New fields in the [skill library](../apps/client/src/game/skill-library.js): `rest` (seconds before the spell can be cast again, kept through `CheatMagic.clear()` and so through a transfer), `down` (seconds the caster lies helpless), `beside` (part of a Bomb Touch blow for those next to it), `steam` (part of a footfall), `ranks`. `all` spends the whole bar and `mp` is then the least it needs.
- **Collapse.** `CheatMagic.down` is true until `downTill` on the cast clock. `restrainCheck` in `combat.js` treats it like a restraint, without adding or removing a state. The desktop camera sinks by `slump`. In a headset the view never moves by itself. Only the tint and the lost control show it.
- **Shrine** has no dome. `flay` takes every foe within `reach` of the cast point. Foes outside a battle also need line of sight, so that a storm does not wake rooms behind walls.
- **Bomb Touch** keeps one live mark in `cheat.armed`. `vanish` uses the same removal as Void, so nothing is left to fall. The defeat itself goes through the normal damage path once.
- **Undying Black Fire** is one live spell with `life` Infinity (its spread and strain came later, see below). A second cast takes over its list. It ends when no patch is left and nobody burns, or on `clear()`.
- **Arise** stores its army in [`game/shadow-army.js`](../apps/client/src/game/shadow-army.js) as `G.state.shadows`. A save gets a `shadows` field only when there is an army. `shadowsFrom` checks every number on load, older saves have none, and older versions of the mod ignore the field. The sandbox works on its own copy of the state. `watch` calls the army up again after a transfer, a load or a death. Outlines come from `combat.battlerSkin(id)`, which reads the installed game's battler picture at runtime. Until it has loaded, or without one, a shade has our own knight shape.
- **Ranks.** Without a foe to fight, shadows stand four abreast behind the way last walked, the tall ones at the back. Before, large ones filled the whole view.
- **March of Giants** lets only the first rank break things and queues at most 160 cuts, one every 35 ms.

Checked in Chrome on Windows with an RTX 4060 Laptop GPU, in the sandbox: median 70 to 74 FPS during a Shrine storm (worst frame 46 ms), 42 FPS in the 1.5 seconds after an Explosion with damage to a tower (88 ms), 170 FPS over a march (58 ms), and 225 FPS with ten shadows against 240 without. On story map 47 all six cost their listed price, and no switch or variable changed. Only the gold and items of a foe that Explosion killed did. Not checked: a headset, a story boss with phases, a full quest run with the army.

### Five more by their originals' rules (unreleased)

Infinity, Thunder Mark, Worldbreaker, Undying Black Fire and Stone Shaping.

- **Infinity** marks a spent shot `limp`. `projectileStep` in `combat.js` then only looks for the floor and walls, and `finishProjectiles` removes it without its burst. A limp shot can never strike, be dodged or be reflected. `reflectOntoEnemy` is no longer used here and the spell has no `share`. Foes are slowed by scaling their own inward step with the distance, so one that stands still is never moved.
- **Thunder Mark** keeps `cheat.knives` instead of `cheat.knife`. `looked` picks the mark nearest to the line of sight, within about 5 degrees or 0.6 m, and never one you stand at. `reach` still allows only cells one could walk to. The far sign is drawn without a depth test and only while the spell is in the hand.
- **Worldbreaker** adds two `tide` effects with their own `pace`, `blow`, `over`, `gap`, `rise` and `meets`. They share one `done` set, so a foe is hit once.
- **Undying Black Fire** has `spread` and `strain` in the library. HP is taken from the actor directly in half-second steps and never to zero. `i18n` text names the cost.
- **Stone Shaping** keeps `shapes` on a live effect without an end. `stones`, `topple`, `hewn`, `bar` and `unmake` in `cheat-magic.js` serve both it and Earth Rampart. `breakables.js` calls `topple` from `blast` and `sweep` and `hewn` from `blading`. So ordinary weapons break raised stone as well. `mend` in the sandbox and a rewind call `unmake`.

Checked in Chrome on Windows with an RTX 4060 Laptop GPU, in the sandbox: nine shots held and dropped with no HP lost (240 FPS), five jumps between four marks (240 FPS), Worldbreaker with both waves at a median of about 99 FPS with a worst frame of 71 ms, five burning foes at 229 FPS, and thorns, fist and cannon standing at 240 FPS until fire broke the fist. On story map 47 each cost its listed price, and no switch, variable, item, gold or experience changed. The water has no row in the damage table. Not checked: a headset, a story boss with phases, a full quest run.

### The Skills menu stopped listening after a search (0.2.67)

Leaving the search field blocked the menu's input while `G.frame` equalled the frame of the last key. `G.frame` only advances while the world runs, and an open menu pauses it, so clicks, arrows, Enter and Esc stayed dead until R closed the menu. `SkillBrowser.blocked` now leaves out one look at the input instead. Do not use `G.frame` to time anything in a menu. A click beside the field counts at once. A key that arrives also restores `input.pageFocused`, because R was ignored after a window blur without a focus event.

Checked in Chrome in the sandbox with synthetic keys and clicks: before, Esc failed in 5 of 5 searches. After, it worked in 5 of 5, and about 100 random menu visits left no dead menu.

### Active spells on the HUD (0.2.66)

[`ui/spell-effects.js`](../apps/client/src/ui/spell-effects.js) reads the state that `CheatMagic` already keeps and changes nothing. Add a line to `LINES` for a new spell that stays. Its order there is its order on screen. `SpellEffects` remembers the last lines to say what ended and forgets them when `G.state` is replaced.

The desktop has its own panel, painted only when a line changes, so at most once a second. It is resized to its lines. In two early test runs in Chrome a repainted line did not reach the graphics card while the texture kept its size. It could not be reproduced in later runs, with or without the change, so the cause is unproven. `Panel.resize` makes a new texture and avoids writing over the old one.

Checked in Chrome on Windows with an RTX 4060 Laptop GPU, in the sandbox with seven lines: 113 and 123 FPS with the list, 119 without it. One reading takes 0.007 ms. The wrist panel was checked as a picture only, not in a headset.

## Tearing, cleared ground and marks of magic (unreleased)

The user wants everything to break and the ground to tear by the kind of magic. Small Magic's
source was asked for and not used: see the licence note at the end of these sections.

world/clearings.js: a cell where a thing is gone altogether becomes walkable only if every side one
could come from is already joined to the others by a walk there AND back (allRound). Down a ledge is
no way up it, so ask both ways here and in planBreach. What fails stays shut although nothing is
seen there; do not relax it, or the story opens.

world/chunks.js: things break into parts of their own body (fracture; a body made of boards goes
board by board) and the ground comes up in plates with its own drawing on top. world/scars.js: what
fire, ice, thunder, water, wind, earth, dark, holy and poison leave on the ground and in the crater,
looks only, at most 22. The kind comes from skilljudge's shotStyle, never a name. Black hole and
tornado lift turf, trees and objects and let them go in pieces (Breakables.pull, burst).

Low blocks of the ground's own tiles (tables, counters, low stones: blockCell in mapmesh.js) are
props of one tile each. A floor is always drawn beneath and the sides between two are drawn too.
mesh.setBlock takes one out of isSolid, solidTopAt and floorAt; ledges (maphints lips) and pieces of
walls are no such blocks.

The wood drawn on sheet do2 is planted with trees (WOODS in tree-list.js, 'more' for its other cells).
Its dark middle was 46 blockers on map 47 that nobody could see or break.

Shaders: three frees a program with its last material, so Breach.warmUp keeps samples, and they must
go through worldTone.patch or they are not the same program and each new crater compiles again.

Checks: 1,687 JavaScript regressions (15 new), ESLint, Vite build, Ruff, 18 Python and 13 packaging
cases. On the installed game (read-only) everything allowed to break was broken on all 17 of its maps by
script: no place became reachable that was not before, and no script errors. What stayed whole holds
an event that is seen. A black hole was cast in the sandbox and on map 47. Headsets, other GPUs, the
maps the installed archive lacks and a full story run were not tested.

## Skills without a target, blows of their own, natural shores (unreleased)

The user wanted every skill to go off with nobody there, and the skills that are no magic to have
animations and to mark the place too. This supersedes the older rule that a direct menu cast with no
target is refused and costs nothing (0.2.37 to 0.2.45 below).

combat.js: performOpen is a menu skill with nobody before one. It is paid for like any other, starts its
cooldown and goes where one looks (letGo, shared with the readied skill; strikeOpen for a blow). It earns
no Bonus Action; a queued extra (preferBonus) is still refused, so that it is not wasted. Costs, seals,
recovery and Confusion refuse as before. An art on the weapon goes off on a swing or shot that meets
nobody only if no foe is within ALONE m (openArt); in a fight a miss keeps it. A paid supporting skill is
always seen. Reviving with nobody dead is still refused, but shown in the sandbox, where it is free.

world/arms-looks.js draws slash, combo, cleave, claw, bite, rush, bash, shot and shatter (what a thrown
item does where it breaks). Which skill has which: GREAT_FORMS by number, else BY_WEAPON by the weapon in
the hand. Break and Hard Break keep their own handling and have none. ARM in great-spells.js says what
each does to the ground and to things; a blow without cost does nothing to the ground. Looks only: the
blows are the game's, as everywhere here. A 'gash' is a scar whose seed holds its way and number of
lines, and the meadow is mown along it (scarLine); at most GASHES of them.

world/borders.js mixes neighbouring kinds of loose ground in patches; built floors keep a sharp edge.
Craters show the soil of their own ground (stuffOf, underOf): on sand and snow grains fly and trickle,
no plates. At a shore the lake runs into the hole. world/splash.js is the crown, jet and drops of what
strikes water; POND in debris.js tells falling pieces where water is. Lightning burns thin branching
lines (bolt-marks.js), ground fire is smooth tongues.

Checks: 1,707 JavaScript regressions, ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop
browser on the installed game (read-only), of its 61 usable skills numbered above 78 the 47 a character can
be taught were used from the menu with nobody there and all went off; the other 14 belong to monsters. An
armed art was let go by a mouse swing, items thrown, a monster struck (Triple Shot three times, as before),
and cuts looked at on grass, sand, cobble, snow and the shore, and on map 47, without script errors.
Headsets, guns in the hand, co-op between two players and a full story run were not tried.

## Blades that strike, and no old animations (unreleased)

The user found the skills unclear: a slash flew as an orb and broke the ground like a shot, with the
game's flat drawing on top. This supersedes "the original animations still play".

great-forms.js BLADED names the forms that strike with steel, body or shot. None of them flies: strikeNow
takes the skill's own targets (pickTargets) and gives each its own number of blows, timed with the strokes
that are seen. On a melee weapon the readied skill arms the weapon and goes with the next swing; it also
strikes a foe a step beyond the weapon but within the skill's reach. Magic still flies.

oldAnim (the player's) and foeAnim (monsters, bosses, companions) play the old drawing with opts.bare, its
sounds alone, wherever the skill has a look (great.shows); seenAs shows theirs, looks only. The old drawing stays
with the setting off, in co-op, for things thrown or used, for the few skills without a form (plain attack,
guard...), and for a boss's leap, spin and coming back to life. nick is the look of a plain hit, broken that of a Break.

tears() says how the ground opens: trenches along the blade's own way, when the blade is there.
craters.js planTrench makes them: a crater with a way, a half length and a bow, V-shaped, ending before
anything that is no open floor. Like every crater it changes no passage. The scar 'gash' is only used where
no trench can be dug. A plain attack digs only where the held blade itself reaches the ground (The ground is cut too, below). openOver lets a long cut pass over water, which it parts.
Do not name a method of GreatSpells twice: the later one wins without a word.

Checks: 1,724 JavaScript regressions, ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop
browser on the installed game (read-only) all 88 of its skills numbered above 7 that aim at a foe were let go
in the sandbox with nobody there, without script errors; only magic, a blast (78) and two without a form (13, 16) sent a shot.
13 blade skills on two monsters gave exactly the skill's own number of blows. Seen on grass,
cobble, snow and water; an armed cleaver was let go by a real swing. The looks of the 41 skills monsters use were shown one by
one, not in boss fights. Headsets, guns in the hand, companions in a fight and a full story run were not tried.

## Cuts along the blade, debris that lies, and speed (unreleased)

The user saw upright strokes cut buildings level, found nearly every stroke upright, wanted trees and objects to break
where they are cut, saw roof tiles hanging in the air, and asked for speed. This supersedes the fixed slant of each form.

great-forms.js planes() is the one description of where a blade passes; what is seen, the ground, buildings, walls, trees
and things all use it. rollOf(name, id) gives a skill its own way (TURNS by hand, else WAYS by number, never its name).
A blow goes as high as one looks: aimed() uses the way of readyAim, since its point is always dropped to the floor.
A level stroke leaves the ground whole, but only of forms in WAYS: charge, thrust and spin have no slant and still tear it.
Held weapons do the same on a smaller scale (combat.js deskPlane, strokePlane, carve).

- Buildings (Stones.cleave): an upright cut leaves a slit with both sides standing. Only a great one brings the weaker half down.
- Map walls (bites.js): long thin hollows turned as the blade was, by the same rules as round ones; no passage changes.
- Trees and things: world/halve.js parts a body along a plane and closes the wound. A model must have an underside
  (Solid.under), or its halves show a hole when they lie. meets() says where a blade passes through something upright.
- Chips take their colours from blocksOf, which ignores the black outlines; those of a trunk are wood.

debris.js: pieces touch as flat boxes, not as balls, and one whose support is taken away falls again (lookAfter, carried).

Speed: over CROWD moving pieces meet every other step; StonesView.show has 3 ms a frame and leaves the rest in `stale`;
far grass is thinned out unseen (meadow.js thin, drawn: must agree with the shader); GreatSpells.prepare compiles the
spells' shaders while nothing happens, never in a fight; shader error checks are on in development only.

Checks: 1,737 JavaScript regressions (13 more), ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop
browser on the installed game (read-only), without script errors: cuts of every kind on the sandbox's walls, tower, huts, trees,
barrels, crates, a pot, a rock and stumps; plain swings on the tower; grooves on a wall of map 101. Three buildings broken to
about 1,800 pieces each left none hanging. Speed at 1024x768 on one integrated GPU: with the old and the new grass in turn,
a picture costs 5-9% less. The longest frame of a great cut through the tower fell from 33-41 ms to 14-20, but the first one
after starting still takes 26-67 while the browser compiles that code. Map 47 took 2.1 ms of script and 3.7 of GPU a frame.
Compare only within one session: a pair measured in two sessions had promised 42%. Headsets, cuts by a real controller,
other GPUs, co-op and a full story run were not tried.

## Magic on what stands (unreleased)

The user asked to go on improving. Until now a great spell broke the ground in its own way but did the same to every
building and tree, and left nothing on them. Looks and breakage only: blows, costs and passage are as before.

world/stains.js: marks on walls, buildings, broken stone and trees (soot with embers, frost, lightning's branches, wet, pale,
black veins, slime, earth). At most MOST_STAINS, held in the STAINS uniforms and drawn by the materials themselves; the oldest
fades, frost melts, water dries. Breach.stain lays one, only where a wall, building or tall thing is near; undo and clear take
them away. Broken stone wears them by `stainable`, trees by the vertex. Lightning uses the drawing in bolt-marks.js. stains.js
has no kind for wind or a blade. Lay a mark BEFORE the blow that breaks what wears it, or a felled tree has none.

StoneWorks: pluck (wind strips open stones), split (lightning, from the top down), bore (a beam or shaft goes right through), peak.
A slab's body is in the coordinates it was built in, so that marks go with it as it falls. TOLL in great-spells.js says what
nova, blast, pillar, implode and drain do; `through` lets a shot burst on a tall thing instead of passing through it.
Thunder with no foe there seeks the highest stone. Its seam and what breaks at its foot are a frame apart, for speed.

prepare() also goes through the cutting of stones, the laying of marks and the drawings of lightning while nothing happens
(rehearsal, rehearseScars, readyBolt), a part a call, on things nobody sees. scarGeometry's `calm` skips the feeling for an
end where none is near; `ends` is water, stairs and pits, never a wall. The funnel is thin near the eye.

Checks: 1,749 JavaScript regressions (12 more), ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop
browser on the installed game (read-only), without script errors at the end: the spells of these forms on the sandbox's
tower, a hut and trees, frost, fire, thunder and wind on map 47, frost, fire and thunder on a wall of map 101. All mended with
nothing left. One integrated GPU, 1024x768: longest frame of the first great cut after starting 34 ms before and 27 after, of the
first thunder on the tower 62 and 32 (a repeat takes 16-21); twelve marks on a wall in view cost 0.8 ms of GPU a frame, none cost
nothing measurable. A first use of a spell can still miss a frame. Headsets, other GPUs, co-op and a full story run were not tried.

## Weapon arts with strokes of their own (unreleased)

The user found every weapon art a level slash. All of them drew one white bow bulging upward, and the hand always made its ordinary
cut. Looks and the moment of a blow only: number of blows, costs, damage and passage stay the skill's.

world/art-moves.js ART_MOVES is the table by skill number: strokes (or lines, for a cut that travels), what stands beside them, how
long it is drawn back (`draw`, never over 0.45 s). A skill without an entry gets the strokes of its kind and one of several blades.
great-forms.js strokesOf is the one source: what is seen, planes, tears, the timing of blows (swung) and the hand all read it, so do not
time or slant anything beside it. Skill 101 is a bow's and shows as 'shot', with a shot's reach; 105 and 106 are strokes, no bashes.

world/art-view.js draws: `stroke` (eight blades: BLADE), weapons of light (OUTLINE, DOES), cuts that open late, spouts, drill, rings.
samples() has one of each for GreatSpells.prepare; a new shader must be added there or it compiles in a fight. DeskSwing.play goes
through the strokes over whatever swing is under way, only to be seen; the real swing still decides hits. Never in VR.
Monsters' looks come with a short draw (`quick`), for their blow has fallen already.

Checks: 1,776 JavaScript regressions (27 more), ESLint, Vite build, Ruff, 18 Python and 13 packaging cases. In a desktop browser on the
installed game (read-only), without script errors: every entry of the table, 8 monster skills, 22 arts on one or two monsters (as many
blows as before, each with its stroke), three armed arts let go by a mouse press, cuts on the sandbox's tower and a wall of map 101.
One integrated GPU, 1024x768: 6-8 ms a frame while they show, single frames of 24 at a first use. Headsets, companions, co-op, boss
fights and a full story run were not tried.

## Trees, water, props and swimming (unreleased)

The user asked for more realistic water, trees and objects, for everything to break, and for
swimming. Trees, water and models are looks only (solidArt with scenery) and made at run time.

world/trees.js grows a tree with trunk, boughs and leaf cards from what its drawing tells
(readTree: size, outline, colours) and plants them as instanced patches with a coarser model
far off. world/tree-list.js is the hand-made list of every tree the sheets draw: rules alone
left crowded, very large and half hidden ones flat. findTrees takes them out before stacks are
made, whole, one picture each; WOODS are the patterns that fill a wood, planted 1.9 tiles apart
and 4 deep, with no foot in a cell one can walk. woodFloor carries the ground on under a wood
that has none, in the view's grid alone. A tree that looks wrong belongs in that list. Left out
on purpose: Christmas trees, a planter, arches, mushrooms, painted walls of trunks.

world/water.js lays a sloping bed under the water tiles with clear water and a mirror over it.
world/props.js has real barrels, crates, jars, stumps and rocks; world/shape-list.js says which
drawing is which ('model:...').

world/swim.js, setting swimming, on by default; nothing in co-op, on looping maps or stage sets,
and nobody goes in during a boss fight. The story rule is that of the walls: one climbs out only
where one could have walked to at that moment (Reach looks 500 cells a frame). In the water no
event can be started, a save stores the shore, and a forced route begins there. The sandbox has
no such limits. There is no diving.

Checks: 1,672 JavaScript regressions (18 new), ESLint, Vite build, Ruff, 18 Python and 13
packaging cases pass. Desktop browser runs on an older extracted copy: the list finds trees on 79
of its maps; 12 were looked at. Which way one can walk, and the floor's height, were the same with
solidArt off and on in every cell of maps 20, 26, 33, 37, 161, 294, 343 and 397. Firs were felled and lit
without script errors. Swum across: the sandbox lake, maps 26 and 109. At 1024x768 on one integrated
GPU a frame took 7-8 ms to draw in the sandbox and 11 ms in the thick wood of map 33. Headsets,
other GPUs and a full story run were not tested.

## Sandbox mode (unreleased)

The fourth step of the sandbox plan: a place of its own, opened from the title or Mod
tools. world/sandbox-map.js lays out the field (map 9990, made in memory with its own
tileset flags over the RTP Outside sheets; nothing of the game's maps), world/stones.js
holds the rules of buildings made of loose stones, combat/stoneworks.js draws and joins
them, game/sandbox.js is the session and ui/sandbox-menu.js its menu.

The story must stay untouched. enter() plays a JSON copy of the state with switches, self
switches and pending achievements cleared; leave() puts the very same state object back
where it stood. While G.sandbox.active: saveVr refuses, achievements are denied, transfers
to any other map are refused, co-op is off, and a death or game over only calls fall().
Keep all of these when touching saves, transfers or death. A state's party.members() reads
G.state, so work on a copy through copy.actor(id).

magicOn(key) in core/globals.js is the one test for the world-changing magic: its setting,
or being in the sandbox. Free magic is asked by actor (free(battler)), so the waiting
story's own actors still pay. Skills offered are those a class, item or equipment teaches;
monsters are all with a name and a found picture, by database number. Monsters are called
with a troop object of the mod's own (Battle opts.troop).

A tileset may name its own trees (tileset.trees) so that touching ones never become a
block of wall; only the sandbox's does.

Sandbox only: a spell comes back to the hand, held on the attack button a great one grows
(sizeOf, at most 1.7), wheel / G / V, three leaps and a glide, dream gravity, monster waves,
a village. Its quick slots and best wave live in settings, never in a save. The first slots
hold the greatest skill of each kind. `whole()` mends everything without moving anyone. An
old quick slot of kind 'big' reads as empty.

## How things break (unreleased)

The user said the breaking was not realistic: cubes, straight edges, and a round bowl left
hanging where a wall had been. The rules of world/stones.js still decide what stands; only what
is seen and what falls changed.

world/masonry.js draws a building as one even surface, never as cubes. Stones share their corners;
inside a wall those are pushed about, so a break is jagged and both sides of it fit. A corner moves
only along what it does not bound, or whole walls would be uneven. Faces are WHOLE, CRACKED (near
a gap: s.hurt) or TORN. It is made by part (Stones.chunks, stale): only what changed is made anew.

world/slabs.js: what nothing holds up falls as one rigid piece, tips, and breaks where it strikes,
harder blows wider. It pushes against the nearest open side of a stone (Stones.way): with "up"
alone it climbed walls. Lying on the rest of a wall it crushes that (StoneWorks.give); on the
ground only small lumps stay. It hurts nobody and stops nobody. (How they move and where they are cut: see Physics, above.)

world/debris.js: rough hulls, boards and tiles that tumble, knock together, heap up and are kicked
by who walks through (Breach.kick). wallAt has a third argument, the height: loose stones have
gaps, so ask topUnder and not the whole tile. Sleeping pieces cost nothing.

A sandbox building is no wall of the map's, though G.solidTopAt says so: Breach.hit must not hollow
it (that was the hanging bowl). Hollows have a lobed outline; lobe() in bites.js and BITE_CUT
must stay the same.

Checks: 1,654 JavaScript regressions (8 new), ESLint, Vite build, Ruff, 18 Python and 13 packaging
cases. Desktop browser runs on the installed game (read-only): towers, wall and hut broken, a
tower cut through, a black hole and lightning cast, all mended, and a wall of map 101 hollowed.
The sandbox's own work took about 1 ms a frame while a tower fell, with single frames near 20 ms.
Headsets, other GPUs and a full story run were not tested.

## Checks for the sections above

1,589 JavaScript regressions, ESLint, Vite build, Ruff, 18 Python cases and 13 packaging
cases pass. Desktop browser runs used a temporary copy of the installed game's own art with
all 410 maps: a wall broken and walked through, a crater dug and stood in, spells cast and
burst, day and night skies, and each big spell cast in the open; the hole and tornado also
on a group of monsters. No shader or script errors. The installed Steam archive holds only
17 maps, so the maps came from an older extracted copy. Headsets and a full story run were
not tested; frame rate was not measured on other machines. Joining maps into one continuous
world is not implemented: areas are still separate and change with a fade.

With the sandbox added: 1,609 JavaScript regressions (20 new), ESLint, Vite build, Ruff, 18
Python and 13 packaging cases pass. A desktop browser run on a temporary copy of the
installed game entered from the title and from a story map, used the menu by keyboard,
called monsters, brought a tower down with meteors, rewound a broken wall, changed time and
weather, fell, reset and returned to the story with its state unchanged. The installed
archive names 138 skills and yields 13 callable monsters; fuller data yields more.

With the great spells in place of the invented ones: 1,617 JavaScript regressions, ESLint,
Vite build, Ruff, 18 Python and 13 packaging cases pass. A desktop browser run on the
installed game, read-only, showed each form once, cast ten of the game's spells at a group
of monsters from the quick slot and four from the Skills menu, grew one with the mouse held,
used the wheel and keys, and cast ten on story map 101 at their own MP cost with the switches
unchanged; no shader or script errors. Drawing a frame at 1024x768 took 6 ms without a spell
and 6-8 ms with one on one integrated GPU. Not tested: headsets, a full story run, other GPUs.

With falling trees, wall hollows and wide craters, and the three world settings on by
default: 1,623 JavaScript regressions, ESLint, Vite build, Ruff, 18 Python and 13 packaging
cases pass. Desktop browser runs cast the game's own spells in a forest and a town (an older
extracted copy) and in story map 101 and the sandbox (installed game, read-only): trees
fell, burned and spread fire, walls were hollowed, craters dug beside walls and trees, and
the sandbox's mending left nothing behind; no script errors. Drawing a frame took 3.5 ms
before and 4.7 ms after on map 101, and 6.6 ms in a burning wood. Headsets, a full story
run and other GPUs were not tested.

With solid artwork: 1,638 JavaScript regressions (15 new), ESLint, Vite build, Ruff, 18 Python
and 13 packaging cases pass. Over the 410 maps of an older extracted copy, 642 of the 667
character drawings in use got a body; the others are floor marks, blood, shadows, smoke or
blank in that copy, and five with an empty middle frame were added afterwards. 86 of its 87
battle pictures did too. Desktop browser runs looked at objects from three sides in the forest
161, town 5, map 12, the sandbox and map 101 of the installed game (read-only), called
monsters, felled a tree and switched the setting off and on in the menu, without script errors.
Building map 161 takes about a second longer. Theatre pieces, headsets and a full story run
were not checked.

With the figures and the lists by hand: 1,646 JavaScript regressions (8 new), ESLint, Vite build,
Ruff, 18 Python and 13 packaging cases pass. On an older extracted copy all 219 people and
creatures, and then 38 more taken for things before, were looked at from the front, 45 and 90
degrees, the 35 drawn from the front alone from behind too, and the boxes with a front from two
corners. In the game map 5 was seen with swapped in characters, two companions, the setting
switched off and on, and a fight begun, without script errors. Headsets, frame rate and a full
story run were not checked.

Small Magic (patch.gg) was a reference for ideas only: its licence keeps code and art on
Patch, and only its public spell pages were read, never its source. Copy nothing from it.

## Upstream integration (0.2.56)

Integrates the five upstream commits after 14de54f through
9c6541013a1f85131734500704eac93a29f31032 (2026.12.12-4) as a real merge. Keep the
fork's R Skills/profile/Bonus Action chains, portraits, translucent HUD/navigation,
native input, event ownership, terrain fixes and save exporter.

Ported: macros (game/macros.js, combat/macros.js, ui/macro-menu.js, listed under Mod
tools), player rules and the rule editor (mapedit.html, editor/, game/userrules.js),
blade trails and wall sparks, per-element shot looks, mirrored reflected shots, screen
noise, stage-set rooms, weapon pace, id/place-based kill choices, Break changes, and
co-op name ownership. world/worldfx.js carries only the stage-set ring: the fork's own
fog, weather and world tone stay the only implementation. The launcher exposes the
engine's map-rules switch and editor button in Advanced options. The editor's text
is Korean upstream and is not translated here.

Files that merge without a conflict can still lose fork behavior. This merge silently
dropped the weapon-level argument in weaponlag.js, the knockback setting and
restrained check in player.js, and the held-page checks in character.js. They are
restored; upstream-ported-features.test.mjs covers the player settings. Review
automerged files against the fork, not only the conflicts.

Stage sets advance only while a play is active (theater.update drives terrain.update).

Validation: 1,518 JavaScript regressions, ESLint, Vite build, Ruff, 18 Python
protocol/config cases, 13 packaging cases and all Windows native gates pass. A desktop
browser run on extracted game data with most artwork missing loaded 14 maps, started about 50
fights, saw enemy attacks and shots, opened the macro menu and rule editor, and raised
and struck all five Grand Guignol rooms without script or shader errors. Co-op between
two live players and physical headsets were not tested.

## Upstream integration (0.2.55)

Integrates the five upstream commits after 938b527 through
14de54f9bd3d07552b1bbdfe63384d8256d6ce3b (2026.10.26-9), recording upstream
ancestry while porting changes into the existing source layout. Keep the fork's
R Skills/profile/Bonus Action chains, portraits, translucent HUD/navigation,
native input and event ownership rules. The upstream HUD redraw is an adapted
equivalent: both modes already use the original skin, and desktop anchoring and
wrist sizing remain owned by the fork. The existing consumed-choice-result
implementation supersedes upstream's loop fix; keep all nested-choice tests.

The original-save exporter is a graph-preserving Marshal reader/writer. It uses
an existing original save as a template, preserves opaque original fields,
exports progress and inventory, resets transient map/picture/interpreter state,
and verifies the result with the production importer before sending bytes.
Current remaining status turns/steps supersede stale template counters. The UI
uses validated save transport and translated location labels. The native API
writes only Save01-16.rvdata2 under saves/to_original and retains one .bak.
Never export directly into the original game folder or rewrite player saves for
validation. Synthetic fixtures exercise shared graphs, Unicode, large counts,
template fallback, state timers, failure paths and original-folder isolation.

Detached main/symbol events past their battle may call death processing in their
own interpreter tree and continue after transfer; parallel/troop runs still
redirect it. Text typing and inline waits use elapsed time, at 60 characters per
second and 60 original frames per second, including remote dialogue. Fast-text
escapes switch their budget within the current frame. Keep dialogue ownership
and fresh-confirm guards through these timing changes.

Ported terrain changes join stationary tile events to contiguous map artwork,
rebuild on active-page changes, render side-view foundations below walkable
tops, restore gallery candles, and distinguish downward falls from chutes and
horizontal/upward carries. Art connectivity uses source alpha before the fork's
foliage matte removal. Existing lift inference and terrain fixes remain intact.
Area animations use one full-size footprint at the native feet/body/head anchor;
the existing self-effect size reduction remains.

apps/engine is pinned to the new exact upstream C# sources and hashes. The
themed launcher owns its save-location footer rather than depending on the
removed upstream subLabel field. Its repository-derived updater remains the
only update controller. Keep source provenance checks and native loopback tests.
Player guides include the new export workflow, RTP setup and co-op instructions;
development details stay here. No physical-headset test is implied by CI.

Local validation: 1,504 JavaScript regressions, ESLint, Vite build, Ruff, 16 Python
protocol/config cases, 13 packaging cases and all Windows native gates pass.
Native API checks include isolated export writes/backups and invalid-slot/body
rejection. Private read-only checks convert the user's autosave and Slot 1,
including 51 actors, through the real importer; the original template also
round-trips byte-identically. No save, achievement or original game file is
changed by this validation. Temporary native records stay outside Git/packages.

## Hidden NPC encounter ownership (0.2.54)

The NPC weapon-hit path bypassed Game_Event.start's existing encounter guard.
After a dialogue battle detached its interpreter, the main interpreter was idle
and the source NPC was hidden by eventInBattle, yet swingAtNpcs still hit its
logical cylinder. Two hits called startNpcKill, automatically choosing Kill and
starting a second encounter from the same event. Jabberwock's distinct capture
and kill victories then set both flags; the native cell's death page took priority.

Use the existing hidesEvent predicate in both weapon-hit eligibility and the
direct kill entry point. It includes live battles, detached result events,
symbol ownership and arena/co-op visibility. Do not bypass the protection through
direct entry calls or block unrelated visible NPCs globally. Existing normal
interaction guards already check eventInBattle. Preserve intentional later kills;
never globally clear captured characters' death flags as an automatic migration.

Nine neutral production-path regressions cover hidden battle bodies, direct
entry, win/loss result ownership, an encounter starting between hits, unrelated
visible NPCs, ordinary post-encounter actions, arena visibility and a busy main
interpreter. Keep private native event records, user-specific repair tools and
save backups outside Git and release artifacts. Six of the nine checks fail
against the preceding runtime. Local gates pass 1,459 JavaScript tests, ESLint,
Ruff, 14 Python protocol cases, 13 packaging cases and the Windows launcher build
and checks. No original scene playback or physical-headset test is claimed.

## Product requirements

This is a client application for players. Keep the installer, launcher, help,
README and release notes focused on installing, launching, controls, saves and
troubleshooting. Do not put repository structure, libraries, build commands or
CI/CD explanations into player screens or guides. Keep developer documentation
in this AGENTS.md; include it in the installed application for developer access,
without displaying it during setup or linking it from the player menu.
Retain the original-author credits and license files. Player-facing branding
uses BLACK SOULS II VR; contribution provenance belongs in developer notes and
the pull request, rather than repeated community-edition banners.

## Project background

Modified community fork by dimasma0305, integrating Lobewarms release 2026.12.12-4
at 9c6541013a1f85131734500704eac93a29f31032. The published upstream launcher
source is pinned under apps/engine and compiled as BlacksoulsVR.Engine.exe.
Our source-built BlacksoulsVR.exe detects games first, hosts the engine's launcher
form and supplies the fork updater described below. The upstream checker is
disabled before the original form is constructed. Do not claim headset playtesting from CI results.

## Structure

`apps/launcher/` is the Windows discovery bootstrap; build it with
`./tooling/release/build_launcher.ps1` before packaging locally. It uses the Windows
.NET Framework compiler and system libraries, with no runtime package downloads.


```text
apps/client/                    npm workspace: Vite browser app
  src/
    core/ data/ game/ world/     runtime, loading, interpreter, map systems
    entities/ combat/ ui/       characters, battles, presentation
    network/ vr/               co-op, headset and controller support
  mapedit.html                 rule editor page (second Vite entry)
  public/                      runtime configuration
  tests/                       JavaScript regression tests
apps/engine/                   pinned upstream C# engine source and provenance
packages/coop-server/           installable Python package
  src/blacksouls_vr_coop/       runtime and CLI
  tests/                       co-op protocol tests
packaging/                     distribution mappings and portable adapters
vendor/launcher/               historical executable fixture and provenance
tooling/release/               release builder and verifier
tests/packaging/               package and portable-entry integration tests
docs/                          original multilingual guides
.github/workflows/             CI and release automation
```

Architecture and runtime compatibility details are below.

## Libraries and build tooling

- **Three.js 0.170.0** is installed through npm, matching the upstream renderer revision.
- **@dimforge/rapier3d-compat 0.21.0** (Apache-2.0) moves large loose pieces; its WebAssembly is inside its script.
- **@webxr-input-profiles/assets 1.0.20** supplies the hand models; their bytes match upstream.
- **Vite 8.3.4** resolves imports and bundles the client and dependencies for offline use.
- **ESLint** and **Ruff** lint first-party JavaScript and Python.
- The Python server uses a standard **src-layout package and Hatchling** wheel build.
  Its runtime uses standard-library `asyncio`; no pip dependencies are required to
  run the server from the portable ZIP.

The npm workspace lockfile records exact versions and integrity hashes. Dependency
licenses are emitted into the browser build. Generated files and npm packages are
not committed to source control.

## Develop

Use **Node.js 24** and **Python 3.13** from the repository root:

```sh
npm ci --ignore-scripts
python -m pip install -r requirements-dev.txt
python -m pip install -e ./packages/coop-server
npm run lint
npm test
npm run build
python -m ruff check .
python -m unittest discover -s packages/coop-server/tests -v
python -m unittest discover -s tests/packaging -v
npm run package
```

`npm run build` produces `apps/client/dist/`. `npm run package` also creates the portable
ZIP and checksum in root `dist/`. To build the installable server wheel:

```sh
python -m pip wheel --no-deps --wheel-dir dist ./packages/coop-server
python -m blacksouls_vr_coop --help
```

`npm run dev` starts Vite on localhost. The frontend still needs the original launcher's
backend for `/api`, `/game` and `/rtp`. Start the launcher with your game folder and set
`BLACKSOULS_VR_BACKEND` to that local backend URL before starting Vite. Vite forwards
those paths to it. The co-op relay is separate from the game-data backend.

Tests use synthetic game data, in-memory protocol streams and an isolated portable
Python launch. No game files or headset are needed for CI. Successful CI does not
replace a PCVR playtest; headset rendering and full story-event compatibility remain
manual checks.

## Build the Windows installer

Install Inno Setup 6 on Windows, then after `npm run package`:

```powershell
./tooling/release/build_installer.ps1 -Archive dist/BLACKSOULS_VR_0.2.2.zip -Version 0.2.2
```

The installer bundles the verified portable distribution and creates Start menu
shortcuts. Its default writable location is `%LOCALAPPDATA%\Programs\BLACKSOULS-VR`.
Player-created saves are retained during upgrades and uninstall. The setup EXE is
currently unsigned. Python is only needed by players who host the optional co-op relay.

## CI/CD

Pushes to `main` and pull requests run lint, tests, the Vite production build, portable
package tests and Python wheel creation on **Windows and Linux**. Each run provides
ZIP, checksum and wheel artifacts, retained for 14 days. Windows additionally builds
an Inno Setup EXE and verifies installation against the file manifest, upgrade,
uninstall and retention of player-created saves.

A `v*` tag runs the same checks. After success, publishing downloads the tested
Linux artifact, checks its version and checksum, and promotes it to a GitHub Release.
It also promotes the tested Windows setup EXE and its checksum. It does not rebuild
the client. Existing releases are never overwritten.

For the next release, update the root and client `package.json`, the server's
`pyproject.toml` and `__init__.py`, then run `npm install --package-lock-only` and commit.
After green CI, push the matching tag, for example:

```sh
git tag v0.2.3
git push origin v0.2.3
```

No personal token secret is needed. Check jobs have read-only repository permissions;
only publishing has `contents: write`. Actions are SHA-pinned; Dependabot checks
npm workspaces, Python build tooling and Actions weekly.


## Architecture details

This is a modified fork of Lobewarms' BLACK SOULS II VR mod.

## Client

`apps/client` is an npm workspace. Vite resolves browser modules, bundles the
application and Three.js, and emits runtime model files and dependency licenses.
No CDN or runtime npm installation is needed by players.

Source groups under `apps/client/src/`:

- `core/`: boot, shared runtime context, input
- `data/`: asset/database loading, Ruby Marshal reader, extracted game scripts
- `game/`: state, Ruby-expression adapter, event interpreter and interaction
- `world/`: maps, collision, geometry, tiles, sky and markers
- `entities/`: player and character behavior, sprites, allies and poses
- `combat/`: battle logic, boss moves, weapons and effects
- `ui/`: HUD, inventory slots, localization, pictures, sound and presentation
- `network/`: co-op state, transport and validation
- `vr/`: headset/controller integration, hand models and spectator view

The migration updates relative imports while preserving gameplay behavior. Existing
systems still share the upstream `G` context; directory separation is not a claim
that all engine systems have been decoupled.

`public/` holds files whose runtime URLs are part of the launcher's contract.
`mapedit.html` is a second Vite entry and keeps that URL: the engine's rule editor
button opens it. Player rules live in `saves/user_rules.json` through
`/api/userrules`; the former `src/maphints.user.json` is no longer read or shipped.

## Server

`packages/coop-server` is a standard Python `src/`-layout package with a pinned
Hatchling build backend, wheel metadata, console command and package-local tests.
Its runtime uses standard-library asyncio, retaining the existing co-op protocol
and requiring no third-party runtime installation in portable releases.

The installed CLI is `blacksouls-vr-coop`; the module entry point is
`python -m blacksouls_vr_coop`. Config defaults to the current working directory,
or the `BLACKSOULS_VR_COOP_CONFIG` path when set. The portable adapter sets that
path next to `coop_server.py`, preserving the old release behavior.

## Packaging

`apps/engine/` contains the pinned upstream launcher sources. The Windows build
validates their LF-normalized hashes, compiles the engine and emits binary/source
provenance. Packaging verifies those bindings. `vendor/launcher/` remains only
for verifying historical releases; new packages never fall back to its binary.

`packaging/distribution.json` maps repository inputs to the launcher's runtime tree.
Only declared files, Vite's build output and the server package sources enter the
portable ZIP. Tooling validates paths, source boundaries, engine provenance and
licenses. Generated outputs stay ignored under `dist/` and `apps/client/dist/`.

```text
BLACKSOULS_VR/                  generated release layout
  BlacksoulsVR.exe
  coop_server.py                compatibility adapter
  coop_server.cmd
  server/blacksouls_vr_coop/    portable Python package
  app/
    index.html
    assets/                    bundled client and Three.js
    models/hands/              npm WebXR assets
    licenses/                  third-party licenses
    devserver.json
    version.txt
    mapedit.html               rule editor
```

CI builds and tests on Windows and Linux. Tag releases promote the already-tested
Linux artifact to GitHub Releases, together with its checksum and installable Python
wheel. The publish job does not rebuild the browser application.

## Windows setup

`packaging/windows/setup.iss` uses Inno Setup 6 to install the verified portable
payload per user. `tooling/release/build_installer.ps1` verifies the input ZIP,
compiles the installer and writes its SHA-256. Windows CI silently installs it,
compares every installed file with the distribution manifest, checks upgrade and
uninstall, and confirms player-created saves survive both. The release job promotes
that tested EXE unchanged alongside the portable ZIP. It contains all mod files,
not the original game or a bundled browser. The engine is built from pinned source.

## Unused metadata cleanup

The root version.json was stale upstream release metadata, unreferenced by this
fork and excluded from distribution. It has been removed. The manifest already
records the fork version, so FORK_VERSION.txt is no longer generated. The old
packaged FORK_README.md duplicated the player guides and is no longer shipped.
Setup removes those two superseded documents on upgrade. START_HERE.txt is the
player entry point; this AGENTS.md carries development notes. Keep upstream.json:
it supplies the launcher's integrity check. Preserve app/version.txt until the
upstream launcher contract is independently checked; devserver.json
is consumed by the client. Original multilingual documentation is retained.

Update versions through parsed fields in package-lock.json; never do a global
substring replacement, which can also alter dependency versions and URLs.

## Automatic game discovery

The native bootstrap checks the saved launcher.json gameDir first without editing
other settings, then scans common user/game directories and Steam libraryfolders.vdf.
A candidate must have Game.exe plus extracted System.rvdata2 or a version-3 RGSS
archive header, and its folder name or Game.ini title must identify BLACK SOULS II.
A folder explicitly selected by the user only needs valid game-data markers.
The scanner skips reparse points and inaccessible directories, bounds recursion,
directory count and elapsed time, and supports cancellation. A single copy is
prefilled automatically; multiple copies require selection; Browse is the fallback.
There is no universal BLACK SOULS II install directory; do not promise whole-disk detection.

The original launcher receives --game through its Options parser and
retains game validation, localization, VR options, server, saves and browser launch.
The source launcher hosts that form in the same process. Config remains at the original
launcher location; the original launcher persists the selection when Launch is used.
All original CLI diagnostics pass through. The engine is compiled from pinned
upstream sources under a different filename beside the bootstrap.

CI builds and tests the Windows bootstrap once, then downloads the identical
artifact into both packaging jobs. It does not commit generated executables.
The package verifier validates the engine's source/build provenance and manifest
checksums for both executables. Original pre-bootstrap releases remain verifiable.
Tests cover real Windows process argument round trips, Unicode, wrong game titles,
extracted/packed candidates, multiple copies, nested roots, Steam libraries, limits,
cancellation and preserving settings. No original game is used or executed by tests.

## Runtime bug fixes (0.2.3)

- Input: blur previously cleared keyboard state only. Mouse buttons, prior button
  edges, accumulated look movement and wheel could remain latched without mouseup.
  Blur now clears desktop input; pointer unlock releases the mouse while retaining
  Escape so the same press can still cancel a menu. Tests reproduce both sequences.
- Assets: failed image/canvas promises were cached forever. Successful and pending
  requests are still shared, but null/rejected results evict their exact cache entry
  so later requests can retry. Tests fail once then succeed, including canvas loads.
- Marshal: plain strings were UTF-8 decoded before their following encoding ivars.
  Shift-JIS bytes C2 A9 were therefore irreversibly turned into copyright-sign text.
  Wrapped strings now retain bytes until encoding is known; object links get the
  final decoded value. Tests preserve UTF-8 and binary behavior too.
- Saves: HTTP/listing failures could become an empty list, bypassing overwrite
  confirmation. Manual saving now requires a successfully parsed slot inventory.
  Save transport validates response status, slot entries and core saved-state shape;
  legacy missing metadata becomes an empty metadata object without losing the slot.
  Failed loads toast and return null; callers retain menus and never enter that
  state. Manual writes toast on network failure as well as HTTP failure. New player
  messages are translated in all four supported UI languages.

The runtime tests use synthetic data and simulated browser events/network replies.
The save compatibility test round-trips the actual GameState serializer/parser.
Input, image-cache and text-encoding tests were run against the unmodified code and
failed before their fixes. No original game or headset playtest was available.

## Corpse rendering and initial choice highlight (0.2.4)

User reports: corpses drawn upright and dialogue choices not highlighting the
first answer. CharacterSprite.isCorpseGraphic already recognized Japanese corpse,
DamageN and stationary-skeleton sheets, but layMode used blocking priority to
stand them up. Recognized event corpse graphics now choose lie before wall,
priority and acting overrides, leaving collision properties untouched. Added
bounded English corpse/cadaver/dead-body graphic names without matching Undead
characters. Walking skeletons, living actors and doors keep their existing modes.

The user's first-choice preference overrides the old intentional misselection
prevention script port. Local and remote dialogue choice panels open at index 0.
The frame opening choices still returns before processing confirmation, so opening
and choosing remain distinct actions. Disabled choices retain their enabled flag.
Explicit unselected lists (index -1) are still supported by ListPanel when needed.

Tests construct real Three.js meshes and UI panels using synthetic canvases. They
assert horizontal geometry/upward normals, stable frame selection across viewer
positions, revival back to an upright graphic, unchanged collision properties,
first-row focus, no opening-frame answer and disabled-answer behavior. These tests
failed against the prior runtime and pass after the fixes. No original game images
or headset rendering are involved, so manual in-game visual verification remains.

## Desktop swing and archived pistol icons (0.2.5)

Desktop melee formerly rotated the hand in place and dipped the blade below the
screen. desktop-weapon.js now provides camera-space wind-up, sweep, follow-through
and recovery, with exact matching endpoints. The duration and active hit window
remain unchanged. Equipment/mode changes cancel the prior desktop animation.
Ranged weapons keep an aiming pose. visualLength separates scaled desktop barrel
positions from the unchanged gameplay weapon length.

The user's Hunter-class pistol issue was verified in their installed game: loose
Graphics/System/IconSet.png is 384x936 (624 icons), while Silver Pistol armor 65
requests icon 706. Game.rgss3a contains the complete 384x1300 sheet. The upstream
engine prioritizes loose files, so iconPixels returned null and a generic model
was used. Do not patch the original game or distribute its art.

GameAssetCache.cs extracts only the archived IconSet entry, with bounded entry
sizes and validated offsets, when its complete rows exceed the loose sheet's.
The cache is written atomically under the installed mod's app/local-assets directory.
Its metadata binds it to the selected game. The browser compares /api/ping.game
before using it; complete low-numbered loose icons retain priority. The inventory
and held models both select the appropriate sheet per icon. Asset revision changes
invalidate equipment built before icons were ready. The original engine binary
remains unchanged. Close/reopen the launcher after updating; direct launches of
the engine bypass first-time cache preparation.

Automated tests use synthetic RGSS3A archives/PNGs, verify source files stay intact,
validate cache invalidation, overflow/truncation handling, matching-game guards,
icon-based held pistol meshes and inventory art, correct desktop muzzle length,
and a blade path crossing the screen with an exact return to rest. A private
read-only verification against the user's actual archive confirmed identical
recovered pixels. Private inspection files stay outside this repository under
workspace .tools or the system temp directory, and never enter release packages.
No game/headset playtest or new 3D model assets are claimed.


## Furniture perspective (0.2.6)

Furniture previously shared the character billboard path, so chairs, cabinets
and bookcases could turn toward the camera. The low-block list also missed
Inside_B single/damaged beds and several tables. Tile events never consulted
that list and could stand a known bed upright because of its priority/flags.

furniture.js provides explicit sheet/index profiles verified against the user's
installed art. VXTileD and RoyalTileset-TileB chair views resolve to matching
front/rear drawings and fixed map directions; Inside_B/VXTileD stools have their
own profiles. Existing voxel geometry folds the art into horizontal seats,
upright backrests and front/rear legs, retaining pixel edges and rear artwork.
Transparent bottom margins are removed from leg spans so feet touch the floor.
No game art is committed or packaged. Repeated map seating uses InstancedMesh
per tile, with explicit instance-buffer disposal for maps and loop copies.

furnitureFloor creates a rendering grid over the original lower floor layers;
it never alters the gameplay grid, event priority or through state. Objects on
impassable bases retain the existing wall/side-view rendering. The known upright
cupboard/bookcase/piano/crate pieces use fixed boxes in map and tile-event paths.
Known flat event furniture uses a low horizontal block. Doors, living actors,
unknown art and special side-wall placement keep their existing rules. Tile-event
arrangement keys now include mode, priority and through state for page changes.

Validation: 33 JavaScript tests include real Three.js furniture geometry, shape
normals, directions, unchanged collision, transparent foot margins, event page
changes, fixed storage, full map build and instance disposal, with synthetic art.
Private read-only inspection covered the installed tileset images and all 410
map records: 234 eligible chair/stool placements across 22 maps, plus one matching
event page. All 28 art profiles generated geometry with feet on y=0. A private
perspective preview checked six representative models from front, rear and side
at player eye height. These are geometry previews and data checks; no full-game
or headset playtest is claimed. Private art and map files remain outside the
repository under workspace .tools and must never enter release artifacts.


## Loose books and desk support (0.2.7)

The user identified books standing upright in the dream room. Installed Map101
is named Library Dream and uses four loose Inside_C book/paper tiles (315, 318,
319, 330). Their blocking flags sent them through the upright standee path.

Explicit Inside_C 56-80 and VXTileD 204-205 loose-book/paper profiles now create
thin horizontal pixel geometry: covers 1.5 px thick, open books 1 px, papers
0.2 px (32 px per tile). These profiles are distinct from bed-height flat blocks,
bookcases and the animated 本/浮遊本 character sheets. Do not use a broad book-name
regex; the installed game also uses floating books as animated event characters.

furnitureFloor examines a grid exposing only the lower layers. A book on a desk
is extracted even when that desk is impassable; the desk's passage/counter flags
and geometry stay intact. Map instances rest at the support's solidTop, otherwise
at floorAt. Tile-event books request lying placement from spotOnSolid so they
land on the supporting tabletop. Rendering never changes the gameplay grid,
reading event priority or through state. Impassable wall bases keep their existing
rendering; the loose-floor/desk rule does not flatten bookshelf/architectural art.

Private read-only map inspection found 35 eligible placements across five maps,
including 11 on tabletops and all four in Library Dream. Those four generated
horizontal original-art geometry with thickness between 0.0094 and 0.0704 metres.
Private eye-height geometry previews checked covers, open books and papers from
front and rear. No original art or map records are committed or distributed.
Book regression checks cover thin horizontal
geometry, floor/table support, retained desks, no duplicate upright books and
unchanged interaction/animated-character rules. Full game/headset playtesting
remains separate from these geometry and data checks.


## Retrieval beacon, remains, destination names and soul items (0.2.7)

The user's translation clarification applies specifically to the teleport-circle
labels, not the launcher. MapInfos editor names stay available for existing uses.
loadMapNames preloads destination display_name values from the installed game,
retaining a small text cache independently of full-map eviction. destinationName
uses that title or the nearest named parent; failures/cycles fall back to localized
Area {id} in ko/en/ja/zh. buildMapView resolves exit labels before constructing
markers. This uses the installed game's translated names, not machine translation
of game dialogue or a shipped map-name database. The dream library's exits include
Dungeon and Room of Reminiscence; unnamed rooms use their parent/fallback.

The original retrieval event is event 1 calling common event 32, using !Flame
slot 5 with below-player priority. CharacterSprite now checks isSoulEvent before
priority-based layMode, preserving the upright animated beacon without changing
its retrieval logic. Corpse top quads are raised by 0.18 m (0.12 m for recognized
skeletal corpse graphics) and gain pixel-shaped side geometry from the selected
sheet frame. The side mesh is rebuilt only when the actual frame changes and is
disposed on graphic/page changes and map removal. Slot 0 of 死体・血・サイン is bodies;
the blood/sign slots keep their decal treatment. Existing living/walking-character
rules remain. Explicit floor-bone tile profiles cover Dungeon_B 240-242/248-250,
Outside_C 24-25 and VXTileE 28 with 3.5 px thickness. Outside_C aliases were verified
pixel-identical to the reviewed bone art. Read-only inspection found 322 eligible
floor-remains placements across 23 installed maps.

Black Soul (item 17 / common event 221) and Tainted Black Soul (79 / 222) are
intentionally consumable=false in the original database: their event handles
quantity, confirmation, item removal, permanent parameter increases and SEN cost.
The Ruby adapter lacked item_container queries and could not compile literal
for i in 2..7 loops, so the entire removal/stat script failed. Added read-only
item-container count access and translation of literal inclusive/exclusive integer
for ranges. Preserve the database flag; forcing consumable=true would spend items
before confirmation or twice. Actual single/batch scripts for both items were
run privately against isolated inventory/actor state; all four removed the right
quantity and applied HP, MP and parameters. No original game state/save was changed.

45 client tests now pass. New checks cover range boundaries, item counts, use via
the real CombatSystem/Interpreter with confirm/cancel, stat/SEN changes, upright
retrieval beacons, corpse-side height/lifecycle, bone orientation, localized exit
names, missing/cyclic-parent fallback and all four fallback languages. These tests
and private artwork/data inspections do not constitute a full game/VR playtest.

## Upstream merge and release updates (0.2.8)

Merged upstream d39c2af (2026.10.18-1), preserving the source layout and community
fixes. Imported the scriptdata parser and travel visibility/availability rules,
plus the verified engine and original guides. Removed the root release ZIP and
stale version.json introduced by that merge. Upstream ancestry is recorded.

Translated script section names previously prevented bonfire tables from loading.
The parser now falls back to script content, accepts both Ruby quote styles and
spacing/defaults, and honors visibility, selection and erase switches. Synthetic
regressions cover parsing and actual menu/transfer wiring.

The original updater hardcodes Lobewarms, a date-version parser and an upstream-only
URL allowlist. Passing --update-url cannot support fork SemVer. EngineHost.cs loads
the verified engine assembly, temporarily sets its screenshot sentinel before
constructing LauncherForm (skips CheckUpdateAsync), clears UpdateUrl, asserts that
UpdateCheck stayed null, then restores Screenshot before the form is shown. It
hides the old button and installs the source-controlled update button and localized
status/progress text. The fork version/title survive language changes. The new
engine resolves app/ from the entry assembly location. Tests instantiate the actual
vendor form in a fresh temporary installation. The binary remains unchanged.

package_release.py generates release.json inside the distribution, using
GITHUB_REPOSITORY from Actions (or the local origin remote) and package.json's
version. No owner, fork version or upstream URL is pinned in updater code. This
file is consumed at runtime, unlike the removed upstream root version.json. The
Windows setup URLs are supplied from the same verified identity. Keep the app's
release.json beside its executable. Tag releases still promote the tested
installer and ZIP after the existing checks pass.

The updater uses GitHub's latest stable release API, numeric SemVer comparison,
matching versioned setup/checksum assets from that repository, bounded installer
size, exact byte count and SHA-256 before offering setup. Partial/failed downloads
are removed, and unavailable updates never block playing. Setup targets the current
installation directory and preserves saves using the existing installer contract.
Players confirm closing the game before opening setup. Downloads are staged in
the user's temporary directory. No API token or runtime package manager is needed.
Diagnostic selftests pass through to the stock engine. --screenshot uses the hosted
form without an online update check, so review images show the real fork UI.

Native update tests cover version comparison, preview/downgrade behavior, fork URL
selection, missing checksums, download/verification failures and real engine hosting.
Packaging tests build under an alternate GITHUB_REPOSITORY to prevent accidentally
pinning future forks to this owner. No automated result claims a headset playtest.

## Save location language (0.2.9)

VR save metadata formerly used mapName(), which reads RPG Maker editor labels
from MapInfos. The user's existing saves had Japanese editor labels even though
the corresponding game maps had English display_name values. Save/load/overwrite,
title Continue and co-op save lists echoed those stored labels indefinitely.

savepresentation.js preloads names for slot map IDs and resolves player-facing
titles through the existing destinationName/translated parent fallback. The
current map's parent chain is also loaded during map-view preparation, so new
save metadata can use that name synchronously without adding any await between
the state snapshot and POST serialization. Existing save metadata is only read,
never migrated or rewritten by listing. Old saves without map IDs retain their
original label. A title lookup failure uses the localized Area ID fallback and
does not imply an empty save slot. New metadata date strings use fmtDate() rather
than the browser default locale; numeric timestamps remain compatible.

Tests cover stale editor labels, unnamed-room parent titles, duplicate slots,
read failures, unchanged saved metadata and the actual co-op menu wiring. Save
menu/notification translations are checked in all four supported languages with
a Chinese browser locale. Original game data and player save files remain private
and are never included in repository fixtures. No headset playtest is claimed.

## Combat status and enemy names (0.2.10)

Enemy bars previously rendered only HP and groggy to a 128x22 canvas, so there
was no enemy name or state renderer. Player HUD states were icon-only, omitted
iconless effects and did not invalidate when icon assets loaded. The new shared
battler-status.js builds named states (priority order) plus parameter buffs and
debuffs from the game database; missing artwork never removes the text label.

The player HUD is larger, readable on its existing desktop/wrist anchors and does
not depth-test against weapons or terrain. It shows four effects per page, cycles
overflow every four seconds and points to the full Status menu list. Enemy bars
are now 512x184 nameplates with names, the same HP/groggy values and four effect
labels per page, cycling every three seconds. Text fits its allotted area. Both
render caches include status identity, page and icon asset revision; otherwise
textures are reused. Rebuilding an enemy clears the cache; removal disposes its
nameplate texture/material. Existing combat values and status lifetimes are not
changed. Labels hide for defeated, hidden or untargetable enemies and beyond 18m;
normal world depth testing keeps them behind walls.

Co-op snapshots carry optional top-level buffs metadata for normal and private
enemies. The original 15-field normal / 17-field hallucination tuples stay intact,
so older clients can ignore the extension and newer clients accept legacy hosts.
Only eight integer levels in -2..2 are accepted. It is display metadata and does
not change authoritative combat stats or guest hit reporting. Empty snapshots
clear the indicators; host state IDs already use the existing transport.

Regression tests use actual Three.js meshes, canvases with synthetic data and real
BattlerBase state/buff methods. They cover missing icons, removal/expiry, all effect
pages, menu overflow, late-asset invalidation, desktop/wrist anchors, name visibility,
distance/hidden/death rules, disposal and co-op send/receive compatibility. A local
browser preview checked the real UI canvases/3D nameplates for desktop and a
simulated controller anchor using synthetic art. This is not a headset playtest.
Temporary preview HTML and game assets must never enter the packaged app.


## Navigation, menu usability and game artwork (0.2.11)

User requirement: reuse the installed game's original assets whenever suitable,
including status icons, tiles, fonts and window skin, before inventing replacement
art. Never commit or distribute those original assets. Keep readable fallbacks
when an asset is absent and simple navigation marks where no game asset exists.

NavigationMap renders a north-up local map and current-area overview from MapGrid,
the current map-view analysis and its already-loaded TileDrawer. The artwork raster
is capped at 2048 pixels per side and built once per grid/analysis/drawer identity;
the live position and head facing refresh at 10 Hz without rebuilding terrain.
Non-loop windows clamp; looping windows wrap continuous tile-centre coordinates
and draw adjacent copies. Exit cells share numbered destination legends; all
legend entries remain reachable with arrows/stick or pointer buttons. Destination
labels use translated display_name, never map editor names. Transfers discard
old analysis; no tile, save, event or combat state is mutated by drawing. This is
an area overview, not a route planner or guarantee of passage through event doors.

PC N and Menu > Map open the overview. VR uses the menu and a left-controller
minimap anchor above the existing HP panel. The minimap hides behind menus,
messages, transfers, death and title; its display option persists with settings.
Full-map Back works with cancel, N/menu, mouse or VR pointer. Main menu is one
page with Character, Save / Load and Settings groups; returning restores the
parent selection. Return to title has an in-app confirmation starting on Cancel.

Window.png uses the VX Ace 128x128 background/frame/cursor layout. Eight frame
slices exclude the central scroll-arrow artwork; cursor rendering includes its
centre. All window art comes from loadUiAssets, and missing art keeps the existing
fallback. Format coordinates were checked against the primary mkxp WindowVX
implementation (https://github.com/Ancurio/mkxp/blob/master/src/windowvx.cpp).
Status icons use the database icon_index (buff icons retain VX Ace indices),
prefer the installed game's primary sheet and only use matching-game archived
cells for icons beyond a short loose sheet. No substitute status artwork is made.

Mouse selection uses the real canvas/camera ray and accepts only interactive
hits. Opening blocking panels releases PC pointer lock; menu clicks must not
capture it. Explicit clicks select hovered entries even when initially unselected.
Tab switches refresh the item source before selection. Keep quantity Max/Zero
and on-screen keyboard clicks distinct from their confirm actions.

Regression tests exercise real gameplay-frame and co-op receive wiring for enemy
labels and state/buff expiry, late icons, primary icon-cell identity, original
window frame/cursor regions, map positions/loop seams/transfers/cache limits,
legend pages, PC/VR menu controls and pointer interactions. A private browser
preview used the installed game's artwork and map read-only, plus a simulated
wrist anchor. This is not a headset playtest. Remove temporary preview HTML and
all private art before building packages. The dev proxy changes Host to the chosen
backend so the original launcher's localhost Host checks accept asset requests.

## Repeated update checks (0.2.11)

The .NET Framework WebClient removed its default User-Agent from the shared
Headers collection after creating the first request. The first GitHub check
succeeded, but subsequent checks returned HTTP 403 explicitly requiring a
User-Agent. Set HttpWebRequest.UserAgent and Accept for every request, including
release metadata, checksums and installer downloads. Preserve the verified
repository/version identity and download checks. UI errors distinguish rate
limits, server responses, missing releases, timeouts, TLS and connection failures;
server-directed retry timing is respected and identical consecutive log entries
are suppressed. The app does not infer that every failure means the user is offline.

Native regressions use a local HTTP server and sequential requests to reproduce
the consumed-header failure. Restoring the original behavior makes the second
check fail. Three consecutive live GitHub checks also passed after the fix.


## Separate desktop and VR presentation (0.2.11)

PC panels reuse their original game canvases, with a screen-aligned camera anchor
and sizes measured in CSS pixels. Fit the visible panel group inside the viewport,
including message/choice offsets and perspective depth, independent of camera
pitch, yaw, roll, FOV, zoom and resolution. Keep the HUD around 320 px at bottom
left and minimap around 220 px at top right; actual painted HUD height determines
the bottom margin. Menus hide the desktop HUD; VR retains the original head-facing
menu anchor and wrist HUD. Reset root scale and panel parenting on session changes.
Control hints are specific to keyboard/mouse or VR controllers in all four languages.
Regression checks project actual Three.js panel corners to screen pixels and
exercise resize, title, dialogue, transient panels and PC/VR transitions.

The source-built launcher now presents PC/VR choices before play, while advanced
RTP/browser/port/Steam integration and the diagnostic log are disclosures. Preserve
the original engine's controls and event bindings when reparenting them. Selecting
PC must clear both configuration AutoVr and hidden command-line VR/Steam overrides.
The verified engine binary is not changed. Branding is embedded in the source
launcher and Windows installer, including all native icon sizes and shortcut icons.

## Generated launcher branding

User explicitly requested generated app branding matching the game's atmosphere.
This is an exception for launcher branding to the original-asset preference; do
not replace the game's own status icons, window skin or tile art with generated art.
Used the built-in image_gen tool, not the CLI. Project assets are
apps/launcher/Assets/app-icon.png, apps/launcher/Assets/app-icon.ico and
apps/launcher/Assets/launcher-banner.png. The ICO is a format conversion of the
selected PNG into 16, 24, 32, 48, 64, 128 and 256 px frames, with no artistic editing.
These are original community branding assets, not extracted game files or an
original-author logo. Tests verify the embedded managed resources, native icon
frames, installer shortcut target/icon and uninstall cleanup.

Final icon prompt:
"Use case: logo-brand. Create one original Windows application icon for a community BLACK SOULS II VR launcher. Square image, dark gothic fairy-tale RPG mood, reminiscent of an old illustrated storybook. A single bold ivory-white rabbit-eared silhouette emerging from an antique keyhole, framed by a restrained dark-silver thorn ring; tiny muted crimson glow behind it. Rich charcoal and black background filling the square, warm bone white foreground, one deep blood-red accent. Hand-painted pixel-art-inspired edges and restrained engraved shading; strong simple silhouette must remain readable at 32 by 32 pixels. Centered symbol with generous safe margins. Flat front view, no perspective or mockup. No words, no letters, no title text, no VR headset, no neon, no busy background, no gore, no watermark. Original fan-project emblem, not a reproduction of a game logo. Deliver polished square raster icon artwork."

Final banner prompt (selected icon used only as a style/motif reference):
"Use case: stylized-concept. Asset type: wide launcher banner, approximately 3.6:1 aspect ratio. The supplied image is a STYLE AND MOTIF REFERENCE ONLY, not a target to overwrite. Create a new original Gothic dark-fairy-tale storybook header to match that ivory rabbit-eared keyhole emblem. Deep nearly black charcoal paper background, restrained aged silver thorn engraving, desaturated crimson accent. Reserve the left 65 percent as very dark clean negative space so the app can draw a readable live title and short subtitle there; put a smaller ivory rabbit-eared keyhole emblem with a restrained thorn halo in the right third. Maintain graphic clarity and quiet edges, delicate engraving texture and subtle vignette. No words, no lettering, no buttons or interface baked in, no watermark, no gore, no neon. This is the final banner artwork to be embedded in a Windows game launcher, not an application mockup. Wide composition with low vertical height."


## Empty icon cells and quick mouse presses (0.2.11)

Read-only inspection of the installed game confirmed primary IconSet.png is
384x936 with completely transparent cells 529 (Deadly Poison), 530 (Virulent
Poison) and 561 (Oiled). The matching game's archive has artwork at those indices.
Bounds alone were therefore insufficient. sheetForIcon now falls back for an
entirely transparent primary cell only when the archive cell has visible alpha.
Any visible primary pixel wins; failed/unavailable pixel reads keep the primary.
Cache alpha results per canvas/icon, including failures, to avoid repeated pixel
reads. Keep matching-game archive validation unchanged. Synthetic RGBA tests
cover real cell coordinates, occupied/empty cells, errors and cache read counts.
The private browser preview verified all three displayed Poison icons after this
fix, as well as PC mouse opening of the map and simulated VR wrist placement.

Mouse down/up can both arrive before the next animation frame. Buffer button
press edges until endFrame so rapid completed clicks reach menus once, without
changing held button state. Clear queued edges on blur and pointer unlock. A
real Input/ListPanel regression reproduces this sequence and verifies one action.
The title menu also counts as an active pointer UI even without menuOpen; clicking
Continue/New Game must not request pointer lock. Gameplay clicks still capture it.


## Borderless launcher and HUD clarity (0.2.11)

The user explicitly requested borderless game-launcher chrome. Retain accessible
close, minimize, maximize/restore, dragging, edge resize, keyboard close and
working-area bounds rather than removing window management. Custom Close must
use the original form's cleanup path. Advanced/settings controls remain native
and preserve their original events. Keep all visible instructions and disclosures
localized. A standard native language selector is preferable to unreadable styling;
FlatStyle.Flat omitted its selected text in offscreen native renders.

HUD resource labels/values belong with their corresponding gauges, with currency
and the game's optional SEN variable on a separate row. Group original status
icons and names together, preserve all status pages, and invalidate cached painting
when player name or level changes. Use the game's Window palette for resource
colors (HP20/21, MP22/23, stamina28/29) and retain real numeric values. Desktop
bottom anchoring follows actual painted height; the VR minimap must clear the
resized HUD geometry. Avoid new decorative status artwork or overlapping labels.

## Themed scrolling (0.2.11)

The launcher uses a dark track and ivory/gold thumb for its scroll surface and
expanded log, retaining the original read-only TextBox and its selection/copy
behavior. Preserve mouse wheel, drag, page clicks, keyboard navigation, focus
visibility and clamping when resized or disclosures close. The DPI gate measures
text fit and separation within the actual monitor work area; a fixed pixel width
after 150 percent scaling incorrectly assumed a monitor larger than the CI runner.
Include measured geometry in failures and exercise a small work area explicitly.

Long in-game ListPanel/GridPanel menus reserve a right gutter and reuse the
original Window frame/cursor artwork for track/thumb. Hide the bar when all rows
fit. Mouse wheel, track clicks and dragging move the viewport without activating
items, preserving the inventory column and explicitly unselected choices. VR
retains stick navigation and cannot trigger an item through the bar. Regressions
cover first/middle/last positions, partial rows, clamping, disabled items,
unselected choices, stale hover, wheel routing and cancellation during scrolling.
Esc/menu cancellation must take priority over wheel inertia or an active drag so
that a scroll handler cannot consume and lose the cancel key edge.
A private browser preview with
the installed game's original skin/icons confirmed wheel and drag behavior and
clear counts/text in long lists and inventories. Do not ship preview fixtures or
the original game artwork used during this check.

## Desktop player presentation (0.2.12)

The user explicitly rejected the Character and Save/Load group layers added in
0.2.11. The active design follows the installed original Scripts.rvdata2:
Window_MenuCommand adds item, skill, equip, status; the active Covenants script
adds partner; then save and game_end. Formation is commented out. Keep those seven
commands directly accessible in that exact order, commands/economy at the left
and party information at the right. Mod tools has a separate right-side button
and F1 shortcut, with Map, Load, Co-op, Settings and pose tools. Returning from a
core scene restores that row; Settings returns to Mod tools. Original Z/Enter and
X/Esc support stays intact. Do not add categories around familiar game commands.

Classic menu canvases are 320x960 and 960x960, matching the original 160/480 column
split at twice the logical resolution. They share the original Window skin and
actor face cells, with SEN and currency at the lower left. Do not invent party
members or borrow unrelated portraits. Hide old commands before asynchronous
save/load requests and only show the overview for the actual main menu.

The original active battle face script crops x=0,y=38,w=96,h=24 from each actor's
96px face cell. Use the runtime actor's faceName and faceIndex for the PC header.
Window_Base's actual HP palette is 18->10, MP is 9->1, and gauge background is 19.
Actor_bg1/2/3 belong to the original map HUD; gauge_bg belongs to enemy HP, so do
not describe those as battle HUD artwork. These findings were verified against
the installed game's live script/archive data; copied research assets remain
outside Git and the distributed package.

The desktop resource card has a fixed 256px painted height inside its 512px
canvas. A separate 512x128 effect strip keeps the first four priority effects
stable and directs overflow to Menu > Status. Do not time-cycle PC debuffs or
move resource gauges when effects change. VR retains its previous wrist drawing.
Translucent backgrounds preserve scene visibility; keep original icons, resource
values and outlined text legible. Window has two alpha-composited background
layers; count both when testing opacity. The PC mini-map is a 360px circle with
terrain at alpha0.6, transparent surroundings, opaque player/exit markers, and a
thin original-palette rim. Full maps and the VR mini-map retain their prior layout.

Pickup notifications use a separate RewardFeed camera anchor, never the central
menu-fitting root. Merge repeated identical gains, admit bursts calmly, bound the
queue, pause hidden timers, and keep the painted feed below the central view at
the lower right. Hidden narrow windows wait rather than overlap the HUD. Normal
nonblocking PC notices also use a separate corner anchor. Preserve actual item
and soul awards, source icons, co-op gifts and scripted event gains.

PC choices resize to their contents, with hit targets following the actual row
origin; blank titles do not reserve an empty header. Dialogue groups anchor along
the screen edge specified by the original message position; speaker tabs fit the
name. Preserve transparent/dim scripted backgrounds, disabled choices, number
input, mouse/keyboard edges, scrolling and VR dimensions.

PC equipment is a bounded visual wrapper around the original model, held low at
the sides. Do not shorten combat reach or move the shield interception point.
Hide PC held equipment during dialogue, shops, menus and transfers. VR controller
transforms, grip adjustments and model proportions retain their original behavior.
Regression checks project all weapon types/shields at several FOV/aspect ratios,
exercise real combat frame visibility and swing endpoints, and verify those
gameplay/VR invariants. UI checks cover original menu order, direct paths, exact
game asset cells, alpha composition, compact choice hit targets, asynchronous
save transitions and real loot rewards reaching the peripheral feed.

Private browser QA rendered Map101 with original tiles, Window, icons and faces,
checking exploration, the classic menu, dialogue, low weapons, translucent circular
map and merged lower-right pickups. Review images are ignored under dist/previews.
The temporary fixture and export middleware are outside distributed sources and
must be removed from the client before building. The private data server uses an
isolated temporary save directory; it must not modify the player's installed saves.

## Resized panel GPU storage (0.2.13)

The user's stretched Status screenshot exposed a GPU lifecycle bug. Panel.resize
changed canvas dimensions while reusing an uploaded CanvasTexture. Three.js r170
allocates immutable texStorage2D on the initial upload; subsequent texSubImage2D
uploads cannot resize it. The renderer could retain Status pixels while the main
menu used its narrow command geometry, or stretch old commands across Status.
Node canvas/layout tests did not allocate GPU storage and missed the defect.

Recreate the CanvasTexture and its Source whenever pixel dimensions change,
preserve sampler/color/UV settings, update the existing material map and dispose
the previous texture. Texture.copy shares Source, so restore the fresh Source
after copying. Keep the mesh and material stable for pointer hit targets. An
unchanged size is a no-op; world-width-only changes replace geometry without
clearing the canvas or reallocating texture storage.

Regression tests exercise actual main/status/equipment/back transitions, texture
and source identities, disposal, unchanged/world-only resize and adaptive choice
and speaker-name panels. Private browser QA reproduced distorted old pixels before
the fix, then verified repeated Main > Status > Back > Equipment > Back > Status
and dialogue on actual WebGL rendering with original game art. Test state remains
synthetic and the fixture never reads or writes player saves. Preview fixtures and
export helpers must stay outside production builds and release packages.

## Live exits, complete choices and pointer handoff (0.2.14)

Exit rings must follow the current usable event page, not only the pages present
when the map mesh was built. GameMap.exitRevision invalidates route presentation
after event page changes. collectCurrentExits reads live, non-erased event pages
and the revision cache records pages during loading. Repeated null/erased-page
callbacks are not route transitions and must not churn marker GPU resources.
The collector uses current pages and runtime coordinates with the existing
transfer-analysis rules. Update world
markers and navigation analysis together, without rebuilding collision or geometry.
Show rings immediately with cached/fallback destination names; asynchronous name
loads must check the map, presentation token, revision and exit-array identity
before refreshing labels. A moving event also invalidates its presented route.
Preserve boss blocking, looping-map coordinates and integer tile-centre floor
sampling. Dispose per-marker materials/geometries/label textures on rebuilds and
retain the shared ring/column textures. Never synthesize a route from inactive
pages, death common events, or unrelated cutscenes.

PC dialogue answers must show their complete text, including long translations,
instead of truncating consequential choices with ellipses. Wrap words and CJK
characters, keep hit regions aligned with painted rows, and scroll excess options
within a readable viewport budget. Wide choice boxes must clear the speaker tab.
Number inputs and VR retain their established row dimensions and controls.

Returning from pointer-driven UI must restore gameplay input without requiring an
extra mouse click. Preserve intentional native Escape release from ordinary play,
window blur, text entry and VR. Browser Escape may deny immediate pointer relock;
use a bounded handoff and movement-key recovery rather than per-frame lock spam.
Regression tests cover route page transitions, marker positions and disposal,
wrapped choice text/hits/scrolling, and pointer pause/resume lifecycle. Private
browser fixtures exercise the real renderer with original art and synthetic game
state; remove them from the client before production builds.

## VR world pickups (0.2.15)

Read-only inspection of the installed original data confirmed that Mental Ward
(Map012) exits to Lutwidge Town (Map005). Its item drops use trigger-0 !Flame
events with ordinary positive item commands and collected pages; chests use the
same original event pipeline. Keep original game data and private inspection
scripts outside Git and release packages.

Input.grabPressed buffers WebXR squeeze edges independently of combat polling.
Fast start/end pairs between frames count once. Event-capable controllers must
not replay delayed gamepad polling. Clear stale grabs on UI, session/source loss
and controller replacement; grips held through a menu need a new squeeze.
Preserve existing shield, pose, consumable and other sampled button semantics.

WorldPickup runs after sprite placement. Check physical hand proximity to the
actual visible mesh or slab, trim upright sprite alpha margins, require short
head-to-hand reach and clear static-world sight lines. Ignore hidden, inactive,
stale, occupied and boss-blocked targets. Shield grip keeps guard; the right
grip and an empty left hand can collect. Detect positive event rewards only to
identify object interactions, then dispatch Player.startActionEvent. Inventory,
messages, choices, switches and network authority belong to the original event.
Never give inventory directly from the grab handler.

Action targeting uses rendered support positions and nearest map-loop copies.
VR prioritizes actual controller aim before tile fallbacks; desktop keeps its
tile-first behavior. Preserve script-facing direction and propagate refused
starts instead of falling through to unrelated underfoot items.

Regression tests exercise real GameEvent/Interpreter/GameParty transitions,
collected pages, co-op refusal, hand ownership, occlusion, visual placement and
WebXR squeeze/source lifecycle with synthetic fixtures. These are simulated
controller tests, not a physical headset playtest.

The clipped-command screenshot was a shared-canvas drawing-state leak:
paintClassicMenu ended economy drawing with textAlign=right. A same-size list
redraw reused that alignment and painted command text mostly left of the canvas.
Set list text alignment explicitly and save/restore the appended economy's
canvas state. Tests reproduce actual open/selection/hover/Status/Back redraws
without resizing, and assert complete text bounds and stable texture identity.
Fresh interactive browser verification was stopped by the user's physical
Escape; do not claim that the current changes received a new browser playtest.

The installed Run like Dodo skill 340 invokes common event 43, whose Normal/Fast
choices run player move-route command 29 with speeds 4/5. It is a persistent route
setting, not a battler status. Free Player locomotion must multiply its PC/VR,
sprint and guard factors by the original exponential speed-index ratio. Keep
forced routes on their own existing grid movement. Save optional start.moveSpeed,
restore it when entering a world, and import original player.move_speed. Old or
invalid values default to 4. Regression fixtures use synthetic skill/events;
private read-only verification of the installed event confirmed 2x Fast distance
and 1x after Normal without changing actual game files or saves.

Co-op home snapshots must include the current live movement speed even if the
player has not saved since choosing it. Preserve that speed during a summon and
restore the home speed on return; the visited world's later route changes do
not rewrite it. Legacy snapshots use their saved speed or the normal default.

The Torture Chambers rack is Map 063 event 3 at (27,17), !$Map1_c direction 8,
pattern 1: a 32x96 rack frame drawn from above. Its selected frame also leaves
18 bottom rows transparent while an unrelated frame reaches the bottom, so
all-frame margin minima suspended it by 0.84375m. Known rack and
Map1_b table/bed frames use original selected pixels horizontally with visible
thickness and floor-reaching supports sampled from their artwork. Keep adjacent
shackle columns hanging and cupboards/instruments upright. Selected-frame base
grounding is limited to verified stationary Map1_b/wooden-horse props; preserve
wall attachments and actual top surfaces. Tests cover geometry, support height,
source-frame selection, page changes and resource disposal. Private N-API canvas
inspection used actual local art without computer control or saves access.

## Gameplay effect audit (0.2.16)

Keep walking speed, AGI, attack-count traits and extra-action traits separate.
Original Game_Action.speed adds AGI, random order, item.speed and normal-attack
feature 33 to choose turn order. It does not define walking or animation speed.
AGI equipment/state multipliers already change real stats and formulas such as
Triple Shot/Thousand Arrows. Enemy windups and companion movement/actions use AGI.
Do not claim manual player actions reproduce the original turn-order scheduler.

Feature 61 extra actions adapt to shorter player recovery using the same expected
action-count idea as enemy actionPace: 1 plus the extra-action probabilities.
Snapshot per action, shorten desktop swings and PC/VR ranged base recovery, and
preserve burst spacing, hit counts, costs, deliberate charge time and turn-based
skill cooldowns. A short desktop swing crossing its active interval during a
slow frame must still hit once. Physical VR melee keeps its gesture thresholds
and per-target debounce; do not turn one held pose into repeated free attacks.

Weapon/state effects must use actual attack and damage paths. Normal attack state
traits include death state 1, combine rates for a given state before rolling and
apply original resistance/rate/LUK rules. This release retained the groggy
replacement for stun; 0.2.17 below restores the original weapon status.
Keep full legitimate attack counts (upgraded Hans' Machine Gun reaches 12 hits),
with bounded validation for malformed values. Accuracy penalties, skill success
rates and target critical evasion must participate in real hit/critical rolls.
The base engine critical multiplier is 2, but later original Script218 overrides it with DIFFICULTY_SETTING row11 (3.0 for every installed difficulty). Read the parsed effective row at variable60; fall back to the base2 only when that data is absent.

Script 193 reads damage-rate piercing tags from feature objects and a differently
spelled additional tag from skills, while the installed data puts the former tag
on many skills (including weapon 445's attack skill 591). Accepting both spellings
on the skill is an intentional compatibility repair of that original data/script
mismatch. Preserve physical/magical type and original feature-object tags.

Passive EVA/MEV must work without a counter-on-evasion note. Original active script
173 changes ordinary counters to apply the incoming hit first, then counter if
the target can act. Select CNT before MRF, preserve evasion and miss application,
and do not negate the incoming hit because CNT won. Normal counters use weapon
attack-count traits for consistency with this port's normal attacks; original
Ruby invokes item_apply directly, so this is a port adaptation rather than exact
original counter repetition. Incoming criticals roll enemy CRI times (1-CEV)
after hit/evasion/substitution and apply the original normal-game multiplier 2.
Zero/absent CRI, full immunity, effect-only and noncritical skills do not consume
an extra RNG roll. Guards and attack-first counters keep their existing order.
Critical multiplication applies only to formula damage, not independent
percentage HP effects attached to the same skill. Preserve the separate incoming
damage multiplier for those percentage effects.
Death-only enemy skills (e.g. skill 310) must
use the existing death/save/revive flow after a real hit, respecting resistance
and perfect guards. Existing nonfatal hostile-state scaling remains a separate
real-time adaptation. Enemy regeneration must not depend on having state timers;
positive HRG heals to maximum HP and never revives a dead enemy.
Reflected death also targets the original spell caster, using that caster as both
user and target for susceptibility/LUK. Preserve player death saves and enemy
revival through the existing fall/death handlers; never invoke reflection again.

Use synthetic database fixtures for shipped regressions. Read-only inspection of
the installed original scripts/database stays private. These checks establish
specific effect behavior, not exhaustive compatibility for every story event.
The user chose gameplay effects first while the game was closed. The stationary
skeleton screenshot remains unidentified and needs a later live inspection; do
not claim this release fixes that particular object.

## Weapon stun restoration (0.2.17)

The user reported that Great Sword's advertised stun never triggers. Private
read-only verification found weapon IDs 123-132 have feature 32/state 13/value
0.8. Attack 1 and Mow Down 81 carry the normal-attack-state effect. State 13
restricts actions, uses original icon 21, and lasts one turn. The inherited
normal-attack loop explicitly skipped state 13 and converted its chance to a
groggy bonus; 0.2.16 retained that exception, so it did not restore weapon stun.

Apply weapon stun through the shared stateEffectChance/addEnemyState path,
respecting actual hit, susceptibility, immunity, LUK and original ignore tags.
The existing restriction handler cancels windups/actions and their telegraphs,
prevents AI actions, and resumes after the enemy-state timer expires (one enemy
turn is two seconds in this port). Existing status display uses the original
state name and icon. Keep ordinary groggy/Break mechanics, but remove the old
stun-to-groggy bonus now that the weapon's original status is applied directly.

Four regressions failed against 0.2.16 and pass with the fix: actual attack
interruption/status display/expiry/AI recovery, chance/resistance/immunity/misses,
VR and direct-skill application, and independent groggy buildup. Private runtime
verification used the installed Great Sword, Attack, Mow Down and Stun database
records against synthetic battlers with no player-save access. Both attacks
applied the real state, restricted actions, and expired after two seconds. Keep
original data outside Git/releases; these checks are not a live headset playtest.

## Dialogue transition presentation (0.2.18)

The user reported flickering between normal HUD and dialogue. Map logic runs
before UI input in a rendered frame. closeMessage cleared msg during UI.update,
so HUD/minimap/backdrop/cursor could switch to gameplay before the next logic
tick opened the following page. At high refresh rates several render frames can
occur without an intervening logic tick. Desktop equipment has a separate earlier
update and must follow the same presentation lifetime.

Pass the source interpreter separately to showMessage. Track its root execution,
map identity and map ID for presentation only; messageBusy must become false
after an answer so that original event logic can proceed. Keep presentation
stable through consecutive messages, choices, common-event children and scripted
waits. Retain the acknowledged panel only until its source leaves the message
wait, allowing the next page to replace it before rendering. Hide old text during
explicit waits while preserving HUD suppression and backdrop. Release on root
completion, reused interpreter setup, map/transfer changes, battle waits or death;
explicitly clear held presentation on title/game-over transitions. Source-less
UI prompts retain their existing immediate-close behavior. VR retains its wrist
HUD and physical equipment presentation.

Regression checks must reproduce map-logic-before-UI-input ordering, including
frames with no logic tick. Assert real panel/HUD/minimap/backdrop/equipment and
pointer state, original wait/choice effects, no opening-frame input reuse, and
normal gameplay restoration. Use synthetic data and do not claim a physical
headset or original-save playtest from these checks.

## Original-game fidelity audit (0.2.19)

Read-only checks covered 410 installed maps, common events, troop pages and the
active original Ruby scripts. The script/formula inventory contained 4,344 calls,
773 distinct snippets and 104 unsupported SteamUserStatsLite achievement calls.
Every non-Steam snippet compiled in the adapter; compilation alone does not prove
story compatibility. Steam achievements remain unsupported in the browser port.
Keep all inspected original data, scripts and numeric reproductions outside Git
and release packages. Shipped regressions use synthetic fixtures.

Resource routing follows original Game_ActionResult/execute_damage: types 1/5
take HP and 2/6 take MP; MP damage is capped by available MP. Drains return only
the resource actually available, capped by the caster's maximum, and do not use
recovery multipliers or recovery nullification. HP damage may still display
overkill. Independent percentage effects are separate from formula criticals
and drains. Use the same routing for player, enemy and reflected attacks.
Normal enemy attack state effect 21/data 0 expands attacker attack-state traits,
combines each state's rate and uses existing susceptibility/LUK/ignore rules.
Keep the existing nonfatal hostile-state scaling and guard behavior as real-time
adaptations. Verified original examples included Brain Sapper's MP Attack, Skull
Shroom's Drain Mana, Star Spirit's Drain Life, Rotting Dog and Great Serpent.

Co-op keeps existing 15/17-field enemy tuples. Optional top-level mp metadata
and signed md hit changes carry resource loss/gain through existing peer/map
authority and rate checks. Validate integer bounds, preserve zero and accept
legacy messages without metadata. Fresh puppet snapshots must not rewind either
a local MP loss or gain before its report reaches the host.

Inventory gain/loss requests a map refresh, as original Game_Party.gain_item did;
26 original item-conditioned event pages include key gates and Train Ticket.
Include-equipped losses consume the bag first, then exactly the remaining
shortage across party equipment. Equipment trades check ownership and slot type
before moving anything. Player choices obey fixed/sealed slots and equip types;
event changes can still clear fixed slots. Release newly invalid gear only after
an actual equipment change, returning it to the bag unless force-changing.
Active VXAce_SP1 repeats releases until stable; removing later gear can invalidate
an earlier slot's permissions. Every productive pass removes at least one item.
Previews simulate those releases without inventory changes. Loading existing
gear is not a migration. Original Hunter's Attire seals the head slot.

Original-save import keeps valid state_steps/state_turns and buffs/buff_turns.
Convert remaining buff and leader timed-state turns at the existing six-second
player/companion rate; persistent states receive no invented expiry. Retain
legacy defaults when fields are absent and native-save serialization of clocks.

Interpreter command 352 called a nonexistent UI method. It now opens the actual
global save flow and waits through slot loading, overwrite confirmation, write,
retry or cancel. Event Save closes back to the event; ordinary menu Save retains
its return to the main menu. Stale map responses must not reopen departed panels.
Common event 294's adjacent boss-skull choice blocks merge into one three-option
menu under the original choice extension, so saving must not select a transfer.

These checks verify specific rules, not a complete story or headset playthrough.
Original turn order and the port's real-time action scheduler remain different.
The previously reported stationary skeleton still needs live identification.

## Area atmosphere and foliage (0.2.20)

The user wants recognizable original-game atmosphere across locations and reports
cut artwork, plain skies and cubic forest borders. Read-only metadata checks
covered all 410 maps. Original map notes often specify tone, automatic weather
and a map-fog image. Do not infer enclosure from weather or a nonempty parallax:
342 maps have no parallax, including actual outdoor towns, forests and snow.
Use verified tileset families and narrow source-tileset-guarded map exceptions;
unrecognized and picture-only maps receive the neutral readable fallback.
This is a shared presentation repair, not a claim of manually remodeling 410 maps.

MapAtmosphere owns diffuse support, a restrained neutral local light and visibility
distances. Original painted shadows should remain legible without a universal
brown torch or black dungeon fog. Apply map tones through the natural-colour
policy below once on entry; geometry
rebuilds must retain scripted tone/weather changes. Missing tone/weather notes
reset to neutral/none, like original automatic scripts 133/134. Title/game-over
teardown clears generated weather/effects and the previous map's tone.

WorldTone composes material shader hooks instead of adding framebuffer copies
or per-eye passes. In the pinned Three r170 shaders, output color conversion
precedes fog. Apply weighted grayscale, then signed RGB offsets after fog and
before alpha premultiplication; retain alpha and handle linear output explicitly.
Share uniforms, preserve original onBeforeCompile/cache keys, discover future
dynamic meshes and retain materials only weakly. HUD, menus, pictures and overlays
are excluded by render order/depth testing or an explicit worldTone opt-out.
Background colors always derive from a raw clone rather than accumulating tint.
These are RGSS-compatible color semantics, not proprietary GPU pixel equivalence.

Automatic weather and interpreter command 236 use rain/storm/snow/none, power0-9
and logic-frame interpolation. Weather is depth-tested world geometry: reusable
buffers, ten particles per power level, no particle lights. Keep flakes small
enough to avoid large white blocks near the eye. Cloud dimming composes once.
The original RichFog, Sunshine_1/2 and fallen_leaves01-04 images supply map mist,
light cards and twelve leaf styles; load them from the selected game at runtime.
Generated effects have bounded draw/instance counts, fade near the head and
dispose GPU resources on stop/transfer. Persist only original Game_System cue
settings (rich fog, sunshine type/position and leaf type); Game_Temp particles
never belong in saves. Import those four settings from original saves.
Subtractive radial kurayami images are edge masks, not uniform fog density.

Authored sky panoramas have priority. Outdoor profiles without a usable sky may
borrow original cloud/star panoramas appropriate to their tone and region.
Cloud fallbacks cover the horizon and poles with image detail; avoid a large
plain lower band. Preserve the sky setting, cancellation tokens, fallback colors,
cached horizon restoration on rebuild and single disposal of shared textures.
The original moon-over-lake panorama is a sky despite its name containing 湖;
only its water portion belongs on the ground plane. No original art is bundled.

Connected tree artwork had been promoted to SOLID_MASS by component size,
creating opaque backing, stretched sides and consumed canopy art. Verified
foliage cells on do2 and the two snow sheets stay alpha-aware picture stacks
even above impassable grass. Preserve pre-existing A3/A4 walls, forced solids,
cliffs, rocks and buildings. Original MapGrid passage remains authoritative;
removing an invented visual mass must not open blocked forest paths. Validate
source-frame coverage, alpha silhouettes, unchanged architecture and collision
with synthetic regression art. Private actual-asset checks remain outside Git.

The do2 border cells128-167 also bake opaque RGB(8,9,22) into 2D empty space;
cell137 is entirely this matte. The 3D presentation drawer makes only exact,
edge-connected matte pixels transparent. Preserve enclosed equal-color pixels,
dark bark and all unrelated sheets/cells. Cache the filtered per-tile canvas;
unreadable pixel data conservatively uses the original image. Use untouched
source pixels for joinsBelow/joinsBeside and logical assemblies: using masked
alpha for connectivity split whole trees into independently placed fragments.
The ordinary 2D TileDrawer remains unfiltered. Full-renderer QA confirmed attached
canopies/trunks and removed panels after both geometry and source-matte fixes.

Visual QA uses original map/asset rendering and disposable debug state, never
player saves. Combat may be paused in a private review harness to keep cameras
stationary; this is visual inspection, not a full playthrough or physical headset
test. Temporary review pages and export controls must be removed before builds
and kept out of production/release packages.

## Water support, scenery grounding and picture cancel (0.2.21)

The Carroll River report identified a boat and icy rock rendered at floor zero
above the parallax water. Empty water cells must use the exact OPEN_LEVEL of
the rendered water plane rather than a neighbor-height or zero fallback.
Fully clear, impassable nonanimated source tiles over water are collision
markers, not backed solid masses. Normalize their presentation only after
confirming the source image loaded and every alpha is zero; low-alpha visible
art and unavailable images must not qualify. Original grid passage is unchanged.

Grounding must measure the pixels actually rendered at the foot: remove the
same shadow removed by requestUpright and use its 0.4 alpha cutoff. An empty
padded column beside an assembled stem is not a foot and cannot prevent the
whole picture from dropping to its real support. Preserve elevated/arch/wall
attachments and real counter support. Bound numeric horizontal key lookups in
both map and event picture assembly; (width,y) aliases (0,y+1).

Private full-sheet inspection supports selected-frame grounding for stationary
object-sheet wagon/parasol frames, Other3 slots1-3 and Map1_a slots1/3/5.
Other3 slot4 contains physical rocks/posts with animated water ripples; its
per-direction bottom remains constant through all three animation patterns.
Allow that animation while preserving normal-priority/no-through/no-movement
guards. Reevaluate the profile at placement time so a same-graphic event page
change cannot leave stale eligibility. Moving hands, flames, windows, nooses,
wall altars, real flying actors and mounted pictures retain their existing rules.

Private scans covered 410 original maps and all graphical event pages, using
actual source canvases and entry reachability. The checks identify consistent
water support, picture grouping and visible-foot geometry; they cannot prove
every story-switch configuration or physical headset behavior. Review flags
for wall/bridge attachments are not automatically confirmed floating bugs.
Keep all original images/data, contact sheets and raw audit reports outside Git
and releases. Shipped regressions use synthetic maps and artwork.

Do not correct the Carroll ferry by stretching its stairs or raising water
independently of its terrain. Verified VXTileE cells102/107 are complete bridge
decks, not stairs. When such a deck is passable and not solid/pit, an underlying
bank face must not split same-level floor components. The prior inferred drops
sank connected islands from0 to-2 to-4 and placed water6.675m below the ferry
landing. Correct deck classification joins the reachable islands at0, keeps the
landing at0 and water at-.45tile (-.675m); all11 boats and the16 icy rocks/two
posts then have their visible bottoms on that surface. Restrict to actual
source-sheet identity/cells; rails, broken pieces, true stairs, inaccessible or
blocked decks, walls and original passage flags retain their rules.

The moon picture is owned by a separate original autorun, not by the action
event's lifetime. Browser-native Escape pointer unlock may omit keydown, so
queue the original RPG Maker B/code12 condition until the next map logic tick
(G.frame epoch), surviving intervening render-only frames. Exclude scripted UI
unlocks, busy UI, VR and focus loss; blur flushes the cue. Do not inject generic
UI cancel, edit story switches directly or erase all pictures at event end.
Private replay of the original Map9 telescope/autorun confirms picture1 is
erased and switch393 clears while an unrelated persistent picture2 survives.
The original Leave choice never displays the moon. Tests include async picture
loading and ordinary keyboard/controller cancel behavior.

## Horizon sky coverage and semantic viewer exit (0.2.22)

Map9's authored Moon Lake panorama used the legacy cylinder plus a constant
upper-hemisphere colour. Its 1280x720 aspect with two repeats ends the image at
roughly41.46 degrees elevation, producing the reported large plain-blue circle.
Keep the original horizon projection and add a small inward spherical cap with
azimuthal UVs and a smooth overlap below the cylinder's top. Verified sky-only
crops come from the selected game's original panoramas at runtime, never from
bundled game images. Moon Lake's right30%/top256-of720 pixels contain stars
without its moon, flare or water. Other audited named crops avoid churches,
ships, mountains and sea. The Moon Surface's genuinely black empty space and
unverified custom panoramas retain their original rules. Full-sky domes retain
their existing projection. Resource cleanup must dispose both horizon/cap
textures once; tests ray-check visible textured coverage through the zenith,
preserve the original cylinder, and verify crops with synthetic marker pixels.

The user's still-persistent moon was verified against the running .21 bundle;
the missing path was Tab/M/N or left-Y opening the port menu/map. Those are
different from original B and deliberately perform a scripted pointer unlock,
so the earlier native-Escape bridge correctly did not run. Menu/map entry now
asks PictureLayer to recognize an active autorun/parallel controller whose true
B12 branch erases a currently visible named picture, then requests original B
for the next map-logic epoch. The original controller performs its own switch
and picture cleanup. Do not erase pictures directly or globally map menu keys
to B. Ignore erased/inactive/action pages, Else/later unrelated erases, wrong
button codes, unrelated picture IDs and hidden images. Keep persistent pictures
and the newly opened port menu. Original Map9 data and real UI/Input were
privately replayed for all four entry controls after12 viewing ticks; picture1
and switch393 clear on the next tick while persistent picture2 survives.
No original assets/data or private review controls enter the release.

The original telescope autorun also repeats Show Picture every logic tick.
Replacing its loaded image with null lets the asynchronous cache promise resolve
only after that frame renders, causing flicker or invisibility at steady60Hz.
Reuse ready artwork only for the same picture ID and name; reset the other
Show Picture fields normally. Preserve identity checks for pending replacements
and erasures. Regressions must render synchronously after each repeated show,
and confirm a delayed image cannot resurrect a viewer cancelled from the menu.

## Steam achievements from earned events (0.2.23)

The104 distinct installed achievement snippets at140 event locations use an
exact three-line SteamUserStatsLite singleton/set/update block. They previously
failed Ruby compilation. Interpreter355 recognizes only that block, preserving
the exact case, whitespace and UTF8 of its quoted API ID; general Ruby, formulas
and previews do not gain a Steam helper. Record only an actually executing355/655
block in an owned local game. Deny dev/map/save/timer launches, phantom/replay,
spectator and developer-world sessions. Keep pending earned IDs in
GameState.system.steamAchievements (bounded256, deduplicated) so ordinary mod
saves retain them. Native confirmation alone removes a request. Capture its save
identity across asynchronous requests; loading another save must not redirect an
old response. Do not infer historical awards from boss switches or inventory.

The launcher creates app/steam-session.json for its current session and serves
a token-authenticated endpoint bound exclusively to127.0.0.1 on an ephemeral
port. Accept only the selected game's localhost/127.0.0.1 origin and exact bridge
Host; do not enable arbitrary CORS or bind to LAN. Limit concurrent requests,
header/body sizes and total reading time. Delete only this launcher's own config
on close. Do not block the UI on an in-flight Steam callback. A terminal native
failure disposes the worker so a later attempt can reconnect after Steam starts.
Keep credentials and connection details out of player screens and release files.

SteamAchievements.exe is a separately source-built x86 child because the owned
game's steam_api.dll is32-bit. Load that DLL by its full selected-game path, use
only process-local app context3855540, verify Steam login/app/ownership/account,
and shut down on launcher exit or stdin EOF. Never ship/copy the game DLL or
create steam_appid.txt. The native API exposes only status and earned-name batches,
with no clear/reset/stat editing. Enumerate published achievement names at runtime
and reject any unknown name before a mutation. The current installed schema has
102 achievements; script IDs absent from that schema cannot award.

Manual dispatch waits for matching successful stats callbacks. On Windows,
UserStatsReceived_t is24bytes but its packed CSteamID begins at offset12; a
sequential managed ulong at16 silently rejects the correct account. Preserve the
raw-byte ABI regression. SetAchievement/StoreStats returning true does not prove
server persistence. Keep dirty IDs separate from initial downloaded/confirmed
achievements; acknowledge only a matching successful UserStatsStored_t callback.
Do not overlap stores or mistake a late callback for a newer batch. Preserve
pending work on rejection, timeout or disconnection, with bounded quiet retries.

Tests use fake native APIs and synthetic events, including Unicode IDs, offline
recovery, failed stores, late callbacks, save identity, lifecycle and HTTP origin
authorization. The private read-only probe against the installed game confirmed
ready/102 names, including a Unicode identifier; a real process/HTTP bridge test
and original server metadata routing also passed. No real achievement was set or
stored during verification. Keep all original scripts/maps and private reports
outside Git and release packages. CI builds/tests/promotes both launcher binaries;
package checks require the x86 worker and exclude Steam DLLs/session credentials.

## Battle tone lifetime (0.2.23)

The clock-tower Troop187 turns the view white on turn1+20n and resets it on
turn10+20n. Winning early left the global ScreenFx tone permanently white. VX Ace
uses separate Game_Screen instances for map and troop, so bind interpreter223
tone changes to their active battle (including common-event children), retain
independent map tones, and drop battle channels on finish/reset. Stale troop
continuations cannot repaint a map. Keep the authored blind/reset timing while
the battle remains active; do not globally erase ordinary flashes or pictures.
Private original-page replay reproduced white after victory before the fix and
normal tone afterward. Synthetic regressions cover early victory, scheduled
fade, common children, stale continuations, overlap and PC/VR owner cleanup.

## University wide stairs and original falls (0.2.23)

Map155 uses three-wide evilcastle_A5 stair flights. The fall-height solver's
width>=3 flat-room rule merged those stairs with both landings, carrying the
gallery's height into the hall and leaving an upright wall across the route.
Original seven-row fall routes establish the gallery's height more reliably
than the decorative wall-row count. Only this map supplies fallStairs rectangles
with verified seven-tile rises. Exclude those cells from flat-room merging and
propagate their rise between placed areas or from their single known landing.
Do not globally reinterpret wide corridors or change original passage flags.

The real original build retains all13 fall routes and78 shaft cells: hall31,23
is0, gallery31,12 is7, the central eight-row flight rises smoothly0to7, the upper
flight rises7to14, and the small side exit rises7to10. Original blocked31,3 stays
solid; existing arrival/door logic retains authority. Wall caps/tops are local
Map155 metadata. Synthetic regressions use the actual command analyzer and
buildMapView, check wall triangles and both landings, and walk uphill/downhill
with real Player.update/resolve and GameMap.playerEdgePassable. They preserve
the original side-wall block and do not trigger falls on the ramp. Rendered
review checked the approach, halfway point and gallery. Private source maps and
art stay outside Git; dev previews disable saves and achievement submissions.

## Desktop / headset handoff (0.2.24)

The pinned Three r170 WebXRManager overwrites the shared application camera's
projection, FOV and zoom with headset values. Its native-session end listener
restores the entry framebuffer size/DPR but leaves that lens in place. Restore
the saved desktop lens and projection inverse with the CURRENT window size/DPR
only after manager sessionend; raw XRSession end runs before Three's cleanup.
Use the first valid XR viewer pose to preserve world heading and authoritative
current-map XZ. No delayed recenter may run after exit or capture an old map.
On exit retain physical XZ/look, normalize rig yaw and camera roll, and preserve
floor/jump/fall state. Title artwork uses entry-head coordinates even when an
old G.map remains retained after returning to title.

Input boundaries flush stale desktop and controller actions and require release
of initially held XR controls. Desktop soft look resumes only when it was wanted,
the page is focused and gameplay owns input. Menus/dialogue/name and number edits
retain state and repaint before their first render in the new mode. Without a
left controller, VR uses the small head-relative HUD until a wrist is available.
Failed/late session grants, rejected exits and uncancellable setSession promises
must not orphan a live session or clobber a newer attempt. Healthy exits do not
restart the browser XR process; actual failed granted starts retain recovery.

Spectator.prepare schedules the second WebGL context, compileAsync and hidden
geometry/texture warmup after PC map presentation. sessionstart and the first
unprepared XR render do not synchronously create/compile that monitor renderer.
Keep its context and uploaded resources across sessions, guard superseded map
preparations and restore frustum-culling flags after the hidden upload draw.

Regressions execute the real pinned WebXRManager/camera lifecycle with synthetic
platform frames and test input/UI ownership separately. Private rendered QA uses
original maps with simulated headset lens changes; no physical Quest timing or
headset playthrough was measured. Keep review controls/data outside releases.

## Terrain continuity and source floor semantics (0.2.24)

Private read-only height/edge analysis covers all410 original maps with the
direct-transfer arrival union from maps and CommonEvents. A height difference alone is
not a defect: ladders, side-facing stairs, authored terraces and genuine fall
endpoints must retain their rules. Original images/data and generated audit
reports remain outside Git/releases; shipped regressions use synthetic layouts.

Hanover Map161's winding passage widens enough to become artificial flat rooms
in the fall solver. It compressed an11-tile endpoint rise into one row. Only
excessive inferred, unprofiled, non-ladder ramps can extend through unanchored
degree-two passage groups. Bound the chain, require north/south endpoint rooms,
reject side exits/protected cells/overlap, and distribute the same endpoint rise
over its complete corridor. Preserve original fall rooms, shafts, explicit
profiles, walls and passage flags. The real passage now spans12rows with rise
11/12 per row; its original10-row cliff fall still drops10tiles.

Stomach Map42's A4 source sheet 食肉園 (3) uses autotile kind123 as a passable
checkerboard floor. That exact source/kind is excluded from wall-side inference
per layer; a different lower wall layer must still count. No other source slot,
kind or collision flag changes. The private real-map passable seam count drops
from18 to0. The graveyard Map313 metal stair has a transfer door rather than an
upper flat room; a bounded profile joins its original0/-2 endpoints through the
flat middle landing at-1. Real-map seams drop3to0; adjacent walls remain solid.

Unresolved narrow fall-map pockets inherit a level only when every placed,
originally two-way-walkable boundary agrees on one flat height. Mixed/sloping,
protected, blocked and unknown-room boundaries remain untouched. This completes
Hanover's eight sideways grass/hay seams, including the10to0 default-height
error at30,6to31,6, without altering its15 established fall edges or132 shaft cells.

Continued ladder/fall runs join the neighboring facing surface, not a sloping
cell's midpoint. Original Map56's0.5-tile ladder gap is gone; synthetic tests
cover both endpoints and retain a genuine fall. Chaos Maps217/282 explicitly
opt into passageLevels so blocked painted roof/lip contacts cannot merge separate
floors. Only those opted-in maps prefer a fully two-way-walkable climb over a
contradictory decorative wall between the same components; one blocked rung
cannot qualify. Original passage/solid/pit/empty classifications are unchanged.
Map217's wooden staircase and Map282's3to0 ladder each lose their one bad seam.

The final common-transfer-aware410-map comparison has0 errors:92 candidate
edges become60, exactly32 removed, with no new or increased gaps. Two false
Hanover single-row steep ramps also disappear. Remaining candidate edges were
checked against source art: stair/ladder side borders or authored side-facing
steps; Winterbell's steep front flights have continuous shared endpoints. The
Map309 roof flag is unreachable decorative art from both original arrivals.
This is a source/geometry and movement audit, not every story-switch configuration
or a physical headset playthrough. Preserve that distinction in release claims.

## Natural environmental colours (0.2.25)

The user now explicitly prefers natural source-art colours across every region,
including green forest grass rather than the original heavy red/desaturated 2D
screen grade. This supersedes the earlier instruction to reproduce complete
automatic environmental tones. Do not recolour the original game files or turn
authored autumn leaves, fire, blood or fantasy artwork into generic green art.

The red forest was caused by the original Map161/44/162 note
(34,-34,-34,170): weighted grayscale removes two thirds of source saturation,
then channel offsets overpower the remaining green. Neutral lights and the
pinned sRGB rendering path were verified; do not add compensating lamp tints,
gamma changes or a second tone pass.

ambientMapTone bounds environmental RGB spread to12, gray to12, and the common
negative brightness to-24; positive common brightness is discarded. Preserve a
small regional hint and darker nights without washing out source textures.
MapAtmosphere adapts notes once on entry. Interpreter223 adapts the actual
CommonEvent290 random weather/BGM list and exact restores of the current raw
map-note tone. Troop-owned commands always retain original strength and lifetime.
Unrelated scripted flashes, fades, blackouts and weather rules remain exact.
Geometry rebuilds retain current scripted state.

Adapt before the existing ScreenFx command. Its stored/networked tone is already
display-ready; co-op must not normalize it again. No new screen channels, save
fields or protocol metadata were introduced. WorldTone keeps its exact low-level
math and original overlay exclusions.

Private read-only post-policy audit reparsed all410 original maps:144 tones
adapted,266 unchanged; all235 neutral maps and all29 snow maps unchanged.
All4 CE290 candidates adapt. Across414 map/common-event tones,0 bounds violations
and0 green-palette failures. Actual Map161 grass RGB(37,121,67) went from
old(106,66,48) to new(36,104,53) in the original-source swatch calculation.
Night surfaces retain a restrained cool cue. Raw reports/art stay outside Git.

Browser visual QA used original Map161 before/after at the same camera plus
Spore Forest38, Fuming Forest126, Snowy Road331 and night Town5. Green ground,
source leaf colours, mushroom colours, neutral snow and readable night buildings
were inspected; captures are private ignored previews. Actors were paused and
saves isolated. This is not a physical headset or complete story playthrough.
555 JavaScript regressions, ESLint, production build, Ruff and8 packaging tests
passed locally. New regressions cover palette preservation, malformed bounds,
real map/common-event/child execution, wait duration, cinematic map reset,
battle ownership and real co-op screen transport.

## Public project presentation

The user requested the original fan-mod notice, free-distribution/streaming terms
and original gameplay video on the main README, followed by an upstream PR with
sample screenshots. Keep original-author credit and the actual LICENSE intact;
the original video must not be presented as footage of every fork improvement.
The selected, labelled application renders in docs/screenshots are authorized
for public documentation. They are excluded by the release allowlist.
Do not publish private audit reports, review controls, original asset files,
game data or saves. Screenshot character values are test scene state, not proof
of normal progression. Keep detailed developer change inventories in PRs or this
file; the main README remains player-focused.

### Correct upstream comparison

The user challenged the red/green pair and explicitly requested real upstream
versus fork images, a real source diff, and a PR edit. That pair rendered the
fork twice while toggling raw/adapted map tone. Upstream d39c2af actually resets
screen tone to zero on map entry; do not present the fork's raw-tone render as
an upstream baseline. The misleading pair and older standalone HUD/menu samples
were replaced by six actual paired captures; one labelled old launcher sample
remains. No runtime changes accompany this correction.

The private runner serves all60 hash-verified original ZIP app files unmodified
and the actual production fork bundle in separate localhost origins, sharing
the same isolated game-data backend. It adds identical private HTML capture
controls only: pause actor logic, teleport to matching tiles, set yaw0/pitch.12,
open/close the normal menu, capture. Rendering/material/light/tone APIs are not
overridden. Both screenshots are1280x720 and have equal local camera positions
and rotations; terrain determines the rig's world height independently.
Pairs cover Map161 tile26,50 and Map101 tile22,23 (HUD/main menu).
All upstream files remained byte-identical after capture.

The public runtime diff compares literal upstream ZIP JS entries against fork
786bdba, with moved filenames matched and line endings normalized. It includes
actual import-path changes and35 new modules. The separate summary ignores
relative JS import moves:48 original modules retained,20 unchanged,28 modified,
0 missing, +2443/-620 lines in modified originals. Preserve attribution for
the inherited20 unchanged runtime modules. Diff review artifacts contain mod
source only; original game data, raw audit inputs and capture controls stay
private. Fork runtime bundle SHA256 for these captures:
b890a0e41b35a72792c872c4d1cc0a465fa038ab21e1628cdcd83526b2e21941.

### Saved-frame verification

The first comparison upload contained five identical black PNGs despite correct
live browser previews. The private capture helper awaited a metadata POST after
rendering and before reading the WebGL canvas; its non-preserved drawing buffer
had already cleared. Snapshot the canvas synchronously immediately after the
render, before any await/network work, then encode/upload that frozen snapshot.
This changes capture timing only, not the renderer or source comparisons.
Inspect every saved PNG itself and verify non-uniform pixels and distinct hashes
before publishing. Metadata, valid PNG dimensions, HTTP200 and matching remote
blob hashes do not establish that the visible image contains the rendered frame.
The PR comparisons should be visible directly, with links to open each PNG.

### Portrait context and supplied launcher capture

The user asked why the player portrait is absent and supplied a launcher image
for the PR. Read-only original Actors.rvdata2 inspection shows actor1 has empty
face_name, character_name !Flame and class13. Direct map captures call newGame
then jump past opening character setup, retaining this placeholder. The HUD and
classic menu use the actual actor's faceName/faceIndex; no unrelated actor face
should be inserted to decorate those comparisons. Label this test-state limit
in the gallery and PR. Existing initialized gameplay portraits are a separate
case; these captures do not verify them.

The user-provided launcher screenshot is authorized for public documentation.
It replaces the older standalone0.2.11 launcher sample and shows installed
0.2.23 with a0.2.25 update available. Keep that version/update caption accurate.
Copy its original PNG without visual edits, verify the published bytes, and
include it as a standalone community screenshot in the upstream PR.

## Original unnamed enemy labels (0.2.26)

The user reported "Enemy157" above the worm-like battler. Read-only installed
Enemies.rvdata2 verification shows157 has empty name/note and battler_name113.
The original Game_Enemy and enemy-selection window use the database name
directly; the custom HP/status script does not supply another name. No name
override exists for this creature. Preserve its intentional blank name; do not
infer a species from the picture, asset identifier, editor troop label or ID.

ActionEnemy.drawBar now omits the debug-ID fallback and the unused title
background when stripEscapes(name).trim() is empty. Health, groggy, status icons,
visibility rules and existing texture lifetimes are unchanged. Keep the same
canvas/texture size to avoid the earlier immutable GPU-storage resize bug.
Named forms retain their actual names; transforming to/from unnamed forms must
clear or restore the title through the existing cache/build lifecycle.
The unused four-language Enemy{id} label entry was removed.

Regressions execute the real enemy build/nameplate/transform path and verify
half-health gauge width, status labels, formatting-only blank names, texture
reuse and named-to-unnamed-to-named transitions. Use synthetic data in shipped
tests; original databases and scripts stay in private read-only audit caches.

Local verification passed557 JavaScript tests, ESLint, Ruff, production build
and8 packaging tests. Private rendered QA placed the real installed enemy157
in an isolated test scene at75% HP with original Sleep/Poison icons. Its title
is absent while both gauges/effects remain visible. The saved PNG was opened
and inspected; it is not a claim that this creature normally spawns in that room.

The previous0.2.26 source comparison used runtime commit5788b62:
48 original modules,20 unchanged after import moves,28 modified,35 new,0 missing;
2542 added/646 removed lines in modified originals after import normalization.
Existing six comparison images remain explicitly labelled0.2.25.

## Repeated event choices and picture ownership (0.2.26)

The reported Victoria meter is driven by original Troop213 and common events
182/183/301. Its variable86 starts at0; authored actions add1 or2 and select
discrete picture stages below5, from5 through9, and at10 or above. It is not a
mouse-tapping meter. Preserve the original choices, conditions and numeric gates;
do not automatically award relationship progress or add an invented input loop.

The port retained merged-choice results after using them. Jump to Label could
therefore revisit command102 and silently reuse an old answer. The first choice
block now discards its already-applied result; each later merged block consumes
its result once. New visits rebuild visible/enabled rows and ask the player again.

Original Game_Interpreter routes picture commands to Game_Troop.screen in battle
and Game_Map.screen otherwise. Game_Troop.clear clears its screen; Troop213 has
no Erase Picture commands and relies on that ownership. The port's single global
picture map leaked the meter into exploration. Battle buckets now isolate picture
IDs, including child common events, and are released on battle end or combat
reset. Map pictures survive. Stale commands and asynchronous image loads cannot
restore an ended scope. Preserve the existing stage-play routing for its owner.

Co-op's current picture messages have only map picture IDs, without a battle
namespace. Do not pass battle-scoped show/move/erase into that map transport:
it would read or delete an unrelated map picture with the same number. Ordinary
map picture transport stays unchanged. Bind enemy skill common events to their
specific battle so overlapping or later fights cannot steal a delayed command.

Use neutral synthetic text/images and command sequences for public regressions.
Keep original event data and scene artwork in private read-only caches; do not
publish them or include explicit scene playback in visual QA. Tests cover repeat
choices, merged/cancel/visibility mapping, staged numeric progress, overlapping
picture IDs, delayed image loads, child ownership and combat cleanup.

The combined0.2.26 source passes585 JavaScript regressions, ESLint, Ruff,
production build,8 packaging tests and7 Python protocol tests locally. Choice
regressions reproduced6 failures before the fix; scope regressions also caught
reset-before-first-picture and completed-but-retained battle owners. Validation
uses original numeric control-flow inspection plus neutral fixtures, not a full
scene or physical-headset playthrough.

## Main-project presentation

At the user's request, the contribution drops self-referential community/fork
notices from README, launcher, installer and player guides. The visible product
name is BLACK SOULS II VR. The original Lobewarms credit, LICENSE, ownership
requirements and free-distribution rules remain. Historical comparison captions
and developer provenance remain accurate; do not relabel old screenshots as new
renders or remove the original license's rules for distributing modified copies.

Player release notes are RELEASE_NOTES.txt and portable outputs are
BLACKSOULS_VR_<version>.zip. Packaging, CI, release publishing and installer
upgrade cleanup must agree on those names. Retain the installer AppId and save
paths so existing installations upgrade correctly; remove only the obsolete
FORK_NOTICE.txt in addition to the two earlier superseded documents. Repository
identity for live updates still comes from the build repository, and README
release/issue links are relative so the same sources work in the main repository.

## Installed-game speaker and area names (0.2.27)

The reported Map276 nameplate was the Japanese direct override for Ghost
Receptionist. The installed English game's name-window script translates it in
show_name_window, after resolving the face/actor name. The port previously read
only NAME_LIST and returned NW名前指定 overrides before those translations.

Read static literal name aliases from that original method without evaluating
Ruby. Keep aliases separate from the face table, preserve script order and
if/elsif precedence, skip comments/interpolation/dynamic assignments, and support
single/double quotes and literal OR branches. The original name-window method
contains167 branches with169 source keys; independent private comparison found
zero missing, extra or incorrect aliases, with all95 face-table entries retained.

UI resolves literal overrides and face labels once when the message opens, so
desktop/VR reflow cannot consume or erase a pending override twice. Apply aliases
before the bounded non-Actor face-table fallback; five actual collision keys
require that priority. The fallback covers the two remaining Polar Bear overrides.
Preserve dynamic actor/custom names and authored garbled-name variants. Unknown
labels retain their installed spelling; this restores the selected game's own
localization rather than translating its entire story into the add-on UI language.
No original translation table, database or scene artwork is shipped in tests.

Co-op recognizes translated names only for speakers already allowlisted by the
guest's installed data; legacy source labels use the same local resolver. Preserve
validated player names, host-text limits and existing event-reference validation.

Player-facing current/loading status, original-save rows, co-op member locations
and exit analysis now use destinationName instead of mapName's editor labels.
Map276's actual display_name is Mystery Maze. Original saves preload their names
without mutating imported contents. Async co-op updates require the same active
session, visible list and item-array identity before changing labels. Internal
mapName remains available for developer tools; do not show editor suffixes/IDs
in the normal current-area status.

Local verification passed602 JavaScript regressions, ESLint, Ruff, production
build and8 packaging tests. The real UI speaker resolver also matched every169
installed alias and the Polar Bear fallback in a private metadata-only audit.
This does not claim a full story or physical-headset playthrough.

The public literal runtime comparison now uses commit78b691e (0.2.27):48 original
modules retained,17 unchanged after import moves,31 modified,35 new,0 missing;
2708 added/671 removed lines in modified originals after import normalization.
The six actual comparison images remain explicitly labelled0.2.25.


## Original material exchanges (0.2.28)

White Crow's original Map152/event35 enables EasyCompose, opens its purchase-only
shop, and resets that switch when the shop closes. Its 21 offers have zero money
prices and item-material requirements. The port previously ignored those notes,
so it displayed zero Souls and granted purchases without paying the material.

Read the original EasyCompose module's SID, Word, Name, Title and NoDraw literals
without executing Ruby. Gate material prices with that authored switch; do not
hardcode the NPC, map, switch or Candy ID into production code. Preserve first
matching tag per note line and last assignment for a repeated kind/ID. Support
item, weapon and armor materials, omitted count1 and both colon forms; unknown
kinds or absent database entries are skipped like the original. Malformed
nonpositive or unsafe material counts block purchases rather than granting goods.

A private read-only audit using real readScripts and exchangeRequirements matched
all22 tagged database objects and all21 White Crow offers, with zero cost errors.
The installed exchange uses Candy (item49/icon340): Rabbit Key5, Ore Slab10,
Mysterious Shard5 and Goddess' Blood1. No original databases, script bodies,
dialogue, artwork or raw audit reports are tracked or distributed.

Show actual material names/icons, owned balance, per-unit and quantity totals.
Respect NoDraw for all zero-money labels while retaining positive money costs.
Clamp purchases by selected inventory capacity, money and every material. Keep
the existing port's BAG_MAX; the former 99-per-transaction limit was removed in
0.2.37 at the user's request. Do not alter old saves.
Revalidate a positive integer quantity against all current balances before any
payment or reward. Deduct materials once, then money, then grant purchased goods.

The original storage script aliases Game_Party.item_container, item_number and
max_item_number while its shop mode is active. Both material payment and received
goods therefore use storage in that mode; ordinary mode uses the bag. Equipped
materials are excluded. Respect storage sealing and limits, reset mode on shop
close, and refresh dependent events after stored transactions. Selling retains
its existing half-price money behavior and does not refund exchange materials.

Public regressions use neutral synthetic records and the real UI/GameState/
Interpreter paths for switch activation, scene wait/cancel, quantity selection,
insufficient materials despite ample money, stored materials, mixed material kinds,
combined money/material payment, stale confirmations and ordinary-shop behavior.

Local verification passed648 JavaScript regressions, ESLint, Ruff, production
build,8 packaging tests and7 Python protocol tests. These checks verify the
exchange logic and metadata; they do not claim a complete story or physical
headset playthrough. Existing inventory is not retroactively edited.

The public literal runtime comparison now uses commit74121ea (0.2.28):48 original
modules retained,17 unchanged after import moves,31 modified,36 new,0 missing;
2800 added/685 removed lines in modified originals after import normalization.
The six actual comparison images remain explicitly labelled0.2.25.


## Weapon and skill execution audit (0.2.29)

The user requested another complete effect audit after the material-exchange fix.
Private read-only inventories covered500 weapons,260 armors,999 skills,252
states,200 actors and70 classes. The note census contains32 categories, including
non-angle turn-free markers; installed skill effects use10 ordinary effect codes.
An effect tag's presence in a parser is not evidence its real action path uses it.
Inspect player, enemy, companion, self/support and reflection routes separately.

All640 damage-bearing skills were evaluated across eight isolated profiles:
full resources, low caster HP, low target HP, both at1HP, unequal stats, low MP,
state-dependent branches and scaled variables.5120 raw evaluator calls,5120
public evalFormula calls and5120 computeDamage calls produced no warnings,
exceptions, undefined/nonfinite raw values or invalid damage. This establishes
formula execution for those profiles; it does not prove every effect/event branch
or a full story/headset playthrough. Original formulas, scripts, databases, saves
and private numeric reports must stay outside Git and releases.

### Repaired mechanisms

- Script160's Grit rule had no runtime handler. Read moduleNana's literal
  STATE_KONJO/KONJO_* settings into scripts.guts, without hardcoded state59.
  Apply the configured lethal-hit floor and threshold in shared resource damage;
  MODE true allows a later hit to kill at the floor. MP damage, direct Death
  effects and percentage recovery effects are separate. Preserve drain accounting.
- Friendly/self skills now execute formula HP/MP damage as well as recovery,
  all authored repeats, correct caster MAT/recipient REC/item-user PHA and effect
  array order. Actual skill145 now loses300HP for100MP; skill803 repeats its
  recovery three times. Enemy formula recovery (e.g.15) and MP effect12 work.
- Scope8 support reaches the current living battle party, including companions.
  Ally support delegates to the same effect path; companion buff clocks tick once
  per actor when game logic runs and remain still while paused.
- Legitimate7/9-repeat skills were truncated by5/6/8-hit caps. Use bounded
  usableRepeats and randomTargetCount consistently across thrown items, projectiles,
  bursts, volleys, follow-ups and enemy attack plans. Valid counts remain intact;
  malformed counts are bounded64. Native normal single-target attacks multiply
  item repeats by1+attack-count traits; all/random scopes receive no extra targets
  from that trait. Machine gun plus the extra-attack ring legitimately reaches14;
  repeated replacement attacks plus the ring reach6/9. Costs are paid per action.
- Enemy custom HP conversion now heals its source after a real hit. User TP gain
  uses TCR per landed target/repeat (309 installed skills have tp_gain; no installed
  skills cost TP). Misses and perfect guards grant neither. Recovery inversion
  does not alter native resource drains or direct custom conversion.
- Debuffs include original user LUK, target susceptibility and script185's
  ignore-luck/ignore-rate/forced tags. Preserve the port's existing0.6 incoming
  nonfatal status/debuff factor as an explicit real-time adaptation.
- Direct PC/VR Dodge respects the original Dodge skill seal. Required weapon
  types use the original OR rule, including dual wield, and are rechecked when
  a readied/armed skill fires after equipment changes. Newly granted feature14
  immunity erases already present states on refresh without recursive removeState
  calls or accidentally reviving Death at1HP. Feature13 resistance is distinct.
- Companion hits use shared HP/MP damage/drains and Grit, apply status-only attacks,
  normal-attack state traits, Death/resistance, buff effects, resource conversion,
  hit/evasion, CRI/CEV and MRF. Companion timers do not modify leader timers.
- Native Guard feature62/data1 reduces positive formula damage by2*GRD unless
  script170's ignore-guard rule succeeds. Do not stack it with the existing manual
  enemy guard0.3, player shield or companion timed-guard adapters. Healing and
  independent percentage effects remain outside formula Guard.
- Reflection delegates complete effects once to the original caster, including
  hit/evasion, healing reversal, state removal and buffs. Keep battle death-owner
  identity, auto-revival, resources and no recursive invocation. Script109 SP1
  changes opposite? while magic_reflection is true: the reflected caster remains
  opposed for state susceptibility/LUK even though caster and target are the same.
  Do not incorrectly replace those original checks with friendly-state chances.
- Common-event effect44 belongs to an action before target hit/evasion, once per
  use. Move it out of per-hit handlers; many-target/long-repeat misses still run
  one global event. Separate same-frame uses must not be suppressed by a generic
  timestamp debounce. Preserve explicit battle ownership and map reservations.

### Verification limits

Use neutral synthetic fixtures for public regressions. Private reproductions use
installed numeric metadata only and do not access player saves. Native turn order,
manual gestures, timed recovery, free-turn markers and existing hostile-state
scaling remain real-time adaptations; do not claim turn-for-turn equivalence.
The new checks cover identified execution gaps and every database/formula record
in the bounded audits. They do not establish that every possible equipment,
resistance, story event and multiplayer combination was manually played.

Target skill cancellation (script196) is evaluated after invocation selection;
reflection/counter selection precedes item_apply in the original. Cancel the
recipient's skill effects without refunding action costs or suppressing global
events. Items with the same numeric ID are unaffected. Actual installed
cancellation IDs are friendly skills; hostile-path tests establish generic
source-rule support rather than claiming an installed offensive example.

The final reachability audit found skills33/34 learned by the initial actor's
class and skill34 in enemy292's actions. Revival scopes9/10 must select dead
current-party/troop members (first/all), never heal a living caster by default.
Do not spend player skill costs when there is no eligible recipient. Reuse the
existing reviveEnemy lifecycle and the same troop entry; rewards are finalized
once per unique defeated entry at battle end. Scope9/10 selection is separate
from direct automatic revival, whose source break, immunity and timer handling
also apply to companions. New logic never edits old player saves retroactively.

Final local verification passed753 JavaScript regressions (105 added for this
release), ESLint, Ruff, the production build,8 packaging tests and7 Python
protocol tests. Targeted suites reproduce the repaired paths with synthetic
records, including real action/Interpreter/companion lifecycle and battle-end
reward handling. Preserve the audited distinction between passing formula
profiles, passing mechanic regressions, and unperformed full story/headset runs.

The public literal runtime comparison now uses commit9a69f17 (0.2.29):48 original
modules retained,16 unchanged after import moves,32 modified,37 new,0 missing;
3203 added/808 removed lines in modified originals after import normalization.
The six actual comparison images remain explicitly labelled0.2.25.

## Weapon-triggered Break lifecycle (0.2.30)

King Club's normal-attack state 7 trait reached addEnemyState, which could put an
acting enemy into recover for 0.4 seconds. enemyRestricted deliberately excludes
Break states 7/8 because their AI restriction belongs to the stagger lifecycle.
Consequently the enemy could chase/attack while its Hard Break state was still
active. The normal-attack trait path now calls breakEnemy for states 7/8 after the
same stateEffectChance roll. This preserves native susceptibility, immunity and
LUK, drops the current action marker, enters stagger for 3.2/2.2 seconds, and lets
the existing AI clear Break at the end. Other attack states retain addEnemyState.
Do not replace the native proc roll with the manual weapon-break roll or change
the existing explicit-Break damage adapters as part of this lifecycle repair.

Five synthetic regressions exercise the actual shared player/companion path,
marker cleanup and enemy AI expiry, accuracy and native chance boundaries,
Stun 60%/susceptibility/immunity, and the granted critical-buff skill. The original
Hard Break state itself makes Stun immune, so a successful Hard Break suppresses
the separate Stun effect on that hit. Combat Rush is an active battle-only skill,
costs 4 MP, and grants 30 percentage points CRI; equipping the club alone does not
apply its buff. Existing real-time buff/cooldown timing remains unchanged.
Original database records and the independent pre-fix reproduction remain in
private tooling; public fixtures contain neutral synthetic records. These are
mechanic regressions, not a claim of physical-headset or full-story playtesting.

Local verification passed 758 JavaScript regressions, ESLint, Ruff, the production
build, 8 packaging tests and 7 Python protocol tests.

The literal upstream runtime comparison now uses commit 39953da (0.2.30):
48 original modules retained, 16 unchanged after import moves, 32 modified,
37 new, 0 missing; 3,206 added/808 removed lines in modified originals after
import normalization. Actual comparison images remain labelled 0.2.25.

## Authored creature battlebacks and enemy artwork (0.2.31)

God's Odd Fish has an intentionally empty battler_name. All 16 directly authored
encounters select its original transparent creature artwork with command 283
before starting the troop. The port discarded that command outside the theater
and fabricated a red plane for any null texture. Original Cache.load_bitmap
returns a transparent empty_bitmap for empty filenames; no replacement image is
implied. Bellman, Infinite Food and a Winterbell phase use the same backdrop-art
mechanism. Reuse the installed files; never ship the source images or guess art
from translated creature names.

GameMap retains both current battleback layers and resets them to the new map's
specified defaults on load. An event root captures its own change for the next
battle; the battle stores a separate snapshot. Troop/common-event changes address
their actual live owner through battleOf. Ended owners cannot alter another fight.
The original engine has one fight and map-wide battleback settings; this port can
run several fights. As an explicit concurrency adaptation, live troop changes
stay on their battle and do not seed future unrelated encounters. Independent
map events prepare future artwork without replacing an active theater backdrop.
A troop's sole initially visible member is eligible for a backdrop body, including
a later blank transformation; subsequent hidden-minion appearances do not change
that original eligibility. Two-body mount encounters remain on their existing
shared-art path. Only blank battlers may reuse a nonempty authored image with at
least 1% fully transparent pixels and some alpha above the existing alpha-test
threshold. Opaque scenery and empty images are never creature bodies. Both layer
folders remain distinct. A validated backdrop phase takes precedence over generic
sky inheritance; genuine aerial forms retain their previous art/sky behavior.
The theater's explicit body overrides retain priority.

Material visibility hides empty or failed bodies without hiding the battle,
nameplate or hit dimensions, and survives unpair/revival/color/opacity animation.
Failed texture promises are evicted, including stage pieces, so later requests
can retry. Shared successful textures remain cached. Each asynchronous body build
captures a generation and group identity; remove, same-ID revival and A-to-B-to-A
transformations invalidate older continuations before they allocate a body.
Optional co-op art metadata preserves the legacy 15/17-field tuples and validates
bounded names against the recipient's fixed local battleback folders. Same-ID art
changes rebuild once; legacy omitted metadata clears stale overrides. Deferred
loads cannot resurrect art from an older snapshot.

Private read-only audit covered 601 enemy records: 78 empty battler names, with
4 initial production controllers, 1 debug-only controller and 4 transform-only
forms among static troop/map references. Of 413 distinct nonempty battler names,
412 resolve; the sole missing installed image belongs to a record without static
initial/transform encounter references. All five creature backdrop variants were
verified from the installed assets. Private actual-event reproduction exercised
Map11 event32 command283/301 and troop331 through the real interpreter and combat
constructor: one visible original 700x500 texture, alive controller, sky=false.
It used a CPU canvas adapter and original read-only bytes, not GPU/headset play.
Original databases, images, numeric audits and temporary review controls stay
outside Git and release allowlists. Public regressions use neutral synthetic art.

Local JavaScript verification passed 784 regressions, including 26 new cases for
blank/art-backed bodies, retry caches, stale generations, live ownership,
transformations, minions, mounts and real guest rendering/network validation.

ESLint, Ruff, production build, 8 packaging tests and 7 Python protocol tests
also passed locally for the enemy-artwork update.

The literal source comparison now uses runtime a9b6649 (0.2.31): 48 original
modules retained, 15 unchanged after import moves, 33 modified, 38 new, 0 missing;
3,305 added/822 removed lines in modified originals after import normalization.
The actual screenshot comparisons remain labelled 0.2.25.

## Desktop Break readiness feedback (0.2.32)

The held-Break glow was updated only inside updatePlayerAttack's VR branch.
Desktop pressBreak supplied controller haptics and no visible readiness cue.
Move the cue into the common combat frame after weapon pose/glow updates, so
both desktop and VR receive it and paused frames can hide stale feedback.
Use weaponSeg's rendered tip: PC visualLength includes viewmodel scaling while
the physical/VR hit segment and combat reach retain their existing lengths.
Desktop uses a smaller peripheral glow; VR retains its prior size. Hide the cue
when paused, dead, disarmed, restrained, spectating, adjusting a grip or holding
another action/item, when the weapon is invisible/detached/missing, and on reset.
The original breakArmed result controls cooldowns and quick-slot arm expiry.

Seven new synthetic regressions run real common combat frames, actual Input
F/middle-mouse holds and releases, quick-slot arming/expiry, visible tip transforms,
pause and hand transitions, plus real click/release Break swing dispatch. All
seven failed against the unchanged prior runtime using private test tooling and
pass with the repair. Holding the modifier alone still creates no attack or hit.
Control guides in all four supported languages explain the ready glow and held
modifier. No Break proc rates, costs, manual input rules or original assets are
changed by this presentation repair. No GPU/headset playtest is claimed.

Local verification passed 791 JavaScript regressions, ESLint, Ruff, production
build, 8 packaging tests and 7 Python protocol tests.

The literal source comparison now uses runtime dea954d (0.2.32): 48 original
modules retained, 15 unchanged after import moves, 33 modified, 38 new, 0 missing;
3,316 added/826 removed lines in modified originals after import normalization.
Actual comparison images remain labelled 0.2.25.

## Dialogue camera and native dungeon counter (0.2.33)

Desktop conversation introductions use the initiating main event, map identity and
interpreter execution, not a nearby name match. Turn smoothly for 0.38 seconds
toward the visible standing sprite's upper body, respecting displaced sprites,
looping maps, transparent margins and rig transforms. Pending sheets use the
existing layMode classifier. Skip invisible/floor props, distant events and
unowned narration. Manual motion or right-drag immediately cancels the turn;
later pages and common-event children never recenter it. Ending/replacing an
execution, transfers, death, menus, focus loss and VR discard it. VR head pose
is never changed by this feature.

Desktop dialogue keeps its cursor for choices. An unlocked, canvas-origin right
drag feeds the existing finite/spike-filtered mouse look, suppressing pointer
hover/confirm and gameplay mouse buttons. Leave, blur, text input, closing UI and
view transitions flush held actions. A normal release retains accepted motion
until endFrame so a quick drag/release still takes precedence over autofocus.
The message footer and all four controls guides describe this interaction.

The installed script142 module W_REGULAR configures the original persistent
Layer indicator: map enabled by switch859, selector variable0, row variable119
and item switch859 with native label color16. Read static literal configuration
without executing Ruby; selectors, labels, suffixes, colors, icons and scene
flags remain installed data. Unsupported replacements fail closed. The added
panel is independent of the minimap toggle, below the desktop mini or adjacent
to the wrist health panel. Hide it through dialogue/menu/death/transfers/title
and honor the original battle-window settings. Do not guess membership from map
names or reset/clamp the saved counter. CE276 increments119 on floor advance;
depth117 is separate progression, incremented with difficulty60 by CE284, and
shown in original resume/boss text, not a persistent W_REGULAR row.

The right-hand Space-Time route deliberately calls CE266 to unequip actors1..10
before storing their bag counts, CE267 to remove the stored bag, and starts a
temporary actor11. CE269 death and CE288 allowed exit restore counts through268
and restore the original actor without re-equipping slots. An isolated read-only
actual-command inventory replay covered30 equipped copies and31 stored entries:
both paths returned every original item to the bag with no quantity differences,
errors or warnings. This is inventory/control replay, not a full story run.
Preserve that native rule; no auto re-equip or item duplication workaround added.
Public inventory regressions use neutral synthetic event sequences only.

Local verification passed835 JavaScript regressions (44 new:10 camera,13 drag
input,14 native counter,3 full-UI integration,4 inventory), ESLint, Ruff,
production build,8 packaging tests and7 Python protocol tests. Tests exercise
actual Input/Player/UI/Interpreter paths with synthetic data and canvas adapters;
no GPU screenshot or physical-headset playtest is claimed.

The literal source comparison now uses runtime32bd81b (0.2.33):48 original
modules retained,15 unchanged after import moves,33 modified,41 new,0 missing;
3,413 added/827 removed lines in modified originals after import normalization.
Actual comparison images remain labelled0.2.25.

## Initialized portrait and combat README previews (0.2.33)

The main README gallery now uses four current standalone captures rather than
the old direct-map placeholder actor. The production bundle is from runtime
32bd81b, with actual initialized actor8, level54, face073b/index0 from a private
save read into an isolated preview. All four captures verified desktopFace;
the menu also verified menuFace. Preserve the v0.2.25 paired upstream images
and their placeholder-portrait caveat; these are separate new gameplay samples.

Combat preview: Map31, original event37 encounter and Fungi from Yuggoth106.
Owned Fairy Powder24 was used through useQuickEntry/updateReady/fireReady;
the real projectile and native item effect applied Sleep6 (original icon22).
Automatic pause on a real enemy state retained the result for camera framing.
The final native enemies have4200HP, one states[6] and one states[], with the
normal name/health/status labels and selected player portrait visible. No
enemy state, HP, portrait texture or HUD label was fabricated for the image.

The private capture controls stage camera/map/actions, pause, and synchronously
copy the freshly rendered canvas before awaiting network writes. Only the
selected application PNGs enter docs/screenshots. The localhost preview blocks
all API writes, holds selected saves in memory, and uses dev launches so no
player save or Steam award is written. Original artwork/databases/saves, private
metadata and controls remain outside Git. Forest is1280x720; other captures
are1022x1004 from the normal browser viewport, without image edits. These are
desktop previews, not a physical-headset playtest or new runtime release.


## Bounded VR entry and first tracked render (0.2.34)

Request immersive-vr synchronously inside the actual click activation. Never
await GPU compatibility before that native permission request. Page-load and
devicechange graphics warmup remains optional and bounded for desktop boot.
After a grant, finish bounded GPU restoration and local-floor reference-space
preflight before letting Three r170 own the session. Its manager captures the
initial WebGL attributes, so it otherwise repeats makeXRCompatible even after
successful warmup. During attachment only, serve that completed GPU request and
the exact prepared reference-space type through temporary own methods on the
native objects. Other reference types retain the original receiver. Restore
exact own descriptors on every settlement, reject uncacheable methods before
attachment, and never pass a proxy session to a native XR layer.

Three r170 assumes its animation context exists when cleaning up an attached
session. A genuinely pending setSession cannot safely be abandoned/reset and
then allowed to attach over a new request. Retain ownership until settlement;
show manual close/reopen guidance if it stalls. Late permission/preflight
results cannot attach. Granted preflight failure closes its session before
recovery. Cancellation closes only its owned grant. A slow native end permits
EXIT VR retry for that session, never a competing request. Healthy short,
hidden/dashboard and initially untracked sessions are not automatic failures.

The localized bottom footer reports stages and cancellation without exposing
exception strings or reloading unsaved play. Attachment success is distinct
from a first rendered tracked pose. renderWithXrStatus draws first, checks the
actual frame/session/reference and nonempty views, then notifies readiness once
per native session. A null pose or failed main draw cannot clear the diagnostic
wait. The 12-second tracking watchdog is informational, never an automatic end.

A requestIdleCallback still executes on the main thread. An unprepared monitor
renderer must not create a second context, compile or upload the whole map while
XR presents. Check each preparation boundary and defer until desktop restoration;
already-prepared spectator renderers are reused during VR. A pending compile
settles before desktop resumption, without idle polling during VR.

Regressions use fake native promises/timers, synthetic scenes and the actual
pinned Three manager. They verify ownership, descriptor restoration, context
loss, GPU-call deduplication, tracking, exit/re-entry and framebuffer/lens/DPR
restoration. They do not prove hardware startup time or Quest 3 compatibility.

Headset availability checks are bounded at 8 seconds with an explicit retry;
post-reset support polling has a hard 15-second deadline even if a native query
never settles. Quiet rechecks preserve failure/cancel guidance. Once an exit is
requested, late tracking and its diagnostic timer cannot erase the exit status.
See the WebXR specification's immersive-session user-activation requirement:
https://www.w3.org/TR/webxr/#immersive-session-request-is-allowed

Local gates: 867 JavaScript regressions pass (32 new), ESLint, Ruff, production
build, 8 packaging regressions and 7 Python protocol regressions. The new coverage
includes 25 lifecycle cases total, 6 rendered-frame readiness cases, 7 localized
footer cases, and 10 spectator cases total; existing pinned-Three view-mode
regressions also pass. No original assets/saves or private test controls added.

The source comparison uses runtime f88b455f9bb3fb2b5d746c82ec408ba05b0ecec7 (0.2.34):
48 original modules, 15 unchanged after import moves, 33 modified, 43 new,
0 missing; 3,609 added/854 removed lines in modified originals after import
normalization. Existing paired images remain v0.2.25 and initialized gameplay
captures remain v0.2.33; no screenshot relabelling or hardware capture claimed.


## Slow native permission and stuck exit recovery (0.2.35)

The 20-second permission deadline in 0.2.34 can reject a viable native startup.
The verified engine's AutoVr helper clicks ENTER VR up to 3 times, polls 30 seconds
after each click but stops that wait when ENTER VR reappears, then retries after
1 second. The permission request itself cannot be cancelled by a Promise race.
At 20 seconds the old UI returned ENTER, so AutoVr submitted pending duplicates;
WebXR normally rejects those while the first native create continues. A 55-second
late grant was then discarded and ended without ever reaching Three's renderer.
A private unchanged-module replay reproduced 3 page calls, 1 native create, 2
pending-request rejections, 0 attachments and 1 late end. Public regressions use
synthetic delayed promises, not copied engine implementation or original data.

Keep the actual click request and extend its grace with soft progress feedback.
Cancellation or timeout must retain pending native ownership until rejection or
a real granted-session end. A stalled native end remains owned for retry. Manual
Reset VR connection calls the existing same-origin engine endpoint, which maps
its request's TCP client to Chromium's browser parent and terminates only that
parent's device.mojom.XRDeviceService child. It does not restart Meta services,
close the page or require a synthetic XRSession end. A reset is not proof that
native cleanup completed; actual request settlement and raw session/manager
cleanup still gate reentry. Pending Three setSession is never forcibly reset.

The native Meta IPC failures and Link's own graphics-driver freeze warning are
separate from this reproducible app timing bug. A public Meta investigation
reports a similar named-pipe/AppContainer startup delay:
https://developers.meta.com/horizon/feedback/vr/investigations/1070515512504086/
Treat that investigation as a reported issue, not proof of causality for every
headset. Do not add --no-sandbox, change global OpenXR selection, restart unrelated
browsers or install/roll back drivers automatically. Keep native logs, process
metadata and private inspection helpers outside the distribution. A scoped
browser-service reset cannot guarantee recovery of a frozen Quest Link shell;
manual headset/Link restart may still be required. No hardware recovery has been
confirmed merely from the process state, a simulated promise or CI results.


The final lifecycle uses 20-second soft feedback and 90-second hard diagnostic
without forgetting the native promise. Explicit reset is eligible only for
cancelled/stalled native permission or an exit that failed after 8 seconds,
with manager attachment settled. The 10-second reset deadline is informational;
its original operation remains owned until it actually settles. Reentry needs
both that settlement and native rejection/end plus Three cleanup. Successful
manual reset is not repeated by automatic failed-start recovery. A positive
process-stop count alone does not fabricate session end or desktop readiness.
Both recovery actions share a per-stage click guard, and all instructions are
translated. The main adapter wires reset to the existing scoped local endpoint.

Local gates: 881 JavaScript tests pass (14 additional), ESLint, production build,
Ruff, 8 packaging and 7 Python tests. Lifecycle coverage now totals 37 cases,
including a 55-second valid grant, 90-second stall, cancelled late grant, delayed
reset/native end races, duplicate actions, reset false/rejection/timeout/no-end,
unknown attachment refusal, automatic-reset deduplication and synchronous native
request rejection. Four-language footer coverage totals 9 cases. Physical Quest
restart/Link recovery and hardware startup latency remain unconfirmed; do not
substitute the simulated native delays for a headset playtest.

Current source comparison: runtime 07acc5999610f2d03b806609c5a97301830585d7 (0.2.35),
48 original modules retained, 15 unchanged after import moves, 33 modified,
43 new and 0 missing; 3,676 added/856 removed lines in modified originals after
import normalization. Paired screenshots remain 0.2.25 and initialized gameplay
previews remain 0.2.33; no new hardware or gameplay screenshots are claimed.


## VR world targeting and original counters (0.2.36)

A controller can remain connected while Three r170 marks its target ray invisible
on a frame with no input pose. Its old transform remains stored. World action
previously used that stale horizontal direction and hand origin. Validate visibility,
finite position/orientation and a meaningful horizontal component; otherwise use
head direction and player origin together. If both rays are vertical, retain the
logical player direction. Never rotate the VR headset to face an interaction.

Original counter interactions reach the second cardinal cell. The old cone's
1.7-tile limit rejected the Mental Ward counter NPC from the reachable approach,
then its tile fallback used headset facing instead of controller aim. Only an
actual intervening counter and a normal-priority event in that second cell extend
cone reach. Floor props and ordinary distant events keep their existing limits.
The VR tile fallback uses the same validated aim, with native underfoot/front/
counter priority. Touch-trigger pages remain tile actions, not ranged cone targets.

All VR and phantom starts retain active-page, erased/locked/pending, combat/arena
and co-op authority checks through startActionEvent. An explicitly aimed cone
refusal stops without activating unrelated loot. Native tile candidates instead
continue after refusal, preserving guest-ineligible loot followed by an eligible
exit/bonfire/boss. Desktop local tile dispatch remains the original GameMap path.
The right trigger remains combat; right-stick-down is Examine/Talk.

A private read-only original Map012 replay confirms sideways-head counter talk,
missing/hidden/vertical/invalid-ray door and NPC fallback, and actual authored door
conditions through the Interpreter: the locked page increments its variable
without transfer, original unlocked pages transfer, and the inactive door remains
inactive until its switch is enabled. No original maps/scripts or saves are copied
into tests/distributions, and no save is written. Public fixtures are synthetic.

Local gates: 896 JavaScript tests pass (15 additional; 23 world-action cases),
ESLint, production build, Ruff, 8 packaging and 7 Python tests. New cases include
the actual pinned Three controller null-pose lifecycle, invalid aim pairs, native
counter negatives, touch-trigger direction, and real co-op refusal/exit routing.
These are runtime regressions and original-data event replays, not a physical
Quest 3 playtest or confirmation that every reported headset symptom is resolved.

Current source comparison: runtime aff4cfac6663fbb919c68f8030fcc699967c19a9 (0.2.36),
48 original modules retained, 15 unchanged after import moves, 33 modified,
43 new and 0 missing; 3,713 added/874 removed lines in modified originals after
import normalization. Paired screenshots remain 0.2.25 and initialized gameplay
previews remain 0.2.33; no new hardware or gameplay screenshots are claimed.


## Bulk shop purchases (0.2.37)

The user explicitly requested buying more than 99. GameParty already holds up to
BAG_MAX=9999 per bag item; the shop separately limited every transaction to 99.
Remove that batch cap without changing inventory representation or save formats.
shopMaxBuy uses remaining destination capacity, money and each exchange material,
bounded to safe integers. Free money prices impose no extra quantity cap; material
prices still apply. Storage retains native default, per-item limits and sealing.
This supersedes the historical instruction to retain the shop's 99-unit batch cap.

Expose +/-100 and +/-1000 rows only when the current maximum reaches those steps.
The original small-quantity rows remain unchanged, and the list's existing scroll
handles larger dialogs. Max selects a quantity without purchasing; the first row
confirms. All paths revalidate balances/capacity before any debit or award, including
an inventory change after the dialog opened. Selling and crafting are unchanged.

Bulk-only checkpoint: 905 JavaScript tests pass (9 additional transaction cases),
ESLint, production build, Ruff, 8 packaging and 7 Python tests. The real UI/party
regressions cover paid/free purchases above 99, all exchange material kinds,
exact currency costs, bag/storage/custom limits, stored exchange isolation,
stale confirmation without partial mutation, larger steps/Max/cancel, and party
save roundtrip. Existing small-dialog and ordinary exchange regressions still pass.
No original game files or player saves were changed.

Bulk-only source checkpoint: runtime 7d424de950f8f5899215bd982911e69cf95e2f48 (0.2.37),
48 original modules retained, 15 unchanged after import moves, 33 modified,
43 new and 0 missing; 3,720 added/878 removed lines in modified originals after
import normalization. Paired screenshots remain 0.2.25 and initialized gameplay
previews remain 0.2.33; no new gameplay screenshots are claimed.


## Direct skill menu activation (0.2.37)

The user additionally requested using skills normally from the Skills menu before
0.2.37 was tagged. The old UI and useSkillFromMenu independently rejected all
opponent scopes and battle-only skills, leaving most of the list quick-slot-only.
A private read-only installed database audit found 990 named skills, including
966 battle-only entries and 16 native menu-compatible friendly entries. The latter
already passed hasEffect. Actual utility common-event skills also worked through
the old path, so do not claim a notes-only filtering/common-event repair.

Menu Use now invokes the same validated action as a quick slot without assigning
or changing slots. Aimed spells prepare through readyUsable, weapon arts arm the
existing next-hit path, and Dodge/Break retain their original special handling.
An accepted opponent/battle action closes the menu so the next field frame can
use it. Friendly heals stay in the menu; from='menu' is carried through the shared
support path so common events close it and return to their original interpreter.
No opponent skill is applied to the player as a friendly effect. Preparation does
not pay early; actual attack/cast paths retain their existing payment/cancellation.

skillUseStatus shares known/granted membership, dead/spectating/restrained/healing,
occasion, seal, category/weapon, costs and cooldown checks between menu and quick
entry. Both root and state-selected stage are checked. A dead actor cannot cast
before the death flag catches up; a zero-HP death-state-immune actor retains the
port's native deathless behavior. Occasion3 stays unavailable and occasion2 is
blocked in combat. Occasion1 retains the port's existing field quick-action
adaptation; this is not a claim of a native turn-based battle menu implementation.
The action page shows blocked reasons or a translated aim/strike instruction.

All four control guides explain direct menu use and larger purchases. Public
regressions use real UI/GameState/Combat, real readiness/arming and common-event
Interpreter paths with synthetic metadata. 28 new cases cover direct multi-repeat
heals and exact HP/MP/TP payment, common-event ownership, battle support, offensive
preparation/next-hit payment, unchanged slots, refusal and stale affordability,
source/transformed requirements, revival eligibility, granted skills and death
immunity. Existing support fixtures explicitly register their known skills.

Final local gates: 933 JavaScript tests pass (37 additional across both requests),
ESLint, production build, Ruff, 8 packaging and 7 Python tests. Focused menu/support/
Break coverage totals 51 tests. This is runtime regression verification, not a
physical-headset playtest. Original game files and player saves remain read-only.

Current source comparison: runtime bf980de2289fe6de7dd63cadb1e2764ce5d5c3fd (0.2.37),
48 original modules retained, 15 unchanged after import moves, 33 modified,
43 new and 0 missing; 3,759 added/908 removed lines in modified originals after
import normalization. Historical screenshot captions and image pins are unchanged.


## Immediate menu skills, R shortcut and dialogue ownership (0.2.38)

The user clarified that menu skills should execute immediately, and changed the
requested shortcut from E to R. Keep E/Enter/Z Examine/Talk. R opens the original
Skills grid directly, toggles it closed on a fresh press, and switches into it
from an ordinary menu. Ignore typing, unfocused/VR keyboard input, dialogue,
scripted waits, transfers, disabled menus, death and unrelated modals. Preserve
native battle-wait access and consume the opening frame so R+confirm cannot select
or cast inadvertently. Do not change original RPG Maker input mappings for R.

Menu use passes an explicit direct option through shared skill validation into
performUsable. Ordinary spells launch their original projectile immediately;
weapon arts apply the original skill immediately with authored target animation
(including equipped-weapon animation for -1). Native projectile travel, repeats,
all/random scopes, global effects and costs remain intact. Validate the existing
gaze/range/grid-line-of-sight target before any charge, cooldown, disarm or pending
preparation cleanup. Reject hidden/dead/held/unjoined/nonfinite targets. Failure
keeps the menu and resources intact. Quick slots still arm/ready normally; Dodge
and manual Break/GunBreak retain dedicated native actions. No global directUse
flag is needed; its narrow test adapter now uses the explicit option.

A read-only original-event audit matched the screenshot's poem to Map99/event2:
a normal acknowledged text page, then a recognized title banner, then transfer
to Map1 Crash Chamber. showMessage discarded heldMessage before its banner early
return, losing the only handle that hid the previous shared panel. Hide the held
page before replacing its owner. Reconcile ownerless panels and cancel an active
message only when its actual execution/map/transfer ownership invalidates. Do not
answer a choice, terminate a new execution, or discard authored defeat dialogue
merely because playerDead or battle presentation changed. No auto-dismiss timer.

Plain message pointer hits now feed the existing confirm path. A first click can
reveal text and a fresh click acknowledges it; outside clicks do nothing. Choices
and number input keep their exclusive controllers. The VR pointer line is visible
for a current plain message so aiming and triggering works as on choices.

Local gates: 977 JavaScript tests pass (44 additional: 24 direct-skill, 13 shortcut,
7 message-lifecycle), ESLint, production build, Ruff, 8 packaging and 7 Python
tests. New tests use real Combat/UI/Input/Interpreter and synthetic metadata.
Direct skill tests cover actual projectile collision and immediate physical hits,
PC/VR gaze/range/real-LOS refusal, hidden/untargetable/dead/held/unjoined/nonfinite
targets, single payment/global dispatch, repeats/all/random scopes, quick-slot
preservation and native animations. Dialogue cases include the text/banner/
transfer sequence, execution replacement, death dialogue preservation, input
hit-testing and exclusive choices. An in-memory unchanged-HEAD regression probe
fails five new dialogue cases without rolling back checkout files. No original
event text/data or private helpers are copied into the repository. Original game
files and player saves remain read-only; no headset playtest is claimed.

Current source comparison: runtime 91f884d1051f3f821ae86ad172c63fe1c062df5b (0.2.38),
48 original modules retained, 15 unchanged after import moves, 33 modified,
43 new and 0 missing; 3,816 added/917 removed lines in modified originals after
import normalization. Historical screenshot captions and image pins are unchanged.


## Bonus Action charges (0.2.39)

The user approved a charge-based real-time adaptation of feature61. This
supersedes 0.2.16's passive expected-action recovery multiplier; remove its unused
helper and do not stack both mechanics. AGI and all original formulas remain.
Each positive finite source rolls independently once per completed eligible
ordinary player action. Clamp probability to1, preserve the originating object
icon, and retain separately earned charges. Guaranteed sources do not call RNG.
Bonus actions consume one charge and cannot roll new charges. Duration is three
active seconds; menus, dialogue and XR-away pause it. UI quantizes display only.

Keep the manager on CombatSystem, never serialized GameState/system or battler
states. Context includes actual actor/id, map/id and state identity. Reset,
death, transfer, load/title, spectating and loss of all positive sources discard
charges and invalidate old tickets. A death-state-immune zero-HP actor preserves
existing deathless behavior. Snapshot trait sources when an action begins.

One ticket belongs to one user action, not each target, repeat, volley round,
automatic follow-up or counter. Direct menu skills retain R and original target
validation. Pure common-event/ritual/field-only utility, items, invalid targets,
failed costs and preparation do not earn or spend charges. Normal resources,
seals, equipment requirements, skill cooldowns and deliberate charging remain.
Keep the active swing/gesture and burst tail protected; a consumed bonus skips
its own normal trailing recovery too, so it remains useful after a slow input.
VR requires a fresh qualifying physical stroke and cannot repeat on a held pose.

PC adds a peripheral original-icon charge/timer row below fixed resources only
while active; VR fits it alongside the existing wrist HUD and keeps its minimap
clear. Use the winning trait icon, a valid original attack-skill fallback, or
text alone. Do not fabricate icons or inject an actor status. Four-language
player guides explain charges and unchanged costs/cooldowns. No original game
data, private audit helpers or saves are distributed.


Read-only source audit: installed positive/zero feature61 records occur in8 actors,
9 classes,6 weapons,5 armors and20 states (two zero-valued state records are
ignored). Actor featureObjects also includes sworn-spirit sources. Public tests
use synthetic metadata rather than original records.

The complete suite passes1,017 JavaScript tests,40 new cases:15 pure manager,
19 combat integration (including nested ordinary/failed-roll same-menu recovery)
and6 HUD cases. Existing speed tests now verify no passive acceleration; old
volley fixtures supply real camera/map/target geometry rather than weakening
production aim validation. The focused combat aggregate passes127 cases. Lint,
production build, Ruff,8 packaging and7 Python tests pass. This does not claim a
physical-headset playtest or measured gameplay latency.

Regression review reproduced and fixed two pause interactions. Instantaneous
menu-origin support recovery uses its short0.3-second UI clock so an ordinary
heal can be cast again without closing Skills, even without a Bonus trait or
after a failed roll. Field action progress, earned charge lifetime and live
desktop guard lock remain paused through menus/dialogue/headset-away. A target
leaving before the melee hit window cannot mint a charge, and an armed cooling
skill cannot spend one. Utility growth/skill-learning effects alone are excluded.


Current source comparison: runtime 37aa9b4745081ccedb00447f5b860d37024e80aa (0.2.39),
48 original modules retained,15 unchanged after import moves,33 modified,
43 new and0 missing;3,974 added/927 removed lines in modified originals after
import normalization. The replaced passive helper and new charge manager leave
the new-module count unchanged. Historical screenshot labels/pins remain intact.


## Original bonfire travel map (0.2.39)

Scene_ShortMove previously loaded MOVE_LIST/EXPLAN/CALL_COMMON but discarded
MAPDATA/PLAYER_ICON/ICONLIST. Its UI rendered only a list and EXPLAN[0], so the
original map preview was never implemented. A read-only native-script audit
confirmed one shared Graphics/Pictures artwork with36 original-index leader
markers, not a per-destination screenshot/minimap. The installed picture resolves
case-insensitively. All36 parsed coordinates matched the original; optional
ICONLIST is empty in the installed source. No original artwork/data is bundled.

Read only bounded static literal configuration from the selected original script
section, retaining named-section precedence. Missing config is null. Do not
evaluate Ruby or invent filename aliases/default art. Marker type0 uses an
original actor character sheet, idle front middle frame anchored centre/bottom;
type1 is the authored centred square with optional size/colour; type2 is an
original Picture anchored top-left. Keep native overlay switch gates and draw
selected-player marker last. Filtered rows must use the original MOVE_LIST index.

BonfireTravel owns a direct-root preview panel next to the existing destination
ListPanel, fitting the entire artwork and all marker positions through one
aspect-preserving transform. Both EXPLAN lines appear below it. Wide PC/VR uses
two columns; narrow PC stacks the panels with fewer visible rows. Selection,
scrolling, pointer geometry and view transitions retain their existing controls.
Compact translated hints retain confirmation/cancellation guidance. Restore list
dimensions and position only while its items array is still owned.

Async assets bind generation, actual state/map identity, mapId, scene and list
ownership. Late loads paint the current selection and cannot reopen/overwrite a
new scene. Cancel/select/close/title invalidate synchronously; update also clears
a stale bonfire scene/list after death, external transfer or state replacement.
Null/rejected artwork leaves travel usable and does not retry every frame. Native
switch eligibility and host/guest common-event authority are preserved, and a
stale/double confirmation cannot transfer again or act on a replacement world.

New synthetic coverage:4 parser cases,16 preview controller cases and7 actual
UI/Input/Three scene cases. Tests cover original-index mapping, source character
frames, optional native markers, both description lines, contain transforms,
async ownership races, missing artwork, locked rows, once-only transfer/co-op
common events, cancellation, ordinary menu restoration, readable projected
bounds and PC/VR transitions. No physical-headset playtest is claimed.


## Distant lethal projectile and field-symbol promotion (0.2.39)

A distant bow hit can kill a dormant symbol body before its original event
reaches command301/Battle Processing. startBattle reused that exact body and
unconditionally changed its visual state from dying/dead to chase. Its battler
retained Death, so AI/death checks skipped the nonliving body, but its standing
billboard no longer entered collapse/fade cleanup. This explains the reported
standing enemy silhouette without changing intentional shadow or phantom art.

Promote a reused body to chase only while e.alive. Preserve already-partial or
finished collapse, original HP, authored waits, event victory branches, disposal,
rewards and unlocks. Three new regressions use real ActionEnemy materials, moving
distant projectiles, symbol Interpreter command301, GameMap/GameState and actual
Combat updates. Both immediate and authored-wait lethal cases failed before the
fix and now finish the fade, dispose the billboard, execute the self switch and
pay rewards once. A nonlethal control still chases with its actual reduced HP.
No game records, player saves or private helpers enter these synthetic fixtures.

Combined local gates after both additions:1,047 JavaScript tests pass (30 further
cases:27 bonfire map and3 distant-death lifecycle), ESLint, production build,
Ruff,8 packaging and7 Python tests. The preceding40 Bonus Action cases and all
existing combat/UI regressions remain green. The earlier pending0.2.39 source
checkpoint passed exact-head CI; final publication requires the new combined
head to pass CI again. No physical-headset playtest is claimed.


Combined source comparison: runtime 12f6835bc79e937047d3f3c679409848b19c3f5e (0.2.39),
48 original modules retained,15 unchanged after import moves,33 modified,
44 new and0 missing;4,141 added/935 removed lines in modified originals after
import normalization. Historical screenshot labels/pins remain unchanged.

## Bonus Action chains and shared combat recovery (0.2.40)

The user approved replacing the three-second charge window with action chains,
then clarified that rapidly repeated skills made Bonus Action ineffective.
This supersedes the timing and final-bonus recovery rules in the0.2.39 section.
Keep independent feature61 rolls, source icons, original formulas and costs.
Earned follow-ups have no timer and cannot reroll. They bypass only the prior
action's trailing recovery; every accepted action retains its own full recovery,
so the final follow-up cannot start a fresh normal chain immediately.

Direct and readied combat skills share a0.3-second active phase and0.9-second
total action recovery, retaining multi-target/repeat/burst tails. Noneligible
combat utility obeys the same action gate without spending or earning extras.
Changing skill IDs, opening R, switching to melee/ranged, or consuming the last
bonus cannot evade this gate. Per-skill cooldowns, HP/MP/TP/stamina, target
validation, deliberate weapon charges and physical VR gestures remain intact.
Instant menu support advances both action deadlines with its UI clock so the
menu remains usable; field actions pause with dialogue/menu/headset-away.
PC handsBusy includes the shared active phase to keep guarding out of casts.

Bonuses belong to active local fights or engaged guest puppets, including death
animations. Dormant/unjoined bodies do not make an encounter. Support outside
combat cannot bank charges for the next fight. Prospective opening melee hits
can begin a real encounter before their normal action completes. Clear unused
extras and invalidate pending completions after the final Battle.finish, on
direct removal of an active encounter, and existing reset/death/transfer/load
ownership changes. Concurrent fights retain the chain until all have ended.
Canceled support cannot roll. No chain metadata enters saves or battler states.

PC and VR show only the remaining follow-up count and original source icon;
remove the expiry/progress bar and its obsolete timer translation. Four-language
controls explain the new recovery sequence. Keep historical screenshot captions
and their source commits unchanged.

Local gates:1,072 JavaScript tests pass (25 added:14 action-chain recovery and
11 encounter/lifecycle regressions), ESLint, production build, Ruff,8 packaging
and7 Python protocol tests. Synthetic tests cover real Combat/GameState/common
frames, PC/VR actions, guest puppets, original death/victory ownership, instant
menu support and paused field work. This is not a physical-headset playtest.
Original game files, private helpers and player saves remain unchanged.

Current source comparison: runtime97378d0a936a46743b98bcc929d639d19b6c1143 (0.2.40),
48 original modules retained,15 unchanged after import moves,33 modified,
44 new and0 missing;4,168 added/937 removed lines in modified originals after
import normalization. Historical image versions and source pins are unchanged.

## Chaos Dungeon skull saves (0.2.41)

The original boss-skull common event294 and the dedicated final-room skull
explicitly invoke command352 while ordinary menu saving can remain disabled.
showManualSaveMenu incorrectly applied saveDisabled to both entry paths. Gate
that flag only for ordinary menu requests; an authored event save retains its
existing interpreter-owned async slot/overwrite/write/retry/cancel flow. Never
temporarily enable saving in GameState or serialize a changed restriction.
Keep co-op phantom/world ownership, battle-event exclusion, departed-map guards,
normal overwrite confirmation and transport failures intact.

A read-only installed-data trace found the shared path in9 boss-room maps plus
the final-room direct352 event (10 skulls). No original event data or saves are
changed by this repair. Synthetic regressions reproduce3 failures before the
fix: event Save under command134's restriction, retry with saving disabled, and
the merged skull Save/skip/leave choices. Four added cases cover permitted event
saving with its restriction preserved, denied ordinary menu saving, phantom
ownership and a disconnected world. Focused save/menu coverage passes44 tests.

Local gates:1,076 JavaScript tests pass, ESLint, production build, Ruff,
8 packaging tests and7 Python protocol tests. Original command352 was verified
to guard only against battle context before opening Scene_Save; save_disabled
is not its gate. No player save was modified or written during these tests.

Current source comparison: runtimec8b3e29dc41c8d5ad88d35d7d320945faa67ef4a (0.2.41),
48 originals,15 unchanged after import moves,33 modified,44 new and0 missing;
4,168 added/937 removed lines in modified originals after import normalization.
Historical image versions and source pins are unchanged.

## Turn-end observation of successful Breaks (0.2.42)

The user's Old King question exposed a real port timing mismatch. The original
troop checks shadow Break/Hard Break states at turn end. Port staggers last2.2/
3.2 seconds and a big follow-up ends them; the six-second troop poll could miss
a successful Break. A read-only original-data replay reproduced a missed early
Break, a counted late Break, and a late Break lost to a big hit. This is separate
from the intended six-distinct-shadow requirement and the charging Break window.

Retain transient evidence of successful Break7/8 on the exact owning Battle and
enemy object. Only its current turn-ending troop interpreter may observe that
evidence; ordinary state checks and combat effects still read actual states.
Snapshot at the turn-end sweep and retain it through all pages, waits and child
events; new observations during a wait remain pending unless a page consumes
them. Use a stable end-turn page key across long waits. Expire observations after
the full sweep and clear them on native explicit removal, Recover All, transform,
death, battle end and reset. A dead mirror must never count twice. Do not extend
stagger, damage/Break windows or state rates, and do not hardcode boss/map IDs.
No evidence is serialized into GameState or player saves.

Local gates:1,094 JavaScript tests pass (18 new Break-observation cases), ESLint,
production build, Ruff,8 packaging tests and7 Python protocol tests. Coverage
includes early/late normal and Hard Breaks, actual follow-up recovery, ordinary
versus turn-end conditions, nested events, concurrent battles, asynchronous
sweeps, explicit removal, failed rolls and all lifecycle clear paths. Existing
nameplate-transform fixtures use the real cleanup helper. A private read-only
original Enemy489/490/Troop539 replay counts six distinct shadows1..6 once each,
removes the King's two phase states after6, and remains6 on the next turn.
The former early/late/follow-up results0/1/0 now all count1. No original game
data, player saves or private replay helpers enter the repository or release;
no physical-headset playtest is claimed.

Current source comparison: runtime5c2ac36dcc37e72a0b2d656386989223c4bff8ce (0.2.42),
48 originals,15 unchanged after import moves,33 modified,44 new and0 missing;
4,219 added/941 removed lines in modified originals after import normalization.
Historical image versions and source pins are unchanged.

## Party leader profile beside Skills (0.2.43)

The R Skills grid and its nested Use/quick-slot picker share SkillProfile in
ui/skill-profile.js. Read the current party leader's effective battler values:
original face/name/class/level, HP/MP/TP/stamina and all eight parameters including LUK.
Keep every state and buff accessible through paging with native icons; supported
details include parameter rates, recovery/physical/magic/MP-cost rates,
feature61 chance, action restrictions and script172 healing rules. Do not claim
that the panel explains every arbitrary note tag. Show aggregate healing warnings
and the selected effective skill's actual HP/MP/TP costs, cooldown or blocked
reason without rolling healing, changing game metadata or casting on inspection.

Wide PC and VR layouts pair the skill selection with the profile. Compact PC
stacks them and pages resources/parameters too, preserving readable text and
reachable controls. Profile Previous/Next works by pointer/VR confirmation;
PageUp/PageDown and wheel-over-profile support PC. Consume profile input before
skill confirmation, including decorative clicks, so paging cannot cast a skill.
Live refresh retains selection. Bind sessions and asynchronous face loads to
state/map/leader and panel ownership; restore the original grid/list layout on
close, transfer, actor change, death or return to title. Reuse game window/cursor,
faces and icons rather than distributing original art or inventing replacements.
Keep synthetic model/layout/input/lifecycle regressions independent of installed
game files and player saves. Four-language guides describe player controls only.

Local gates:1,119 JavaScript tests pass (25 new profile model/controller and
real UI/Input/Three integration cases), ESLint, production build, Ruff,
8 packaging and7 Python protocol tests. Desktop visual checks include the
initialized native portrait, domain warnings and a640x720 compact layout.
The domain example is staged only in an isolated in-memory copy; no original
game files or player saves are changed. No physical-headset playtest is claimed.

Current source comparison: runtime c282b3970fabdaaa0a36b403ddea33964c916785
(0.2.43),48 originals,15 unchanged after import moves,33 modified,45 new and
0 missing;4,289 added/941 removed lines in modified originals after import
normalization. Historical screenshot labels and source pins are preserved.

## Skills browser and actor-scoped favorites (0.2.44)

The user approved improving R Skills navigation without changing combat rules.
Use Favorites/All/Weapon Arts/Attack/Healing/Buffs/Debuffs categories derived from
the actor's real known/granted skills and native metadata; categories may overlap.
Keep All complete and order favorites first, then stable skill ID. Restore the
remembered tab; with no remembered tab, choose Favorites when saved favorites
exist and All otherwise. Retain actor-scoped favorites/category/query/
selected skill in application settings, without changing original game data.

PC row click/Enter invokes the actual Combat skill-use authority directly.
Unavailable skills remain inspectable, favoritable and assignable; refresh actual
effective costs, seals, equipment/target/cooldown restrictions and reasons.
F toggles the selected favorite. Q opens the separate quick-slot assignment
picker. PC Slash or clicking the Search field focuses Unicode/IME input;
Enter/Escape commits and blurs only,
consuming the input edge so typing cannot cast, favorite or assign. Clear resets
the query. VR retains visible category/Favorite/Quick-slot controls with native
trigger/A and stick navigation; do not require keyboard text entry in VR.

Wide layouts show all seven full category tabs. Compact layouts show the full
active label and previous/next category arrows; retain left/right navigation.
Show two selected native skill-description lines and retain the complete long
description through profile paging, rather than modifying or truncating source
metadata. Search commit consumes its input edge; only a fresh Enter may use a skill.

Retain native game window/cursor/icons and the live SkillProfile during browsing
and assignment, its safe paging and state/map/leader/async-face ownership guards.
Do not introduce smart recommendations, synthetic stat bonuses or bypasses of
normal combat recovery/costs. Keep responsive PC/VR layouts and four-language
player guides. Regression fixtures use synthetic data and input; no original
game files or player saves are changed. No physical-headset playtest is claimed.


Local 0.2.44 gates: 1,154 JavaScript tests pass (35 added: 19 browser model/input,
15 real UI/Input/Three integrations and 1 profile/shared-recovery consistency case),
ESLint, production build, Ruff, 8 packaging and 7 Python protocol tests. Browser
labels were checked in all 4 supported languages. Desktop visual checks cover
search/favorites/native descriptions at 1020x1004 and the stacked 640x720 layout;
physical-headset testing is not claimed. The screenshot uses an isolated copied
character and intentionally pinned favorites, never a gameplay save write.
Inspection retains all original cost/cooldown/target/action authority.

Current source comparison: runtime 2b522bb715af9e22ddab4aa3cc7bb1cbaf435e9c (0.2.44),
48 originals retained, 15 unchanged after import moves, 33 modified, 46 new and
0 missing; 4,327 added/941 removed lines in modified originals after import
normalization. Earlier screenshots and source labels retain their historical pins.

## R actions using owned weapon arts (0.2.45)

The user approved showing arts from owned unequipped weapons in R and using a
compatible source for that action before resuming the usual loadout. Candidate
sources are the party bag and current actor's equipment, not storage or another
actor's equipped gear. Use native weapon skill grants and required weapon types;
include main-hand weapons and offhand combat gear (guns/shields). Prefer the
currently usable equipped source. When a swap is needed, use the highest owned
+N refinement within the same native family, otherwise a deterministic eligible
source. Never substitute an unrelated family merely because its ID is larger.
Respect equip permissions, fixed/sealed weapon slots and other-slot compatibility,
including dual-wield/shield effects. Reject before payment when no valid source
or target exists; keep native seals, HP/MP/TP costs, cooldowns and action recovery.

Keep the real actor identity and equipment/inventory records unchanged. Use the
action-scoped equipment overlay in game/actor-equipment.js with bounded cleanup;
combat/menu-weapon-skills.js supplies the preview/action source context. Preserve that
source's parameters and traits through repeats, projectiles and automatic follow-up
callbacks, restoring the normal lookup after each scoped evaluation. Do not learn
the borrowed skill, transfer inventory, serialize temporary gear or save it as the
normal loadout. Preview must remain free of resource and state changes.

Rows show the original source weapon icon/name, availability and source-aware
skill costs; source names participate in search. The main profile retains the
normal current-equipment resources/parameters, with the selected action's weapon
and costs explained separately. Keep the Q distinction based on real allSkills:
learned/currently granted skills remain normally assignable even when their R
preview needs another weapon or use is blocked by costs/cooldown. Only an art
absent from real allSkills and borrowed from an unequipped source is R-only;
explain that equipping the source makes it available for normal assignment.
Quick slots retain their existing equipped-weapon rules. Do not claim a held-model
swap without implementing and verifying it. Keep synthetic regression fixtures,
private original-data audits and player saves separate. No physical-headset
playtest is claimed. Four-language player guides explain controls and sources.

Native Break grants retain preparation followed by the next real hit, with the
original three-second latch expiry. Retain the action source through that latch;
consume it on the hit and release it on expiry or disarm. Do not turn preparation
into an immediate hit or keep the borrowed source active after cancellation.

Retire rebuilt held groups by disposing each owned geometry/material once;
never dispose shared textures or controller hands. Source selection must not
duplicate a weapon equipped in another slot without a real bag copy. Both the
PC/VR source-to-normal graphics lifecycle and the dual-wield inventory case are
covered by real runtime regressions.

Local 0.2.45 gates: 1,194 JavaScript tests pass (30 new runtime and10 UI cases),
npm lint/production build, Ruff,
8 packaging and7 Python protocol tests. Desktop native-asset checks cover the
Drake Sword+5/Dragon Shockwave source preview at1020x1004 and640x720. The public
source screenshot is docs/screenshots/weapon-skills-0.2.45-owned-arts.png. No
physical-headset playtest is claimed; original game files and player saves remain
unchanged. Release/source-comparison updates remain a separate final step.

Current source comparison: runtime a9a4a727e2a6ae911dc2abb5181823d8e31bdde1 (0.2.45),
48 originals retained, 15 unchanged after import moves, 33 modified, 48 new and
0 missing; 4,465 added/963 removed lines in modified originals after import
normalization. Earlier screenshots and source labels retain their historical pins.

## Paused skill cooldown clock (0.2.46)

The user reported that skill cooldowns elapsed while R Skills paused the world.
Absolute G.time deadlines must account for paused gameplay consistently in both
the displayed remaining time and action eligibility. Synchronize the cooldown
clock before paused reads and before every fresh deadline write, including
stage/root cooldowns and alternate cast paths. Shift existing deadlines only
for their owned paused interval; never retroactively add the earlier pause to
a deadline just created in the menu or apply the same elapsed interval twice.
Keep native skill durations, HP/MP/TP costs and shared action/cooldown authority.

The user's clarified scope includes shared action recovery. This supersedes the
earlier menu-origin UI-clock exception: remove pauseRecovery:false for menu
actions, and freeze native skill deadlines plus shared active/recovery/field
timers while the world is paused. An accepted action-consuming support skill
(healing, buffs and similar effects) returns to gameplay so recovery progresses;
reopening R pauses the remaining recovery again. Pure out-of-combat utility may
stay open. Rejected uses must leave resources, recovery and the menu untouched.
Keep native per-skill duration, shared recovery and burst-tail rules intact.
Use synthetic regressions for paused status reads, accepted support returning
to gameplay, reopening R during recovery, rejected uses, fresh writes, resume
boundaries and stage/shared deadlines. No original files or player saves are
changed, and no physical-headset playtest is claimed.

Local 0.2.46 gates: 1,205 JavaScript tests pass (11 new cooldown/real UI cases),
ESLint, production build, Ruff, 8 packaging and 7 Python protocol tests. Tests
cover actual PC R/VR menu paths, paused/resumed native and shared recovery,
new deadlines during pauses, repeated reads, stage clocks, authored reductions,
rejected casts and accepted support returning to play. Core frame branches
that skip Combat.update during headset-away or map loading still synchronize
paused deadlines. No player saves/original records are changed; no physical
headset playtest is claimed. Earlier screenshots retain their original versions.

Current source comparison: runtime 4a82c174e1a17aab689dea8df17866619b45fd9c (0.2.46),
48 originals retained, 15 unchanged after import moves, 33 modified, 48 new and
0 missing; 4,493 added/970 removed lines in modified originals after import
normalization. Historical screenshot labels and pins are unchanged.

## Repeated UI and world work (0.2.47)

The user requested overall performance improvements. Keep gameplay, live skill
authority and original artwork intact; measure specific workloads rather than
claiming an FPS or physical-headset improvement from helper timings.

UI.update performs one complete Skills-browser row refresh before input, then
refreshes the selected profile after input without repeating every skill plan.
Query/category/favorite/use handlers still refresh their changed rows immediately.
Real casts perform fresh authority checks; no status is cached across frames.
Position the HTML search field once after final panel placement. Preserve native
costs, cooldown pauses, same-frame profile selection and ownership cleanup.

The synchronous menu planning scope shares normal-gear known IDs, owned-source
enumeration and per-source equipment compatibility only for that rows call.
Equipment overlays still evaluate their own grants, features and costs; never
substitute normal-gear known IDs for the action overlay's skill availability.
Do not cache actual-cast plans, actor statistics, costs, resource levels, seals,
states or cooldown authority across frames. Retain source-context cleanup.

A private synthetic probe ran actual UI/Input/Combat with no-op canvas drawing
for 30 updates. Its local CPU workload samples were:

| Known skills / owned sources | Before, ms per update | After, ms per update |
| --- | --- | --- |
| 8 / 0 | 0.578 | 0.589 |
| 120 / 60 | 9.153 | 2.622 |
| 300 / 100 | 32.628 | 6.158 |

Across 30 updates, full row evaluations fell from 60 to 30. The larger workloads'
status-plan counts fell from 10,860 to 5,460 and from 24,060 to 12,060. The small
workload was essentially unchanged; stable panels requested no new texture
uploads in either run.
These local CPU workload samples do not measure rendering, GPU time, FPS or VR
hardware. The private probe and synthetic inputs are not shipped game data.

Two real UI/Input/Three regressions cover bounded row/status/search-position
work with unchanged canvas commits, plus MP changes during confirmation to
retain fresh rejection and same-frame profile feedback. Existing browser,
profile and menu coverage remains 79 passing focused cases, with owned ESLint
checks clean.

World CPU changes reuse static exit-route analysis while observing map/page/list,
common-event and nested route/fall dependencies. Active page, erase, movement,
floor and loop behavior remain live. Tile-picture grouping watches member,
character, mesh and metadata identities plus map/mapInfo callbacks and tileset
identity, retaining late-art and same-metadata replacement behavior. Nine new
synthetic regressions plus 24 existing cases pass; owned lint is clean. Private
local helper medians changed from 0.4451 to 0.0089ms for 20 exits with 1,000
commands and from 0.2635 to 0.0152ms for 1,000 static tile events. These CPU measurements do not
establish a frame-rate gain. Combined release gates and source comparison are
recorded after final validation.

The original 32-tile batches described in this measurement now use
[density-dependent sizes](#visibility-under-destruction-and-rewind). Ordinary
and billboard buffers below 2,048 complete quads stay together. Keep full quads and
every attribute/index, shared materials/atlases and original collision/floor
data. Ordinary bounds contain every actual vertex; billboard bounds contain
all cylindrical rotations around native centers, including wide canopy edges
and translated loop copies. Standing-picture merging is unchanged. Dispose
owned chunk geometry once and shared materials/textures once through map teardown.

Ten geometry regressions cover attribute/triangle preservation, threshold
boundaries, wide/tall geometry, yaw/frustum/loop cases, real map build/collision
and resource disposal. A private read-only native-asset Map161 replay compared
the exact same scene/camera/time before and after culling at six yaw/pitch
headings at 1280x720: every RGBA pixel matched. The north-facing example reduced
submitted triangles from 166,384 to 90,728 and draw calls changed from 51 to 55.
Choose coarse batches to limit extra draws; do not claim all viewpoints or
devices gain the same amount. Original artwork and visual quality are unchanged.

The read-only initialized-character browser comparison measured UI CPU work
around 30ms before versus 7ms after per frame, across 240 measured frames after
warmup. This includes real canvas/WebGL presentation and fresh skill checks;
it is still a local sample, not a headset or universal FPS benchmark. Original
game files, player saves, private controls and audit records remain excluded.

Local 0.2.47 release gates: 1,228 JavaScript tests pass (23 added), ESLint,
production build, Ruff, 8 packaging and 7 Python protocol cases. No physical
headset playtest is claimed. Historical screenshot labels/pins are preserved.

Current source comparison: runtime 457d5c625cbe95480d4004c7a1df9c22e9ee1df6 (0.2.47),
48 originals retained, 15 unchanged after import moves, 33 modified, 49 new and
0 missing; 4,593 added/980 removed lines in modified originals after import
normalization. Historical screenshot labels and pins are unchanged.

## Scripted battle movement and shared duel countdown (0.2.48)

Lindamea's native pre-battle backstep route decelerates the player through speeds
6/5/4/3/2 and leaves the final speed until its post-battle restoration. Native
battles do not use free map movement, but this port applied that speed to real-time
locomotion, reducing normal movement to one quarter. Retain raw forced-route speed
and capture the previous free speed only for player routes containing positional
movement and speed commands in the owning interpreter tree. A battle consumes its
valid scene snapshot. PC/VR free locomotion may use it only during that active
battle; completed battles, different characters and later speed writes invalidate
it. Native speed-only choices, including Dodo Normal/Fast, stay authoritative even
when writing the same value. Do not clamp all battles to a fixed normal speed or
alter AGI, guard, sprint or boss balance to hide a cinematic carry-over.

The shared immortality countdown uses actual player/enemy state timers and the
existing timed shared Death-immunity criteria. It owns no clock or independent
120-second deadline. Keep combat pauses, state removals and battle/world ownership
authoritative. Paint a compact localized row below enemy HP, with the native state
icon when available; preserve status-effect rows and reuse the nameplate texture.
No native game records, actual player saves or private replay helpers are shipped.

Local verification: 1,249 JavaScript tests pass (7 scene-speed and 14 countdown
regressions added), ESLint, production build, Ruff, 8 packaging and 7 Python
protocol tests. The private read-only native intro replay ended at raw speed 2
with free-combat multipliers 1/2 for pre-scene Normal/Fast rather than 0.25.
Separate synthetic PC and VR camera-projection previews retained the compact
HP/timer/effects layout; pausing held the same actual lifetime across views.
These are automated/projection checks, not a physical-headset playtest.

Current source comparison: runtime 482765132b87c20bed6e4497f88607cd2f1be6d1 (0.2.48),
48 originals retained, 15 unchanged after import moves, 33 modified, 50 new and
0 missing; 4,649 added/982 removed lines in modified originals after import
normalization. Historical screenshot labels and pins are unchanged.

## Queued Bonus Action skills in R (0.2.49)

The user explicitly chose selecting several skills in R, then closing R to cast
them in order. Show earned count and queue capacity with native source/attack
icons when available, plus Remove last, Clear and Cast controls. Keep every queued
native name/icon accessible through the profile pages. Do not roll, pay, apply
effects, consume extras or serialize drafts during selection. Without extras,
retain the existing single-cast path. Dodge, Break preparation and ineligible
utility cannot join a draft or silently cast and discard its contents.

Draft capacity is the actual earned follow-up count, not one plus that count or
an estimate from feature61 probabilities. R/Cast commits the plan; Esc/Back or
leaving the Skills menu cancels an uncommitted draft. Released actions dispatch
one at a time in gameplay, retaining their active/repeat tails, source equipment,
native costs and cooldowns. Every actual cast freshly rechecks effective stage,
skill ownership, equipment, eligibility, resources, target and extra-action
authority. Invalid uses stop the remainder; never fall back to a new normal roll
when earned actions disappear. The final bonus retains normal trailing recovery.

Menu/headset/cutscene pauses freeze execution and existing clocks. Actor, state,
map, map ID, generation and manager epoch own the transient queue. Death, world
replacement, source loss and encounter completion invalidate it and pending work.

Bonus ownership synchronization reads the actual normal loadout, so a temporary
borrowed weapon cannot erase earned actions. Action tickets still capture that
action's real feature61 sources before the normal-loadout synchronization. Their
own sources govern a base action's roll, including borrowed-only sources; bonus
tickets never reroll. Genuine normal-source removal changes the epoch and rejects
stale completions. Preserve source-specific damage, costs and equipment cleanup.

Local 0.2.49 gates: 1,287 JavaScript tests pass (38 added), ESLint, production
build, Ruff, 8 packaging and 7 Python protocol cases. Tests exercise actual R
keyboard and footer dispatch, free planning and cancellation, paused/resumed
sequential casts, capacity and native restrictions, final recovery, fresh costs,
cooldowns/targets/stages, every ownership invalidation and both directions of
borrowed-weapon feature61 sources, plus PC/VR/compact layouts and four locales.

Private visual QA uses a copied save and original Map101/portrait/icons read-only,
with exactly two synthetic guaranteed feature61 sources in memory. Real manager
begin/complete earns two extras and actual queueMenuSkill plans the two native
skills. Desktop/compact/VR projection controls and native Queue hints were checked;
field dispatch is covered by tests, not advanced by that capture harness. Private
controls/captures and original records are excluded from releases. No actual save
or achievement writes, and no physical-headset playtest is claimed.

Current source comparison: runtime b3560c989ed76ea59bc71d0900c985c4348910e6 (0.2.49),
48 originals retained, 15 unchanged after import moves, 33 modified, 50 new and
0 missing; 4,757 added/982 removed lines in modified originals after import
normalization. Historical screenshot labels and pins are unchanged.

## Battle Skills and exploration-menu restrictions (0.2.50)

Grand Guignol's original approach (Map372/event15) runs Change Menu Access with
parameter 0 before transferring through Map373 into the Map374 autorun battle.
The flag is already set on the first attempt. VX Ace checks menu_disabled when
calling the exploration menu; its battle commands remain separate. The R guard
incorrectly rejected that flag even during an actual unfinished battle, while
the ordinary battle-menu path already allowed access.

R may ignore the exploration-only flag when CombatSystem.inCombat identifies an
unfinished local battle. Do not clear or serialize a replacement for the native
flag. Other guards, including active dialogue, interpreter scene waits, transfer,
death, shops, prompts and victory handling, remain authoritative. Once the battle
ends, the exploration restriction applies again. Never special-case a boss ID.

Synthetic regressions execute the real Change Menu Access and Battle Processing
commands, use actual R keyboard updates and live CombatSystem battle ownership,
and verify reopening/switching/closing Skills plus post-battle restrictions.
Original event records and player saves are read-only and excluded from tests
and distribution. No physical headset or full boss playthrough is claimed.

Local 0.2.50 gates: 1,295 JavaScript tests pass (8 added), ESLint, production
build, Ruff, 8 packaging and 7 Python protocol cases. An in-memory module-loader
probe restoring only the old menu guard fails the new actual-R battle-access
regression; the fixed guard passes. No checkout rollback, native event edits,
actual save writes, achievement writes or physical-headset playtest occurred.

Current source comparison: runtime 5cd0ffe2d2c4ad9b0be8c3db46a2a8ad10248858 (0.2.50),
48 originals retained, 15 unchanged after import moves, 33 modified, 50 new and
0 missing; 4,759 added/982 removed lines in modified originals after import
normalization. Historical screenshot labels and pins are unchanged.

## Combat and event fidelity audit fixes (0.2.51)

The read-only native-script audit identified nineteen runtime defects plus a
skipped movie command. Synthetic public regressions exercise production paths;
private native scripts/databases/maps/saves stay outside Git and distribution.

Combat invocation: use the final native critical multiplier table rather than
an earlier overwritten method. Preview computeDamage never rolls. Executed
critical-enabled damage rolls CRI plus the deliberate gesture bonus, then CEV;
direct/R/projectile and reflected/companion paths share these semantics. Repeats
roll HIT/EVA/CRI/CEV independently, including after a first miss. Only normal
attacks inherit feature34 extra attacks. Followups multiply native random scope
count by authored repeats. Physical direct and ranged arts invoke native CNT;
the original custom counter still applies the incoming strike before answering.
MRF precedes substitute selection; the selected substitute alone rolls HIT/EVA.
Companion reflection targets the actual caster, with no recursive reflect/counter.

Action choice: an already-ready normal action preserves the earned Bonus Action.
Queued extras explicitly preferBonus and may never silently become normal casts.
Enemy usable selection checks type42, skill44, resources, and base/state feature61.
No usable native action means no invented basic attack. Confusion restriction1
forces normal hostile attacks with real melee/projectile/cost routes, suppresses
manual actions, guard and dodge, and clears prepared/queued actions. Free look,
locomotion and R inspection remain real-time adaptations; never rotate a headset
to simulate confusion. Preserve authored forced-action semantics separately.

GameplayDelay replaces wall-clock action tails. Validate map object/id, state,
actor and combat generation; explicit battle validity includes the current
co-op puppetBattle, not just local battles. Ended battles and invalid owners
cancel rather than leak attacks into the next scene. New jobs do not reenter a
flush; optional cancellation cleanup is exactly once. R/dialogue/tracking-away
pauses these tails and absolute NPC/companion cooldowns. Original committed
wave/ground effects keep their deliberate alive/death behavior while ownership
is active. Companion stateTimerRemaining belongs to the actor, refreshes on
reapply, and survives JSON/native import and AllySystem resets. Removed states
cannot retain timers. Local inspection stops map/side/troop interpreters, forced
routes and the native timer; co-op guest inspection cannot pause host-owned
world logic. An identified original B/Erase viewer advances only its owning
interpreter through authored waits while menus suspend every other world clock.
Map/state/page/list/execution changes, native erasure and a finite budget clear
that cancellation; never advance unrelated routes, timers, events or scenes.

Nested choice confirmations use a stack and restore merged group metadata.
Original Play Movie c261 waits on an owned MoviePlayer handle. Invalidation,
transfer, title, game over, skip and playback failure release the wait, media,
textures, workers and audio context. PC uses a contained full-window player;
VR uses a stationary aspect-correct screen with Play/Skip controls. Freeze while
tracking is away; preserve the world's presentation after playback. Consume
keyboard/mouse/XR/grab edges so transition input cannot become an attack.
Chromium Theora fallback is pinned ogv1.9.0 loaded only when needed; Vite ships
the minimal Ogg/Theora/Vorbis/Opus workers/WASM and their licenses. Resolve
original Movies assets read-only; never bundle or transcode game assets into
the release. No runtime CDN or codec download, no private game/save writes.
Player-facing controls cover all four supported locales. No physical-headset
playtest or exhaustive playthrough is claimed.

Local 0.2.51 gates: 1,382 JavaScript tests pass (87 added), ESLint, production
build, Ruff, 8 packaging and 7 protocol cases, plus Windows launcher checks.
Private native-script replay confirms C0-C6 combat outcomes from the parsed
final difficulty table; both installed Theora videos decode in isolated Chrome
with no playback/network errors. Concurrent movie commands wait without
replacing active playback; waiting picture controllers complete only their own
native cancellation. No original game/save/account writes or headset claims.

Current 0.2.51 runtime source comparison: c17176beccfbd0b1e7008a7ecd2810622d6852ca; original upstream ZIP
commit d39c2afd830c7be7fbbe2a86380f9c490e377bf7, SHA-256
fc161fb7ef0cc754991d56ba872eeef0cbba84d5d7bf7cab21089da1aec2b770.
The content comparison retains all48 original modules:
15 unchanged after import moves,
33 modified, 55 new fork runtime modules,
0 missing; modified-original summary +5134/-1064.
The literal public diff retains moved import-path changes. Historical image
versions, source pins and upstream/fork labels remain unchanged.

## Confusion action lifetime and recovery ownership (0.2.52)

After Rampage38 ended, the first delayed melee callback stopped but its already
scheduled normal repeats, automatic followups and ranged burst callbacks did
not check the state again. The long forced burst's shared active/recovery and
ranged gates also survived the cure, making manual skill use remain blocked.
Do not fix this by deleting native states, timers, skill cooldowns or saves.

Each forced attack captures the live application of the restriction1 state in
an ephemeral WeakMap token. Reapplying a still-active state refreshes it;
remove/cure, resistance refresh and Recover All discard its token. A later
application cannot revive earlier queued actions. Save JSON remains unchanged.
Propagate this context through forced melee repeats, followups and unlaunched
normal/native gun rounds. Already released projectiles retain normal flight
and impact; their extra followups still respect the originating state lifetime.
Do not attach this cancellation to independent enemy counter responses.

Only the latest accepted forced action owns confusionAction. Any newly accepted
manual action takes ownership of shared recovery, so stale cleanup cannot erase
its delays. An expired forced owner releases only its shared gates, animation
and remaining burst; paid native skill cooldowns remain authoritative. Actor
state expiration runs before queued tails and forced dispatch, preventing one final automatic
shot on the frame that removes the state. Reset clears transient ownership.

Eight production-path regressions reproduce and verify melee repeats/followup,
both gun burst forms, cure/reapply between frames, immunity/Recover All identity,
manual skill recovery ownership and timed expiry ordering. The previous source
fails four new regressions; all1,390 JavaScript tests pass after the repair.
Original game records and player saves are read-only; no headset playtest claim.

Current0.2.52 source comparison: runtime 8a0054bb772f701f51893e37fc04e6d3a0dfce01, actual upstream ZIP
d39c2afd830c7be7fbbe2a86380f9c490e377bf7; all48 original modules retained,
15 unchanged after import moves, 33
modified, 55 new fork modules, 0 missing;
modified-original summary +5174/-1069.
The public literal diff retains import moves; historical screenshots keep their
exact previous source pins. Local1,390tests, ESLint, build, Ruff,8packaging and
7protocol cases passed. Windows distribution gates also run in CI.

## Upstream integration (0.2.53)

Integrates all eleven upstream commits after d39c2afd830c7be7fbbe2a86380f9c490e377bf7
through 938b527835b6abbc9d2a55ce91ea5df85b0acbe6 (2026.10.24-5). The merge records
upstream ancestry and combines each changed module with the fork implementation;
do not replace the fork with the flat upstream app or bundled executable.

Preserve R Skills/profile/favorites/borrowed arts/queued Bonus Actions, native
action eligibility, independent repeats and Confusion lifetime, gameplay-owned
delays, save import/manual-save validation, desktop/VR transitions, translucent
HUD/navigation, terrain classifications and original asset precedence.

Adapted upstream systems include weapon-weight VR lag, PC chained cuts/thrusts,
buffered attack/dodge input, stamina and PvP poise/bounce, Lindamea attack/audio
changes, lift routes and university terrain, multiplayer chat/Opus voice/shared
loot/world-server administration, Russian, native fonts/window tone/scroll text,
distance-scaled labels and two-line item descriptions. Existing equivalents
replace upstream minimap.js (navigation-map.js), mouselook.js (Input's validated
pointer/dialogue input) and rmwindow.js (window-skin.js). No duplicate UI/menu or
mouse-filter system is installed. Never ship upstream __pycache__ or game data.

Quest entry removes the optional layers request and masks misleading
XRSession.renderState.layers only when neither required nor optional features
explicitly requested layers. Retain the exact native XRSession identity and the
synchronous click request. A sealed incompatible property fails cleanly before
renderer attachment. Connection deadline is 180 seconds. Existing cancellation,
late grants, reference-space fallbacks, GPU recovery and desktop restoration
remain authoritative. No parallel requestSession workaround is permitted.

Analog triggers/grips use 0.6/0.35 press/release hysteresis. World squeeze events
retain their between-frame buffering; poll-only analog grips share thresholds
without replaying held grips through menus, source replacement or XR transitions.
Rejected Dodge presses cannot be buffered through native seals or Confusion.
PvP stagger/protection/fight deadlines and worn-poise age pause with R/headset
inspection just like skill recovery; resumed gameplay advances them normally.
PC shield presentation fits narrow camera views but retains the previous actual
guard interception point; VR continues using the physical shield position.

Chat typing blocks gameplay keys/movement/attacks. Voice uses explicit microphone
enablement, bounded packet/decode queues and stale-session/device guards. Ending
or muting stops playback. A real Chrome155 synthetic-oscillator smoke exercised
MediaStreamTrackProcessor, Opus AudioEncoder, wire transport, AudioDecoder and
playback without opening a hardware microphone. Private loopback tests use three
actual TCP clients for map-local voice, global chat and world administration.

apps/engine pins exact upstream C# source, repository path, raw Git byte hashes
and LF-normalized source hashes. Windows validates and compiles it, producing
engine-build.json binding that binary to its source tree and upstream commit.
New packaging requires the generated engine and matching provenance; the legacy
vendor EXE is only a historical verification fixture. Do not claim the compiled
binary equals the publisher's EXE hash. Existing discovery/themed bootstrap,
repository-derived updater, original-game read-only behavior and Steam bridge
remain in the wrapper. CI shares the same compiled engine artifact across both
package jobs. Source-engine tests serve only synthetic temporary archives/files.

Local gates: 1,450 JavaScript tests, ESLint, production Vite build (all four voice
icons bundled), Ruff, 14 Python protocol cases, 13 packaging cases, wheel build
and 265 Windows native checks passed. Native checks include 13 source-engine
loopback/API/archive/Unicode/isolation cases and 102 update/actual EngineHost
checks. Local Inno compiler is unavailable; CI must complete installer build,
manifest/upgrade/uninstall/save-retention checks before publishing. No physical
Quest/headset, WAN or microphone-hardware playtest is claimed. No original game
files, player saves or Steam achievements were changed for validation.

Current0.2.53 runtime pin: 27a4434a05b12943b6e975ff6d5b0ad48ae19429. Literal
diff and machine-readable pairs in docs/screenshots/upstream-20261024-* compare
actual upstream938b527 source against that committed runtime:59 modules covered,
17 unchanged after import normalization,39 modified,3 explicit adapted-equivalent
pairs,57 extra fork modules; direct-match modifications +6346/-2911. Historical
0.2.25 screenshots and earlier0.2.52 diff remain explicitly labelled and pinned.
