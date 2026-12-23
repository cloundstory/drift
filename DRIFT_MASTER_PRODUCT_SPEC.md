# DRIFT — Master Product & Build Spec
Version: 1.0  
Purpose: Portfolio-grade implementation guide for Codex  
Primary platform: Mobile-first PWA  
Project URL: https://cloundstory.github.io/drift/

---

# 1. Product Thesis

## One-sentence definition

**Drift is a private digital letter that travels through the real world, carried by time and weather.**

Drift is not a messaging app.

It is an experience about:

- distance
- waiting
- weather
- release
- arrival
- memory
- privacy

The key idea is simple:

> A digital message should not always arrive instantly.

The sender writes a letter, releases it into the wind, and then loses control of it.  
The journey is influenced by time and real-world weather.  
The receiver eventually experiences the letter arriving as a physical-feeling object.

The waiting itself is part of the message.

---

# 2. Core Product Principles

Every feature must strengthen at least one of these pillars:

1. **Distance**
2. **Time**
3. **Weather**
4. **Privacy**
5. **Memory**

If a proposed feature does not strengthen one of these, it should normally not be added.

Examples of features that fit Drift:

- weather-driven travel
- route visualization
- letter arrival animation
- travel history
- encrypted delivery
- device-based private keys
- notification based on journey state
- historical journey traces on the globe

Examples that do not fit Drift by default:

- follower counts
- public profiles
- social feeds
- likes
- typing indicators
- online status
- instant chat
- streaks
- gamified achievements
- aggressive badges
- excessive dashboards
- heavy settings UI

---

# 3. Emotional Direction

Drift should feel:

- quiet
- contemplative
- atmospheric
- tactile
- slightly imperfect
- slow
- intimate
- physical
- distant
- alive

Drift should NOT feel:

- futuristic
- neon
- cyberpunk
- gamified
- dashboard-heavy
- overly polished in a sterile SaaS way
- like Google Maps
- like WhatsApp
- like Telegram
- like a productivity tool
- like a game HUD

The product should feel like a small private ritual.

---

# 4. Core Experience Loop

The canonical user journey is:

```text
WRITE
  ↓
RELEASE
  ↓
DRIFT
  ↓
WAIT
  ↓
ARRIVE
  ↓
READ
  ↓
REMEMBER
```

Every major screen should support this loop.

---

# 5. Interaction Philosophy

## 5.1 Actions should live inside the world

Avoid making the experience a collection of buttons.

Whenever possible:

- touch the letter instead of pressing "Open"
- swipe the paper instead of pressing "Send"
- touch a route or point on the globe instead of opening a list
- touch an arrived letter instead of pressing "Read"
- rotate the globe directly instead of using directional buttons

UI panels should be secondary.

The world itself should be the main interface.

---

## 5.2 Release is irreversible in feeling

The user may cancel before release.

After release:

> The user has let the letter go.

The swipe gesture only affects the initial launch animation.

It must NOT determine the long-term travel speed.

After launch:

**weather and the simulation control the journey.**

This metaphor is central to Drift.

---

# 6. Core Screens

The product should eventually contain the following major experiences.

## A. Compose

A tactile sheet of paper.

Focus:

- writing
- paper
- quiet typography
- minimal controls
- no visual clutter

Primary action:

**Swipe upward to release.**

No prominent Send button.

---

## B. Release

Hero animation.

Sequence:

```text
paper idle
↓
user swipes
↓
paper resists slightly
↓
edge catches wind
↓
paper curls / deforms
↓
paper accelerates
↓
paper passes camera / exits
↓
cinematic cut
↓
globe appears
↓
sender point appears
↓
journey begins
```

This should become one of Drift's signature interactions.

---

## C. Journey Globe

The main world view.

Shows only relevant information.

Possible layers:

```text
distant stars
night haze
atmospheric particles
foreground particles
globe
cloud / weather layer
route
letter marker
city glow
atmosphere rim
```

Avoid information overload.

The user should feel like they are observing a journey, not reading a logistics dashboard.

---

## D. Arrival

Second hero interaction.

Arrival should feel opposite to sending.

Sending:

> energy → release → distance

Arrival:

> silence → approach → contact

Sequence:

```text
quiet world
↓
letter appears in distance
↓
slow side-to-side glide
↓
shadow becomes stronger
↓
paper descends
↓
paper touches surface
↓
brief stillness
↓
user touches paper
↓
letter opens
```

Avoid generic modal:

"Your letter has arrived!"

The physical arrival itself is the notification inside the product.

---

## E. Journey Memory

After delivery, the letter should not become only a static message.

Every letter should preserve its journey.

Possible data:

- origin
- destination
- send timestamp
- arrival timestamp
- total travel time
- approximate distance
- strongest wind
- rain encountered
- number of storms / weather events
- longest quiet period
- major route milestones

Example copy:

> It crossed rain twice.

> For two nights, it drifted above the sea.

> The strongest wind carried it east at 31 km/h.

Weather should become narrative memory.

---

# 7. Visual System

## 7.1 General style

The visual identity should remain minimal and atmospheric.

Preferred palette identity already established:

- Deep Navy: `#2b3245`
- Warm Cream: `#f0ece2`
- Gold Accent: `#c69a54`

These colors should remain anchors, not strict limits.

Avoid highly saturated interface colors.

---

## 7.2 Depth strategy

The next major visual upgrade should focus on depth, not more detail.

Use subtle parallax.

Suggested relative movement:

```text
stars        ~0.02x
distant haze ~0.05x
dust         ~0.10x
globe        1.00x
foreground   ~1.05–1.10x
```

Exact values may change.

The effect must remain subtle.

The user should perceive depth without consciously noticing a parallax effect.

---

## 7.3 Living World

The world should never feel frozen.

Use slow micro-motion:

- atmospheric breathing
- slight haze drift
- cloud movement
- asynchronous star twinkle
- subtle city glow variation
- weather movement
- occasional distant shooting star
- small wind-driven particles

Do NOT auto-spin the world like a screensaver.

The globe should feel alive, not demonstrative.

---

# 8. Motion Language

Motion is a major part of the Drift identity.

## Slow motions

Used for:

- globe
- haze
- weather
- background stars
- idle letter
- arrival descent

## Fast motions

Reserved for:

- release
- wind capture
- letter passing camera
- cinematic transitions

This contrast makes hero moments feel meaningful.

---

## Motion rules

1. Avoid arbitrary bouncing.
2. Avoid spring effects unless physically motivated.
3. Avoid generic SaaS slide transitions.
4. Use inertia where physical.
5. Use easing that suggests air resistance.
6. Motion should reinforce meaning.
7. Animation must remain interruptible where appropriate.
8. Reduced-motion mode must exist.

---

# 9. Audio Direction

Audio is optional but valuable.

Use subtle environmental sound:

- wind
- low room ambience
- soft paper movement
- rain
- distant atmospheric texture

Audio should react to context, not continuously demand attention.

Arrival should become quieter before impact.

Release may briefly emphasize wind.

Never autoplay loud audio.

Always provide a clear mute option.

---

# 10. Performance Rules

Drift must remain mobile-first.

Target:

- smooth interactions on modern mid-range phones
- avoid excessive GPU passes
- no unnecessary 3D engine migration unless justified
- keep Canvas-based procedural rendering if it continues to serve the visual goal

Use adaptive quality.

Suggested modes:

```text
AUTO
HIGH
LOW
REDUCED MOTION
```

AUTO may reduce, in this order:

1. foreground particle density
2. distant particle density
3. blur radius
4. atmospheric effects
5. cloud detail
6. secondary weather detail

Do NOT remove core interaction animation first.

Hero interactions should remain coherent even on low quality.

---

# 11. Privacy Philosophy

Privacy is part of the product, not a settings feature.

Core principle:

> Drift's server should not be capable of reading private letters.

This is stronger than:

> Drift promises not to read your letters.

The architecture should make plaintext access impossible under normal operation.

---

# 12. Threat Model

Drift should explicitly design against:

## Protect against

- database leaks
- server compromise exposing plaintext letters
- network interception
- accidental logging
- plaintext analytics capture
- link preview crawlers
- server operator reading letter content
- sync implementation leaking message bodies

## Partially protect against

- stolen device
- compromised browser profile
- malicious browser extensions
- device malware
- exposed unlocked session

## Cannot protect against

- recipient screenshots
- recipient copying the message
- fully compromised sender device
- fully compromised receiver device
- deliberate sharing by recipient

Never market Drift as "100% private."

Prefer specific claims.

---

# 13. Data Classification

Every data field must have a classification.

Example:

| Data | Sensitivity | Server Needs It? | Encryption |
|---|---|---:|---|
| Letter body | Critical | No plaintext | E2EE |
| Attachment | Critical | No plaintext | E2EE |
| Device public key | Public/security | Yes | Public |
| Device private key | Critical | No | Device only |
| Delivery state | Metadata | Yes | Server-visible |
| Send time | Metadata | Possibly | Minimize |
| Arrival time | Metadata | Possibly | Minimize |
| Route | Metadata | Prefer minimized | Evaluate |
| Weather snapshot | Metadata | Maybe | Evaluate |
| Push subscription | Sensitive metadata | Yes | Server-side protected |

Every new field added to backend must answer:

1. Why does the server need it?
2. Can it be removed?
3. Can it be encrypted?
4. How long is it retained?
5. What happens if the database leaks?

---

# 14. Encryption Architecture

High-level target:

```text
Sender device
    │
    │ plaintext
    ▼
Client-side encryption
    │
    ▼
Encrypted payload
    │
    ▼
Drift Relay
    │
    │ ciphertext only
    ▼
Recipient device
    │
    ▼
Client-side decryption
    │
    ▼
plaintext
```

The relay should store encrypted payloads only.

---

## Important crypto rule

**Do not invent a custom cryptographic protocol.**

Use established, reviewed constructions and libraries.

Do not manually combine algorithms unless there is a strong, reviewed reason.

The implementation should eventually undergo a separate security review.

---

# 15. Key Management

This is one of the hardest parts of the product.

Private keys must not be treated like ordinary app settings.

Avoid storing raw private keys as plaintext in:

- localStorage
- query parameters
- logs
- analytics
- server database

Prefer browser/device key storage patterns that minimize export of raw key material.

Key recovery must be designed intentionally.

Possible future UX:

```text
YOUR DRIFT KEY

This key belongs to this device.

[ Secure backup ]

Without your key,
Drift cannot recover your private letters.
```

Never create fake recovery.

If Drift cannot recover encrypted content, the product should explain that honestly.

---

# 16. Drift Port

Drift Port is the private relationship channel between two people.

It is not a public social profile.

Preferred connection mechanisms:

- invite link
- QR code
- direct pairing

Avoid open people search initially.

Concept:

```text
Person A
   ○
 Drift Port
   │
   │ private connection
   │
   ○
Person B
```

The relationship should feel intentional.

---

# 17. Multi-device Architecture — Later Phase

Each device may eventually have its own key identity.

Example:

```text
Account

├── iPhone
│   ├── public key
│   └── private key
│
└── Laptop
    ├── public key
    └── private key
```

New devices should require approval.

Possible UX:

```text
A new device wants to join Drift.

MacBook
Bangkok

Confirm from your iPhone.
```

Do not silently copy private keys between devices.

---

# 18. Notifications

Notifications should extend the journey, not turn Drift into chat.

Avoid:

> New message from Bob

Prefer:

> A letter has begun to drift.

> Your letter is getting closer.

> A letter arrived quietly this morning.

Notification payloads should minimize private content.

Do not place letter text inside push notifications.

---

# 19. World Memory

Over time, the globe should become the user's private map of correspondence.

Each completed journey can leave a subtle historical trace.

Example:

```text
            •
          ╱
      •──○────•
         ╲
          ╲
           •
```

This is not a social graph.

It is a personal memory map.

Old routes should not overwhelm the globe.

Possible visual treatment:

- low opacity
- appear on interaction
- cluster at far zoom
- fade unless selected

---

# 20. PHASE ROADMAP

---

# PHASE 0 — PRODUCT FOUNDATION

## Goal

Lock Drift's identity before adding more features.

## Deliverables

- product thesis
- core pillars
- motion rules
- visual rules
- privacy principles
- threat model
- data classification
- architecture map
- technical debt list
- current interaction inventory

## Codex tasks

1. Audit current project structure.
2. Identify rendering layers.
3. Identify all major states.
4. Identify duplicated UI logic.
5. Identify performance hotspots.
6. Identify all storage locations.
7. Identify all external network calls.
8. Document current data flow.
9. Document current local persistence.
10. Create a development TODO grouped by phase.

## Acceptance criteria

Phase 0 is complete when:

- every major feature maps to a product pillar
- current data flow is documented
- privacy risks are known
- no ambiguous core navigation remains
- no new feature is required to explain what Drift is

---

# PHASE 1 — LIVING WORLD

## Goal

Make the globe visually portfolio-grade.

## Main work

### Depth

- multi-layer star field
- haze
- subtle parallax
- foreground particles
- atmosphere rim
- improved cloud depth
- improved city glow
- improved twilight transition

### Environmental behavior

- wind-driven dust
- weather-driven haze
- asynchronous stars
- subtle breathing atmosphere
- occasional shooting star

### Performance

- adaptive quality
- capped particle pools
- cached globe layers
- low-quality fallback
- reduced motion

## Important constraint

Do not add unnecessary UI.

This phase is primarily visual and rendering work.

## Acceptance criteria

- idle globe feels alive for 10+ seconds
- no obvious looping animation
- depth is perceivable
- touch/drag remains responsive
- mobile performance remains stable
- low-quality mode remains visually coherent

---

# PHASE 2 — HERO JOURNEY

## Goal

Make Write → Release → Globe → Travel → Arrival the signature Drift experience.

## 2A. Compose polish

Improve:

- paper texture
- cursor / text treatment
- handwriting-like feeling without sacrificing readability
- focus states
- keyboard behavior
- mobile viewport handling

---

## 2B. Release animation

Implement:

- initial resistance
- edge curl
- wind capture
- paper deformation
- depth / perspective
- acceleration
- foreground pass
- cinematic transition to globe

Do not simply fade between screens.

The visual continuity must imply:

> This is the same physical letter.

---

## 2C. Journey state

Implement:

- sender marker
- recipient marker
- route reveal
- travel marker
- weather influence
- progress based on simulation state

Avoid generic progress bars as primary feedback.

---

## 2D. Arrival animation

Implement:

- distant letter appearance
- glide path
- subtle oscillation
- scale increase
- ground/surface shadow
- landing
- short pause
- tap to pick up
- unfold/open transition

## Acceptance criteria

A viewer should remember Drift after seeing the full sequence once.

---

# PHASE 3 — JOURNEY MEMORY

## Goal

Make each delivered letter retain emotional and visual value.

## Deliverables

Create a Journey Record.

Possible schema:

```text
journeyId
origin
destination
startedAt
arrivedAt
distanceKm
weatherEvents[]
windEvents[]
routeSamples[]
summary
```

Do not finalize backend schema until privacy analysis is performed.

## UI

Journey view should prioritize storytelling over telemetry.

Example:

```text
Thailand → Japan

4 days 17 hours

It crossed rain twice.
Strongest wind: 31 km/h.
Two nights were spent above the sea.
```

Optional deeper view can expose more detail.

## Globe integration

Completed journeys may leave subtle memory traces.

## Acceptance criteria

- a delivered letter still has a meaningful object state
- travel history can be revisited
- weather becomes story, not decorative API data
- archive does not feel like an email inbox

---

# PHASE 4 — PRIVATE DRIFT

## Goal

Move from local prototype privacy to real cryptographic privacy.

## Deliverables

- reviewed E2EE design
- device key lifecycle
- encrypted payload format
- encrypted attachment strategy
- relay server
- retention rules
- metadata minimization
- delete flow
- lost-device behavior
- recovery model
- threat model revision

## Required rule

The backend must never require letter plaintext.

## Security gates

Before completion:

- no letter content in analytics
- no letter content in logs
- no raw private keys in server storage
- no plaintext payloads in local debug logs
- CSP configured
- dependency review
- XSS-sensitive rendering reviewed
- secret handling reviewed
- production HTTPS only

## Acceptance criteria

A database dump must not reveal letter content.

---

# PHASE 5 — DRIFT NETWORK

## Goal

Turn Drift into a usable private two-person communication experience.

## Features

### Drift Port

- invitation
- QR pairing
- connection management
- revocation
- identity confirmation

### Multi-device

- device list
- new device approval
- device revocation
- encryption to authorized devices

### Notifications

- journey updates
- arrival
- optional proximity milestone

### Offline/PWA

- offline shell
- resilient local state
- sync recovery
- failed delivery recovery

## Constraint

Do not turn Drift into instant chat.

The intentional delay remains fundamental.

---

# PHASE 6 — PORTFOLIO POLISH

## Goal

Freeze features and polish the project into a professional case study.

## Visual QA

- mobile Safari
- Android Chrome
- desktop Chrome
- desktop Safari where possible
- multiple screen ratios
- high DPI
- safe area handling
- keyboard appearance
- orientation changes

## Accessibility

- reduced motion
- keyboard navigation
- ARIA labels
- contrast
- focus indicators
- non-color-only weather signals
- audio controls

## Performance audit

Measure:

- load time
- JS size
- render time
- canvas frame cost
- memory
- particle count
- image decode
- network calls

## Privacy documentation

Create a human-readable privacy page.

Example:

### Drift can see

- encrypted payload size
- delivery state
- limited routing metadata
- technical service logs

### Drift cannot see

- letter text
- decrypted attachments
- private keys
- plaintext archive

Never claim more than the architecture guarantees.

---

# 21. Portfolio Case Study Structure

Use the project as a narrative.

## 01 — The Question

**What if a digital letter had to travel?**

## 02 — The Problem

Digital communication is instant.

Distance has become invisible.

Waiting has disappeared.

## 03 — The Concept

Distance, time, and weather become part of the message.

## 04 — Core Loop

Write → Release → Drift → Arrive → Remember

## 05 — Interaction Design

No Send button.

The user physically releases the letter into the wind.

## 06 — Procedural World

Real weather influences the journey.

## 07 — Motion Design

The letter is treated like a physical object.

## 08 — Privacy

Private communication should be private by architecture.

## 09 — System Architecture

Client encryption → encrypted relay → recipient decryption.

## 10 — The Result

A communication experience where waiting is part of the message.

---

# 22. Codex Development Rules

These rules should be followed throughout implementation.

## Rule 1 — Preserve the concept

Do not add generic product patterns if a more Drift-native interaction is possible.

## Rule 2 — Refactor before duplication

Do not repeatedly patch large monolithic functions.

Extract systems when complexity increases.

Suggested conceptual systems:

```text
render/
  globe
  stars
  atmosphere
  weather
  particles
  route
  letter

motion/
  release
  arrival
  transitions

state/
  journey
  compose
  archive
  settings

privacy/
  crypto
  keys
  storage

services/
  weather
  relay
  push
```

Exact architecture may differ depending on the current repository.

---

## Rule 3 — Visual changes must preserve FPS

Every new visual feature must be checked against mobile rendering cost.

---

## Rule 4 — Privacy by default

Never send user content to third parties unless explicitly required and documented.

No analytics should capture:

- message body
- decrypted content
- private key
- invite secret
- recovery secret

---

## Rule 5 — Do not expose implementation secrets

Never commit:

- API secrets
- service credentials
- private signing keys
- production environment secrets

Use environment variables where appropriate.

---

## Rule 6 — Avoid premature backend expansion

Finish the core experience first.

Order:

```text
Visual World
↓
Release
↓
Journey
↓
Arrival
↓
Memory
↓
Encryption
↓
Network
```

---

# 23. Suggested Immediate Sprint

Start with Phase 0 + Phase 1.

## Sprint A — Audit

Codex should inspect the current codebase and produce:

```text
CURRENT_ARCHITECTURE.md
RENDER_PIPELINE.md
DATA_FLOW.md
PRIVACY_RISKS.md
PERFORMANCE_NOTES.md
```

Then implement only safe refactors required for future work.

---

## Sprint B — Living World

Implement in this order:

1. rendering layer separation
2. subtle star depth
3. haze layer
4. foreground particles
5. parallax
6. atmosphere breathing
7. weather motion polish
8. city glow polish
9. quality scaling
10. reduced-motion support

Do not begin large backend work yet.

---

## Sprint C — Hero Release

Once Phase 1 is stable:

1. audit current paper mesh
2. improve edge curl
3. wind resistance
4. camera pass
5. release-to-globe visual match
6. sender point reveal
7. route start

---

# 24. Definition of Done

Drift is portfolio-ready when the following statement is true:

> A person can open Drift with no explanation, write a letter, release it, understand that it is physically traveling through a weather-driven world, experience its arrival, revisit the journey afterward, and understand why Drift's privacy architecture is meaningfully different from a normal messaging app.

The product should demonstrate:

- strong visual authorship
- deliberate interaction design
- procedural animation
- meaningful real-world data use
- mobile performance awareness
- privacy engineering
- coherent product thinking

---

# 25. Final Product Guardrail

Whenever a feature is proposed, ask:

> Does this make the letter feel more real, the distance more meaningful, the waiting more valuable, the memory more lasting, or the communication more private?

If the answer is no:

**Do not add it yet.**
