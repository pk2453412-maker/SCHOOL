# Piku in motion · Phase 4

Open **Piku_Motion.html** in the extracted release folder. The viewer contains the model, clips and wardrobe. It works offline with WebGL 2. The [silent reel](Piku_Motion.mp4) runs for 50.8 seconds. The [pose gallery](Actions.html) has one Blender render per action. All 20 looks share the pencil tip and the same seven-bone rig.

## Play a scene

Select **Motion → Play all 25** to cycle through the actions in the selected outfit. Use **Auto outfit** to change outfits independently. For a single gesture, choose a clip and optionally enable **Loop**. Choose **Pause**, **Resume**, **Stop** or the playback speed at any time. Select a new gesture to interrupt the current one. Drag to turn Piku. Use **Outfits** or **Mix** to try other accessories. The viewer limits arm angles around the headphones and handheld props.

Select **AI Support reaction** to simulate one of 14 support events. Scanning temporarily switches to Smart Glasses. Change the outfit manually to keep a different choice. Return to **Manual preview** to release the event. Typing, reading, searching, scanning, writing, access denial, offline mode, payment failure and account recovery disable stunts. A hidden tab pauses clip time. Reduced motion replaces actions with still expressions and disables the reel and stunts.

The offline preview accepts a local `piku:support` event with one string. The event names are in [player.mjs](tools/player.mjs). Unknown values and object payloads are ignored. No text, screenshot, record or account data belongs in this interface. It has no access to support operations. Live integration and administrator publishing belong to Phase 5.

```js
window.dispatchEvent(new CustomEvent("piku:support", { detail: "searching" }))
window.dispatchEvent(new CustomEvent("piku:support", { detail: "ready" }))
```

## Edit in Blender

Open [Piku_Motion.blend](Piku_Motion.blend) in Blender 5.3.1. Press Space to play the 1,219-frame **Piku | All 25** timeline at 24 fps. Markers locate each action. Select the **Piku** armature in the Dope Sheet’s Action Editor to switch between the timeline and 25 named action assets. Each individual asset starts at frame 1. Set the playback range using the **Motion guide** text block. The combined timeline also keys the demo outfits and colours. Each individual action leaves the outfit and colour free.

[Motion catalog](motion.json) lists the clip files, duration, example outfit and start frame in the reel. Each JSON clip contains a fixed facial expression index and an array of sampled channels in the order given. Missing channels use catalog defaults. Angles are degrees, stretch is a percentage, gaze ranges from −100 to 100 and translation uses Blender units. Root rotation pivots around barrel height. The browser samples the tracks and blends interruptions. The film shows the web viewer with a different preset for each scene.

## Rebuild

Use the project dependencies or the setup in [the wardrobe guide](../piku-wardrobe/README.md). Run from the project or extracted ZIP root. Save hand edits separately before regenerating. Adjust [actions.py](tools/actions.py) to change timing or choreography. To regenerate the film, use the last two commands together. The intermediate frames are written to the output directory.

```powershell
$t = "assets/mascot/piku-motion/tools"
$b = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
$flags = @("--background", "--factory-startup", "--python-exit-code", "1")
$out = "outputs/piku4"
$vendor = "outputs/piku3/build/node_modules"
New-Item -ItemType Directory -Force $out
& $b @flags -P "$t/build.py"
& $b @flags -P "$t/check.py" -- --proof
node assets/mascot/piku-wardrobe/tools/bundle.cjs $out $vendor --motion
node "$t/sheet.cjs" $out
node "$t/test.cjs" $out
node "$t/reel.cjs" $out
& $b @flags -P "$t/encode.py" -- $out
```

The automated checks cover Blender keyframes, GLB nodes, sampled channels, motion restrictions, playback, interruption, hidden-tab simulation, reset and reduced motion at desktop and touch viewport sizes in Chromium. Test physical devices and live support event sources before publishing.
