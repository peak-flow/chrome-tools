// Move the active tab (and any other highlighted tabs) to a new normal window.
export async function tabToWindow() {
  const tabs = await chrome.tabs.query({ currentWindow: true, highlighted: true });
  if (tabs.length === 0) return;

  const activeTab = tabs.find(t => t.active) ?? tabs[0];

  // Create new window with the active tab
  const newWindow = await chrome.windows.create({
    tabId: activeTab.id,
    type: 'normal',
    focused: true,
  });

  // Move any additional highlighted tabs to the new window
  const otherTabs = tabs.filter(t => t.id !== activeTab.id);
  if (otherTabs.length > 0 && newWindow.id !== undefined) {
    await chrome.tabs.move(
      otherTabs.map(t => t.id),
      { windowId: newWindow.id, index: -1 }
    );
  }
}
