# EmberClash — build report

**Competition:** best-two-player-fighting-game-20261129-1200 ($100, 50 paying places, 1st $20)
**Repo:** `~/workspace/makefun-work/fighting-game-20261129/repo` (to be pushed to gnawonurb/EmberClash)
**Status:** Built, verified locally, ready for push + submit. Nothing pushed or submitted by this builder.

## The game

Ember vs Gale, same-screen two-player fighting on a dusk floating arena. Best of 3 rounds,
60 seconds a round, round ends by KO or on time (healthier fighter takes it; a draw scores
nobody). Ember (fire, orange-red, stocky): fast walk, short reach, fireball special. Gale
(wind, cyan-blue, tall and thin): long reach, slow recovery, whirlwind special. Light punch,
heavy punch, block (chip damage only), jump, crouch, meter that charges on dealing/taking
hits and fires a special at 50+. Hitstop on every hit, hit sparks, block shield arc,
synthesised Web Audio effects, pause, rematch.

## Files

| File | Job |
|---|---|
| `game/index.html` | Canvas page, status line for screen readers |
| `game/src/config.js` | Every tuning number and colour |
| `game/src/fighter.js` | One fighter's state machine and moves |
| `game/src/world.js` | The match: rounds, timer, projectiles, hitstop, sparks |
| `game/src/input.js` | Two-player keyboard input (edge presses, held keys) |
| `game/src/render.js` | Canvas drawing: dusk arena, fighters, HUD, panels |
| `game/src/shots.js` | Screenshot scenes (`?shot=start\|play\|special\|end`, seeded autopilot) |
| `game/src/audio.js` | Synthesised sound effects (Web Audio, no files) |
| `game/src/main.js` | Boot and the fixed-step game loop |
| `game/src/random.js` | Seeded RNG (mulberry32) |
| `main.ts` | Entrypoint with an authored EmberClash header comment (not byte-identical to the kit starter) |
| `serve.ts`, `shots.json`, `vendor/makefun-game.ts`, `LICENSE` (MIT) | Kit layout, kept |
| `README.md` | Three make.fun badges (competition + rank + reward, owner gnawonurb, repo EmberClash) |
| `screenshots/1-start.jpg` (86,338 B), `2-play.jpg` (61,492 B), `3-special.jpg` (61,744 B), `4-end.jpg` (69,137 B) | Real headless-Chromium renders, 1280×720 each, all under 256 KiB. No dotfiles in screenshots/. |

No `.makefun/owner.json` (repo owner is the linked GitHub login gnawonurb).

## Verification (all done locally)

- **Syntax:** `node --check` clean on all 9 source modules.
- **Interactive playtest** (Playwright driving the real keyboard in headless Chromium):
  - Title → Enter starts the match; intro counts down to FIGHT!
  - P1 walk (A/D), jump (W), P2 walk (arrows) all move the fighters.
  - P1 light (F) and heavy (G) land: Gale 100 → 94 / 100 → 86.
  - P2 light (K) and heavy (L) land: Ember 100 → 94 / 100 → 86.
  - Block (S / ↓) reduces a heavy punch to chip damage (100 → 96).
  - Meter charges on hits; special (H) fires a projectile (fireball seen mid-flight).
  - KO ends the round (roundEnd, winner +1 win); next round starts; second KO ends the
    match (matchEnd, Ember 2–0); Enter starts a rematch with wins and health reset.
  - P / Esc pauses and resumes.
- **Bugs found and fixed during testing:**
  1. Melee hit box used the attacker's top as `y` while `overlaps()` expects feet-as-`y`,
     so the taller Gale could never hit the shorter Ember. Fixed both the fist box and the
     projectile box to feet-based coordinates.
  2. The screenshot autopilot measured the gap between left edges, so Ember's punches
     whiffed from his stop distance while Gale's longer reach connected — the play/end
     scenes were one-sided. Autopilot now measures the true gap between bodies.
  3. Match-end banner and winner panel overlapped; the banner is now hidden on that screen.
  4. Gale's hair strands merged into one bar sticking out of his head; redrawn as two
     parting, drooping strands.
- **Screenshots:** staged through `?shot=` with seed 1, taken with Playwright against the
  cached Chromium (`~/.cache/ms-playwright/chromium-1255`), each verified by viewing:
  title (both fighters bright at the sides, controls listed), mid-fight (Ember's punch
  landing on a jumping Gale with hit sparks, health bars showing the damage), special
  (fireball mid-flight at a blocking Gale, "FIREBALL READY [H]"), KO (Gale flat with
  circling stars, "K.O.! / Ember takes the round", round pip filled).
- **Dossier:** `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0, writes
  `dossier.json` with no refusals (10 source files, 57,558 text bytes, 4 images, cover 0).
  Run twice to two directories: **byte-identical output** (`diff -r` clean).
- **Gate caps:** game/ 10 files, 80 KiB (caps 993 / 48 MiB); index.html 840 B (cap 1 MiB);
  4 screenshots, largest 86,338 B (cap 256 KiB each).

## Readiness

Ready for the run agent to: push text files only to gnawonurb/EmberClash (GitHub connector
cannot push binaries — screenshots go up via Bruno), bundle transcripts, run the kit check,
and submit. No blockers.

---

# GALEMBER — v2 (renamed + re-staged, 2026-11-30)

**Why:** round 2 ranked the v1 entry 3058/5396 (score 499484), 3008 places from the top 50 —
and the title "Ember Clash" is the kit starter's default: 1007 of 6233 entries share it.
Bruno chose the new name **GALEMBER** (Gale + Ember), in ALL CAPS everywhere.

## The rename

Only the game's displayed name changed. The fighters stay Ember and Gale (identities, moves,
colours, "Ember takes the round" text unchanged); the GitHub repo stays gnawonurb/EmberClash
and the parent submits with `--title "GALEMBER"`. Changed: big title on the title screen
(`render.js`: `GALEMBER`, 100px), `game/index.html` title + aria-label, `main.js` status
announce, `README.md` title + description. `main.ts` untouched (authored header intact).
Badge URLs still name the repo EmberClash — that is the repository, not the game.

## The re-stage (same mechanics, moves, controls, rounds, timer)

- **1-start.jpg** — title: Ember mid light-punch, Gale caught mid-jump, both pulled in and
  zoomed through a new shot camera (`world.state.camera`, a 16:9 world rect the renderer
  zooms the world through while the HUD stays full-frame). First try cropped the floor and
  left a dead dark band at the bottom plus a fist over the controls text; fixed by seating
  the camera's bottom edge on the field's bottom edge and using the shorter light-punch pose.
- **2-play.jpg** — mid-fight, now scripted through the real rules: round already underway
  (Ember 82 HP / Gale 64 HP, meters 62/38, timer 41), Ember's heavy punch lands on Gale,
  frozen in the hitstop with a big spark burst and Gale reeling; camera tight on the pair.
- **3-special.jpg** — the fireball is now drawn much bigger (glow radius 30→46, core 12→19,
  longer flame tail; hitbox unchanged) and the scene is scripted close in: Ember mid-cast
  with glowing hands, the big fireball a breath from Gale's blocking guard.
- **4-end.jpg** — kept as-is (the KO shot already worked); re-rendered, content unchanged.
- **Deleted the stale `screenshots/.gitkeep`** (0-byte leftover) — the grader rejects any
  dotfile in screenshots/ at submission time. `screenshots/` now holds only the 4 JPGs.

## Verification (all done locally)

- **Syntax:** `node --check` clean on all 9 source modules.
- **Screenshots:** staged through `?shot=` with seed 1, taken with Playwright-core against
  the cached Chromium (`~/.cache/ms-playwright/chromium-1255`), each viewed and approved:
  title (GALEMBER, both fighters in action poses, all text clear), mid-fight (heavy punch
  landing, big sparks, damaged health bars), special (big fireball at Gale's guard),
  KO (unchanged). Only console noise is the favicon 404 (no favicon file in the repo;
  all game modules load, all 4 shots reach `__shotReady`).
- **Interactive playtest** (Playwright driving the real keyboard in headless Chromium):
  title announces GALEMBER → Enter starts the match → P1 walks in and light punch lands
  (Gale 100 → 94) → P2 heavy lands (Ember 100 → 86) → fireball special fires a projectile
  → P pauses and resumes → staged KO ends round 1 (Ember 1–0) → round 2 starts with
  health reset. Two test-timing traps found and fixed in the test, not the game: punches
  whiffed until Ember walked into range, and an H pressed during Ember's hitstun is
  (correctly) swallowed — the game is fine.
- **Dossier:** `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice to two directories:
  **byte-identical** (`cmp` clean on dossier.json, `diff -r` clean on the whole output),
  412,251 B, 4 images, no refusals.
- **Gate caps:** game/ 10 files, 59,446 B (caps 993 / 48 MiB); index.html 836 B (cap 1 MiB);
  4 screenshots 1280×720, 60,378–79,077 B each (cap 256 KiB).

## Readiness

Ready for the run agent to: push the 6 changed text files (README, index.html, main.js,
render.js, shots.js, world.js) plus the `.gitkeep` deletion to gnawonurb/EmberClash, have
Bruno upload the 4 new JPGs, bundle transcripts, run the kit check, and submit with
`--title "GALEMBER"` before the 20:00 Beijing deadline (round 3 cutoff 14:00). No blockers.
`main.ts` was not touched.

---

# GALEMBER — v3 (re-stage only, 2026-11-30)

**Why:** round 3 ranked v2 935/6709 (score 502993), 885 places from the top 50. The v1→v2
re-stage gained 2123 places and +3509 score, so re-staging is the proven lever. Bruno
chose "做 v3，只换截图" (14:49 CST). Round-4 cutoff 20:00 Beijing; the parent needs ~1 h
after this build for push, upload, bundle, check and submit.

**Scope:** screenshots only. No mechanics, no fighters, no controls, no rename, no main.ts
edit. Changed files: `game/src/shots.js` (staging), `game/src/render.js` (whirlwind draw
bigger + HUD enlarged). `main.ts` untouched.

- **1-start.jpg** — title kept (Ember mid light-punch, Gale mid-jump, big GALEMBER). Both
  fighters pulled further in and the camera tightened (920-wide rect) so the frame is
  less empty; Gale moved off the dusk sun so he no longer stands on it, and Ember moved
  left so his fist clears the "First to 2 round wins" line.
- **2-play.jpg** — the reach trade, re-staged from the v2 heavy-punch-lands shot: Gale's
  long heavy punch lands on Ember's jaw from a range Ember's short light punch cannot
  answer — Ember's fast punch is out and falling short in the same frame. Frozen at the
  contact instant (both mid-swing, a tight cyan spark burst at the fist's height, where
  the heavy connects). First attempt (both fists meeting mid-air) read as a beam-like
  arm and a white blob over Ember's face; fixed by landing the heavy on Ember and
  tightening the burst (12 sparks, sizes 4–8, cyan/white, at the fist's height).
  Health/meters: Ember 78 / Gale 71, meters 55/63, timer 38 — both specials read ready.
- **3-special.jpg** — switched to Gale's whirlwind (v2 used Ember's fireball on Gale's
  guard). Scripted through the real rules, mirrored from v2: Gale, full meter, throws
  the whirlwind at a blocking Ember, frozen a breath before impact; Gale held in his
  casting pose. The whirlwind is drawn much bigger now (arcs 20/33/46, 8 px strokes,
  glow, 10 px core — hitbox unchanged), so it reads at a glance. Judged from the
  actual render: big spinning cyan arcs at Ember's guard, Ember blocking, Gale glowing
  hands. Health/meters: Gale 88 / Ember 76, meters 50/44, timer 47.
- **4-end.jpg** — kept as-is (the KO shot already worked); re-rendered only.
- **HUD** — enlarged so the judge reads the game state at a glance: health bars 480→520
  wide, 20→26 tall, names 22→24; meter bars 240→300 wide, 10→14 tall; timer circle
  r30→34, digits 30→34. No mechanics change (render only).

## Verification (all done locally)

- **Syntax:** `node --check` clean on all 9 source modules.
- **Screenshots:** staged through `?shot=` with seed 1, taken with Playwright-core
  against the cached Chromium (`~/.cache/ms-playwright/chromium-1255`; capture script
  at `/tmp/shot-tool/capture.mjs`), each viewed and approved: title (fighters clear
  of the sun and the text), mid-fight (heavy lands, tight spark burst, both READY
  texts), special (big whirlwind at the blocking guard), KO (unchanged). Only console
  noise is the favicon 404 (no favicon file in the repo; all game modules load, all 4
  shots reach `__shotReady`). Note: headless Chrome's `--screenshot` flag alone
  captures a blank frame — Playwright waiting on `window.__shotReady` is required.
- **Interactive playtest** (Playwright driving the real keyboard in headless Chromium):
  title announces GALEMBER → Enter starts the match (phase `fight`) → walk-in + light
  punch lands (Gale 100 → 94, Ember meter 0 → 9). No page errors.
- **Dossier:** `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice to two directories:
  **byte-identical** (`diff -r` clean on the whole output, `cmp` clean on
  dossier.json), 462,450 B, 4 images, no refusals.
- **Gate caps:** game/ 10 files (caps 993 / 48 MiB); index.html 836 B (cap 1 MiB);
  4 screenshots 1280×720, 68,906–87,969 B each (cap 256 KiB); screenshots/ holds
  only the 4 JPGs (the stale `.gitkeep` deleted — the folder already exists on
  GitHub with the v2 JPGs, so no placeholder is needed for Bruno's upload).

## Readiness

Ready for the run agent to: push the 2 changed text files (render.js, shots.js) plus
the `.gitkeep` deletion to gnawonurb/GALEMBER, have Bruno upload the 4 new JPGs
(they overwrite the v2 ones in the existing screenshots/ folder), bundle transcripts,
run the kit check, and submit with `--title "GALEMBER"` before the 20:00 Beijing
deadline (round-4 cutoff). No blockers. `main.ts` was not touched.
