# HUNGRY MOUSE

An original cartoon stealth game. Chapter 1, stage 1 **Midnight Kitchen** is the only playable level.

## Play locally

Use Node 22 or 24 and npm. Run `npm ci`, then `npm run dev` and open http://localhost:3000 in Chrome. Microphone access requires localhost or HTTPS.

Collect all ten wedges, then approach the hole at the top right. Stay clear of the cat and its pale vision cone. Islands block sight and movement. The teal mats hide you and clear the alert meter. Contact or a full meter ends the round. The three stars reward escape, zero detection (including noise), and finishing within 60 seconds. Time alone never ends a run.

| Action | Keyboard | Touch | Voice |
| --- | --- | --- | --- |
| Move | Arrows or WASD | Hold a direction | Up, Down, Left, Right |
| Sprint | Hold Shift | Hold footprints while moving | Say Run before a direction for one longer step |
| Stop | Release keys | Release direction | Stop clears movement and sprint |
| Pause | Escape | Pause button | Use pause button |

On the home screen choose **Voice setup → Start training**, allow microphone access and wait for the first prompt. Tap **Record word**, say the word once within 1.5 seconds, then choose **Record again** or **Next**. Only the sixth confirmation, **Save voice**, saves the profile. In the kitchen choose **Finish** for session-only training. After training, close the panel and press **Play**. The mic turns off between training and play. After a page reload, select **My voice → Turn voice on** before playing, or tap the mic in the kitchen. Use the home screen voice panel to retrain or delete the saved profile. Training directly in the kitchen without a saved profile lasts for this page session only.

Watch the input meter. If the meter stays empty, check the selected microphone, hardware mute and browser permissions. Speak clearly in a quiet room. Each spoken direction moves one short step and stops automatically. Repeat it to keep moving. If a wedge is close and straight ahead, the mouse goes to it. Try saying Up once from the starting position. Say Run and then a direction for a single longer step. Stop cancels a step or a pending sprint. For manual override use the keys or tap a direction. Toggle the kitchen mic to switch between voice and manual play. Running close to the cat and loud sounds while the mic is active can raise alert even outside its sight cone.

## Implementation

- Next.js App Router, strict TypeScript, Tailwind and Framer Motion render the menu, controls and dialogs. The Phaser 3 scene loads after Play. Canvas renders at 960 × 540 with aspect-fit scaling, a 60 FPS target, a shared WebP atlas and capped simulation steps. Landscape gives the largest play area. These choices target lightweight laptops including the M1 Air. Hardware battery and frame time measurements are pending.
- `game/kitchen.ts` contains geometry, patrol waypoints and deterministic rules. `game/scene.ts` renders actors, pickups and occluded sight rays. The characters use sprite motion and breathing cycles. The HUD receives changed state only.
- `voice/listener.ts` uses local Web Audio analysis and template matching. Home screen training stores six spectral templates in localStorage for this browser and origin. If storage is unavailable, calibration only lasts for this session. No recordings, external speech services, accounts or paid APIs. This prototype can miss words or confuse similar sounds. The mic is still active during pause until disconnected. Real speech accuracy has not been measured.
- Original AI-generated menu, kitchen, sprites and derived icons are in `public/`. Sound effects are synthesized locally. Lilita One and Fredoka are self-hosted through Fontsource (OFL). Lucide provides controls under its ISC license.

## Verification

```sh
npm test
npm run build
npx playwright install chromium --only-shell
npm start -- -H 127.0.0.1 -p 3018
# In another terminal
npm run smoke
```

Tests cover a complete three-star route, cabinet collision, sight occlusion, noise, hiding, contact, alert failure, exit locking, scoring and template matching. The browser smoke test checks the menu, pickup, pause, mic setup with a simulated device, portrait resize, retry and menu return.

### Voice regression test

Run the following on macOS with the game on port 3018. Chromium uses a synthetic WAV as microphone input. The test checks calibration, the seven spoken actions and a pickup without keyboard input. Both tests repeat the first recording and explicitly confirm each word.

```sh
say -v Samantha -o /tmp/hmvoice.wav --data-format=LEI16@44100 '[[slnc 1400]] up [[slnc 1650]] down [[slnc 650]] left [[slnc 650]] right [[slnc 650]] stop [[slnc 650]] run [[slnc 900]] up [[slnc 1200]] stop [[slnc 600]] right [[slnc 900]] down [[slnc 600]] left [[slnc 600]] run [[slnc 600]] stop [[slnc 1600]]'
node tests/voice.mjs /tmp/hmvoice.wav
node tests/profile.mjs /tmp/hmvoice.wav
```

## Optional CNN development

No trained weights ship. The game defaults to the local template classifier. For future supervised training, capture consented examples of the normalized vectors returned by `features()` before matching. Store a JSON array at `ml/data/samples.json` with one object per example containing a label and 1024 float features. Use the six labels exactly as shown above and Unknown for non-command sounds. Keep separate speakers for evaluation.

In a Python virtual environment install `pip install -r ml/requirements.txt` and run `python ml/train.py` from the repository root. The PyTorch baseline exports `ml/data/commands.onnx`. The model expects float32 audio shaped [1,1,32,32] in time-major order and returns seven probabilities named scores. After evaluation, pass the model bytes to `loadCNN` in `voice/onnx.ts` and supply the returned classifier as the fifth argument of `listen`. Verify ONNX parity, rejection thresholds and background noise performance before enabling it. Training data and exports are ignored by Git.

## Roadmap pending approval

Plan six chapters of ten stages each. Extract the kitchen definition into a chapter registry with per-stage geometry, artwork, routes and star targets before adding stage 2. Later work includes progress storage, additional enemy behaviors and voice evaluation. The Chrome manifest and 192/512 icons are present. Verify installation on HTTPS and add versioned offline caching and update handling in the PWA phase. Offline play is not implemented.
