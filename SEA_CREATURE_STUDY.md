# Drift · creatures on the pencil atlas

7 October 2026. The user accepts ocean creatures and wants later land creatures
based on regional legends or local animals, potentially encountered randomly.
The current authorized visual study starts with the sea to establish its lines.

Open `http://127.0.0.1:8735/sea-creature-studies.html`. This round authors **one
sea serpent** in Canvas-native geometry and compares three line treatments:

- A: open contour and small waves.
- B: pencil pressure, delicate scutes, fins, quiet facial detail.
- C: additional short hatching for an old-map illustration feel.

The serpent is an original Drift drawing, not presented as an authentic regional
legend. The three selectable oceans are placement fixtures, not folklore origin
claims. The earlier whale-island and ancient octopus ideas remain future designs.
No land creature, encounter scheduler, or creature animation is implemented yet.

## Revision after user review, 7 October

The first drawing was too simple / childlike for the user's intended atlas.
The revised serpent has an elongated skull with brow, nostril, articulated jaw
and gill cover; an asymmetric thicker-to-thinner body; a lateral ridge, staggered
scales, ventral plates, three ribbed fins, dorsal membranes and a forked tail.
Curved hatching follows the body volume. B includes light shading; C increases
its density/contrast. The budget is **1,848 fixed vertices**, compiled only for
placement/size changes. This supersedes the original 599-vertex shape below.
Authorship, spherical projection, pressure stability and isolation remain the
same. No authentic regional legend is claimed.

Updated screenshots: `tools/sea-creature-refined-*`; current browser evidence:
`VISUAL_REFINEMENT_BROWSER_QA.json`. The revised geometry passed all nine
ocean/size projection cases. Physical phone performance remains unverified.

## Visual direction

Keep the approved pencil globe, ocean texture and warm/slate palette. The picture
is a small discovery on the atlas: quiet at whole-world distance, readable on
zoom. It is currently still so shape, pressure and contrast can be assessed before
adding motion. A specimen on paper shows the same authored lines without sphere
foreshortening. Toggle the serpent to compare with the unchanged base globe.

Day and night ink use the actual globe's solar shading. A dark UI does not make
every illuminated ocean suitable for pale ink: lit areas take dark graphite,
shadow areas take a light muted stroke. Pressure and roughness belong to vertices
and do not regenerate on time, zoom, drag/rest or frame rate.

## Implementation and isolation

`tools/sea-creature-lines.js` authors 1,848 vertices. Body contour follows a curved
spine with uneven bends and a tapering tail. Anatomy, curved hatch marks and
broken wave lines are separate layers, all made once at module initialization.

The study compiles those points onto a unit sphere using a tangent frame at the
chosen sea coordinate. It reuses the app's exact cached pencil projector and
horizon clipping. The figure foreshortens toward the limb and disappears behind
the world. There is no flat DOM sticker or screen-positioned sprite.

The study wraps the real `G.sphere`, drawing its illustration immediately after
the surface and before real fog, weather, routes and letters. Geometry compiles
once and changes only for location or size. Switching A/B/C changes layer/ink
selection; it does not re-roll the drawing. The production render runtime remains
the sole continuous frame owner; all timing metrics include the illustration.
Diagnostic intervals do not draw frames. Metrics retain at most 600 samples and
the normal app runtime retains its existing bounded metrics/quality policy.

`tools/study-storage.js` loads before the iframe and supplies memory-only fixture
storage. The study never reads user letters, settings or identity from browser
storage. Wind is a known fixture; these creature controls make no weather API
request. App boot can fetch its local wind-cache files. No external image/model
service is required. `index.html` and the production globe remain unchanged in
this round. Nothing was deployed.

## Later land / discovery rules

The user's land direction is retained for the next design study:

1. Choose from a catalog suited to each habitat and the geographic area of the
   animal or story. A legend's area may follow a landscape/cultural region rather
   than a modern country border. Record reference provenance before assigning a
   real regional legend; do not invent an origin for a generic fantasy drawing.
2. Separate local wildlife and folklore entries so their visual treatment and
   descriptions can be assessed deliberately.
3. Roll occasional encounters from a fixed seed/window, then keep the encounter
   and world position stable for its lifetime. Rotation, zoom and a new render
   frame must never re-roll it or cause it to teleport to another region.
4. Keep few encounters visible, allow quiet empty areas, and preserve letter
   emphasis. Near-view motion can be considered after the line direction is
   chosen; reuse the single renderer and reduced-motion preference.
5. A local catalog/seed needs no additional weather API budget. Any later wind
   response should consume the already available recorded field.

These are design constraints for future work, not features already shipped.

## Verification

`node tools/test_sea_creature.cjs`: nine ocean/size cases, deterministic placement,
1,848-vertex budget, unit-sphere attachment, bounded pressure, full-turn projection
parity, horizon containment and zero back-side strokes. See
`SEA_CREATURE_LINE_TESTS.json`.

Browser observations and callback measurements are saved in
`SEA_CREATURE_BROWSER_QA.json`; screenshots are under `tools/sea-creature-*`.
Checks cover A/B/C, close/whole-world, drag, hidden back side, day/night, placement,
sizes and mobile viewport. Callback measurements are JavaScript time, not GPU
cost or a physical-device FPS guarantee. Physical phone touch/performance remain
to verify before production integration.

The existing tokenized four-hour read-only LAN helper allowlists this study and
both new JS files. It can be started with
`node tools/preview-mobile.cjs <private-LAN-IPv4> 8736 sea-creature-studies.html`.
No LAN listener was started for this round.
