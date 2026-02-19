// Sort all non-pinned tabs in the current window by URL.
export async function sortTabsByUrl() {
  const tabs = await chrome.tabs.query({ currentWindow: true });

  const pinned = tabs.filter(t => t.pinned);
  const unpinned = tabs.filter(t => !t.pinned);

  unpinned.sort((a, b) => a.url.localeCompare(b.url));

  const startIndex = pinned.length;
  const sortedIds = unpinned.map(t => t.id);

  if (sortedIds.length > 0) {
    await chrome.tabs.move(sortedIds, { index: startIndex });
  }
}
