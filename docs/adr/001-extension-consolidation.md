# ADR-001: Consolidate 5 Chrome Extensions into Peakflow Tools

**Status:** Accepted
**Date:** 2026-02-18
**Decision Makers:** dabraham + 4-agent council review

## Context

Five separate Chrome/Brave extensions are installed for tab/window management, volume control, and video speed control:

1. **Tab to Window/Popup** (v3.3.3) — 17 JS files, 8 features
2. **Merge Windows** (v1.3.0) — 1 file, 1 feature
3. **Tab Sorter** (v0.7) — 2 JS files, 9 features
4. **Volume Master** (v2.4.0) — Browserify bundles, 28 modules, 11 features
5. **Video Speed Controller** (v0.9.5) — 3,400-line inject.js, 20+ classes, 19 features

Of the 48 total features, 16 were selected for the unified extension via interactive feature toggle review.

## Decision

Consolidate the 16 selected features into a single Manifest V3 extension called **Peakflow Tools**.

## Rationale

**For consolidation:**
- Single popup surface instead of 5 extension icons
- Shared permission manifest — easier to audit
- Single keyboard shortcut namespace
- Personal use — no Web Store review constraints

**Against consolidation (considered and accepted as trade-offs):**
- Existing extensions already work with zero bugs
- Volume Master's 28-module Browserify bundle cannot be trivially ported
- Video Speed's 3,400-line inject.js requires a rewrite, not a copy
- Offscreen document (MV3) for volume cannot be shared with speed features

The consolidation delivers real UX value (one icon, one popup, one tool) at an acceptable cost when phased properly.

## Architecture: Approach B — Feature Domains with Subdirectories

```
peakflow-tools/
  manifest.json
  service-worker.js
  features/
    tabs/
      tab-to-window.js
      merge-windows.js
      sort-tabs.js
    volume/   (Phase 3+)
    speed/    (Phase 2+)
  content-scripts/  (Phase 2+)
  offscreen/        (Phase 5)
  popup/
    popup.html
    popup.js
    popup.css
  options/          (Phase 6)
  shared/
    constants.js
  icons/
```

**Why Approach B over alternatives:**
- **vs. Approach A (Flat):** B pre-structures for future phases without reorganization cost
- **vs. Approach C (esbuild):** Build tooling is overkill for Phase 1's ~150 lines of JS. Can add later if needed.

**No build tools.** ES modules in service worker (natively supported in MV3). Popup uses `<script>` tag ordering with namespace pattern.

## Phased Implementation

| Phase | Scope | Effort | Features |
|-------|-------|--------|----------|
| 1: Tabs | Tab to Window, Merge, Sort | 1-2 days | 3 |
| 2: Speed Core | D/S/R/G/V + enable/disable + blacklist + popup | 3-5 days | 10 |
| 3: Simple Volume | Slider (0-100%), Reset, Audible Tabs | 2-3 days | 3 |
| 4: Overlay | Shadow DOM speed controller, drag, fullscreen | 1 week | — |
| 5: Full Volume | Web Audio 0-600%, offscreen doc, tabCapture | 1 week (time-boxed) | — |
| 6: Config | Custom key bindings, options page | 2-3 days | — |

## Key Technical Decisions

### Video Speed: Rewrite inject.js from scratch (~300 lines)
Do not prune the 3,400-line original. Use it as behavior reference only. Port only: MutationObserver, keyboard handler with input-focus guard, setPlaybackRate with clamping, minimal overlay.

### Message Bridge: Use chrome.scripting.executeScript({world: "MAIN"})
Replace the vulnerable `window.postMessage("*")` bridge pattern. This eliminates `web_accessible_resources` and the privilege escalation risk from hostile page scripts spoofing messages.

### Volume: Simple first, Web Audio later
Phase 3 uses `HTMLMediaElement.volume` (0-100%) with no offscreen document. Phase 5 adds full Web Audio (0-600%) with tabCapture, time-boxed to 1 week. If Phase 5 exceeds budget, Phase 3 ships as permanent.

### Permissions: Declare upfront
```json
{
  "permissions": ["tabs", "storage", "activeTab", "offscreen", "tabCapture"]
}
```
Personal use — no privacy review concern. Avoids re-approval prompts when adding features.

### Keyboard Commands: 3 of 4 slots
- Alt+X — Tab to Normal Window
- Alt+M — Merge All Windows
- Alt+S — Sort by URL

Video speed shortcuts (D/S/R/G/V) are page-level keyboard listeners in inject.js, not chrome.commands.

## Security Considerations (from council security review)

- **Critical:** postMessage bridge → mitigated by executeScript MAIN world
- **Critical:** tabCapture is functionally a wiretap → add visual badge indicator when active
- **High:** inject.js exposed via web_accessible_resources → use `use_dynamic_url: true`
- **High:** Settings embedded in page DOM → do not port this pattern
- **High:** Keyboard conflicts on text inputs → input-focus guard is mandatory
- **Medium:** Shadow DOM overlay → use closed mode

## Risks

1. **inject.js scope creep** — Discipline required to stay at ~300 lines
2. **Offscreen document fragility** — MV3 can garbage collect it; needs lifecycle management
3. **Popup UI complexity** — 3 feature domains in one popup; tabbed UI needed from Phase 2
4. **Brave compatibility** — tabCapture and offscreen doc APIs need verification in Brave

## Consequences

- 5 existing extensions can be progressively disabled as phases complete
- Single codebase to maintain, debug, and evolve
- All future Chrome extension features go into Peakflow Tools
