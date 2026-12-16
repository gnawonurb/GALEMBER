# GALEMBER

An original same-screen two-player fighting game — Ember vs Gale, distinct
reach and recovery, blocks, specials, best-of-3 rounds.

![Ember and Gale face off](screenshots/1-start.jpg)

## The fight

**Ember, the Firebrand** — fire, orange-red, stocky. Fast on his feet, short arms: his light punch is quick but has to be close. His special is a ranged **fireball**.

**Gale, the Sky Dancer** — wind, cyan-blue, tall and thin. Slower to walk, but his heavy punch and whirlwind kick reach far and hit hard, with slow recovery. His special is a travelling **whirlwind**.

Best of 3 rounds, 60 seconds a round. A round ends by KO or on time, with the healthier fighter taking it. Landing hits and taking them charges your meter; at half a meter or more you can unleash your special. Hits freeze the action for a beat (hitstop) and burst into sparks; a well-timed block shrugs most of a blow off.

## Controls

| | P1 — Ember | P2 — Gale |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block / crouch | S | ↓ |
| Light punch | F | K |
| Heavy punch | G | L |
| Special | H | ; |

Enter starts a match (and starts a rematch after one ends). P or Esc pauses.

## Screenshots

![Trading blows](screenshots/2-play.jpg)
![Whirlwind special](screenshots/3-special.jpg)
![Match end](screenshots/4-end.jpg)

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network, plain static files.
Add `?seed=N` to the URL to fix the random pattern.

## How it is built

- `game/src/config.js` — every tuning number and colour
- `game/src/fighter.js` — one fighter's state machine and moves
- `game/src/world.js` — the match: rounds, timer, projectiles, hitstop, sparks
- `game/src/input.js` — two-player keyboard input
- `game/src/render.js` — canvas drawing: dusk arena, fighters, HUD, panels
- `game/src/audio.js` — synthesised sound effects (Web Audio, no files)
- `game/src/main.js` — boot and the fixed-step game loop

## License

MIT — see [LICENSE](LICENSE).
