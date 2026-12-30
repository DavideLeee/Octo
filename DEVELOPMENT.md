# Octo — Development Checklist

**One Creator. Thousandfold Output.**

Current version: **0.9.41**. Checked items are implemented and covered by automated tests. Anything that still needs real-world verification (live models, physical devices, production credentials) stays unchecked until it has actually been tested. Nothing is marked verified just because the code exists.

## Release checklist (every change)

- Re-check real interactions and run the full automated suite; build and verify the macOS and Windows packages.
- Sync GitHub `main` only from an audited source snapshot, publish a versioned Release with checksums, and wait for the Windows installer build to pass.
- Deploy the website and download links; verify the public version, downloads and service health.
- Protect existing projects and running work when updating the local app. Report only after every runnable step is done, and record failed tests or external limits explicitly.
- Never commit local keys, user data or private project files to the public repository.

## Phase 1 · Projects & desktop

- [x] Three-column desktop layout: project search, create, pin and mute
- [x] Discuss first, then start; choose a local project folder
- [x] Separate Done / Chat / Plan views, reveal deliverables in Finder, plan view
- [x] Project details drawer configures Core / Dispatcher / Chat / Sub Agents
- [x] Ordinary chat isolated from execution; `/start` `/stop` `/restart` `/steer` `/end`
- [x] Local attachments (6 MB per file on desktop)
- [x] Legacy weekly report, source reading, LAN group chat, Magpie and local agent integrations preserved
- [x] Chat shows the agent and model that actually answered, with timestamps
- [x] Slash command menu, Enter to send, Shift+Enter for a new line; `/restart` hands new discussion to Core
- [x] Done and Plan update together whenever Core decides; plain-language summary kept separate from file evidence
- [x] Orca-style picker: official harness icons, model list, per-model reasoning effort stops
- [x] Project avatars (Morandi colors, icons, uploaded photos), inline rename, pin/mute toggles
- [x] Report length and technical depth as three-stop sliders (Brief/Balanced/Detailed, Plain/Balanced/Technical)
- [x] Done and Plan cards show timestamps and expand to the full text; project activity log one click away from Done
- [x] Chat Agent acts as the sole natural-language interface to Core — slash commands removed; explicit instructions execute against Core with visible receipt badges while questions and brainstorming never interrupt Core
- [x] Sidebar project status icons use unmistakable Green / Red / Neutral shapes (spinner, checkmark, unread badge, exclamation, pause)
- [x] Plan opens directly to the live workflow flowchart at the top, displaying helper Harness and Model on every node
- [x] Sub Agents support selecting multiple models per Harness via a checkmark multi-select dropdown and visually lock while a project is running
- [x] Batch select and delete projects; recently deleted with restore
- [ ] Verify migration of every legacy desktop action on real user data; full mute ↔ system notification integration
- [ ] Native voice input and arbitrarily large attachments
- [ ] Some harnesses only report the configured model; verify upstream model reporting live

## Phase 2 · Autonomous execution

- [x] Core sets checkable goals, decides independently and continues from a compact project record
- [x] Dispatcher picks a helper from the allowed agent/model list using failure reasons and history
- [x] Helpers deliver into isolated folders; Core accepts, sends back or re-dispatches
- [x] Persist every round, accepted files, call counts, errors and rework limits
- [x] Pause managed processes and wait for exit; checkpoints survive restarts
- [x] Multi-project queue with a concurrency limit; queued projects can be paused
- [x] Parallel helpers inside one project with a dependency graph, bounded loops and partial-batch retry
- [x] Network back-off, malformed-output self-repair, quota cooldowns, watchdog timeouts, keep-awake
- [ ] Native skills as dispatchable resources; custom harness registration and sharing
- [ ] Enforced sandboxing/permissions, a real cost ledger, long-term semantic memory and full evidence checks
- [ ] Dispatcher quality metrics and cross-project learning statistics

## Phase 3 · Reliability & scale

- [x] 100+ automated tests: four-role loop, rejection, late-reply protection after pause, queueing, parallel batches, AlphaLab-style multi-round research graphs
- [x] The packaged desktop HTML driven against the real local backend with mocked models (create, details, chat, start, Done, Plan)
- [x] Model discovery for Codex, Gemini (native `agy`), WorkBuddy, OpenCode and DeepSeek Harness
- [x] Isolated preview of the macOS window launched and verified
- [ ] Four-role loop on real models; verify each harness's model, quota and permission behavior
- [ ] At least 48 hours of real running, including network loss, sleep and restart recovery
- [ ] Real resource scheduling and cost accounting for 1 / 6 / 100 projects
- [ ] Measure human intervention time, quality and cost against a fixed benchmark

Capabilities that have not passed real-world testing are not marked verified. Single-project reliability first, then scale.

## Accounts (0.8.11)

- [x] Standalone account service, email one-time codes, browser pairing, desktop session restore and sign-out
- [x] Google OAuth callback with signature verification; email delivery and persistent cloud configuration templates
- [x] Google and email sign-in for the same verified address unify into one account
- [x] Production deployment on HTTPS with real Google sign-in from a phone browser
- [ ] Production email delivery (requires the owner to configure Resend or SMTP and SPF/DKIM)
- [ ] macOS Keychain session storage (currently a private 0600 file)

## Cross-network collaboration (0.9.0)

- [x] Invite by verified email, accept/decline, member removal and self-leave with immediate revocation
- [x] Durable remote command queue, identity attribution, duplicate protection, single-host freeze and handoff
- [x] New host imports goal, chat and plan; local files and agent sessions are never migrated automatically
- [x] Cross-account, cross-host integration test against real service routes with mocked models
- [ ] Field test across physical devices on different networks

## Mobile remote (0.9.1 – 0.9.5)

- [x] Independent mobile sign-in, project list, Done / Chat / Plan, history, control commands and receipts
- [x] Phones are never host candidates; remote requests limited to project actions; same-origin checks, HttpOnly sessions
- [x] Installable PWA with service worker; desktop "Mobile" view with QR code and per-project sync toggle
- [x] 17 font sizes (75%–155%) on desktop and mobile
- [ ] Real-device Safari / Android acceptance; native `.ipa` / `.apk` builds (Capacitor scaffold in `mobile/`)

## Windows (0.9.5+)

- [x] Agent discovery for `.exe` / `.cmd` / `.bat`, process-tree cleanup, folder picker and Explorer reveal
- [x] Guided Inno Setup installer with bundled Node.js, built by GitHub Actions
- [ ] End-to-end test on physical Windows 10/11 hardware

## Website

- [x] Official site at octodesk.cn: home, philosophy, docs, privacy; mobile layout; dark and light themes
- [x] Deployed to DigitalOcean behind Caddy without interrupting `auth.octodesk.cn`

## Release engineering

- [x] `scripts/release-audit.py` stages an allowlisted, secret-scanned source snapshot
- [x] `scripts/publish.sh` checks the latest published tag, preserves history, never force-pushes or replaces a release
- [ ] Apple Developer ID signing and notarization
