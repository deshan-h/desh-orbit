<div align="center">

# DESH Orbit v2.0

**A lightweight, 100% offline Windows floating radial app launcher & instant system quick-tools hub.**

[![Latest Release](https://img.shields.io/github/v/release/deshan-h/desh-orbit?style=for-the-badge&color=38bdf8&label=Latest%20Release)](https://github.com/deshan-h/desh-orbit/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/deshan-h/desh-orbit/total?style=for-the-badge&color=34d399&label=Downloads)](https://github.com/deshan-h/desh-orbit/releases)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011%20(x64)-0284c7?style=for-the-badge)](https://desh.s.gy/desh-orbit)
[![Offline](https://img.shields.io/badge/Mode-100%25%20Offline-0f172a?style=for-the-badge&labelColor=1e293b)](#)

<br />

<img src="docs/desh-orbit-v2-poster.jpg" alt="DESH Orbit v2.0 Launch Poster" width="760" />

<br />
<br />

**[Download DESH Orbit v2.0 (Direct Installer)](https://desh.s.gy/desh-orbit)** &bull; **[GitHub Releases](https://github.com/deshan-h/desh-orbit/releases/latest)**

</div>

---

## Overview

**DESH Orbit** sits unobtrusively at your chosen screen corner as a translucent floating bubble. With a single click — or by pressing **`Ctrl + Shift + D`** anywhere — it blooms into a **90° frosted-glass radial launcher** paired with an **8-tool vertical quick-utilities bar** and an auto-opening **Clipboard History** popover.

Designed cleanly for everyday productivity on Windows 10 and Windows 11 with **zero background internet requirements** and **no admin privileges needed to install**.

---

## Key Features & v2.0 Highlights

### 1. Frosted Glass 90° Radial Wheel & Dual-Orbit Bubble
- **90° Corner Quarter-Circle Wheel** with dark frosted glassmorphism, orbital track guides, segmented arc slices, and theme-tinted hover pills.
- **3-Ring Radial Capacity:**
  - **Inner Hub (3 quick system slots):** `This PC`, `Control Panel`, `Sticky Notes` *(or customizable slots)*.
  - **Arc 1 & Arc 2:** Add your favorite Windows apps, custom `.exe` shortcuts, and frequently opened folders.
- **Dual-Orbit Hover Animation** with smart **Idle Auto-Fade** when not in use.
- **Snap to Any of the 4 Screen Corners** cleanly with smooth edge-snapping.

### 2. All-New 8 Quick Tools Bar (Ergonomic Best-Practice Order)
Ordered from closest to the radial wheel outward:
1. **Clipboard History** *(auto-opens with the bubble)* — Search copied snippets, click to re-copy, or clear history inside a frosted-glass popover.
2. **Network Adapters** — Inspect Windows network adapters live and enable/disable connections with one click.
3. **Mute / Unmute Audio** — Instant system audio toggle powered by a persistent background worker.
4. **Do Not Disturb (On / Off)** — Toggle Windows toast notifications right from your corner bar.
5. **Snipping Tool** — Instant Windows screen capture (`ms-screenclip:`).
6. **Calculator** — Quick launch.
7. **Control Panel** — Direct launch (`control.exe`).
8. **Programs & Features** — Direct access to installed apps & uninstaller (`control.exe appwiz.cpl`).

### 3. Windows 11-Style Glass Settings Studio
Open Settings via right-click on the bubble or the system tray icon:
- **My Apps:** Interactive visual 3-arc radial slot builder with `+` slot picker (`Windows Apps`, `Custom App`, `Folders`), **Drag & Drop reordering** between slots, and one-click **Reset to Default**.
- **Personalization:**
  - **4 Accent Themes:** `Cyan Blue`, `Emerald Mint`, `Royal Violet`, `Sunset Amber` (live-synced across the bubble, wheel, toolbars, and Settings).
  - **Screen Corner:** Switch smoothly between all 4 screen corners.
  - **Bubble Size Slider** (`32 px – 56 px`) & **Corner Distance Slider** (`0 px – 60 px`).
  - **Idle Auto-Fade** & **Launch with Startup** toggles.
- **About:** Version details and DESH Digital Hub quick links.

### 4. Performance & Keyboard Shortcuts
- **Pre-Warmed Tool Window & Background Workers:** Eliminates cold-start delay on Clipboard History, Shell Icons, and Audio Mute.
- **In-Memory Config Cache & Snappy Timings:** Crisp responsiveness when expanding or switching panels.
- **Global Shortcut:** Press **`Ctrl + Shift + D`** *(fallback: **`Alt + Shift + O`**)* from any window to expand or collapse the wheel.
- **Single-Instance Lock:** Prevents duplicate floating bubbles on re-launch.

---

## Installation (Windows 10 / 11 • x64)

1. Download **`DESH.Orbit.Setup.2.0.0.exe`** from **[https://desh.s.gy/desh-orbit](https://desh.s.gy/desh-orbit)** or the **[Latest Release](https://github.com/deshan-h/desh-orbit/releases/latest)**.
2. Double-click the installer *(per-user NSIS install — no administrator password required)*.
3. Choose whether to add a Desktop shortcut and finish setup.
4. Launch **DESH Orbit** from the Desktop or Start Menu.

> **Windows SmartScreen Note:** Because DESH Orbit is an independent free offline app without a paid code-signing certificate, Windows Defender SmartScreen may display *"Windows protected your PC"*. Click **More info → Run anyway** to proceed safely.

---

## Run & Build From Source

### Prerequisites
- **Node.js** (v20+)
- **Windows 10 / 11**

### Development
```powershell
git clone https://github.com/deshan-h/desh-orbit.git
cd desh-orbit
npm install
npm start
```

> If launching inside an environment where `ELECTRON_RUN_AS_NODE` is set, clear it first:
> ```powershell
> Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
> npm start
> ```

### Build Windows Installer (`.exe`)
```powershell
npm run dist
```
The compiled NSIS installer is generated inside `dist/DESH Orbit Setup 2.0.0.exe`.

---

## Project Structure

```text
desh-orbit/
├── main.js                          # Electron entry point, single-instance lock & global hotkey
├── preload.js                       # Secure contextBridge API for renderer windows
├── config.json                      # Default public configuration (copied to userData on packaged runs)
├── docs/
│   └── desh-orbit-v2-poster.jpg     # Release poster artwork
├── src/main/
│   ├── bubbleWindow.js              # Floating corner bubble geometry, snapping & expand/collapse
│   ├── configStore.js               # In-memory cached config persistence
│   ├── constants.js                 # Arc limits, defaults & userData config path
│   ├── ipcHandlers.js               # Unified IPC handlers & quick-launch targets
│   ├── psWorker.js                  # Persistent PowerShell worker wrapper
│   ├── settingsWindow.js            # Glassmorphic Settings window controller
│   ├── shellIconWorker.js           # Native Windows app/folder icon extractor
│   ├── systemTools.js               # Audio mute, Do Not Disturb & network adapter controls
│   ├── toolsStore.js                # Clipboard history watcher & local store
│   ├── toolWindow.js                # Pre-warmed quick-tool popover window
│   ├── tray.js                      # System tray icon & context menu
│   └── windowsDiscovery.js          # Installed Windows apps & frequent folders discovery
└── renderer/
    ├── index.html / app.js / style.css          # Bubble + 90° radial wheel + 8-tool bar
    ├── launcher/                                # Arc layout engine & drag controller
    ├── tools.html / tools.js / tools.css        # Clipboard & Network popover panels
    ├── settings.html / settings.js / settings.css
    ├── settings/components/                     # Modular Win 11 settings tabs & slot builder
    └── shared/themePresets.js                   # Unified 4-theme CSS variables
```

---

<div align="center">

## Developed by DESH Digital Hub

*Your One Step Digital Solution — Sri Lanka*

[Website](https://desh.s.gy/desh-digital-hub) &bull; [YouTube](https://desh.s.gy/youtube) &bull; [TikTok](https://desh.s.gy/tiktok) &bull; [Facebook](https://desh.s.gy/facebook) &bull; [All Links](https://linktr.ee/deshonlinee)

Contact: `deshdigitalhub@gmail.com`

</div>
