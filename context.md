# Context

## Origin
A product-management-focused demonstration built to improve the Learning Management System (LMS) experience for students at Masai School.

## Problem Statement
Standard video players on educational platforms (including Masai School, YouTube, Zoom recordings) fail to answer three simple student questions intuitively:
1. **How much is actually left?** Native timers show elapsed + total, forcing mental subtraction.
2. **What percentage have I finished?** No visual completion metric means no sense of progress.
3. **Can I control my pace without fighting the UI?** Default speed steps (0.25x increments) are too coarse; optimal comprehension speeds like 1.35x are impossible.

Secondary pain points discovered during usage:
- **Unreliable native play/pause**: Some LMS players block or intercept direct clicks on the video element, leaving no obvious way to pause without hunting for a tiny native control.
- **Clumsy navigation**: Missing a single sentence requires imprecise scrubbing on a tiny progress bar; jumping to a known timestamp (e.g., "I left off at 1:15:00") is impossible without tedious manual scrubbing.
- **Fullscreen trade-off**: Native fullscreen hides all overlays, cutting off custom controls.
- **Accessibility gap**: No closed captions for non-native speakers or noisy environments.
- **Eye strain**: Long lecture sessions in dark mode or light mode with no quick toggle.
- **SPA video swapping**: On YouTube and other SPAs, the `<video>` element is replaced when navigating between videos, causing overlay widgets to break or show stale data.

## Target Users
- **Primary**: Students on Masai School LMS consuming 1-3 hour recorded lectures.
- **Secondary**: Any learner using HTML5 video on the web (YouTube, Zoom, Coursera, etc.).

## Goals
1. Reduce cognitive load by surfacing **remaining time** and **percentage completion** in a single glance.
2. Increase learner agency with **granular speed control** (0.05x steps, 0.5x–3.0x range).
3. Enable **micro-navigation** with dedicated ±5s seek buttons and a **click-to-seek** elapsed-time input for jumping directly to a known timestamp.
4. Provide a **reliable play/pause toggle** that works even when the native video click is intercepted by the host page.
5. Maintain **flow state** by keeping the widget visible even during fullscreen playback.
6. Improve accessibility via a **live captions** overlay and an instant **dark/light theme** switch.
7. Keep the solution **zero-install**: a single browser console script, no extensions or builds.
8. Survive **SPA page transitions** by auto-detecting when the `<video>` element is swapped and rebinding to the new source.
9. Ensure **CSP compliance** (Trusted Types) so the widget works on restrictive platforms like YouTube without triggering security errors.
10. Surface **author attribution** via a clickable copyright link for portfolio discoverability.

## Stakeholders
- **Builder**: Varun Gautam — PM & engineer iterating via AI pair-programming (Perplexity).
- **Users**: Fellow students and EdTech learners.
- **Evaluators**: Product/engineering community for feedback and collaboration.

## Environment
- **URL under test**: `https://students-old.masaischool.com/lectures/128895?tab=notes`
- **Page title**: "Masai Experience"
- **Video type**: Standard HTML5 `<video>` element
- **Browser**: Chrome (required for SpeechRecognition API)
- **Input method**: Browser DevTools Console paste

## Key Constraints
- No server-side component; everything runs in the client.
- No persistent storage (state resets on page refresh).
- Cannot access raw video audio stream due to browser security sandbox.
- Must avoid interfering with the host LMS JavaScript/CSS.
- Must comply with **Trusted Types CSP** (no `innerHTML` assignment).
- Must adapt to **SPA routers** that swap `<video>` elements without reloading the page.
