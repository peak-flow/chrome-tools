const Actions = {
  TAB_TO_WINDOW: 'tabs:to-window',
  MERGE_WINDOWS: 'tabs:merge',
  SORT_BY_URL: 'tabs:sort-url',
  SPEED_GET: 'speed:get',
  SPEED_ADJUST: 'speed:adjust',
  SPEED_RESET: 'speed:reset',
  SPEED_PREFERRED: 'speed:preferred',
};

// --- Tab management (close popup after action) ---

function sendAndClose(action) {
  chrome.runtime.sendMessage({ action }, () => {
    if (!chrome.runtime.lastError) window.close();
  });
}

document.getElementById('btn-tab-to-window').addEventListener('click', () => sendAndClose(Actions.TAB_TO_WINDOW));
document.getElementById('btn-merge-windows').addEventListener('click', () => sendAndClose(Actions.MERGE_WINDOWS));
document.getElementById('btn-sort-url').addEventListener('click', () => sendAndClose(Actions.SORT_BY_URL));

// --- Speed controls (keep popup open, update display) ---

const speedValue = document.getElementById('speed-value');
const noVideoMsg = document.getElementById('speed-no-video');
const speedControls = document.querySelector('.speed-controls');

function updateSpeedDisplay(speed) {
  if (speed === null || speed === undefined) {
    speedValue.textContent = '--';
    noVideoMsg.style.display = 'block';
    speedControls.style.opacity = '0.4';
    speedControls.style.pointerEvents = 'none';
  } else {
    speedValue.textContent = speed.toFixed(2) + 'x';
    noVideoMsg.style.display = 'none';
    speedControls.style.opacity = '1';
    speedControls.style.pointerEvents = 'auto';
  }
}

function sendSpeed(action, value) {
  chrome.runtime.sendMessage({ action, value }, (response) => {
    if (chrome.runtime.lastError) return;
    updateSpeedDisplay(response?.speed ?? null);
  });
}

// Query current speed when popup opens
sendSpeed(Actions.SPEED_GET);

document.getElementById('btn-speed-up').addEventListener('click', () => sendSpeed(Actions.SPEED_ADJUST, 0.1));
document.getElementById('btn-speed-down').addEventListener('click', () => sendSpeed(Actions.SPEED_ADJUST, -0.1));
document.getElementById('btn-speed-reset').addEventListener('click', () => sendSpeed(Actions.SPEED_RESET));
document.getElementById('btn-speed-preferred').addEventListener('click', () => sendSpeed(Actions.SPEED_PREFERRED));
