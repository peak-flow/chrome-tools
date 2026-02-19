# Peakflow Tools

A unified Chrome/Brave extension consolidating tab management, volume control, and video speed features into a single tool.

## Features

### Phase 1 — Tab Management (current)

| Feature | Shortcut | Description |
|---------|----------|-------------|
| Move to New Window | Alt+X | Move highlighted tabs to a new browser window |
| Merge All Windows | Alt+M | Pull all tabs from every window into the current one |
| Sort Tabs by URL | Alt+S | Alphabetically sort non-pinned tabs by URL |

All features are also accessible from the popup (click the extension icon).

### Planned Phases

- **Phase 2:** Video speed keyboard controls (D/S/R/G/V), overlay controller, enable/disable, domain blacklist
- **Phase 3:** Per-tab volume slider, reset volume, audible tabs list
- **Phase 4:** Draggable Shadow DOM speed overlay
- **Phase 5:** Full Web Audio volume boost (0-600%)
- **Phase 6:** Custom key bindings, options page

## Install

1. Open `brave://extensions` (or `chrome://extensions`)
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `peakflow-tools/` directory

## Architecture

Manifest V3 extension using ES modules in the service worker. No build tools required.

```
peakflow-tools/
  manifest.json
  service-worker.js           # Routes commands and messages
  features/
    tabs/                     # Tab management modules
    volume/                   # (Phase 3+)
    speed/                    # (Phase 2+)
  popup/                      # Extension popup UI
  shared/                     # Constants and utilities
  docs/adr/                   # Architecture decision records
```

See [ADR-001](docs/adr/001-extension-consolidation.md) for the full consolidation decision and phase plan.

## Origin

Consolidates functionality from 5 separate extensions:
- Tab to Window/Popup (v3.3.3)
- Merge Windows (v1.3.0)
- Tab Sorter (v0.7)
- Volume Master (v2.4.0)
- Video Speed Controller (v0.9.5)
