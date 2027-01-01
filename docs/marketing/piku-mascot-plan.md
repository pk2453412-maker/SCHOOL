# Piku • Arclivo support mascot

This five-phase plan covers the mascot for the [existing support assistant](support-bot-upgrade-plan.md). The original assistant access rules continue to apply. The proposed character name is Piku.

| Phase | Work | Acceptance check |
| --- | --- | --- |
| 1 · Blender master | Build a Classic Yellow Pencil with a pink eraser, double silver ferrule, scalloped wood, rounded graphite tip, articulated parts and a small Arclivo back pin. Include a happy and a curious eye variant, accessory mounts, transparent views and a silent turntable. | Open [the editable master](../../assets/mascot/piku/Piku_Master.blend) in Blender. Check the silhouette from every direction and reimport both web models. Confirm that mounts are present and studio objects are excluded. |
| 2 · Rig and expressions | Add an armature, arm and hand controls, body tilt, squash and stretch, eye tracking, blinking and facial shape keys. Prepare 12 body colours and 15 expressions, including thinking, reading, concerned, excited and sleepy. | Test the rig and expression transitions on desktop and mobile viewers. Verify blinks, mouth deformation, colour changes and reset to neutral. |
| 3 · Wardrobe and character library | Use shared mounts for 20 looks. Prepare a common manifest and preview for each character and outfit. Add compatibility rules for hats, eyewear, backpacks and handheld props. | Fit every look from the front, side and back. Swap outfits without reloading the full scene. Reject incompatible combinations and keep Classic available as a fallback. |
| 4 · Motion and support reactions | Animate 25 reusable actions including wave, idle, spin, flip, dance, reading, writing and celebration. Export short, interruptible clips and bind them to support events. | Verify that switching, pausing and resuming clips is smooth. Suppress stunts during typing, reading, failed payments and account recovery. Respect reduced motion and pause in a hidden tab. |
| 5 · Character Studio and launch | Add Super Admin → AI Support → Character Studio. Integrate the mascot with public, Owner and Super Admin support. Add preview, scheduling, publishing, audit history, rollback, fallback and staged activation. | Test publishing with a verified Super Admin account. Confirm other roles cannot edit. Check small screens, accessibility, keyboard and touch controls, low memory, failed asset loading and rollback. |

## Phase 2 delivery

Open [the performance guide](../../assets/mascot/piku-rig/README.md) for controls and rebuild instructions. [Piku_Rig.blend](../../assets/mascot/piku-rig/Piku_Rig.blend) contains the seven-bone rig. [Piku_Demo.blend](../../assets/mascot/piku-rig/Piku_Demo.blend) contains the editable demonstration timeline. The [silent demo](../../assets/mascot/piku-rig/Piku_Demo.mp4) and [expression sheet](../../assets/mascot/piku-rig/Looks.html) show all 15 expressions plus Neutral. The [web model](../../assets/mascot/piku-rig/Piku_Rig.glb) exposes the skeleton, accessory mounts and named morphs. The [control list](../../assets/mascot/piku-rig/controls.json) gives the palette and expression order.

The standalone viewer bundles the GLB locally. It previews changes without publishing them. Automated checks cover the saved Blender rig, a GLB round trip, all expression and colour choices, and Chromium at desktop and touch viewport sizes. Real device checks and server-side admin controls remain part of Phase 5.

## Phase 3 delivery

The first twelve looks are Classic, Smart Glasses, Baseball Cap, Graduate, Bow Tie, School Bag, Support Headset, Notebook, Winter Hat, Scarf, Cool Shades and Celebration Star. The remaining eight are Robot, Teacher, Business Suit, Superhero, Sports, Scientist, Festival and Birthday looks. The headset is cosmetic. Voice remains disabled.

Open the [wardrobe guide](../../assets/mascot/piku-wardrobe/README.md) for the offline controls and rebuild steps. The [editable Blender master](../../assets/mascot/piku-wardrobe/Piku_Wardrobe.blend) and [silent demonstration](../../assets/mascot/piku-wardrobe/Wardrobe_Demo.mp4) use one Piku rig. The [gallery](../../assets/mascot/piku-wardrobe/Looks.html) shows all 20 looks. The [manifest](../../assets/mascot/piku-wardrobe/wardrobe.json) maps each look to compatible pieces from a library of 25 accessories.

The standalone viewer supports manual selection, opt-in rotation and six accessory slots. Its tests check outfit swaps on a persistent canvas, incompatible combinations, manual face and colour choices, Classic recovery after an accessory failure and subsequent selection. These settings stay local to the preview.

## Phase 4 delivery

All character presets now end in a graphite point. The Blender masters, web models, expression and outfit previews, and silent films use the same design without feet. See [the motion guide](../../assets/mascot/piku-motion/README.md) for playback and rebuilding. The [editable timeline](../../assets/mascot/piku-motion/Piku_Motion.blend) contains 25 reusable action assets across 1,219 frames at 24 fps. The [browser reel](../../assets/mascot/piku-motion/Piku_Motion.mp4) and [pose gallery](../../assets/mascot/piku-motion/Actions.html) show all actions.

The [clip catalog](../../assets/mascot/piku-motion/motion.json) and [event rules](../../assets/mascot/piku-motion/tools/player.mjs) drive the offline motion preview. It accepts a fixed set of local support events and prevents stunts during focused and sensitive tasks. Site integration and publication remain in Phase 5.


| Event | Suggested reaction |
| --- | --- |
| Open guide | Short wave, then settle |
| User typing | Attentive face with occasional blink |
| Looking up an answer | Thinking face until a result arrives |
| Scanning a screenshot | Reading pose and glasses |
| Access denied or service offline | Calm, concerned expression |
| Ticket submission confirmed | Nod, then return to idle |
| User marks issue solved | Short celebration if motion is enabled |
| Inactive | Optional idle pose, then sleep |

Use coarse events only. The animation layer never receives chat text, screenshot content, private records or credentials. A visual reaction cannot trigger a support operation.

## Phase 5 delivery

Open **Super Admin → Support & operations → AI Support · Character Studio** at `/admin/support/character-studio`. The [studio](../../apps/web/src/features/marketing/product-assistant/character/CharacterStudio.tsx) edits one shared Piku character with 40 outfits, 51 animation clips and six outfit transitions. The [runtime](../../apps/web/src/features/marketing/product-assistant/character/Character.tsx) replaces the existing support icon for public visitors, School Owners and Super Admins. It leaves existing support access checks in place. The headset is decorative.

### Operating the studio

1. Use **Looks** to choose an outfit, colour, resting face, launcher size and side. The upper preview uses the 3D rig. The smaller desktop and phone diagrams illustrate placement with a static outfit thumbnail. Under reduced motion, on low-memory devices or when 3D fails, users see a static outfit portrait.
2. Use **Motion → Change outfit** to choose a fixed look, the original 15-second funny sequence, a 3–5 minute cycle, or smart rotation. The two smart options shuffle either the 20 funny looks or all 40. Choose a starting outfit and its colour and resting face under **Looks**. Each subsequent look uses its own preset. The idle action checkbox and action list control which stunts can play. Visitors can pause or hide Piku while keeping the support dialog.
3. Use **Release** to choose audiences, a percentage of eligible browser sessions and an optional temporary outfit. Schedule inputs use the editor’s local timezone and save UTC instants. The selected outfit or rotation resumes at the end. Screenshot review temporarily uses glasses. Typing, reviewing an answer and sensitive flows interrupt idle stunts.
4. **Publish → Confirm release** creates a new version. Other open pages refresh within about a minute. **History** offers the last 20 releases and the original defaults. Restoring an older version creates a new audited release. Reload before publishing if another editor changed the active version.

### Smart rotation

The launcher and open chat share progress in the current browser tab. Each cycle uses every selected look once and avoids a repeat across cycles. Looks last 20–30 seconds of active idle time. The first move starts after 3.2 seconds, then moves start every 8–12 seconds. Resting faces change every 5–8 seconds. An available special stunt takes a regular move slot about once a minute, with a surprise on every third occasion. Smart mode also shuffles six transitions. Use **Motion → Preview transition → Play effect** to preview them independently. The rig changes costumes at the midpoint, after the next accessories are ready. If the effects file cannot load, the outfit still changes. Uploaded media and chat content never enter the animation layer.

Hidden tabs, paused animation, scheduled looks and active support reactions suspend the countdown. Reduced motion and low-memory devices use the still portrait. When session storage is available, refreshing or navigating in the same tab resumes the shuffled order and remaining time. The saved state contains only animation settings and playback progress.

### Deployment and verification

- Apply [the migration](../../packages/database/prisma/migrations/20270526000000_support_character/migration.sql) before starting the updated application. The public read function returns the current appearance settings only. The [service](../../apps/web/src/server/platform/character-studio.service.ts) requires a verified Super Admin with recent two-factor verification, support view and platform configuration permissions. Changes use a version check and a transaction for settings, history and audit logging.
- The initial appearance is the yellow headset on all three existing support surfaces. For a limited release, publish a reduced audience or percentage before opening traffic. Disable **Show Piku** to return to the standard support icon.
- Run `node apps/web/scripts/build-piku.cjs` from the repository root to rebuild the checked-in catalog, animation data and local static assets after changes to the Blender exports. The studio only permits known assets. No uploads, remote URLs, voice input or private data are required.
- Run `pnpm --filter @arclivo/web typecheck` and `pnpm exec vitest run apps/web/src/features/marketing/product-assistant`. [The browser checks](../../tests/e2e/qa/support-character.spec.ts) require the isolated loopback QA server, QA_CHARACTER=1, the local demo accounts, and QA_APP_ORIGIN set to http://127.0.0.1:3001. They publish and restore a QA version, so expect audit entries. Test physical devices and production domains separately before deployment.

## Initial design notes

- Choose the character, colours, outfit, expression, size, position, permitted actions and audience. Preview the desktop and mobile layouts before publishing.
- Offer manual, event-based and scheduled changes. Give priority to accessibility preferences, then active support reactions, a pinned character, scheduled looks and optional rotation. Restore the previous look after a festival or event.
- Start with suggested blink intervals of 3–6 seconds and idle movements every 15–30 seconds. Make occasional stunts and 3–5 minute outfit rotation opt-in. Let the user pause or hide animation without losing support.
- Restrict publication to an authorized Super Admin. Validate asset type, model size, node and animation names and asset origin. Store versioned settings and let an operator restore the last working release. Keep a static transparent PNG available during loading or if 3D is unavailable.
- Reuse the current support entry points and language choices. Role selection changes guidance only. Keep school and platform permissions independent from appearance.
