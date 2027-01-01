# Piku in motion · Phase 4

Open **Piku_Motion.html** in the extracted release folder. The viewer contains the model, clips and wardrobe. It works offline with WebGL 2. The original 25-clip [silent reel](Piku_Motion.mp4) runs for 50.8 seconds. The [pose gallery](Actions.html) has one Blender render per action. All 40 looks share the pencil tip and the same seven-bone rig.

## Play a scene

Select **Motion → Play 20 funny looks + moves** to pair outfits 21–40 with their own colours and animations. Stop restores the previous outfit. The sequence starts at frame 1220 in Blender.

Select **Motion → Play all 51** to cycle through the actions in the selected outfit. Use **Auto outfit** to change outfits independently. For a single gesture, choose a clip and optionally enable **Loop**. Choose **Pause**, **Resume**, **Stop** or the playback speed at any time. Select a new gesture to interrupt the current one. Drag to turn Piku. Use **Outfits** or **Mix** to try other accessories. The viewer limits arm angles around the headphones and handheld props.

Select **AI Support reaction** to simulate one of 14 support events. Scanning temporarily switches to Smart Glasses. Change the outfit manually to keep a different choice. Return to **Manual preview** to release the event. Typing, reading, searching, scanning, writing, access denial, offline mode, payment failure and account recovery disable stunts. A hidden tab pauses clip time. Reduced motion replaces actions with still expressions and disables the reel and stunts.

The offline preview accepts a local `piku:support` event with one string. The event names are in [player.mjs](tools/player.mjs). Unknown values and object payloads are ignored. No text, screenshot, record or account data belongs in this interface. It has no access to support operations. Live integration and administrator publishing belong to Phase 5.

```js
window.dispatchEvent(new CustomEvent("piku:support", { detail: "searching" }))
window.dispatchEvent(new CustomEvent("piku:support", { detail: "ready" }))
```

## Edit in Blender

Open [Piku_Motion.blend](Piku_Motion.blend) in Blender 5.3.1. Press Space to play the 2,600-frame **Piku | All 51** timeline at 24 fps. Markers locate each action. Select the **Piku** armature in the Dope Sheet’s Action Editor to switch between the timeline and 51 named action assets. Each individual asset starts at frame 1. Set the playback range using the **Motion guide** text block. The combined timeline also keys the demo outfits and colours. Each individual action leaves the outfit and colour free.

[Motion catalog](motion.json) lists the clip files, duration, example outfit and start frame in the reel. Each JSON clip contains a fixed facial expression index and an array of sampled channels in the order given. Missing channels use catalog defaults. Angles are degrees, stretch is a percentage, gaze ranges from −100 to 100 and translation uses Blender units. Root rotation pivots around barrel height. The browser samples the tracks and blends interruptions. The web viewer also supports a separate funny reel.

## Magic transitions and new stunts

Open [Piku_Magic.blend](Piku_Magic.blend) for a separate 174-frame sequence. Each of the six markers starts a 29-frame transition at 24 fps. The outfit switches on the fifteenth frame. Edit the MorphPivot and FX collection to change the transformation. Piku_Motion.blend contains the six new stunts at frames 2267–2600.

Run `magic.py` before `node apps/web/scripts/build-piku.cjs`. The script builds the Blender source, magic.glb and timing manifest together. The web build publishes the animation as outfit-fx.glb to keep Professor Poof’s magic.glb hat separate. In Character Studio, open Motion and select Preview transition, then Play effect. The offline motion library previews stunts. Use Blender or the live Studio for the transitions.

## Rebuild

Use the project dependencies or the setup in [the wardrobe guide](../piku-wardrobe/README.md). Run from the project or extracted ZIP root. Save hand edits separately before regenerating. Adjust [actions.py](tools/actions.py) to change timing or choreography. To regenerate the film, use the last two commands together. The intermediate frames are written to the output directory. For only the 20 new scenes, append `--funny` to both Node commands for `bundle.cjs` and `reel.cjs`, then pass `-- --funny $out` to `encode.py`. This writes `Funny_20.mp4` in the output directory. Use `node apps/web/scripts/build-piku.cjs` to refresh the app catalog and web assets.

```powershell
$t = "assets/mascot/piku-motion/tools"
$b = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
$flags = @("--background", "--factory-startup", "--python-exit-code", "1")
$out = "outputs/piku4"
$vendor = "outputs/piku3/build/node_modules"
New-Item -ItemType Directory -Force $out
& $b @flags -P "$t/build.py"
& $b @flags -P "$t/magic.py"
& $b @flags -P "$t/check_magic.py"
& $b @flags -P "$t/check.py" -- --proof
node assets/mascot/piku-wardrobe/tools/bundle.cjs $out $vendor --motion
node "$t/sheet.cjs" $out
node "$t/test.cjs" $out
node "$t/reel.cjs" $out
& $b @flags -P "$t/encode.py" -- $out
```

The automated checks cover Blender keyframes, GLB nodes, sampled channels, motion restrictions, playback, interruption, hidden-tab simulation, reset and reduced motion at desktop and touch viewport sizes in Chromium. Test physical devices and live support event sources before publishing.
