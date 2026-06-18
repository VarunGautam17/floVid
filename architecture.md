# Widget Architecture

## Overview
A client-side browser overlay widget injected via console script. It attaches to the first `<video>` element on the page and renders a fixed-position, draggable UI layer above all other content (`z-index: 99999`).

## System Boundaries
- **Runtime**: Browser JavaScript engine (ES6+)
- **Target Platform**: Any webpage with a standard HTML5 `<video>` element
- **Primary Test Site**: Masai School LMS (`students-old.masaischool.com`)
- **Deployment Method**: Copy-paste IIFE into DevTools console
- **Zero External Dependencies**: No build step, no npm packages, no CDN imports

## Core Components

### 1. Video Adapter Layer
- **Responsibility**: Detects and binds to the DOM video element; adapts to SPA video swaps
- **API Surface**: `video.currentTime`, `video.duration`, `video.playbackRate`, `video.paused`, `video.muted`
- **Dynamic Rebinding**: `MutationObserver` on `document.body` watches for `<video>` insertions/removals. When a new video is detected, old listeners are torn down (`offVideoAll()`), captions are disabled, fake fullscreen is exited, and the new video is bound.
- **Null Safety**: All direct video interactions are guarded with `if (!video) return;` to prevent runtime errors during transitions.
- **Fallback**: Widget enters an idle state (0%, `--:--:--`) when no `<video>` is present.

### 2. State & Computation Engine
- **Progress Math**: `(currentTime / duration) * 100` mapped to SVG `stroke-dashoffset`
- **Speed-Aware Remaining Time**: `remainingWallClock / playbackRate`
  - Example: 10 min remaining at 2.0x = 5 min real-world time
- **Time Formatter**: `hh:mm:ss` from raw seconds

### 3. UI Renderer
- **Container**: Fixed-position `div` injected directly into `document.body`
- **Completes At Display**: Small uppercase text element above the circular progress ring showing dynamic, speed-adjusted wall-clock completion time.
- **SVG Ring**: Two `<circle>` elements
  - Background track (fill + stroke)
  - Progress arc (gradient stroke, `stroke-dasharray: 377` for r=60)
- **Text Overlay**: Absolute-positioned `div` centered over the SVG showing:
  - Percentage (large, bold)
  - Remaining time (smaller, beneath)
  - Elapsed time (clickable; opens a prompt to input `hh:mm:ss` and seek directly)
- **Controls Card**: Inline-styled container housing:
  - Play / Pause toggle button
  - Seek Back (`-5s`) / Seek Forward (`+5s`) buttons
  - Speed Minus / Speed Plus buttons
  - Range slider (`0.5` to `3.0`, step `0.05`)
  - Speed readout label
  - "Window FS" fake-fullscreen toggle
  - Copyright notice (clickable — opens author's LinkedIn in a new tab)
- **Theme Toggle**: Moon/Sun button that flips the entire widget palette
- **CSP-Safe DOM Construction**: All nodes are built via `createEl(tag, styles, parent, text)` and `createSvgEl(tag, attrs, parent)` helpers. No `innerHTML` is used anywhere.

### 4. Theme System
- **Dual Themes**: Dark (default) and Light
- **Implementation**: JS object `themeVars(dark)` returns color tokens; DOM elements are re-colored on toggle
- **Tokens**: `cardBg`, `fg`, `label`, `circleBg`, `circleStroke`, `ring`, `seekBg`, `slider`, `plusMinusBg`, `border`

### 5. Interaction Layer
- **Dragging**: `mousedown` / `mousemove` / `mouseup` on the widget container
  - Calculates delta from initial click position
  - Switches `right` to `left` and `top` to absolute pixel values
- **Rotary Scrubbing**: Mouse/touch gestures on the circular progress ring track angular deltas relative to the center of the ring. A full $360^\circ$ rotation seeks the entire video duration.
- **Hover Volume Scroll**: Hovering and scrolling the mouse wheel adjusts the volume of the active video (increments of `0.05` / 5%). Unmutes automatically, overrides default page scroll, and shows live circular visual feedback for 1.5 seconds.
- **Speed Controls**:
  - Slider `input` event → sets `video.playbackRate`
  - `+`/`-` buttons nudge by `0.05` within `[0.5, 3.0]`
- **Playback Controls**:
  - Play / Pause button: toggles `video.paused` state; useful on pages where clicking the native video element is blocked or intercepted.
  - Elapsed-Time Seek: clicking the elapsed-time label prompts the user for `hh:mm:ss`, parses it to seconds, and sets `video.currentTime`.
- **Seek Controls**: Directly mutate `video.currentTime +=/-= 5`
- **Theme Toggle**: Click handler swaps `isDarkTheme` boolean and recolors all elements
- **Fake Fullscreen**: Toggles a CSS class on the video container that maximizes it to viewport while keeping the widget in the DOM (since native `requestFullscreen` pushes the widget out of view)
- **Native Fullscreen Observer**: Listens for `fullscreenchange` to auto-hide widget when native fullscreen is active and restore it on exit

### 6. Live Captions Module (Experimental)
- **API**: `webkitSpeechRecognition` (Web Speech API)
- **Modes**: English, Hindi (Devanagari), Hinglish (Romanized Hindi)
- **Limitations**:
  - Requires microphone access; cannot tap internal audio stream due to browser security
  - Chrome-only; rapid language switches can freeze the recognition engine
  - Accurate only when audio is played audibly and captured by the device mic
- **Lifecycle**: Auto-starts on `video.play`, stops on `video.pause` or manual toggle

### 7. Clock Widget (Secondary)
- **Scope**: Separate draggable widget (`#circular-clock-widget`)
- **Modes**: Analog (SVG hands) / Digital
- **Features**: 12H/24H toggle, alarm setter with audio alert, theme sync

## Data Flow

```
DOM MutationObserver
    │
    ├─ new <video> detected ──► offVideoAll() ──► rebind to candidate
    └─ <video> removed ─────► offVideoAll() ──► idle UI reset

Video Element
    │
    ├─ currentTime ──► Progress Math ──► SVG stroke-dashoffset
    ├─ duration ─────► Percentage Text
    ├─ playbackRate ─► Speed-Aware Remaining Time
    ├─ paused ───────► Play/Pause Button Icon
    │                      │
    │                      ▼
    │                  Remaining Time Text
    │
    ▼
Event Listeners (play, pause, timeupdate, volumechange, click-seek-input)
    │
    ▼
UI Update Loop (setInterval 750ms)
```

- **CSP-Safe Construction**: The entire widget DOM is built via `createEl()` / `createSvgEl()` before any data flows. No `innerHTML` is ever used.

## File Structure (Conceptual)
```
widget/
├── index.js          # Single IIFE entry point (the entire deliverable)
├── theme.js          # themeVars(), toggleTheme()
├── ui.js             # DOM injection, drag logic, element refs
├── videoController.js # playbackRate, seek, fullscreen helpers
├── captions.js       # SpeechRecognition wrapper (optional module)
└── clock.js          # Analog/digital clock + alarm (optional module)
```
*In practice, all code is inlined into one console-pasteable script.*

## Constraints & Invariants
- Must work in any standard browser console without modification.
- Must not break host page CSS/JS (scoped IDs, high z-index, no external stylesheets).
- Must be fully draggable without interfering with button clicks (drag ignores click targets inside controls).
- Remaining time must always reflect playback speed, not raw video seconds.
- Must never use `innerHTML` or `innerText` to comply with Trusted Types CSP (YouTube).
- Must gracefully handle missing or swapped `<video>` elements without throwing errors.
- All video event listeners must be tracked for clean teardown on video swap.
