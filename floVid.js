// =========================================================
// © 2026 Varun Gautam. All rights reserved.
// Video Widget: Progress + Speed + Seek + Window-FS + CC Captions
// =========================================================

(function() {
    let video = document.querySelector('video');

    let isDarkTheme = true;
    let fakeFsOn = false;
    let captionsEnabled = false;
    let ccState = {
        overlayEl: null,
        cues: null,
        lastIndex: -1,
        lastText: "",
        timeHandler: null,
        seekHandler: null,
        metaHandler: null
    };
    let isShowingVolume = false;
    let volumeTimeout = null;

    // ---------- THEME ----------
    function themeVars(dark) {
        return dark
            ? {
                cardBg: "rgba(10, 10, 20, 0.96)",
                fg: "#fff",
                sub: "#cbd5f5",
                label: "#00f5ff",
                circleBg: "rgba(0,0,0,0.85)",
                circleStroke: "rgba(255,255,255,0.24)",
                ring: "url(#gradient-dark)",
                seekBg: "#111",
                seekFg: "#fff",
                slider: "#00cbaa",
                plusMinusBg: "#222",
                plusMinusFg: "#fff",
                border: "2px solid rgba(255,255,255,0.3)",
                btnBg: "#222",
                btnFg: "#fff"
            }
            : {
                cardBg: "rgba(255,255,255,0.98)",
                fg: "#20244b",
                sub: "#64748b",
                label: "#0066ff",
                circleBg: "rgba(255,255,255,0.95)",
                circleStroke: "rgba(0,0,0,0.15)",
                ring: "url(#gradient-light)",
                seekBg: "#222",
                seekFg: "#fff",
                slider: "#0066ff",
                plusMinusBg: "#ddd",
                plusMinusFg: "#222",
                border: "2px solid rgba(148,163,184,0.6)",
                btnBg: "#e5e7eb",
                btnFg: "#111827"
            };
    }
    const theme = themeVars(isDarkTheme);

    // ---------- VIDEO LISTENER MANAGEMENT ----------
    const videoListeners = [];
    function onVideo(evt, handler) {
        if (!video) return;
        video.addEventListener(evt, handler);
        videoListeners.push({ evt, handler });
    }
    function offVideoAll() {
        videoListeners.forEach(({ evt, handler }) => {
            if (video) video.removeEventListener(evt, handler);
        });
        videoListeners.length = 0;
    }

    // ---------- WIDGET UI ----------
    const overlay = document.createElement('div');
    overlay.id = 'video-helper-widget';
    overlay.style.cssText = `
        position: fixed;
        top: 30px;
        right: 30px;
        width: 210px;
        height: 315px;
        z-index: 99999;
        cursor: move;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        user-select: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        background: ${theme.cardBg};
        border-radius: 18px;
        box-shadow: 0 3px 20px rgba(0,0,0,0.15);
        border: ${theme.border};
        transition: background 0.3s, border 0.3s;
    `;
    // Helper for building DOM nodes without innerHTML (CSP-safe)
    function createEl(tag, styles, parent, text) {
        const el = document.createElement(tag);
        if (styles) Object.assign(el.style, styles);
        if (text !== undefined) el.textContent = text;
        if (parent) parent.appendChild(el);
        return el;
    }
    function createSvgEl(tag, attrs, parent) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(el);
        return el;
    }

    // --- Completes At Label ---
    const completesAtEl = createEl('div', {
        fontSize: '11px', fontWeight: '600', color: theme.sub,
        marginTop: '10px', marginBottom: '2px', textAlign: 'center',
        width: '100%', letterSpacing: '0.5px', textTransform: 'uppercase'
    }, overlay, 'COMPLETES AT: --:-- --');

    // --- Circle wrapper ---
    const circleWrapper = createEl('div', {
        position: 'relative', width: '140px', height: '140px', margin: '4px 0 0 0',
        cursor: 'grab'
    }, overlay);

    const svg = createSvgEl('svg', { width: '140', height: '140' }, circleWrapper);
    svg.style.cssText = 'transform: rotate(-90deg); filter: drop-shadow(0 4px 8px rgba(0,0,0,0.17));';

    const defs = createSvgEl('defs', {}, svg);
    const gradDark = createSvgEl('linearGradient', { id: 'gradient-dark', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
    createSvgEl('stop', { offset: '0%', style: 'stop-color:#00f5ff;stop-opacity:1' }, gradDark);
    createSvgEl('stop', { offset: '100%', style: 'stop-color:#00ff88;stop-opacity:1' }, gradDark);
    const gradLight = createSvgEl('linearGradient', { id: 'gradient-light', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
    createSvgEl('stop', { offset: '0%', style: 'stop-color:#0066ff;stop-opacity:1' }, gradLight);
    createSvgEl('stop', { offset: '100%', style: 'stop-color:#00cc66;stop-opacity:1' }, gradLight);

    const bgCircle = createSvgEl('circle', {
        id: 'bg-circle', cx: '70', cy: '70', r: '60',
        fill: theme.circleBg, stroke: theme.circleStroke, 'stroke-width': '8'
    }, svg);
    const progressCircle = createSvgEl('circle', {
        id: 'progress-circle', cx: '70', cy: '70', r: '60',
        fill: 'none', stroke: theme.ring, 'stroke-width': '8',
        'stroke-dasharray': '377', 'stroke-dashoffset': '377', 'stroke-linecap': 'round'
    }, svg);
    progressCircle.style.transition = 'stroke-dashoffset 0.5s ease';

    const circleLabels = createEl('div', {
        position: 'absolute', top: '0', left: '0', width: '140px', height: '140px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
    }, circleWrapper);
    const percentageEl = createEl('div', {
        fontSize: '24px', fontWeight: 'bold', color: theme.label,
        textShadow: '0 2px 6px rgba(0,0,0,0.8)', marginBottom: '4px'
    }, circleLabels, '0%');
    const remainingEl = createEl('div', {
        fontSize: '15px', fontWeight: '700', color: theme.fg,
        textShadow: '0 2px 4px rgba(0,0,0,0.7)', marginBottom: '2px'
    }, circleLabels, '--:--:--');
    const elapsedEl = createEl('div', {
        fontSize: '11px', color: theme.sub, cursor: 'pointer',
        textDecoration: 'underline', opacity: '0.85'
    }, circleLabels, '0:00:00');
    elapsedEl.title = 'Click to seek to a specific time';

    // --- Controls card ---
    const controlsCard = createEl('div', {
        width: '182px', marginTop: '7px', padding: '8px 9px 6px 9px',
        borderRadius: '12px', background: theme.cardBg,
        boxShadow: '0 1px 5px rgba(0,0,0,0.08)',
        display: 'flex', flexDirection: 'column', alignItems: 'center'
    }, overlay);

    const topRow = createEl('div', {
        display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '4px'
    }, controlsCard);

    const seekBackBtn = createEl('button', {
        width: '30px', height: '30px', borderRadius: '100px',
        background: theme.seekBg, color: theme.seekFg, border: 'none',
        fontSize: '18px', marginRight: '5px', boxShadow: '0 1px 2px rgba(0,0,0,0.17)'
    }, topRow, '⏪');
    seekBackBtn.title = 'Rewind 5s';

    const minusBtn = createEl('button', {
        width: '22px', height: '22px', borderRadius: '100px',
        background: theme.plusMinusBg, color: theme.plusMinusFg, border: 'none',
        fontSize: '16px', marginRight: '5px', boxShadow: '0 1px 2px rgba(0,0,0,0.14)'
    }, topRow, '−');

    const speedSlider = createEl('input', {
        width: '62px', verticalAlign: 'middle'
    }, topRow);
    speedSlider.type = 'range'; speedSlider.min = '0.5'; speedSlider.max = '3.0'; speedSlider.step = '0.05'; speedSlider.value = '1';
    speedSlider.style.accentColor = theme.slider;

    const plusBtn = createEl('button', {
        width: '22px', height: '22px', borderRadius: '100px',
        background: theme.plusMinusBg, color: theme.plusMinusFg, border: 'none',
        fontSize: '16px', marginLeft: '5px', boxShadow: '0 1px 2px rgba(0,0,0,0.14)'
    }, topRow, '+');

    const seekFwdBtn = createEl('button', {
        width: '30px', height: '30px', borderRadius: '100px',
        background: theme.seekBg, color: theme.seekFg, border: 'none',
        fontSize: '18px', marginLeft: '5px', boxShadow: '0 1px 2px rgba(0,0,0,0.17)'
    }, topRow, '⏩');
    seekFwdBtn.title = 'Forward 5s';

    const bottomRow = createEl('div', {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        width: '100%', marginTop: '2px'
    }, controlsCard);

    const speedValue = createEl('span', {
        fontSize: '13px', color: theme.label, fontWeight: 'bold'
    }, bottomRow, '1.00x');

    const rightBtns = createEl('div', {
        display: 'flex', gap: '6px', alignItems: 'center'
    }, bottomRow);

    const playPauseBtn = createEl('button', {
        padding: '2px 7px', fontSize: '11px', borderRadius: '8px', border: 'none',
        background: theme.btnBg, color: theme.btnFg, cursor: 'pointer'
    }, rightBtns, '▶');
    playPauseBtn.title = 'Play / Pause';

    const ccBtn = createEl('button', {
        padding: '2px 7px', fontSize: '11px', borderRadius: '8px', border: 'none',
        background: theme.btnBg, color: theme.btnFg, cursor: 'pointer'
    }, rightBtns, 'CC');
    ccBtn.title = 'Toggle captions';

    const fakeFsBtn = createEl('button', {
        padding: '2px 7px', fontSize: '11px', borderRadius: '8px', border: 'none',
        background: theme.btnBg, color: theme.btnFg, cursor: 'pointer'
    }, rightBtns, 'Window FS');

    const copyrightEl = createEl('span', {
        fontSize: '10px', marginTop: '3px', opacity: '0.7', color: theme.sub,
        cursor: 'pointer', textDecoration: 'underline'
    }, controlsCard, '© 2026 Varun Gautam');
    copyrightEl.addEventListener('click', () => {
        window.open('https://www.linkedin.com/in/varungautam31/', '_blank');
    });

    // --- Theme toggle ---
    const themeToggle = createEl('button', {
        marginTop: '6px', width: '32px', height: '32px', borderRadius: '50%',
        border: theme.border,
        background: isDarkTheme ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.98)',
        color: isDarkTheme ? '#fff' : '#ff9500', cursor: 'pointer', fontSize: '16px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 12px rgba(0,0,0,0.2)', transition: 'background 0.3s,color 0.3s'
    }, overlay, isDarkTheme ? '🌙' : '☀️');
    document.body.appendChild(overlay);

    // ---------- FAKE FULLSCREEN ----------
    function makeFakeFullscreen(v) {
        v.dataset._origStyle = v.getAttribute('style') || '';
        v.style.position = 'fixed';
        v.style.top = '0';
        v.style.left = '0';
        v.style.width = '100vw';
        v.style.height = '100vh';
        v.style.zIndex = '90000';
        v.style.objectFit = 'contain';
    }
    function exitFakeFullscreen(v) {
        if (v.dataset._origStyle !== undefined) {
            v.setAttribute('style', v.dataset._origStyle);
            delete v.dataset._origStyle;
        } else {
            v.style.position = '';
            v.style.top = '';
            v.style.left = '';
            v.style.width = '';
            v.style.height = '';
            v.style.zIndex = '';
            v.style.objectFit = '';
        }
    }
    fakeFsBtn.addEventListener('click', () => {
        if (!video) return;
        if (!fakeFsOn) {
            makeFakeFullscreen(video);
            fakeFsBtn.textContent = 'Exit FS';
            fakeFsOn = true;
        } else {
            exitFakeFullscreen(video);
            fakeFsBtn.textContent = 'Window FS';
            fakeFsOn = false;
        }
    });

    // ---------- PLAY / PAUSE ----------
    function updatePlayPauseIcon() {
        if (!video) return;
        playPauseBtn.textContent = video.paused ? '▶' : '⏸';
    }
    playPauseBtn.addEventListener('click', () => {
        if (!video) return;
        if (video.paused) video.play();
        else video.pause();
        updatePlayPauseIcon();
    });
    onVideo('play', updatePlayPauseIcon);
    onVideo('pause', updatePlayPauseIcon);

    // ---------- ELAPSED TIME SEEK ----------
    function parseTimeInput(str) {
        const parts = str.split(':').map(Number);
        if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
        if (parts.length === 2) return parts[0] * 60 + parts[1];
        if (parts.length === 1) return parts[0];
        return NaN;
    }
    elapsedEl.addEventListener('click', () => {
        if (!video) return;
        const input = prompt('Seek to time (hh:mm:ss or mm:ss):', formatTime(video.currentTime));
        if (!input) return;
        const secs = parseTimeInput(input.trim());
        if (isNaN(secs) || secs < 0) {
            alert('Invalid time format. Use hh:mm:ss or mm:ss.');
            return;
        }
        const total = video.duration || 0;
        video.currentTime = total ? Math.min(secs, total) : secs;
    });

    // ---------- SPEED & SEEK ----------
    function updateSpeed(val) {
        if (!video) return;
        val = Math.max(0.5, Math.min(3, parseFloat(val)));
        video.playbackRate = val;
        speedSlider.value = val.toFixed(2);
        speedValue.textContent = val.toFixed(2) + 'x';
        updateProgress();
    }
    speedSlider.addEventListener('input', e => updateSpeed(e.target.value));
    plusBtn.addEventListener('click', () => updateSpeed(parseFloat(speedSlider.value) + 0.05));
    minusBtn.addEventListener('click', () => updateSpeed(parseFloat(speedSlider.value) - 0.05));

    seekBackBtn.addEventListener('click', () => {
        if (!video) return;
        video.currentTime = Math.max(0, video.currentTime - 5);
    });
    seekFwdBtn.addEventListener('click', () => {
        if (!video) return;
        video.currentTime = Math.min(video.duration || video.currentTime + 5, video.currentTime + 5);
    });

    // ---------- THEME ----------
    function applyTheme() {
        const t = themeVars(isDarkTheme);
        overlay.style.background = t.cardBg;
        overlay.style.border = t.border;
        bgCircle.setAttribute('fill', t.circleBg);
        bgCircle.setAttribute('stroke', t.circleStroke);
        progressCircle.setAttribute('stroke', t.ring);
        completesAtEl.style.color = t.sub;
        percentageEl.style.color = t.label;
        remainingEl.style.color = t.fg;
        speedValue.style.color = t.label;
        speedSlider.style.accentColor = t.slider;
        plusBtn.style.background = t.plusMinusBg;
        plusBtn.style.color = t.plusMinusFg;
        minusBtn.style.background = t.plusMinusBg;
        minusBtn.style.color = t.plusMinusFg;
        playPauseBtn.style.background = t.btnBg;
        playPauseBtn.style.color = t.btnFg;
        seekBackBtn.style.background = t.seekBg;
        seekBackBtn.style.color = t.seekFg;
        seekFwdBtn.style.background = t.seekBg;
        seekFwdBtn.style.color = t.seekFg;
        fakeFsBtn.style.background = t.btnBg;
        fakeFsBtn.style.color = t.btnFg;
        ccBtn.style.background = t.btnBg;
        ccBtn.style.color = t.btnFg;
        elapsedEl.style.color = t.sub;
        themeToggle.style.background = isDarkTheme ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.98)';
        themeToggle.style.color = isDarkTheme ? '#fff' : '#ff9500';
        themeToggle.style.border = t.border;
    }
    themeToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        isDarkTheme = !isDarkTheme;
        themeToggle.textContent = isDarkTheme ? '🌙' : '☀️';
        applyTheme();
    });
    applyTheme();

    // ---------- DRAG ----------
    let isDragging = false, startX, startY, origX, origY;
    overlay.addEventListener('mousedown', (e) => {
        if ([themeToggle, plusBtn, minusBtn, speedSlider, playPauseBtn, seekBackBtn, seekFwdBtn, fakeFsBtn, ccBtn, elapsedEl].includes(e.target)) return;
        if (circleWrapper.contains(e.target) && e.target !== elapsedEl) return;
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        origX = overlay.offsetLeft;
        origY = overlay.offsetTop;
    });
    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        e.preventDefault();
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        overlay.style.left = origX + dx + 'px';
        overlay.style.top = origY + dy + 'px';
        overlay.style.right = 'auto';
    });
    document.addEventListener('mouseup', () => { isDragging = false; });

    // ---------- ROTARY SCRUBBING ----------
    let isRotaryDragging = false;
    let lastRotaryAngle = 0;
    let circleCenterX = 0;
    let circleCenterY = 0;

    function getEventCoords(e) {
        if (e.touches && e.touches.length > 0) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
        return { x: e.clientX, y: e.clientY };
    }

    function startRotaryDrag(e) {
        if (e.type === 'mousedown' && e.button !== 0) return;
        if (e.target === elapsedEl) return;

        const rect = circleWrapper.getBoundingClientRect();
        circleCenterX = rect.left + rect.width / 2;
        circleCenterY = rect.top + rect.height / 2;

        const coords = getEventCoords(e);
        const dx = coords.x - circleCenterX;
        const dy = coords.y - circleCenterY;
        lastRotaryAngle = Math.atan2(dy, dx);
        
        isRotaryDragging = true;
        document.body.style.cursor = 'grabbing';
        
        e.preventDefault();
        e.stopPropagation();
    }

    function moveRotaryDrag(e) {
        if (!isRotaryDragging || !video) return;
        const duration = video.duration;
        if (!duration || isNaN(duration) || !isFinite(duration)) return;

        const coords = getEventCoords(e);
        const dx = coords.x - circleCenterX;
        const dy = coords.y - circleCenterY;
        
        if (dx === 0 && dy === 0) return;
        
        const currentAngle = Math.atan2(dy, dx);
        let deltaAngle = currentAngle - lastRotaryAngle;
        
        if (deltaAngle > Math.PI) deltaAngle -= 2 * Math.PI;
        if (deltaAngle < -Math.PI) deltaAngle += 2 * Math.PI;
        
        lastRotaryAngle = currentAngle;
        
        const deltaSeconds = (deltaAngle / (2 * Math.PI)) * duration;
        video.currentTime = Math.max(0, Math.min(duration, video.currentTime + deltaSeconds));
        updateProgress();
        
        e.preventDefault();
    }

    function endRotaryDrag() {
        if (isRotaryDragging) {
            isRotaryDragging = false;
            document.body.style.cursor = '';
        }
    }

    circleWrapper.addEventListener('mousedown', startRotaryDrag);
    circleWrapper.addEventListener('touchstart', startRotaryDrag, { passive: false });
    document.addEventListener('mousemove', moveRotaryDrag, { passive: false });
    document.addEventListener('touchmove', moveRotaryDrag, { passive: false });
    document.addEventListener('mouseup', endRotaryDrag);
    document.addEventListener('touchend', endRotaryDrag);

    // ---------- HOVER VOLUME CONTROL ----------
    function showVolumeOverlay() {
        if (!video) return;
        isShowingVolume = true;

        const vol = video.muted ? 0 : video.volume;
        const percentage = vol * 100;

        progressCircle.style.strokeDashoffset = (377 - (377 * percentage) / 100);
        percentageEl.textContent = Math.round(percentage) + '%';
        remainingEl.textContent = 'VOLUME';
        elapsedEl.textContent = video.muted ? 'MUTED' : 'SCROLL TO ADJ';

        if (volumeTimeout) clearTimeout(volumeTimeout);
        volumeTimeout = setTimeout(() => {
            isShowingVolume = false;
            updateProgress();
        }, 1500);
    }

    function handleWheelVolume(e) {
        if (!video) return;
        
        e.preventDefault();

        const change = e.deltaY < 0 ? 0.05 : -0.05;
        let newVol = (video.muted ? 0 : video.volume) + change;
        newVol = Math.max(0, Math.min(1, newVol));

        if (video.muted) video.muted = false;
        video.volume = newVol;

        showVolumeOverlay();
    }

    overlay.addEventListener('wheel', handleWheelVolume, { passive: false });

    // ---------- PROGRESS ----------
    function formatTime(seconds) {
        if (!isFinite(seconds) || seconds < 0) return '--:--:--';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    }
    function formatCompletionTime(date) {
        let hours = date.getHours();
        const minutes = date.getMinutes();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        const minStr = minutes === 0 ? '' : `:${String(minutes).padStart(2, '0')}`;
        return `Completes at ${hours}${minStr}${ampm}`;
    }
    function updateProgress() {
        if (isShowingVolume) return;
        if (!video) {
            completesAtEl.textContent = 'Completes at --:--';
            return;
        }
        const current = video.currentTime;
        const total = video.duration;
        const speed = video.playbackRate || 1;
        if (!total || isNaN(total)) {
            completesAtEl.textContent = 'Completes at --:--';
            return;
        }

        const remainingActual = (total - current) / speed;
        const percentage = (current / total) * 100;

        progressCircle.style.strokeDashoffset = (377 - (377 * percentage) / 100);
        percentageEl.textContent = Math.round(percentage) + '%';
        remainingEl.textContent = formatTime(remainingActual);
        elapsedEl.textContent = formatTime(current);
        speedValue.textContent = speed.toFixed(2) + 'x';
        speedSlider.value = speed.toFixed(2);

        if (isFinite(remainingActual)) {
            const completionTime = new Date(Date.now() + remainingActual * 1000);
            completesAtEl.textContent = formatCompletionTime(completionTime);
        } else {
            completesAtEl.textContent = 'Completes at --:--';
        }
    }
    setInterval(updateProgress, 750);
    if (video) updateSpeed(speedSlider.value);

    // Hide widget in native fullscreen
    document.addEventListener('fullscreenchange', () => {
        const inFs = !!document.fullscreenElement;
        overlay.style.display = inFs ? 'none' : 'flex';
    });

    // ---------- VIDEO ADAPTATION ----------
    function getActiveVideo() {
        const videos = Array.from(document.querySelectorAll('video'));
        if (!videos.length) return null;
        // 1. Prefer the video that is actively playing
        const playing = videos.find(v => !v.paused && v.readyState > 2);
        if (playing) return playing;
        // 2. Fall back to the video with the largest visible area in the viewport
        let best = null, bestArea = 0;
        for (const v of videos) {
            const rect = v.getBoundingClientRect();
            const vw = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
            const vh = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
            const area = vw * vh;
            if (area > bestArea) {
                bestArea = area;
                best = v;
            }
        }
        return best || videos[0];
    }
    function getVideoSrc(v) {
        return v ? (v.currentSrc || v.src || '') : '';
    }
    let lastVideoSrc = getVideoSrc(video);

    function bindToVideo(candidate) {
        isShowingVolume = false;
        if (volumeTimeout) clearTimeout(volumeTimeout);
        if (fakeFsOn && video) {
            exitFakeFullscreen(video);
            fakeFsOn = false;
            fakeFsBtn.textContent = 'Window FS';
        }
        if (captionsEnabled) disableCaptions();
        offVideoAll();
        video = candidate;
        lastVideoSrc = getVideoSrc(video);
        if (video) {
            updateProgress();
            updatePlayPauseIcon();
            const rate = video.playbackRate || 1;
            speedSlider.value = rate.toFixed(2);
            speedValue.textContent = rate.toFixed(2) + 'x';
            onVideo('play', updatePlayPauseIcon);
            onVideo('pause', updatePlayPauseIcon);
        } else {
            percentageEl.textContent = '0%';
            remainingEl.textContent = '--:--:--';
            elapsedEl.textContent = '0:00:00';
            speedValue.textContent = '1.00x';
            speedSlider.value = '1';
            progressCircle.style.strokeDashoffset = '377';
            completesAtEl.textContent = 'Completes at --:--';
        }
    }

    const videoObserver = new MutationObserver(() => {
        const candidate = getActiveVideo();
        const candidateSrc = getVideoSrc(candidate);
        const elementChanged = candidate !== video;
        const srcChanged = candidate && video && candidate === video && candidateSrc !== lastVideoSrc;
        const removed = !candidate && video;
        if (elementChanged || srcChanged || removed) {
            bindToVideo(candidate);
        }
    });
    videoObserver.observe(document.body, { childList: true, subtree: true });

    if (video) {
        onVideo('play', updatePlayPauseIcon);
        onVideo('pause', updatePlayPauseIcon);
    }

    // ---------- CC CAPTIONS ----------
    function enableCaptions() {
        const TRANSCRIPT_CONTAINER_SELECTOR = "div.h-full.overflow-auto";

        function timeToSeconds(t) {
            const parts = t.split(":").map(Number);
            if (parts.length === 3) {
                const [h, m, s] = parts;
                return h * 3600 + m * 60 + s;
            } else if (parts.length === 2) {
                const [m, s] = parts;
                return m * 60 + s;
            }
            return 0;
        }
        function parseCueFromRow(row) {
            const spans = row.querySelectorAll("span");
            if (!spans.length) return null;
            const timeSpan = spans[0];
            const textSpan = row.querySelector("span.ml-1") || spans[spans.length - 1];
            if (!timeSpan || !textSpan) return null;
            const timeStr = timeSpan.innerText.trim();
            const text = textSpan.innerText.trim();
            if (!timeStr || !text) return null;
            const start = timeToSeconds(timeStr);
            return { start, end: start + 4, text };
        }

        const transcriptRoot = document.querySelector(TRANSCRIPT_CONTAINER_SELECTOR);
        if (!transcriptRoot) {
            console.error("Transcript container not found – adjust selector.");
            return;
        }

        const rows = Array.from(transcriptRoot.querySelectorAll("div"));
        let cues = rows.map(parseCueFromRow).filter(Boolean).sort((a, b) => a.start - b.start);
        if (!cues.length) {
            console.error("No cues parsed – check transcript DOM.");
            return;
        }
        for (let i = 0; i < cues.length; i++) {
            if (i < cues.length - 1) cues[i].end = cues[i + 1].start;
            else cues[i].end = cues[i].start + 4;
        }

        const ccOverlay = document.createElement("div");
        ccOverlay.id = "forced-caption-overlay";
        Object.assign(ccOverlay.style, {
            position: "fixed",          // viewport-fixed so it works with Window FS
            left: "50%",
            bottom: "8%",
            transform: "translateX(-50%)",
            maxWidth: "90%",
            padding: "6px 12px",
            background: "rgba(0, 0, 0, 0.7)",
            color: "#fff",
            fontSize: "18px",
            lineHeight: "1.4",
            textAlign: "center",
            borderRadius: "4px",
            zIndex: 999999,
            pointerEvents: "none",
            fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            textShadow: "0 0 4px rgba(0,0,0,0.9)",
            display: "none",
            whiteSpace: "pre-wrap"
        });
        document.body.appendChild(ccOverlay);

        function findCue(time) {
            let lo = 0, hi = cues.length - 1;
            while (lo <= hi) {
                const mid = (lo + hi) >> 1;
                const c = cues[mid];
                if (time < c.start) hi = mid - 1;
                else if (time > c.end) lo = mid + 1;
                else return { cue: c, idx: mid };
            }
            return null;
        }
        function updateCaption() {
            const t = video.currentTime;
            const found = findCue(t);
            if (!found) {
                ccOverlay.style.display = "none";
                ccState.lastIndex = -1;
                ccState.lastText = "";
                return;
            }
            const { cue, idx } = found;
            if (idx !== ccState.lastIndex || cue.text !== ccState.lastText) {
                ccOverlay.textContent = cue.text;
                ccOverlay.style.display = "block";
                ccState.lastIndex = idx;
                ccState.lastText = cue.text;
            }
        }
        function onTimeUpdate() { updateCaption(); }
        function onSeeked() { ccState.lastIndex = -1; ccState.lastText = ""; updateCaption(); }
        function onMeta() { ccState.lastIndex = -1; ccState.lastText = ""; updateCaption(); }

        video.addEventListener("timeupdate", onTimeUpdate);
        video.addEventListener("seeked", onSeeked);
        video.addEventListener("loadedmetadata", onMeta);

        ccState.overlayEl = ccOverlay;
        ccState.cues = cues;
        ccState.timeHandler = onTimeUpdate;
        ccState.seekHandler = onSeeked;
        ccState.metaHandler = onMeta;
        captionsEnabled = true;
        ccBtn.textContent = "CC On";
    }

    function disableCaptions() {
        if (!captionsEnabled) return;
        if (ccState.overlayEl && ccState.overlayEl.parentNode) {
            ccState.overlayEl.parentNode.removeChild(ccState.overlayEl);
        }
        if (ccState.timeHandler)  video.removeEventListener("timeupdate", ccState.timeHandler);
        if (ccState.seekHandler)  video.removeEventListener("seeked", ccState.seekHandler);
        if (ccState.metaHandler)  video.removeEventListener("loadedmetadata", ccState.metaHandler);
        ccState = { overlayEl:null, cues:null, lastIndex:-1, lastText:"", timeHandler:null, seekHandler:null, metaHandler:null };
        captionsEnabled = false;
        ccBtn.textContent = "CC";
    }

    ccBtn.addEventListener('click', () => {
        if (!video) return;
        if (captionsEnabled) disableCaptions();
        else enableCaptions();
    });
})();