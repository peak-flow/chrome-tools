// Peakflow Tools — YouTube Declutter Content Script
// Loaded after youtube-settings.js (shared global scope, ISOLATED world)

const HTML = document.documentElement;

// --- State ---
const cache = {};
let url = location.href;
let onResultsPage = resultsPageRegex.test(url);
let onHomepage = homepageRegex.test(url);
let onShorts = shortsRegex.test(url);
let onVideo = videoPageRegex.test(url);
let onChannel = channelRegex.test(url);
let onSubs = subsRegex.test(url);

let dynamicIters = 0;
let frameRequested = false;
let isRunning = false;

// --- Settings Pipeline ---
// Respond to storage changes in real-time
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  Object.entries(changes).forEach(([id, { newValue }]) => {
    HTML.setAttribute(id, newValue);
    cache[id] = newValue;
  });
});

// Load settings on init, merge with defaults, set HTML attributes
chrome.storage.local.get(settings => {
  if (!settings) settings = {};

  const merged = { ...YT_DEFAULT_SETTINGS, ...settings };
  Object.entries(merged).forEach(([id, value]) => {
    HTML.setAttribute(id, value);
    cache[id] = value;
  });

  // Write missing defaults back to storage
  const init = {};
  Object.entries(YT_DEFAULT_SETTINGS).forEach(([id, value]) => {
    if (!(id in settings)) init[id] = value;
  });
  if (Object.keys(init).length) {
    chrome.storage.local.set(init);
  }

  runDynamicSettings();
});

document.addEventListener('DOMContentLoaded', () => handleNewPage());

// --- Dynamic Settings Loop ---
function runDynamicSettings() {
  if (isRunning) return;
  isRunning = true;
  dynamicIters += 1;

  const on = cache['global_enable'] === true;
  if (!on) {
    frameRequested = false;
    isRunning = false;
    requestRunDynamicSettings();
    return;
  }

  // Check if URL changed (YouTube SPA)
  if (url !== location.href) {
    handleNewPage();
  }

  try {
    // --- Phase 1 JS features ---

    // Hide all Shorts: find SHORTS badges, mark parent renderers
    if (cache['remove_all_shorts']) {
      const shortsBadgeSelector = 'ytd-thumbnail-overlay-time-status-renderer[overlay-style="SHORTS"]';
      qsa(shortsBadgeSelector).forEach(badge => {
        badge.closest('ytd-compact-video-renderer')?.setAttribute('is_short', '');
        badge.closest('ytd-grid-video-renderer')?.setAttribute('is_short', '');
        badge.closest('ytd-rich-item-renderer')?.setAttribute('is_short', '');
      });

      // Shorts shelves
      qsa('*[is-shorts]').forEach(shelf => {
        shelf.closest('ytd-rich-section-renderer')?.setAttribute('is_short', '');
      });
    }

  } catch (error) {
    console.error('[Peakflow YT]', error);
  }

  frameRequested = false;
  isRunning = false;
  requestRunDynamicSettings();
}

function requestRunDynamicSettings() {
  if (frameRequested || isRunning) return;
  if (document.hidden) return;
  frameRequested = true;
  const delay = dynamicIters < 20 ? 100 : Math.min(500, 100 + dynamicIters * 10);
  setTimeout(runDynamicSettings, delay);
}

// Resume polling when tab becomes visible
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) requestRunDynamicSettings();
});

// --- SPA Navigation Handler ---
function handleNewPage() {
  dynamicIters = 0;
  url = location.href;
  onResultsPage = resultsPageRegex.test(url);
  onHomepage = homepageRegex.test(url);
  onShorts = shortsRegex.test(url);
  onVideo = videoPageRegex.test(url);
  onChannel = channelRegex.test(url);
  onSubs = subsRegex.test(url);

  // Set page-type attributes for CSS
  HTML.setAttribute('on_results_page', onResultsPage);
  HTML.setAttribute('on_homepage', onHomepage);
  HTML.setAttribute('on_video', onVideo);

  // Refresh all cached attributes on the HTML element
  Object.entries(cache).forEach(([key, value]) => HTML.setAttribute(key, value));

  // Shorts redirect
  const on = cache['global_enable'] === true;
  if (on && onShorts && cache['normalize_shorts']) {
    location.replace(url.replace('shorts', 'watch'));
  }

  requestRunDynamicSettings();
}

// --- Helper to update a single setting ---
function updateSetting(id, value) {
  HTML.setAttribute(id, value);
  cache[id] = value;
  chrome.storage.local.set({ [id]: value });
}
