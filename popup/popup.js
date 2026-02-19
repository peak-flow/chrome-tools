const Actions = {
  TAB_TO_WINDOW: 'tabs:to-window',
  MERGE_WINDOWS: 'tabs:merge',
  SORT_BY_URL: 'tabs:sort-url',
};

function send(action) {
  chrome.runtime.sendMessage({ action }, () => {
    // Close popup after action completes
    if (!chrome.runtime.lastError) {
      window.close();
    }
  });
}

document.getElementById('btn-tab-to-window').addEventListener('click', () => {
  send(Actions.TAB_TO_WINDOW);
});

document.getElementById('btn-merge-windows').addEventListener('click', () => {
  send(Actions.MERGE_WINDOWS);
});

document.getElementById('btn-sort-url').addEventListener('click', () => {
  send(Actions.SORT_BY_URL);
});
