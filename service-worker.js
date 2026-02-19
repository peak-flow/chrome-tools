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
  }
});
