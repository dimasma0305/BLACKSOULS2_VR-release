# BLACK SOULS II VR

**Walk through Wonderland in first person. Dodge a boss at the last second, cut a tower in half, then stop time before the roof hits the ground.**

[**Download for Windows**](https://github.com/dimasma0305/BLACKSOULS2_VR-release/releases/latest) · [PC setup](#play-on-your-pc) · [Quest 3 setup](#play-on-meta-quest-3) · [Linux preview](apps/desktop/linux/README.md) · [Gameplay gallery](docs/screenshots/README.md)

![A fireball rises above the red-roofed tower and lights up the lake as the walls fly apart](docs/screenshots/sandbox-shockwave.jpg)

*That's one cast of Explosion, seen from across the lake. With Time, you can stop the stones in midair and send them back into the wall.*

**You need your own copy of BLACK SOULS II.** Play on **Windows with a mouse and keyboard** or use a **PC VR headset**. The mod reads the game from your PC.

This free community fork modifies [Lobewarms’ original VR mod](https://github.com/Lobewarms/BLACKSOULS2_VR-release). It’s unofficial, unaffiliated with the developer or publisher and includes no original game files.

## Your first five minutes

On Windows, run the [v0.2.65 installer](https://github.com/dimasma0305/BLACKSOULS2_VR-release/releases/download/v0.2.65/BLACKSOULS_VR_Setup_0.2.65.exe), select **Play on PC** and click **Launch on PC**. [Other downloads and setup](#download)

- **Play the story.** Explore familiar places at street level. Spot an enemy through the trees, take the first shot from a distance or step in close and time a perfect guard. [See the world](#in-the-story)
- **Try Sandbox.** Give yourself 300 ATK, cut a tower in half and rewind the collapse. Sandbox has its own character and leaves your story save alone. [Try the tower challenge](#cut-a-tower-in-half-then-put-it-back)

## In the story

| Abandoned Station Hanover | Billingsgate Fish Market |
| --- | --- |
| ![A dark creature waits beyond the twisted trees in a clearing at Hanover](docs/screenshots/hanover-clearing.jpg) | ![Fishmongers’ stalls stand in the rain with enemies just off to the left](docs/screenshots/billingsgate.jpg) |
| **Liddell Cemetery** | **Lutwidge Town** |
| ![The cemetery chapel and its belfry stand against the distant castle skyline](docs/screenshots/liddell.jpg) | ![A raised iron grate hangs between two stone towers under the stars](docs/screenshots/lutwidge.jpg) |

Living characters and monsters keep their original 2D artwork. The streets around them have depth. At Billingsgate you can fire through the gap under a market awning, slice through the canvas or pick off a crate beside it. A broken gate still obeys the story's rules.

### What happens if you cut the last support?

| Look up in Lutwidge | Knock out the supports | Rewind with Time |
| --- | --- | --- |
| ![Timber brackets hold a tiled roof over the alley](docs/screenshots/awning.jpg) | ![The roof falls away, exposing the night sky](docs/screenshots/awning-fallen.jpg) | ![The wall, brackets and roof are back in place](docs/screenshots/awning-rewound.jpg) |

In [v0.2.63](https://github.com/dimasma0305/BLACKSOULS2_VR-release/releases/tag/v0.2.63), you can knock out the brackets one at a time or cut straight through the roof.

Try the same experiment by a lake. Blast a crater through the bank and watch the water level drop as the crater fills. **Time** can rewind the water, debris and recent movement. Your HP, loot, kills and quest progress stay as they are.

### Watch for the feint

Aim at an enemy to see its stats before you commit. **Lv ≈30** estimates its strength relative to other enemies.

A pale, paused warning means the boss is [faking you out](docs/game-mechanics.md#boss-feints). Watch for the warning to start filling again. Dodge in the last **150 ms** of an eligible attack, then land a basic hit while your weapon glows cyan for a **1.5× [Dodge Counter](docs/game-mechanics.md#perfect-dodge-and-dodge-counter)**.

In VR, swing with your right hand, hold **left grip** to guard with your shield and press **A** to dodge. On PC, use **left click** to attack, **right click** to guard and **Space** to dodge. [See the attack warnings at Hanover and Carroll River](docs/screenshots/README.md#story-encounters).

Need a moment to line up a shot? Spend stored Bonus Actions on [Time Fracture](docs/game-mechanics.md#bonus-actions-and-time-fracture). Each charge buys two seconds and one action, up to eight seconds. Press **Y** on PC or hold the **left grip** and click the **right stick** in VR.

## Cut a tower in half, then put it back

Open **Sandbox** from the title screen. Find the red roof across the lake. Can you take the top off the tower and leave the arch standing?

| 1. Draw two cuts | 2. Watch the roof slide |
| --- | --- |
| ![Two bright Cleave strokes cross the stone tower](docs/screenshots/sandbox-cleave.jpg) | ![The roof and upper floor slide down a diagonal cut as the wall falls](docs/screenshots/sandbox-collapse.jpg) |
| **3. Wind the fall backward** | **4. Stop when the tower is whole** |
| ![The Time spell draws a detached roof back above the tower](docs/screenshots/sandbox-rewind.jpg) | ![The tower and arch stand intact again while Time is stopped](docs/screenshots/sandbox-restored.jpg) |

*One run, one camera, [10,686 stones back in place](docs/screenshots/README.md#sandbox-destruction-and-rewind). These desktop shots use Free magic with ATK and MAT set to 300.*

1. **Set up.** Open **Tab → Mod tools → Sandbox → Player stats** to match the shots. Press **R** and choose **Cheat magic**. Use **Q** to assign **Cleave** and **Time** to quick slots.
2. **Aim for the stonework.** Ready **Cleave**, then drag with the left mouse button. Try a diagonal stroke just below the roof. Draw up to three lines and tap to cut.
3. **Catch the fall.** Switch to **Time**. Tap to stop the world, then hold to rewind. Release to inspect the frozen scene. Tap again to resume.
4. **Try the opening shot.** Ready **Explosion** and hold until all six circles form. Let go early and the spell fizzles.

### Pick a spell for your build

Press **R** to browse normal skills and [52 solo spells](docs/game-mechanics.md#cheat-magic-and-mp). Try **/** to search or **F** to favorite a spell. The [details panel](docs/game-mechanics.md#navigating-menus) shows how to cast it and how much MP you'll have left.

| Spell | Base cost | What to try |
| --- | --- | --- |
| **Cleave** | 22 MP per drawing | Raise ATK to cut through tougher walls. Cross two strokes to split the same section into quarters. |
| **Explosion** | All your MP, 32 at least | Raise MAT for a bigger impact. You collapse for four seconds afterwards, so give yourself room. It rests for a minute. |
| **Time** | 25 MP + 6 MP per second | Stop the world, then rewind only as far as you need. |

Turn off **Free magic** in Sandbox to practice with costs. In solo play, [regeneration gear](docs/game-mechanics.md#passive-hp-and-mp-recovery) works every six seconds, even outside battle. HP and MP each need their own recovery source.

## Download

Get the **Windows setup EXE** or **portable ZIP** from the [latest release](https://github.com/dimasma0305/BLACKSOULS2_VR-release/releases/latest).
Run setup and open **BLACK SOULS II VR** from the Start menu. For the portable
version, extract the ZIP outside your original game folder and run `BLACKSOULS_VR/BlacksoulsVR.exe`.
The package includes setup and controls in English, Japanese, Korean, Simplified Chinese and Russian.

The [Linux x64 preview](apps/desktop/linux/README.md) bundles Chromium and uses Wine with .NET Framework support for the game service.
Steam Deck gameplay and controller mapping remain unverified. Use Windows for PC VR.

## Play on your PC

1. On Windows 10 or 11, open the app. It looks for BLACK SOULS II automatically and fills in the game folder. If it finds several copies, choose one. If it finds none, click **Browse** and choose the folder containing `Game.exe`.
2. Select **Play on PC**, then click **Launch on PC**. Keep the launcher open while playing.
3. Click inside the game window to use the mouse.

PC play now defaults to the built-in **Electrobun** window with WebView2. On upgrade, your previous browser choice carries over to VR. To use Chrome or Edge on PC, choose it under **Advanced options** and launch. The launcher remembers each mode separately.

| Action | Control |
| --- | --- |
| Move / run | WASD / Shift |
| Look | Mouse |
| Attack / guard | Left / right mouse button |
| Interact | E or Enter |
| Dodge | Space |
| Jump / double jump in solo play | C / C again near the peak |
| Menu / cancel | Tab / Esc |
| Area map | N |
| Skills, favorites and solo spells | R |
| Select the next / previous spell in quick slots | Mouse wheel down / up |
| Time Fracture with stored Bonus Actions | Y |
| Mod tools | F1 while the menu is open |

## Play on Meta Quest 3

1. Connect your headset to your Windows PC using Quest Link, Air Link or Virtual Desktop.
2. Start that VR connection before opening the game.
3. In the launcher, choose your game folder, select **Play in VR** and click **Launch in VR**.
4. Click **ENTER VR** at the bottom of the game window and put on your headset.

The game runs on your PC. A standalone Quest cannot launch it.
To collect a world item, bring your right hand close and squeeze the grip.
An empty left hand can also collect items. Holding a shield keeps its guard control.
Successful grabs give a short vibration. Flick the right stick down for normal
interactions with items, people and doors.
See [all controls](docs/upstream/CONTROLS_en.txt) for the controller buttons.

## More ways to play

<details>
<summary><strong>Skills, favorites and borrowed Weapon Arts</strong></summary>

In **R**, switch categories with **← / →**. **All** includes normal skills and solo spells. Choose **Cheat magic** to see just the spells. Click a star to pin a favorite. **Q** assigns a quick slot.

Click a row or press **Enter** to use a normal skill or ready a spell.
Readying is free. Check the casting instructions, MP preview and recovery on
the right before returning to the fight. The menu pauses skill cooldowns
and action recovery.

**Weapon Arts** includes skills from compatible weapons, pistols and shields
in your bag. The character borrows the item for the action, then returns to
their usual equipment. Costs and delayed hits use the borrowed item's stats.
To assign the skill to a quick slot, equip its source first.

![Dragon Shockwave selected under Weapon Arts with its MP cost and the Drake Sword+5 shown beside the character profile](docs/screenshots/story-weapon-arts.jpg)

*Here, Dragon Shockwave costs 15 MP. The game equips the Drake Sword+5 for the attack and switches back afterward.*

</details>

<details>
<summary><strong>HUD, menus and shortcuts</strong></summary>

| Library Dream | Main menu |
| --- | --- |
| ![The smoking firepit and stacks of books in Library Dream with the HUD and minimap visible](docs/screenshots/story-library.jpg) | ![The main menu open over the same view, with the character portrait, HP and MP](docs/screenshots/story-menu.jpg) |

Open **Menu → Mod tools → Macros** to change equipment, use items and cast spells
from one quick slot. Mod tools also includes co-op, the map and display settings.
The separate rule editor lets you customize maps, companions, enemies, equipment
and skills. Its interface is in Korean.

</details>

<details>
<summary><strong>Saves, updates and Steam achievements</strong></summary>

Mod saves live in the `saves` folder beside the Windows launcher. Setup keeps them
during upgrades and uninstall. Use **Check for updates** in the launcher to find a
new release. For Steam achievements, use a compatible Steam copy and stay signed in.

To continue in the original 2D game, choose **Export to an original save** on the
title screen. Choose your mod save and an original slot, then open the export folder.
You need at least one original save as a template. The mod writes exports to
`saves/to_original` and backs up the previous export. Back up your original slot
before copying the generated `Save01–16.rvdata2` file into the game's folder.

</details>

[Watch the original gameplay video on YouTube](https://www.youtube.com/watch?v=J8WaV70g5cc) · [Read the mechanics guide](docs/game-mechanics.md) · [See the screenshot gallery](docs/screenshots/README.md)

## Help

- **The launcher can’t find the game.** Choose **Browse** and select the folder containing `Game.exe`. The launcher remembers it after you launch.
- **The PC window won’t open.** In **Advanced options**, select Chrome or Edge if the Electrobun window fails. The built-in window uses the WebView2 Runtime. Supported PCs use WebGPU with a WebGL 2 fallback.
- **VR NOT SUPPORTED appears.** Start Quest Link or SteamVR first. Close the game window and launch VR again with an up-to-date Chrome or Edge.
- **The headset won’t connect.** Keep the headset awake. If connection or shutdown stalls, choose **Reset VR connection** when offered. Wait for confirmation before trying again. If that fails, save if possible and reopen the game window. If Quest Link itself freezes, restart the headset and Link.
- **Tiles or emotes are missing.** Installing the optional RPG Maker VX Ace RTP may help.

[Full setup guide](docs/upstream/README_en.txt) · [All controls](docs/upstream/CONTROLS_en.txt) · [Report a problem](https://github.com/dimasma0305/BLACKSOULS2_VR-release/issues)

## Credits

VR mod by [Lobewarms](https://github.com/Lobewarms/BLACKSOULS2_VR-release).

## Terms

- Free to download and play.
- Videos and streams of play are welcome, monetized ones included. For the
  original game's own streaming rules, follow its developer's guidelines.
- Modified versions may be shared for free if they credit
  [the original mod's page](https://github.com/Lobewarms/BLACKSOULS2_VR-release)
  and clearly state that they are modified, not the original.
- To share the original, share
  [its page's link](https://github.com/Lobewarms/BLACKSOULS2_VR-release)
  rather than the file.
- No selling, and no distribution bundled with the original game's files.

These terms summarize the original mod's [LICENSE](LICENSE). BLACKSOULS II
and its assets belong to their respective rights holders.
