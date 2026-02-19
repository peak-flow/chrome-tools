// Merge all tabs from all other windows into the current window.
// Preserves pinned tab state.
export async function mergeWindows() {
  const [currentWindow, normalTabs, popupTabs] = await Promise.all([
    chrome.windows.getCurrent(),
    chrome.tabs.query({ currentWindow: false, windowType: 'normal' }),
    chrome.tabs.query({ currentWindow: false, windowType: 'popup' }),
  ]);

  const tabs = [...normalTabs, ...popupTabs];
  if (tabs.length === 0) return;

  await chrome.tabs.move(
    tabs.map(t => t.id),
    { windowId: currentWindow.id, index: -1 }
  );

  // Re-pin tabs that were pinned in their original windows
  for (const tab of tabs) {
    if (tab.pinned) {
      chrome.tabs.update(tab.id, { pinned: true });
    }
  }
}
