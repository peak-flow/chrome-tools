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
        if (!el) return null;
        // If we have a gain node, read from it; otherwise use element volume
        if (el.__pfGain) return Math.round(el.__pfGain.gain.value * 100);
        return Math.round(el.volume * 100);
      },
    });
    return results?.[0]?.result ?? null;
  } catch {
    return null;
  }
}

async function setTabVolume(tabId, value) {
  const gain = value / 100;
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: (g) => {
      document.querySelectorAll('video, audio').forEach(el => {
        // Set up Web Audio graph on first use (needed for >100%)
        if (!el.__pfGain) {
          try {
            const ctx = new AudioContext();
            const source = ctx.createMediaElementSource(el);
            const gainNode = ctx.createGain();
            source.connect(gainNode);
            gainNode.connect(ctx.destination);
            el.__pfGain = gainNode;
            el.__pfCtx = ctx;
            // Keep element volume at max — gain node controls actual level
            el.volume = 1.0;
          } catch {
            // Fallback: no Web Audio, clamp to 0-1
            el.volume = Math.min(g, 1);
            return;
          }
        }
        // Resume AudioContext if suspended (browser autoplay policy)
        if (el.__pfCtx?.state === 'suspended') el.__pfCtx.resume();
        el.__pfGain.gain.value = g;
      });
    },
    args: [gain],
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

// --- YouTube Declutter ---

const ytSection = document.getElementById('youtube-section');
const ytToggle = document.getElementById('yt-global-toggle');
const ytStatus = document.getElementById('yt-status');

const YT_POPUP_SECTIONS = [
  {
    name: 'General',
    features: [
      { id: 'remove_all_shorts', label: 'Hide all Shorts' },
      { id: 'remove_video_thumbnails', label: 'Hide video thumbnails' },
      { id: 'blur_video_thumbnails', label: 'Blur video thumbnails' },
      { id: 'shrink_video_thumbnails', label: 'Shrink video thumbnails' },
      { id: 'disable_play_on_hover', label: 'Disable play on hover' },
      { id: 'search_engine_mode', label: 'Search engine mode' },
    ],
  },
  {
    name: 'Basic',
    features: [
      { id: 'remove_homepage', label: 'Hide homepage suggestions' },
      { id: 'remove_sidebar', label: 'Hide sidebar suggestions' },
      { id: 'remove_end_of_video', label: 'Hide end-of-video suggestions' },
    ],
  },
  {
    name: 'Homepage',
    features: [
      { id: 'add_reveal_homepage', label: 'Reveal box for homepage' },
      { id: 'remove_header', label: 'Hide the header' },
      { id: 'remove_all_but_one', label: 'Hide all but first row' },
      { id: 'remove_extra_rows', label: 'Hide extra rows (Shorts, etc.)' },
      { id: 'remove_infinite_scroll', label: 'Disable infinite scroll' },
      { id: 'remove_playables', label: 'Hide Playables' },
    ],
  },
  {
    name: 'Left Nav Bar',
    features: [
      { id: 'remove_left_nav_bar', label: 'Hide entire sidebar' },
      { id: 'only_show_playlists', label: 'Only show playlists' },
      { id: 'remove_logo_link', label: 'Disable logo link' },
      { id: 'remove_home_link', label: 'Hide Home button' },
      { id: 'remove_explore_link', label: 'Hide Explore button' },
      { id: 'remove_shorts_link', label: 'Hide Shorts button' },
      { id: 'remove_subscriptions_link', label: 'Hide Subscriptions button' },
    ],
  },
  {
    name: 'Left Nav Sections',
    features: [
      { id: 'remove_sub_section', label: 'Hide Subscriptions section' },
      { id: 'remove_quick_links_section', label: 'Hide You/Library section' },
      { id: 'remove_explore_section', label: 'Hide Explore section' },
      { id: 'remove_more_section', label: 'Hide More from YT section' },
      { id: 'remove_settings_section', label: 'Hide Settings section' },
      { id: 'remove_footer_section', label: 'Hide Footer section' },
    ],
  },
  {
    name: 'Player - UX',
    features: [
      { id: 'auto_skip_ads', label: 'Skip and close ads' },
      { id: 'disable_autoplay', label: 'Disable autoplay' },
      { id: 'disable_ambient_mode', label: 'Disable ambient mode' },
      { id: 'disable_annotations', label: 'Disable annotations' },
      { id: 'expand_description', label: 'Auto-expand description' },
      { id: 'disable_fullscreen_scroll', label: 'Disable scroll in fullscreen' },
      { id: 'normalize_shorts', label: 'Redirect shorts to viewer' },
      { id: 'enable_theater', label: 'Enable theater mode' },
    ],
  },
  {
    name: 'Player - UI',
    features: [
      { id: 'add_reveal_end_of_video', label: 'Reveal box for end-of-video' },
      { id: 'remove_info_cards', label: 'Hide info cards' },
      { id: 'remove_overlay_suggestions', label: 'Hide overlay suggestions' },
      { id: 'remove_play_next_button', label: 'Hide play next button' },
      { id: 'remove_menu_buttons', label: 'Hide menu buttons' },
      { id: 'remove_clip_button', label: 'Hide clip button' },
      { id: 'remove_video_likes', label: 'Hide likes count' },
      { id: 'remove_channel_subscribers', label: 'Hide subscriber count' },
      { id: 'remove_vid_description', label: 'Hide description' },
      { id: 'remove_embedded_more_videos', label: 'Hide More Videos (embedded)' },
    ],
  },
  {
    name: 'Player - Sidebar',
    features: [
      { id: 'add_reveal_sidebar', label: 'Reveal box for sidebar' },
      { id: 'remove_entire_sidebar', label: 'Center contents (no sidebar)' },
      { id: 'remove_sidebar_infinite_scroll', label: 'Disable infinite scroll' },
      { id: 'remove_extra_sidebar_tags', label: 'Hide extra sidebar tags' },
      { id: 'remove_chat', label: 'Hide live-stream chat' },
    ],
  },
  {
    name: 'Comments',
    features: [
      { id: 'remove_comments', label: 'Hide all comments' },
      { id: 'remove_non_timestamp_comments', label: 'Hide non-timestamp comments' },
      { id: 'remove_comment_usernames', label: 'Hide usernames' },
      { id: 'remove_comment_profiles', label: 'Hide profile pictures' },
      { id: 'remove_comment_replies', label: 'Hide replies' },
      { id: 'remove_comment_upvotes', label: 'Hide upvotes' },
    ],
  },
  {
    name: 'Search Results',
    features: [
      { id: 'remove_search_suggestions', label: 'Hide search suggestions' },
      { id: 'remove_search_promoted', label: 'Hide promoted videos' },
      { id: 'remove_shorts_results', label: 'Hide shorts in results' },
      { id: 'remove_results_description', label: 'Hide result descriptions' },
      { id: 'remove_extra_results', label: 'Hide extra results (For You)' },
      { id: 'remove_thumbnail_mouseover_effect', label: 'Disable thumbnail slideshow' },
      { id: 'remove_infinite_scroll_search', label: 'Disable infinite scroll' },
    ],
  },
  {
    name: 'Channel Page',
    features: [
      { id: 'disable_channel_autoplay', label: 'Disable autoplay' },
      { id: 'remove_channel_for_you', label: 'Hide For You section' },
      { id: 'reverse_channel_video_list', label: 'Reverse sort videos' },
    ],
  },
  {
    name: 'Subscriptions',
    features: [
      { id: 'remove_sub_shorts', label: 'Hide shorts' },
      { id: 'remove_sub_live', label: 'Hide live videos' },
      { id: 'remove_sub_upcoming', label: 'Hide upcoming videos' },
      { id: 'remove_sub_premiere', label: 'Hide premiere videos' },
      { id: 'remove_sub_vods', label: 'Hide VODs' },
    ],
  },
];

function buildAccordion(section, settings, expanded) {
  const acc = document.createElement('div');
  acc.className = 'accordion' + (expanded ? ' expanded' : '');

  let onCount = 0;
  section.features.forEach(f => { if (settings[f.id]) onCount++; });

  const header = document.createElement('button');
  header.className = 'accordion-header';
  header.innerHTML =
    '<span class="accordion-chevron">\u25B8</span>' +
    '<span class="accordion-title">' + section.name + '</span>' +
    '<span class="accordion-badge' + (onCount === 0 ? ' zero' : '') + '">' + onCount + '</span>';

  header.addEventListener('click', () => acc.classList.toggle('expanded'));

  const body = document.createElement('div');
  body.className = 'accordion-body';

  section.features.forEach(f => {
    const row = document.createElement('div');
    row.className = 'feature-row';

    const name = document.createElement('span');
    name.className = 'feature-name';
    name.textContent = f.label;

    const toggle = document.createElement('label');
    toggle.className = 'ios-toggle';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !!settings[f.id];

    const slider = document.createElement('span');
    slider.className = 'ios-slider';

    input.addEventListener('change', () => {
      chrome.storage.local.set({ [f.id]: input.checked });
      updateBadge(acc, section.features);
    });

    toggle.appendChild(input);
    toggle.appendChild(slider);
    row.appendChild(name);
    row.appendChild(toggle);
    body.appendChild(row);
  });

  acc.appendChild(header);
  acc.appendChild(body);
  return acc;
}

function updateBadge(accordion, features) {
  const inputs = accordion.querySelectorAll('.feature-row input');
  let count = 0;
  inputs.forEach(inp => { if (inp.checked) count++; });
  const badge = accordion.querySelector('.accordion-badge');
  badge.textContent = String(count);
  badge.classList.toggle('zero', count === 0);
}

function setYtGlobalState(enabled) {
  const container = document.getElementById('yt-accordions');
  container.classList.toggle('yt-disabled', !enabled);
}

(async function initYouTube() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !tab.url.match(/^https?:\/\/(www|m)\.youtube\.com/)) {
    ytSection.style.display = 'none';
    return;
  }

  ytSection.style.display = '';

  // Collect all feature IDs
  const allIds = ['global_enable'];
  YT_POPUP_SECTIONS.forEach(s => s.features.forEach(f => allIds.push(f.id)));

  const settings = await chrome.storage.local.get(allIds);
  const globalOn = settings.global_enable !== false;

  ytToggle.checked = globalOn;
  ytStatus.textContent = globalOn ? 'Cleaning up YouTube' : 'Declutter is off';

  // Build accordions — first 3 expanded
  const container = document.getElementById('yt-accordions');
  YT_POPUP_SECTIONS.forEach((section, i) => {
    container.appendChild(buildAccordion(section, settings, i < 3));
  });

  setYtGlobalState(globalOn);

  ytToggle.addEventListener('change', () => {
    const on = ytToggle.checked;
    chrome.storage.local.set({ global_enable: on });
    ytStatus.textContent = on ? 'Cleaning up YouTube' : 'Declutter is off';
    setYtGlobalState(on);
  });
})();

// --- Audible tabs list ---

const pauseQuickBtn = document.getElementById('btn-pause-all-quick');

async function pauseAllTabs() {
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
  setTimeout(loadAudibleTabs, 500);
}

async function loadAudibleTabs() {
  const tabs = await chrome.tabs.query({ audible: true });
  const section = document.getElementById('audible-section');
  const list = document.getElementById('audible-list');

  // Show/hide quick pause button in Tab Management
  pauseQuickBtn.style.display = tabs.length > 0 ? '' : 'none';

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

document.getElementById('btn-pause-all').addEventListener('click', pauseAllTabs);
pauseQuickBtn.addEventListener('click', pauseAllTabs);
