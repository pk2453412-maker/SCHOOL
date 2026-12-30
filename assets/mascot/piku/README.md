# Piku / Classic Yellow

Open [Preview.html](Preview.html) in a browser after extracting the entire folder. Choose Happy, Curious, Side or Back, or play the 360° turntable. The gallery runs offline and loads the adjacent files. The GLB button downloads the open-eyed model in Curious view and the happy model in all other views.

## Editing

Open [Piku_Master.blend](Piku_Master.blend) in Blender 5.3.1. Press F12 for the transparent front render. Use the camera view toggle (Numpad 0) and orbit to inspect all sides. The root object is named Piku. The pencil is four Blender units tall, with the origin on the ground and the face looking toward negative Y. The GLBs face positive Z with Y up.

In the Outliner, enable the monitor and camera restriction columns using the funnel menu. Toggle both columns for the two eye collections so that exactly one is enabled for the viewport and render. The master opens with Happy enabled. The collections are named 03 Eyes | Happy and 04 Eyes | Curious. The cheeks, mouth, tongue, arms, eraser, trim, wood, point and back pin can be selected individually. The back pin follows the Arclivo symbol. The shared Mango lacquer material colours the body and arms.

The eight Mount empties mark starting positions for accessories. Enable viewport overlays to see them. They are static locators. Armature binding, automatic changes, actions, outfits and the in-app editor are planned in later phases. The standalone MP4 rotates the whole character. Both GLBs are static and contain only the chosen eyes, the character and its mounts.

## Rebuilding

Save edits separately before regenerating. The build script creates the procedural base again and overwrites the master, GLBs and named PNGs. Run in a copy of this folder if you have edited the master. The turntable script reads the saved master and creates the movie without changing the master. The check script validates the saved outputs.

From this directory, with Blender on the command path, run the following commands.

```sh
blender --background --factory-startup --python-exit-code 1 -P tools/build.py
blender --background --factory-startup --python-exit-code 1 -P tools/turntable.py
blender --background --factory-startup --python-exit-code 1 -P tools/check.py -- --delivery
```

For proof renders only, add `-- --proof` to the build command. For only the model files, add `-- --model-only`. The studio lights and camera stay in the Blender scene. Web integration will need its own lighting and shadows.
