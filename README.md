# HUNGRY MOUSE

Chapter 1 contains ten selectable 3D locations. Choose **Play → First Steps** for a safe tutorial. Hold Up, W or the up arrow on the touch pad, or say “Up” once with voice enabled. Follow the arrows through three wedges and the gate. There are no guards or traps in this stage.

![Stage selector](docs/stages.png)

All stages are available immediately. **Next stage** continues after a win. **Select stage** is available from pause and results. The highest star rating per stage is stored in this browser, up to 30 stars. The missions in `game/stages.ts` introduce turns, traps, cats, dogs and human patrols before the full-house challenge in Stage 10.

| Stage | Location | Route |
|---|---|---|
| 1 | First Steps | Follow the arrows from the cottage tea room through the pantry. |
| 2 | Starlight Inn | Turn left into the twin suite and head for the attic. |
| 3 | Orchard Run | Cross the flower beds and skirt the fountain. |
| 4 | Sugar Bakery | Sneak past the cat between the café and bakehouse. |
| 5 | Moon Library | Wind through the archives, study and observatory. |
| 6 | Pirate Wharf | Cross the docks and find the lighthouse. |
| 7 | Crystal Spa | Search the sauna, ice room and pools. |
| 8 | Royal Museum | Loop around the galleries to collect every wedge. |
| 9 | Frost Castle | Explore both towers and reach the throne room. |
| 10 | Midnight House | Search the entire house and escape through the garden. |

![Midnight House with all seven connected areas](docs/midnight-house.png)

## Play locally

Use Node 22 or 24 and npm. Run `npm ci`, then `npm run dev` and open http://localhost:3000 in Chrome. Microphone access requires localhost or HTTPS.

Each location has its own floor plan. Collect every wedge and head to the gate with the white arrow. The exit marker turns green once you have them all. The map shows you in white, cheese in yellow, cover in teal and spike traps in red.

In Stage 10, two cats, two dogs and two people patrol the house and garden. Orange cones show their field of view. Walls and furniture block sight and movement. Step into a leafy teal circle to hide and clear the alert meter. Contact, red spikes or a full alert meter end the round. Stars reward escape, avoiding all detection including noise, and finishing within three minutes. Time alone never ends a run.

| Action | Keyboard | Touch | Voice |
| --- | --- | --- | --- |
| Move | Arrows or WASD | Hold a direction | Up, Down, Left, Right |
| Sprint | Hold Shift | Hold footprints while moving | Run speeds up movement until Stop |
| Stop | Release keys | Release direction | Stop clears movement and sprint |
| Zoom | + / − or scroll wheel | + / − buttons | Use buttons |
| Pause | Escape | Pause button | Use pause button |

On the home screen choose **Voice setup → Start training**, allow microphone access and wait for the first prompt. Tap **Record word**, say the word once within 1.5 seconds, then choose **Record again** or **Next**. Only the sixth confirmation, **Save voice**, saves the profile. During play choose **Finish** for session-only training. After training, close the panel and press **Play**. The mic turns off between training and play. After a page reload, select **My voice → Turn voice on** before playing, or tap the in-game mic. Use the home screen voice panel to retrain or delete the saved profile. Training during play without a saved profile lasts for this page session only.

Watch the input meter. If the meter stays empty, check the selected microphone, hardware mute and browser permissions. Speak clearly in a quiet room. Say a direction once to move continuously. Turn with another direction, or say Stop to halt and clear sprint. A wall also ends movement. Run can be spoken before or during movement. Leave a small gap between words. The listener checks energy every 10 ms and compares partial speech against the six saved patterns every 20 ms. Two confident matches can trigger movement while you are speaking. Stop gets an earlier decision window. Repeating the same direction keeps the current movement. Interrupted audio cancels voice movement and the listener tries to reconnect. Browser permission or a hardware mute may still require manual attention. Ambiguous words use full-word matching. For manual override use the keys or tap a direction. Toggle the in-game mic to switch between voice and manual play. Running close to guards and loud sounds while the mic is active can raise alert even outside their sight cones.

## Implementation

- Room connections, floor finishes, props, hazards and guard routes are defined in `game/stages.ts`. Stage 10 uses the freeform layout in `game/manor.ts`. The renderer, minimap and physics world consume the same location data. Run `node tests/previews.mjs` after installing Chromium to refresh the stage card renders.

- Next.js App Router, strict TypeScript, Tailwind and Framer Motion render the menu, controls and dialogs. The 3D stage loads on Play and requires WebGL 2. React Three Fiber renders Three.js models with a Drei perspective camera. Scroll to zoom. Walls near the camera path fade as you pass behind them.
- `game/house.ts` handles the physics world, patrols, sight tests, continuous voice movement and scoring. Rapier WASM moves a kinematic ball against solid 3D colliders in steps of at most 1/60 second. Movement stays on a single floor. Patrols follow predefined routes.
- `game/models.ts` builds original meshes and articulated characters. `game/scene.tsx` handles animation, shadows, camera tracking, guard cones and pickups. `game/map.tsx` projects the same layout into a HUD map.
- Static furnishings are merged in spatial groups so off-camera geometry can be culled. Rendering caps pixel ratio at 1.35 and reduces it on slow frames. Shadow updates run every third frame at normal quality and paused scenes render on demand. These are design choices for lightweight laptops. Run `CAPTURE=1 npm run smoke` to measure a short opening-view sample and save local screenshots. This is not a sustained battery or thermal benchmark.
- `voice/listener.ts` uses local Web Audio analysis and template matching. Home screen training stores six spectral templates in localStorage for this browser and origin. If storage is unavailable, calibration only lasts for this session. No recordings, external speech services, accounts or paid APIs. This prototype can miss words or confuse similar sounds. The mic is still active during pause until disconnected. The recording tests below cover a small number of human samples. Live performance depends on voice, microphone and ambient noise.
- Original AI-generated menu artwork, HUD atlas and derived icons are in `public/`. Sound effects are synthesized locally. Lilita One and Fredoka are self-hosted through Fontsource (OFL). Lucide provides controls under its ISC license.

## Verification

```sh
npm test
npm run build
npx playwright install chromium --only-shell
npm start -- -H 127.0.0.1 -p 3018
# In another terminal
npm run smoke
```

Tests cover a successful route in every stage, including all seven areas in Stage 10, wall collision, sight occlusion, noise, hiding, contact, traps, voice movement, scoring and template matching. The browser smoke test checks the menu, pickup, pause, mic setup with a simulated device, portrait resize, retry and menu return.

### Voice regression test

Run the following on macOS with the game on port 3018. Chromium uses a synthetic WAV as microphone input. The test checks calibration, the seven spoken actions and a pickup without keyboard input. Both tests repeat the first recording and explicitly confirm each word.

```sh
say -v Samantha -o /tmp/hmvoice.wav --data-format=LEI16@44100 '[[slnc 1400]] up [[slnc 1650]] down [[slnc 650]] left [[slnc 650]] right [[slnc 650]] stop [[slnc 650]] run [[slnc 900]] up [[slnc 1200]] stop [[slnc 600]] right [[slnc 900]] down [[slnc 600]] left [[slnc 600]] run [[slnc 600]] stop [[slnc 1600]]'
node tests/voice.mjs /tmp/hmvoice.wav
node tests/voice.mjs /tmp/hmvoice.wav --directions
node tests/profile.mjs /tmp/hmvoice.wav
```

### Recorded human speech

Download and extract [TensorFlow Mini Speech Commands](https://storage.googleapis.com/download.tensorflow.org/data/mini_speech_commands.zip) locally and save [En-us-run.ogg](https://commons.wikimedia.org/wiki/File:En-us-run.ogg) separately. No dataset files need to be committed. With Chromium installed and the game running, supply both paths.

```sh
node tests/recordings.mjs /path/to/mini_speech_commands /path/to/En-us-run.ogg commands
node tests/recordings.mjs /path/to/mini_speech_commands /path/to/En-us-run.ogg stage
```

The test sends decoded audio through a Web Audio microphone stream. For five words it trains on the first available take from speaker 3c257192 and tests two other takes. The dataset lacks Run, so Run replays the same separate human recording during training and testing. The commands test includes quiet, closely spaced turns, repeated commands and a stopped microphone track. The Sugar Bakery test times voice turns from the visible minimap and requires a win with the cat active. No movement keys, touch controls or game-state writes are used.

The browser reports `heard:Word` at detection and `voice:Word` for elapsed milliseconds from detection to the first physics step processing a changed input. The latter excludes speaking time, microphone buffering, recognition and display latency. The test also logs scheduled clip onsets for a separate estimate of recognition time. Results on these development clips do not estimate accuracy across speakers or hardware.

#### Local Chromium verification

Two 29-command runs and a five-command Sugar Bakery win produced 63 correct detections from 63 playback events, including 24 Stops. Those events reuse the same small development set. The 53 control changes reached physics in 7.7 ms at the median, 15.5 ms at the 95th percentile and 16.1 ms at worst. Repeated commands and Stops while already stationary require no control change. Estimated onset to detection took 156 ms at the median and 316 ms at the 95th percentile. Stop took 95 ms at the median. An ambiguous Right took 625 ms. Live hardware and other speakers remain unverified.

## Optional CNN development

No trained weights ship. The game defaults to the local template classifier. For future supervised training, capture consented examples of the normalized vectors returned by `features()` before matching. Store a JSON array at `ml/data/samples.json` with one object per example containing a label and 1024 float features. Use the six labels exactly as shown above and Unknown for non-command sounds. Keep separate speakers for evaluation.

In a Python virtual environment install `pip install -r ml/requirements.txt` and run `python ml/train.py` from the repository root. The PyTorch baseline exports `ml/data/commands.onnx`. The model expects float32 audio shaped [1,1,32,32] in time-major order and returns seven probabilities named scores. After evaluation, pass the model bytes to `loadCNN` in `voice/onnx.ts` and supply the returned classifier as the fifth argument of `listen`. Verify ONNX parity, rejection thresholds and background noise performance before enabling it. Training data and exports are ignored by Git.

## Roadmap pending approval

Plan six chapters of ten stages each. The first chapter is playable. Later chapters could introduce new geometry, artwork, routes and enemy behaviors. The Chrome manifest and 192/512 icons are present. Verify installation on HTTPS and add versioned offline caching and update handling in the PWA phase. Offline play is not implemented.
