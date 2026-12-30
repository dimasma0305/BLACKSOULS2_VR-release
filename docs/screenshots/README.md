# Gameplay screenshots and upstream comparisons

## Around Wonderland

| Abandoned Station Hanover | Billingsgate Fish Market |
| --- | --- |
| ![A twisted tree and a creature on the edge of the clearing](hanover-clearing.jpg) | ![Stalls beside the wet street at the fish market](billingsgate.jpg) |
| **Liddell Cemetery** | **Lutwidge Town** |
| ![The chapel tower above the two sloping roofs](liddell.jpg) | ![The open lane below the iron grate](lutwidge.jpg) |

### The alley roof in Lutwidge Town

| Supported | Last bracket gone | Rewound |
| --- | --- | --- |
| ![The awning over the alley](awning.jpg) | ![The sky above the open alley](awning-fallen.jpg) | ![The awning and wall restored](awning-rewound.jpg) |

These are Windows Electrobun captures from the scenery work leading to
[v0.2.63](https://github.com/dimasma0305/BLACKSOULS2_VR-release/releases/tag/v0.2.63).
The Hanover and Billingsgate views come from earlier builds in that series.
The cemetery and Lutwidge views show the final scenery changes. An isolated
WebGPU session removed the four supporting wall sections in sequence, then
rewound the collapse. The game rendered the scene at 1264 × 761. The capture
tool saved these previews at 600 × 360.

[Back to the story guide](../../README.md#in-the-story)

## Sandbox destruction and rewind

### The view across the lake

| Before the cast | Explosion |
| --- | --- |
| ![The tower under the stars, seen across the water](sandbox-shore.jpg) | ![A column of fire reflected in the lake as masonry lifts off the ground](sandbox-shockwave.jpg) |

The two shots above share a viewpoint and show the same cast with ATK and MAT
set to 78. The [closer view of Explosion](sandbox-explosion.jpg) comes
from a separate run with both stats at 180.

### One tower, two strokes

| Cleave | Collapse |
| --- | --- |
| ![Two strokes intersect on the tower](sandbox-cleave.jpg) | ![The top section slides away from the remaining stonework](sandbox-collapse.jpg) |
| **Rewinding** | **Restored** |
| ![A roof section travels back toward the tower](sandbox-rewind.jpg) | ![The tower and wall are back in place](sandbox-restored.jpg) |

All four frames come from one run with ATK and MAT at 300. The camera stays
in place while the tower falls and Time brings it back. The sandbox ended
the rewind with all 10,686 stones standing again.

These are direct 1920 × 1080 captures from the Windows desktop client on
WebGPU, built from main after v0.2.59. An isolated test session set the
view, stats and spell inputs with Free magic enabled. The game rendered
the effects, debris and HUD. Story saves and achievements were untouched.

[Back to the play guide](../../README.md#cut-a-tower-in-half-then-put-it-back)

## Story encounters

| Abandoned Station Hanover | Carroll River |
| --- | --- |
| ![An enemy in the shade left of the tree at Hanover](story-hanover.jpg) | ![Mi-Go faces the player with Fungi from Yuggoth farther down the bank](story-mi-go.jpg) |
| ![A curved pink warning appears as the enemy at Hanover winds up](story-hanover-swing.jpg) | ![Mi-Go flashes red and a narrow pink strip marks the attack path](story-carroll-river.jpg) |

Watch the pink markers on the ground. At Hanover the warning curves around
the tree. At Carroll River it runs straight down the bank. Living enemies,
NPCs and companions use their original 2D artwork in the 3D world.

### Inside Library Dream

| By the firepit | Main menu |
| --- | --- |
| ![The HUD and minimap beside the bookshelves](story-library.jpg) | ![The character portrait and main menu over the same scene](story-menu.jpg) |

Open [Weapon Arts](story-weapon-arts.jpg) to see how the Skills menu lists
Dragon Shockwave and the Drake Sword+5 it borrows from the inventory.

These seven 1920 × 1080 screenshots come directly from the Windows WebGPU
client built from [`1f52df1`](https://github.com/dimasma0305/BLACKSOULS2_VR-release/commit/1f52df1133c8ffdc7cbd2896d768636f8562150b).
An isolated session used a level 38 test character on the story maps.
The capture script positioned the player, triggered the Mi-Go encounter
and selected the menus. The game rendered the enemies, warnings and HUD.
No personal saves were used.

[Back to the story guide](../../README.md#in-the-story)

## Owned weapon arts preview (v0.2.45)

[R Weapon Arts](weapon-skills-0.2.45-owned-arts.png) shows Dragon Shockwave from
an owned Drake Sword+5 while the copied character keeps their normal equipment.
The original portrait, skill/equipment icons, window skin and library scenery
come from the selected installed game. The selected action shows its source,
MP cost and automatic return explanation beside the normal character profile.
This is an isolated in-memory UI preview, not a combat victory or an upstream
comparison. No original records, player saves or achievements are written.
No physical-headset playtest is claimed.

## Skills browser preview (v0.2.44)

[Skills favorites and live profile](skills-browser-0.2.44-favorites.png) shows the
current source renderer with an isolated copy of an initialized character and
original-game portrait, window skin, icons and library scenery. Skills are pinned
through the browser's real search/favorite controls. The image demonstrates
categories, per-row resource/status details, direct use, separate assignment and
selected descriptions beside the existing profile. No gameplay saves, original
game records or achievements are written. This is a standalone menu preview,
not a boss victory or an upstream comparison. No physical-headset playtest is
claimed. The earlier v0.2.43 domain example remains below with its original label.

## Skills profile preview (v0.2.43)

[Skills and character profile](skills-profile-0.2.43-domain-example.png) uses the
current source renderer with a copy of an initialized save and the installed
game's original portrait, window skin, icons and library scenery. The original
Heavenly Beast Domain state is applied only to the isolated in-memory character
to demonstrate effective ATK/MAG suppression and the healing-reversal warning.
It is a standalone interface preview, not a boss victory or an upstream comparison.
No saves, achievements, game records or renderer functions are changed by the
capture controls. The image follows the browser's1020x1004 viewport; the runtime
source is pinned in the comparison section below. No headset playtest is claimed.

## Earlier gameplay previews (v0.2.33)

These archived screenshots use the v0.2.33 production renderer at runtime commit
32bd81b1dd6d81416a0f2858dbd78a8f0edac82b with a level 54 character and the
selected original-game portrait. The paired v0.2.25 comparisons below retain
their original capture state and labels.

- [Forest exploration with player portrait](gameplay-0.2.33-forest.png)
- [Library Dream HUD and minimap](gameplay-0.2.33-hud.png)
- [Carroll River combat and Sleep](gameplay-0.2.33-combat.png)
- [Original-style menu with full portrait](gameplay-0.2.33-menu.png)

These examples were staged in an isolated session reading an initialized save.
Private controls position the camera, change areas, invoke owned actions and
pause for capture; the production renderer, lighting, materials and HUD drawing
remain unchanged. The combat example uses owned Fairy Powder through the normal
quick-item/projectile path, applying the original Sleep state to a real enemy.
Enemy health, names and status icons are game-rendered, not image overlays.
The forest capture is1280x720; the other captures are1022x1004, following the
browser's current viewport. No original game files, saves or private controls
are distributed; these are application screenshots, not headset playtests.

## Paired upstream comparisons (v0.2.25)

These comparisons run two different clients against the same locally owned game:

| Client | Verified source |
| --- | --- |
| Lobewarms upstream | Original 2026.10.18-1 release ZIP at commit d39c2afd830c7be7fbbe2a86380f9c490e377bf7 |
| Community fork | Version 0.2.25 runtime at commit 786bdba1df20d78dddc5163e5ca4fcb08f3bb4b1 |

All 60 upstream app files were verified byte-for-byte against the published ZIP.
The clients keep their own rendering, lighting, screen tones, geometry and UI.
Both use a 1280 x 720 viewport, the same starting map/tile, north-facing camera
and 0.12-radian pitch. Camera height follows each client's own terrain.

Private capture controls pause actor logic, match the camera, open the menu and
save the rendered canvas. They do not replace lighting, materials or screen
tones. Debug map launches use their default new-game test state and do not write
saves. These are desktop visual checks, not physical-headset testing.

The direct map launch also skips the opening character setup. Its initial
placeholder actor has an empty portrait name, so the fork's HUD and menu have
no face to load in these captures. These examples do not test portraits from
an initialized gameplay save; no unrelated portrait was substituted.

**Correction:** the earlier red-versus-green pair showed this fork with two
different tone settings. It was not an upstream-versus-fork comparison and has
been removed. Upstream resets the map screen tone to neutral.

No original game asset files or saves are distributed here; the images show the mod
reading a locally owned game. Original game artwork belongs to its rights holders.

## Forest terrain — map 161, tile 26,50

### Upstream d39c2af

![Actual upstream forest: steep vertical green surface and compact HUD](actual-upstream-d39c2af-forest.png)

### Community 0.2.25

![Actual community forest: graded path, regional scenery and desktop HUD](actual-fork-0.2.25-forest.png)

## Desktop HUD — Library Dream, map 101, tile 22,23

### Upstream d39c2af

![Actual upstream desktop HUD in Library Dream](actual-upstream-d39c2af-hud.png)

### Community 0.2.25

![Actual community desktop HUD and circular minimap in Library Dream](actual-fork-0.2.25-hud.png)

## Main menu — same Library Dream view

### Upstream d39c2af

![Actual upstream main menu](actual-upstream-d39c2af-menu.png)

### Community 0.2.25

![Actual community original-style main menu](actual-fork-0.2.25-menu.png)

## Runtime source diff

The current v0.2.53 integration compares upstream2026.10.24-5 at
938b527835b6abbc9d2a55ce91ea5df85b0acbe6 with fork runtime
27a4434a05b12943b6e975ff6d5b0ad48ae19429.
[Read the current literal source diff](upstream-20261024-runtime.diff) or its
[file-by-file source record](upstream-20261024-source.json).

Of59 upstream JavaScript modules,17 are unchanged after relative-import moves,
39 have fork modifications, and3 use existing fork equivalents: minimap to
navigation-map, mouselook to Input, and rmwindow to window-skin. Those substitutions
are explicitly paired in the diff, rather than claimed byte-identical. There
are57 additional fork runtime modules. Modified direct matches contain6,346
added/2,911 removed lines after import normalization. The literal diff retains
import-path changes. The image pairs above retain their original capture pins;
they do not depict the October24 upstream release.

### Preserved v0.2.52 source comparison

[Read the literal JavaScript source diff](upstream-runtime.diff).
It compares original ZIP entries with the committed fork files, matching moved
modules by filename. The diff retains actual import-path changes and normalizes
line endings. It includes new fork runtime modules and is intended for review.
This earlier source comparison is version 0.2.52 at commit
8a0054bb772f701f51893e37fc04e6d3a0dfce01; the captured image pairs above remain
the labelled version 0.2.25 comparison.
The complete PR also contains the launcher, build tools, tests and documentation.

Ignoring relative import-path moves and line endings for the summary only:
48 original modules retained, 15 unchanged, 33 modified, and 55 new fork modules.
Modified original modules contain 5,174 added and 1,069 removed lines after those
import-path moves are normalized.

## Launcher screenshot supplied by the fork maintainer

The supplied image shows the installed community launcher at version 0.2.23
with an update to 0.2.25 available. It shows PC/VR selection, automatic game
discovery, collapsible options and the update button. This is a standalone
community screenshot, not an upstream comparison.

![User-provided community launcher 0.2.23 showing the 0.2.25 update](launcher-pc-0.2.23-update.png)
