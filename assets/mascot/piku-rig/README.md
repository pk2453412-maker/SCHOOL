# Piku · Phase 2

Open **Piku_Studio.html** from the release ZIP for an offline 3D preview. The file includes the rigged model and its viewer. It works without a web server. WebGL 2 is required for the interactive controls. [Looks.html](Looks.html) shows all the rendered options on a single page and [Piku_Demo.mp4](Piku_Demo.mp4) plays the silent demonstration.

- Choose **Play expressions** to cycle through poses. Select **Auto colour** to rotate through the 12 finishes. Each can be paused independently. Choosing a specific face or colour pauses its own cycle.
- Move the pointer over Piku to guide the eyes. Drag to turn, or focus the preview and press the left or right arrow keys. On touch devices, drag to turn and use the gaze sliders for precise control.
- Use **Blink** or wait for an automatic blink. Reduced motion disables automatic blinking and pointer tracking by default. The two cycles start only on request. Reset stops them and restores Neutral, Classic Yellow and the original pose.

## Editing in Blender

Open **Piku_Rig.blend** in Blender 5.3.1. The **Piku** armature is selected. In **Object Properties → Custom Properties**, set **Expression** from 0 to 15 and **Colour** from 0 to 11. The same indices are in the Blender text block **Face Guide** and [controls.json](controls.json). The rig opens with the Welcome face. F12 renders the current look.

| Control | Values |
| --- | --- |
| Expression | 0 Neutral, 1 Happy, 2 Wink, 3 Thinking, 4 Excited, 5 Sad, 6 Surprised, 7 Cool, 8 Sleepy, 9 Celebration, 10 Reading, 11 Polite, 12 Serious, 13 Laughing, 14 Relaxed, 15 Welcome |
| Colour | 0 Classic Yellow, 1 Sky Blue, 2 Mint Green, 3 Lavender, 4 Orange, 5 Pink, 6 Cream, 7 Red, 8 Chocolate, 9 Turquoise, 10 Navy Blue, 11 Golden |
| Blink | 0 to 1. Eyelids close independently of the mouth. |
| Look X and Look Y | −1 to 1. Rotate horizontally and translate vertically. |
| Tilt | −12 to 12 degrees around the lower body pivot. |
| Stretch | 0.86 to 1.14. Width changes with height. |

Enable viewport overlays, switch to Pose Mode and rotate **Arm.L**, **Arm.R**, **Hand.L** or **Hand.R**. Left and right follow Piku's perspective. The seven bones include Root, Body and Gaze. The eight accessory mounts follow their parent bones. The hands use blended weights. Body and Gaze follow the custom properties.

**Piku_Demo.blend** is a separate, editable example. Press Space to play the 320-frame timeline. Each marker begins a new pose. The colour is held for that pose. If adding your own keys, hold an integer colour for each section and blend neighbouring expressions using fractional indices. Interpolating from 1 to 12 will pass through the intermediate presets.

## Web model

**Piku_Rig.glb** starts at Neutral. Load the entire GLB scene. A single skeleton drives the skinned meshes. The Eyes and Mouth meshes contain named morph targets, and Eyes has an additional Blink target. Use the morph target names on every primitive. Multiply eye expression weights by one minus the blink weight. Do not attenuate the mouth. Apply the palette colour in sRGB to the shared material named **01 | Mango lacquer**. The Blender drivers and the demonstration timeline are separate from the GLB. [studio.js](tools/studio.js) implements these controls for the offline viewer.

## Rebuild from the project root

Keep the Phase 1 master under `assets/mascot/piku`. The rig script reads it and writes the new files to the sibling `piku-rig` folder. Save hand edits elsewhere before regenerating.

```sh
blender --background --factory-startup --python-exit-code 1 -P assets/mascot/piku-rig/tools/rig.py
blender --background --factory-startup --python-exit-code 1 -P assets/mascot/piku-rig/tools/demo.py
blender --background --factory-startup --python-exit-code 1 -P assets/mascot/piku-rig/tools/check.py -- --delivery
npm install --prefix outputs/piku2/build --ignore-scripts --no-audit --no-fund --save-exact three@0.180.0 gltf-validator@2.0.0-dev.3.10
node assets/mascot/piku-rig/tools/bundle.cjs outputs/piku2
node assets/mascot/piku-rig/tools/test.cjs outputs/piku2
```

The bundle and browser checks use the repository's esbuild and Playwright dependencies. The generated HTML includes the Three.js MIT licence. The test runs Chromium at desktop and touch viewport sizes. The viewer is an offline design tool. It has no account access, saving, publishing or chat connection.
