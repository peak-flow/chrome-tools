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

// --- Volume control ---

const volumeSection = document.getElementById('volume-section');
const volumeSlider = document.getElementById('volume-slider');
const volumeLabel = document.getElementById('volume-label');
const volumeNoMedia = document.getElementById('volume-no-media');
const volumeResetBtn = document.getElementById('btn-volume-reset');

async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.startsWith('http')) return null;
  return tab.id;
}

async function getTabVolume(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: () => {
        const el = document.querySelector('video, audio');
        return el ? Math.round(el.volume * 100) : null;
      },
    });
    return results?.[0]?.result ?? null;
  } catch {
    return null;
  }
}

async function setTabVolume(tabId, value) {
  const vol = value / 100;
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: (v) => {
      document.querySelectorAll('video, audio').forEach(el => { el.volume = v; });
    },
    args: [vol],
  }).catch(() => {});
}

function updateVolumeLabel(value) {
  volumeLabel.textContent = value + '%';
}

(async function initVolume() {
  const tabId = await getActiveTabId();
  if (!tabId) {
    volumeSection.style.display = 'none';
    return;
  }

  const vol = await getTabVolume(tabId);
  if (vol === null) {
    volumeSection.style.display = '';
    volumeSlider.disabled = true;
    volumeSlider.style.opacity = '0.4';
    volumeResetBtn.style.display = 'none';
    volumeNoMedia.style.display = 'block';
    return;
  }

  volumeSection.style.display = '';
  volumeSlider.value = vol;
  updateVolumeLabel(vol);

  volumeSlider.addEventListener('input', () => {
    const val = parseInt(volumeSlider.value);
    updateVolumeLabel(val);
    setTabVolume(tabId, val);
  });

  volumeResetBtn.addEventListener('click', () => {
    volumeSlider.value = 100;
    updateVolumeLabel(100);
    setTabVolume(tabId, 100);
  });
})();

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
