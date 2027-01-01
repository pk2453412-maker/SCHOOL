# Piku’s wardrobe · Phase 3

Extract the ZIP and open **Piku_Wardrobe.html** in a WebGL 2 browser. All models, previews and controls are embedded. The viewer starts with Support Headset. It runs offline, has no microphone or voice controls and does not publish changes. [Looks.html](Looks.html) and the [silent 20-second film](Wardrobe_Demo.mp4) also work without WebGL.

## Try a look

- Select a card or the arrows. **Auto outfit** advances immediately and every 3.6 seconds while visible. Choose **Pause outfits** to stop. Drag Piku or focus the preview and use the arrow keys to rotate.
- **Match face & colour** applies the preset’s expression and palette. Choose a face or colour manually under **Face & pose** to keep it across changes. Enable matching again to use the next preset’s defaults.
- **Mix accessories** offers one choice each for headwear, eyewear, collar or jacket, back, headphones and a handheld prop. Start with **Remove all accessories**, then try a cap, glasses, a bow tie, a bag and a star. Remove a conflicting piece to unlock a disabled choice.
- **Reset** restores Classic, the neutral face and the initial pose. The viewer keeps the same rig and caches pieces as they load. A failed accessory load stops cycling and restores Classic.

## Blender

Open [Piku_Wardrobe.blend](Piku_Wardrobe.blend). Select the **Piku** armature and open **Object Properties → Custom Properties**. Set **Outfit** from 1 to 40. The **Wardrobe guide** text block lists the numbers. **Expression** (0–15) and **Colour** (0–11) are independent in the master. See [controls.json](controls.json) for their order. The headset and robot presets constrain the arm pose for ear clearance.

| # | Outfit | # | Outfit |
| --- | --- | --- | --- |
| 01 | Classic | 11 | Cool Shades |
| 02 | Smart Glasses | 12 | Celebration Star |
| 03 | Baseball Cap | 13 | Robot |
| 04 | Graduate | 14 | Teacher |
| 05 | Bow Tie | 15 | Business Suit |
| 06 | School Bag | 16 | Superhero |
| 07 | Support Headset | 17 | Sports |
| 08 | Notebook | 18 | Scientist |
| 09 | Winter Hat | 19 | Festival |
| 10 | Scarf | 20 | Birthday |

### Funny looks

These costumes share Piku’s footless rig. Their matching animations are in [Piku Motion](../piku-motion/README.md).

| # | Character | Move | Start frame |
| --- | --- | --- | --- |
| 21 | Prince Ribbit | Double hop | 1220 |
| 22 | Chef Momo | Pepper sneeze | 1271 |
| 23 | Buzz Babu | Buzzing zigzag | 1325 |
| 24 | Ziggy UFO | Zero gravity | 1373 |
| 25 | DJ Bun Bun | Record scratch | 1431 |
| 26 | Dino Chomp | Tiny roar | 1484 |
| 27 | Popcorn Pop | Pop pop pop | 1534 |
| 28 | Captain Quack | Quack waddle | 1578 |
| 29 | Professor Poof | Magic misfire | 1632 |
| 30 | Foxy Fizz | Sneaky peek | 1692 |
| 31 | Inspector Oops | Lost my clue | 1747 |
| 32 | Berry Blush | Jelly wobble | 1805 |
| 33 | Inky Wiggles | Noodle arms | 1855 |
| 34 | Giggle Bean | Honk and recoil | 1903 |
| 35 | Panda Nap | Sleepy startle | 1956 |
| 36 | Prickly Pete | Prickle panic | 2017 |
| 37 | Mushroom Max | Instant sprout | 2063 |
| 38 | Sharky Snack | Snap snap | 2113 |
| 39 | Banana Boss | Banana slip | 2161 |
| 40 | Clacky Crab | Claw shuffle | 2215 |

The original 20-look demo in [Wardrobe_Demo.blend](Wardrobe_Demo.blend) has separate keyframes for the 300-frame film. Each look lasts 15 frames at 15 fps. Use the master for manual outfit edits. Check extreme poses and new combinations from multiple angles before rendering.

## Library and checks

[wardrobe.json](wardrobe.json) describes one character, its 40 presets, the Classic fallback, and 45 accessory models in `pieces/`. Parent each piece to its named mount on `Piku_Rig.glb` using the exported local transform. Check the socket on its root node. Each `blocks` entry excludes a slot or an individual accessory. Check both directions before a swap. For example, the headset excludes headwear, eyewear and back items. The viewer limits some arm and wrist angles while props are attached.

The previews include one portrait and two inspection views per preset. The browser tests exercise Chromium at desktop and emulated touch sizes. Physical devices, live chat integration and administrator publishing are outside this offline preview.

## Rebuild from the project or extracted ZIP

Use Blender 5.3, Node.js and PowerShell. Work on a copy because generation replaces the master, exported pieces, previews and demo. The sibling `piku-rig` folder supplies the Phase 2 master and shared viewer templates. If you change the underlying rig, update the bundled `Piku_Rig.glb` and `controls.json` together.

```powershell
$t = "assets/mascot/piku-wardrobe/tools"
$blender = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
$flags = @("--background", "--factory-startup", "--python-exit-code", "1")
& $blender @flags -P "$t/wardrobe.py"
& $blender @flags -P "$t/render.py" -- --check
& $blender @flags -P "$t/render.py" -- --front
& $blender @flags -P "$t/render.py" -- --angles
& $blender @flags -P "$t/demo.py"
```

For a fresh extracted ZIP, install the build tools with `npm install --no-save esbuild@0.28.2 @playwright/test@1.66.0` and `npx playwright install chromium`. In the repository use the existing development dependencies. Then run the following from the same directory.

```powershell
$out = "outputs/piku3"
npm install --prefix "$out/build" --ignore-scripts --no-audit --no-fund --save-exact three@0.180.0 gltf-validator@2.0.0-dev.3.10
node "$t/bundle.cjs" $out
node "$t/sheet.cjs" $out
node "$t/test.cjs" $out
```
