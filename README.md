# BLACK SOULS II VR

**Play BLACK SOULS II in first person on a Windows PC or PC VR headset.**

[Download the latest release](https://github.com/dimasma0305/BLACKSOULS2_VR-release/releases/latest) · [PC setup](#play-on-your-pc) · [Quest 3 setup](#play-on-meta-quest-3) · [Linux preview](apps/desktop/linux/README.md) · [Spell book](docs/game-mechanics.md#cheat-magic-and-mp)

![Explosion tears up a road at night, throwing chunks of earth and stone past the player](docs/screenshots/sandbox-explosion.jpg)

*Explosion at full charge in Sandbox. See the chunks of road in the air? You can rewind them.*

This is a **modified community fork** of [Lobewarms’ original VR mod](https://github.com/Lobewarms/BLACKSOULS2_VR-release).
It’s free, unofficial and unaffiliated with the game’s developer or publisher.
**You need your own copy of BLACK SOULS II.** No original game files are included.

## Cut a tower in half, then put it back

Choose **Sandbox** on the title screen. It gives you a separate character, a lake,
a field of breakable buildings and a place to experiment without touching your story save.

| 1. Draw two cuts | 2. Watch the roof slide |
| --- | --- |
| ![Two bright Cleave strokes cross the stone tower](docs/screenshots/sandbox-cleave.jpg) | ![The roof and upper floor slide down a diagonal cut as the wall falls](docs/screenshots/sandbox-collapse.jpg) |
| **3. Wind the fall backward** | **4. Stop when the tower is whole** |
| ![The Time spell draws a detached roof back above the broken tower](docs/screenshots/sandbox-rewind.jpg) | ![The tower and arch stand intact again while Time is stopped](docs/screenshots/sandbox-restored.jpg) |

1. Walk toward the red roof. Press **R**, open **Cheat magic**, choose **Cleave** and drag across the tower with the left mouse button. Draw up to three lines. Tap to cut.
2. As the tower falls, switch to **Time**. Tap to stop the world, then hold to rewind. Release to inspect the frozen scene. Tap again to resume.
3. Try the same spot with **Explosion**. Hold until all six circles form. Let go early and the spell fizzles.

These [desktop captures](docs/screenshots/README.md#sandbox-destruction-and-rewind) use **Free magic** and boosted stats.
To try a different build, open **Tab → Mod tools → Sandbox → Player stats**.
Turn off **Free magic** to test the MP costs.

## In the story

| Abandoned Station Hanover | Carroll River |
| --- | --- |
| ![A moss-covered enemy lurks to the left of a tree near the hay cart at Hanover](docs/screenshots/story-hanover.jpg) | ![Mi-Go flashes red as a pink attack warning stretches across the riverbank](docs/screenshots/story-carroll-river.jpg) |

*Spot the enemy to the left of the tree at Hanover? At Carroll River, watch the ground. The pink strip shows where Mi-Go is about to strike. [See both encounters before and during the windup.](docs/screenshots/README.md#story-encounters)*

- **Get close or spend MP.** Time a guard, dodge past a swing, or choose from [49 solo spells](docs/game-mechanics.md#cheat-magic-and-mp). Cleave scales with ATK. Explosion scales with MAT. At base prices, a Cleave drawing costs 22 MP and a fully charged Explosion costs 32 MP.
- **Use the ground.** Cut a bank and watch water fill the crater as the lake level drops. Freeze a path, set grass on fire or knock the support out from under a building. On supported solo maps, destruction is always active. Breaking a barrier leaves the original quest and travel conditions in place.
- **Spend a Bonus Action.** In solo combat, press **Y** to turn stored charges into [Time Fracture](docs/game-mechanics.md#bonus-actions-and-time-fracture). Each charge buys two seconds and one action, up to eight seconds. In VR, hold the left grip and click the right stick.
- **Choose what to undo.** The separate **Time** spell costs 25 MP plus 6 MP per second at base rates. It can rewind debris, water and recent movement. HP, loot, completed kills and quest progress stay as they are.

> **New in [v0.2.63](https://github.com/dimasma0305/BLACKSOULS2_VR-release/releases/tag/v0.2.63) · Bring down the roof**
>
> In Lutwidge Town, cut the tiled awning above the alley or knock out its last support. Use **Time** to watch the roof go back up. At Billingsgate Fish Market, try slicing a boat beside a stall without damaging the stall itself. The original quest and travel rules still apply.

Aim at an enemy to inspect its stats. **Lv ≈30** estimates its strength compared with other enemies. Press **R** to find normal skills and all 49 solo spells in one menu. The [details panel](docs/game-mechanics.md#navigating-menus) now shows casting instructions or the skill description before your active effects.

Open a fight from range, then watch the enemy's warning. If it turns pale and pauses, the boss is [feinting](docs/game-mechanics.md#boss-feints). Wait for the fill to move again. Dodge in the last 150 ms, then land a basic weapon hit while your weapon glows cyan for a [Dodge Counter](docs/game-mechanics.md#perfect-dodge-and-dodge-counter).

In solo play, [regeneration gear](docs/game-mechanics.md#passive-hp-and-mp-recovery) works every six seconds, even while standing still outside battle. HP and MP each need their own regeneration source. Neither has free base recovery.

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

Press **R** to browse skills, character stats and active effects. **All** includes
normal skills and all 49 solo spells. Choose **Cheat magic** to see just the spells.
Switch categories with **← / →** and press **/** to search the current category.
Click a star or press **F** to pin a favorite. **Q** assigns a quick slot.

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
