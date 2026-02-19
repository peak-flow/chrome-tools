import { tabToWindow } from './features/tabs/tab-to-window.js';
import { mergeWindows } from './features/tabs/merge-windows.js';
import { sortTabsByUrl } from './features/tabs/sort-tabs.js';
import { Actions } from './shared/constants.js';

// Handle keyboard commands registered in manifest.json
chrome.commands.onCommand.addListener((command) => {
  switch (command) {
    case 'tab-to-window': tabToWindow(); break;
    case 'merge-windows': mergeWindows(); break;
    case 'sort-tabs-url': sortTabsByUrl(); break;
  }
});

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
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
