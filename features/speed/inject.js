// Peakflow Tools — Video Speed Controller (MAIN world)
// Injected via chrome.scripting.executeScript({world: "MAIN"})

// Guard against double-injection (SPA navigations, re-injection)
if (window.__peakflowSpeed) {
  // Already running — do nothing
} else {

  (function () {
    'use strict';

    // --- Config ---
    const SPEED_STEP = 0.1;
    const SPEED_MIN = 0.07;
    const SPEED_MAX = 16;
    const PREFERRED_SPEED = 1.8;

    // --- State ---
    const videos = new Set();
    let activeVideo = null;
    let previousSpeed = null; // for R/G toggle memory
    let displayPinned = false; // V key toggles persistent display

    // --- Helpers ---

    function clampSpeed(speed) {
      return Math.min(Math.max(speed, SPEED_MIN), SPEED_MAX);
    }

    function roundSpeed(speed) {
      return Math.round(speed * 100) / 100;
    }

    // Find the best video to control: playing > largest > first
    function pickActiveVideo() {
      if (activeVideo && videos.has(activeVideo) && document.contains(activeVideo)) {
        return activeVideo;
      }

      let best = null;
      let bestScore = -1;

      for (const v of videos) {
        if (!document.contains(v)) {
          videos.delete(v);
          continue;
        }
        // Playing videos get priority, then by size
        const playing = !v.paused && !v.ended ? 10000 : 0;
        const size = v.videoWidth * v.videoHeight;
        const score = playing + size;
        if (score > bestScore) {
          bestScore = score;
          best = v;
        }
      }

      activeVideo = best;
      return best;
    }

    function setSpeed(video, speed) {
      const clamped = clampSpeed(roundSpeed(speed));
      video.playbackRate = clamped;
      showSpeedIndicator(video, clamped);
    }

    // --- Public API (called by service worker via executeScript) ---

    window.__peakflowSpeed = {
      getSpeed() {
        const video = pickActiveVideo();
        return video ? roundSpeed(video.playbackRate) : null;
      },
      adjustSpeed(delta) {
        const video = pickActiveVideo();
        if (!video) return null;
        setSpeed(video, video.playbackRate + delta);
        return roundSpeed(video.playbackRate);
      },
      doSetSpeed(speed) {
        const video = pickActiveVideo();
        if (!video) return null;
        setSpeed(video, speed);
        return roundSpeed(video.playbackRate);
      },
      resetSpeed() {
        const video = pickActiveVideo();
        if (!video) return null;
        const current = roundSpeed(video.playbackRate);
        if (current === 1.0 && previousSpeed !== null && previousSpeed !== 1.0) {
          setSpeed(video, previousSpeed);
          previousSpeed = null;
        } else {
          previousSpeed = current;
          setSpeed(video, 1.0);
        }
        return roundSpeed(video.playbackRate);
      },
      preferredSpeed() {
        const video = pickActiveVideo();
        if (!video) return null;
        const current = roundSpeed(video.playbackRate);
        if (current === PREFERRED_SPEED && previousSpeed !== null && previousSpeed !== PREFERRED_SPEED) {
          setSpeed(video, previousSpeed);
          previousSpeed = null;
        } else {
          previousSpeed = current;
          setSpeed(video, PREFERRED_SPEED);
        }
        return roundSpeed(video.playbackRate);
      },
    };

    // --- Speed indicator (brief overlay flash) ---

    function showSpeedIndicator(video, speed) {
      const parent = video.parentElement;
      if (!parent) return;

      // Ensure parent can contain the indicator
      const pos = getComputedStyle(parent).position;
      if (pos === 'static') {
        parent.style.position = 'relative';
      }

      const id = '__pf-speed-indicator';
      let indicator = parent.querySelector(`#${id}`);

      if (!indicator) {
        indicator = document.createElement('div');
        indicator.id = id;
        Object.assign(indicator.style, {
          position: 'absolute',
          top: '10px',
          left: '10px',
          padding: '4px 10px',
          background: 'rgba(0,0,0,0.7)',
          color: '#fff',
          fontFamily: 'monospace',
          fontSize: '14px',
          borderRadius: '4px',
          zIndex: '2147483647',
          pointerEvents: 'none',
          transition: 'opacity 0.3s',
          opacity: '1',
        });
        parent.appendChild(indicator);
      }

      indicator.textContent = `${speed.toFixed(2)}x`;
      indicator.style.opacity = '1';

      clearTimeout(indicator._hideTimer);
      if (!displayPinned) {
        indicator._hideTimer = setTimeout(() => {
          indicator.style.opacity = '0';
        }, 800);
      }
    }

    function toggleDisplay() {
      displayPinned = !displayPinned;
      const video = pickActiveVideo();
      if (!video) return;

      const parent = video.parentElement;
      if (!parent) return;
      const indicator = parent.querySelector('#__pf-speed-indicator');

      if (displayPinned) {
        // Pin it visible — show current speed
        showSpeedIndicator(video, roundSpeed(video.playbackRate));
      } else if (indicator) {
        // Unpin — fade out
        indicator.style.opacity = '0';
      }
    }

    // --- Keyboard handler ---

    function isInputFocused(target) {
      if (!target) return false;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (target.isContentEditable) return true;
      // Check for common rich text editor roles
      const role = target.getAttribute('role');
      if (role === 'textbox' || role === 'searchbox') return true;
      return false;
    }

    function handleKeydown(e) {
      // Skip if typing in an input field
      if (isInputFocused(e.target)) return;
      // Skip if any modifier key is held (let browser/site shortcuts through)
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const video = pickActiveVideo();
      if (!video) return;

      const key = e.key.toLowerCase();
      let handled = false;

      const api = window.__peakflowSpeed;
      switch (key) {
        case 'd':
          api.adjustSpeed(SPEED_STEP);
          handled = true;
          break;
        case 's':
          api.adjustSpeed(-SPEED_STEP);
          handled = true;
          break;
        case 'r':
          api.resetSpeed();
          handled = true;
          break;
        case 'g':
          api.preferredSpeed();
          handled = true;
          break;
        case 'v':
          toggleDisplay();
          handled = true;
          break;
      }

      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    // --- Video detection ---

    function registerVideo(el) {
      if (videos.has(el)) return;
      videos.add(el);

      // Track which video the user last interacted with
      el.addEventListener('play', () => { activeVideo = el; }, { passive: true });
      el.addEventListener('click', () => { activeVideo = el; }, { passive: true });
    }

    function scanForVideos(root) {
      const mediaElements = root.querySelectorAll('video, audio');
      for (const el of mediaElements) {
        registerVideo(el);
      }
    }

    // Initial scan
    scanForVideos(document);

    // Watch for dynamically added video/audio elements
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          if (node.tagName === 'VIDEO' || node.tagName === 'AUDIO') {
            registerVideo(node);
          } else if (node.querySelectorAll) {
            scanForVideos(node);
          }
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    // --- Attach keyboard listener ---
    document.addEventListener('keydown', handleKeydown, true);
  })();
}
