import { tabToWindow } from './features/tabs/tab-to-window.js';
import { mergeWindows } from './features/tabs/merge-windows.js';
import { sortTabsByUrl } from './features/tabs/sort-tabs.js';
import { Actions } from './shared/constants.js';

// --- Speed controller injection ---
// Inject into pages when they finish loading (MAIN world = page context)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  if (!tab.url?.startsWith('http')) return;

  chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    files: ['features/speed/inject.js'],
  }).catch(() => {
    // Silently fail for restricted pages
  });
});

// Handle keyboard commands registered in manifest.json
chrome.commands.onCommand.addListener((command) => {
  switch (command) {
    case 'tab-to-window': tabToWindow(); break;
    case 'merge-windows': mergeWindows(); break;
    case 'sort-tabs-url': sortTabsByUrl(); break;
  }
});

// --- Speed control via executeScript into MAIN world ---
// No content script bridge needed — call inject.js API directly.
async function callSpeedApi(action, value) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.startsWith('http')) return null;

  // Ensure inject.js is loaded (idempotent — double-injection guard inside)
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    world: 'MAIN',
    files: ['features/speed/inject.js'],
  }).catch(() => {});

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: (act, val) => {
        const api = window.__peakflowSpeed;
        if (!api) return null;
        switch (act) {
          case 'get': return api.getSpeed();
          case 'adjust': return api.adjustSpeed(val);
          case 'set': return api.doSetSpeed(val);
          case 'reset': return api.resetSpeed();
          case 'preferred': return api.preferredSpeed();
          default: return null;
        }
      },
      args: [action, value],
    });
    return results?.[0]?.result ?? null;
  } catch {
    return null;
  }
}

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  switch (message.action) {
    case Actions.TAB_TO_WINDOW:
      tabToWindow().then(() => sendResponse({ ok: true }));
      return true;
    case Actions.MERGE_WINDOWS:
      mergeWindows().then(() => sendResponse({ ok: true }));
      return true;
    case Actions.SORT_BY_URL:
      sortTabsByUrl().then(() => sendResponse({ ok: true }));
      return true;
    case Actions.SPEED_GET:
      callSpeedApi('get').then(speed => sendResponse({ speed }));
      return true;
    case Actions.SPEED_ADJUST:
      callSpeedApi('adjust', message.value).then(speed => sendResponse({ speed }));
      return true;
    case Actions.SPEED_SET:
      callSpeedApi('set', message.value).then(speed => sendResponse({ speed }));
      return true;
    case Actions.SPEED_RESET:
      callSpeedApi('reset').then(speed => sendResponse({ speed }));
      return true;
    case Actions.SPEED_PREFERRED:
      callSpeedApi('preferred').then(speed => sendResponse({ speed }));
      return true;
  }
});
