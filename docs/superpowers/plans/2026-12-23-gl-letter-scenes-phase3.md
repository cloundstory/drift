# GL release and arrival scenes (phase 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Behind `?gl=1`, the release and arrival scenes play in one real sky with the same sheet of paper as the letter view.

**Architecture:** One new module `tools/gl-letter-scene.js` (`DriftGLScene`) holds pure choreography (`releaseAt`, `arriveAt`) and a WebGL2 renderer (`create`). `index.html` keeps the gesture, the release transaction and the hand-over to reading; only the picture changes. No WebGL2, a build error, a lost context or reduced motion falls back to today's canvas scenes.

**Tech Stack:** raw WebGL2, single-file app, node tests with a fake GL.

**Spec:** docs/superpowers/specs/2026-12-20-webgl-release-receive-design.md §4, §5, §9

## Execution: Native
Tasks 1–3 share one module and the picture has to be judged as a whole, so one session writes it all, then one fresh reviewer reads the diff.

## Global Constraints
- Without `?gl=1` nothing changes. No storage, link, delivery-clock or transaction change.
- No post-process (grain, haze, dither). Pencil look; colours from the letter view's palette (`palAt`, `skin`).
- Release: camera still and straight; paper faces the camera all the way; smaller by depth, never by scale; little flutter; wind strokes arrive before the paper moves; empty sky is held, then one continuous zoom out to the globe. About 6–7 s.
- Arrival: globe → sky overhead → a dot → falling leaf, flat within ±30° → camera pans down with it → lands face down on bare ground, small slide, thin shadow → tap the paper. About 8 s of fall. The leaf is not a pendulum (no pure sine). The final pose is fixed.
- No "pick up" button on screen; the tap area is the paper, at least 44 px; keyboard and screen reader still work (`#arrivalPick` stays, visually hidden). A tap before it rests does nothing.
- DPR ≤ 2, one draw loop (`RENDER`).

## Review Focus
- Context lost or draw throws mid-flight → the same scene continues on canvas; the letter is still released once.
- Very narrow/short screens (320×568) and desktop width → the held sheet and the resting sheet stay on screen, above the text.
- A letter with no legs, no wind or missing coordinates → scene plays with defaults, no NaN reaches the GPU.
- Night, storm and both themes → the sheet and the words stay readable.
- Tapping early, tapping twice, Escape, resize while it rests → one pick, no stuck screen.

### Task 1: Choreography
**Files:** Create `tools/gl-letter-scene.js`, `tools/test_gl_letter_scene.cjs`
**Interfaces — Produces:**
- `releaseAt(t, {w,dir,aspect}) → {phase:'lift'|'away'|'sky'|'world'|'done', cam:{y,pitch}, paper:{x,y,z,yaw,pitch,roll,wind,alpha}, streak, world, zoom}`; `RELEASE_S` total seconds; `world` 0..1 globe opacity; `zoom` multiplies the final globe zoom.
- `holdAt(prog, idle, opts)` → same shape; `releaseAt(0)` equals `holdAt(1,0)`.
- `arriveAt(t, {w,dir,aspect}, pick)` → same shape plus `phase:'world'|'sky'|'fall'|'land'|'wait'|'pick'|'read'`, `shadow`; `ARRIVE_S`, `PICK_S`.

- [ ] Failing tests: continuity (no jump above a small step at 60 fps in any field, across every phase border); release paper distance only grows and its angles stay within .2 rad; streak > 0 before the paper has moved; sky phase has alpha 0 and world 0 for ≥ .4 s; zoom falls monotonically to exactly 1. Arrival height only falls; tilt within 30°; the sideways motion rests at its ends (not a sine); face down and identical at the end for wind 0, .4, 1; still from `wait`; `pick=1` equals `holdAt(0,0)`; all values finite for missing options.
- [ ] Implement, run, commit.

### Task 2: Renderer
**Files:** Modify `tools/gl-letter-scene.js`, `tools/gl-chase.js` (export `palAt`, `skin`), `tools/embed-pencil-world.cjs` (block `GL_LETTER_SCENE`), test
**Interfaces — Produces:** `create(canvas) → {ok,lost,setPaper(front,back),draw({W,H,dpr,dark,el,wx,shot,t,dt,dir,w,seed,clouds}) → bool, bounds() → {x0,y0,x1,y1}|null, dispose()}`; `el` sun height in degrees, `wx` 0..1 bad weather.
- [ ] Failing tests with the fake GL: dead without WebGL2 or on compile failure; nothing non-finite in uniforms/buffers for storm, night, 320×568, 1600×900, empty options; bounds inside the screen while held and at rest; lost context → `draw` false.
- [ ] Implement sky, horizon clouds, ground, shadow, paper (cloth from `DriftPaperCloth`, letter texture with mipmaps), wind strokes. Look at it on a real GPU. Commit.

### Task 3: Wiring
**Files:** Modify `index.html` (`LETTER_SCENE` block, `dTick`, `aTick`, `openDrift`, `openArrive`, `dCloseDrift`, `aFinish`, `resetHero`), Test `tools/test_gl_letter_scene_app.cjs`
- [ ] Failing tests: off without `?gl=1`; used for both scenes with it; draw failure mid-flight → canvas path same frame; release completes once; early tap ignored, tap on the paper picks once, tap outside does not; reduced motion keeps the old still.
- [ ] Implement, run the full suite, commit.

### Task 4: Look, review, record
- [ ] Contact sheets for both scenes: light/dark, noon/dusk/night, storm. Fix what does not belong with the globe and letter views.
- [ ] One fresh reviewer on the diff; fix what is real with a failing test first.
- [ ] `DRIFT_DECISIONS.md` 179.11, full suite, commit. Not pushed.
