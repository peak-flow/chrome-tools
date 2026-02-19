const Actions = {
  TAB_TO_WINDOW: 'tabs:to-window',
  MERGE_WINDOWS: 'tabs:merge',
  SORT_BY_URL: 'tabs:sort-url',
};

function send(action) {
  chrome.runtime.sendMessage({ action }, () => {
    if (!chrome.runtime.lastError) window.close();
  });
}

document.getElementById('btn-tab-to-window').addEventListener('click', () => send(Actions.TAB_TO_WINDOW));
document.getElementById('btn-merge-windows').addEventListener('click', () => send(Actions.MERGE_WINDOWS));
document.getElementById('btn-sort-url').addEventListener('click', () => send(Actions.SORT_BY_URL));

// --- Audible tabs list ---

async function loadAudibleTabs() {
  const tabs = await chrome.tabs.query({ audible: true });
  const section = document.getElementById('audible-section');
  const list = document.getElementById('audible-list');

  if (tabs.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = '';
  list.innerHTML = '';

  for (const tab of tabs) {
    const item = document.createElement('button');
    item.className = 'audible-tab';

    const icon = document.createElement('img');
    icon.className = 'audible-tab-icon';
    icon.src = tab.favIconUrl || '';
    icon.alt = '';

    const title = document.createElement('span');
    title.className = 'audible-tab-title';
    title.textContent = tab.title || tab.url;

    item.appendChild(icon);
    item.appendChild(title);

    item.addEventListener('click', () => {
      chrome.tabs.update(tab.id, { active: true });
      chrome.windows.update(tab.windowId, { focused: true });
      window.close();
    });

    list.appendChild(item);
  }
}

loadAudibleTabs();

document.getElementById('btn-pause-all').addEventListener('click', async () => {
  const tabs = await chrome.tabs.query({ audible: true });
  for (const tab of tabs) {
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: () => {
        document.querySelectorAll('video, audio').forEach(el => el.pause());
      },
    }).catch(() => {});
  }
  // Refresh the list after a brief delay
  setTimeout(loadAudibleTabs, 500);
});
