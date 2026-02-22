// Peakflow Tools — YouTube Declutter Settings & Helpers
// Loaded first via manifest content_scripts (shared global scope)

// --- DOM Helpers ---
function qs(query, root = document) { return root.querySelector(query); }
function qsa(query, root = document) { return Array.from(root.querySelectorAll(query)); }

// --- URL Regexes ---
const homepageRegex    = /.*:\/\/(www|m)\.youtube\.com(\/)?$/i;
const shortsRegex      = /.*:\/\/.*youtube\.com\/shorts.*/i;
const videoPageRegex   = /.*:\/\/(www|m)\.youtube\.com\/watch\?v=.*/i;
const channelRegex     = /.*:\/\/.*youtube\.com\/(@|channel)/i;
const subsRegex        = /\/feed\/subscriptions$/i;
const resultsPageRegex = /.*:\/\/.*youtube\.com\/results.*/i;

// --- Feature Sections ---
// All 32 user-facing features from RYS, stripped of premium flags
const YT_SECTIONS = [
  {
    name: 'General',
    options: [
      { id: 'remove_all_shorts',       name: 'Hide all Shorts',          defaultValue: true },
      { id: 'remove_video_thumbnails', name: 'Hide video thumbnails',    defaultValue: false },
      { id: 'blur_video_thumbnails',   name: 'Blur video thumbnails',    defaultValue: false },
      { id: 'shrink_video_thumbnails', name: 'Shrink video thumbnails',  defaultValue: false },
      { id: 'disable_play_on_hover',   name: 'Disable play on hover',    defaultValue: false },
      { id: 'search_engine_mode',      name: 'Enable search engine mode', defaultValue: false },
    ],
  },
  {
    name: 'Basic',
    options: [
      { id: 'remove_homepage',     name: 'Hide all homepage suggestions',    defaultValue: true },
      { id: 'remove_sidebar',      name: 'Hide sidebar suggestions',         defaultValue: true },
      { id: 'remove_end_of_video', name: 'Hide end-of-video suggestions',    defaultValue: true },
    ],
  },
  {
    name: 'Homepage',
    options: [
      { id: 'add_reveal_homepage',   name: 'Show reveal box for homepage',     defaultValue: true },
      { id: 'remove_header',         name: 'Hide the header',                  defaultValue: false },
      { id: 'remove_all_but_one',    name: 'Hide all but first row',           defaultValue: false },
      { id: 'remove_extra_rows',     name: 'Hide extra rows (Shorts, etc.)',   defaultValue: false },
      { id: 'remove_infinite_scroll', name: 'Disable infinite scroll',         defaultValue: false },
      { id: 'remove_playables',      name: 'Hide Playables',                   defaultValue: false },
    ],
  },
  {
    name: 'Left Navigation Bar',
    options: [
      { id: 'remove_left_nav_bar',       name: 'Hide the entire sidebar',      defaultValue: false },
      { id: 'only_show_playlists',        name: 'Only show playlists',          defaultValue: false },
      { id: 'remove_logo_link',           name: 'Disable YouTube logo link',    defaultValue: false },
      { id: 'remove_home_link',           name: 'Hide button - Home',           defaultValue: false },
      { id: 'remove_explore_link',        name: 'Hide button - Explore',        defaultValue: false },
      { id: 'remove_shorts_link',         name: 'Hide button - Shorts',         defaultValue: false },
      { id: 'remove_subscriptions_link',  name: 'Hide button - Subscriptions',  defaultValue: false },
    ],
  },
  {
    name: 'Left Navigation Sections',
    options: [
      { id: 'remove_sub_section',          name: 'Hide section - Subscriptions',    defaultValue: false },
      { id: 'remove_quick_links_section',  name: 'Hide section - You/Library',      defaultValue: false },
      { id: 'remove_explore_section',      name: 'Hide section - Explore',          defaultValue: false },
      { id: 'remove_more_section',         name: 'Hide section - More from YT',     defaultValue: false },
      { id: 'remove_settings_section',     name: 'Hide section - Settings',         defaultValue: false },
      { id: 'remove_footer_section',       name: 'Hide section - Footer',           defaultValue: false },
    ],
  },
  {
    name: 'Video Player - UX',
    options: [
      { id: 'auto_skip_ads',             name: 'Skip and close ads',                   defaultValue: false },
      { id: 'disable_autoplay',          name: 'Disable autoplay',                     defaultValue: false },
      { id: 'disable_ambient_mode',      name: 'Disable ambient mode',                defaultValue: false },
      { id: 'disable_annotations',       name: 'Disable annotations',                 defaultValue: false },
      { id: 'expand_description',        name: 'Auto-expand description',             defaultValue: false },
      { id: 'disable_fullscreen_scroll', name: 'Disable scroll in fullscreen',        defaultValue: false },
      { id: 'normalize_shorts',          name: 'Redirect shorts to default viewer',   defaultValue: false },
      { id: 'enable_theater',            name: 'Enable theater mode',                 defaultValue: false },
    ],
  },
  {
    name: 'Video Player - UI',
    options: [
      { id: 'add_reveal_end_of_video',     name: 'Show reveal box for end-of-video',  defaultValue: true },
      { id: 'remove_info_cards',            name: 'Hide info cards',                   defaultValue: false },
      { id: 'remove_overlay_suggestions',   name: 'Hide overlay suggestions',          defaultValue: false },
      { id: 'remove_play_next_button',      name: 'Hide play next button',             defaultValue: false },
      { id: 'remove_menu_buttons',          name: 'Hide menu buttons',                 defaultValue: false },
      { id: 'remove_clip_button',           name: 'Hide clip button',                  defaultValue: false },
      { id: 'remove_video_likes',           name: 'Hide likes count',                  defaultValue: false },
      { id: 'remove_channel_subscribers',   name: 'Hide channel subscriber count',     defaultValue: false },
      { id: 'remove_vid_description',       name: 'Hide the description',              defaultValue: false },
      { id: 'remove_embedded_more_videos',  name: 'Hide More Videos in embedded',      defaultValue: false },
    ],
  },
  {
    name: 'Video Player - Sidebar',
    options: [
      { id: 'add_reveal_sidebar',            name: 'Show reveal box for sidebar',      defaultValue: true },
      { id: 'remove_entire_sidebar',         name: 'Center contents (remove sidebar)', defaultValue: false },
      { id: 'remove_sidebar_infinite_scroll', name: 'Disable infinite scroll - sidebar', defaultValue: false },
      { id: 'remove_extra_sidebar_tags',     name: 'Hide extra sidebar tags',          defaultValue: false },
      { id: 'remove_chat',                   name: 'Hide live-stream chat',            defaultValue: false },
    ],
  },
  {
    name: 'Video Player - Comments',
    options: [
      { id: 'remove_comments',              name: 'Hide all comments',                defaultValue: false },
      { id: 'remove_non_timestamp_comments', name: 'Hide non-timestamp comments',     defaultValue: false },
      { id: 'remove_comment_usernames',     name: 'Hide comment usernames',           defaultValue: false },
      { id: 'remove_comment_profiles',      name: 'Hide comment profile pictures',    defaultValue: false },
      { id: 'remove_comment_replies',       name: 'Hide comment replies',             defaultValue: false },
      { id: 'remove_comment_upvotes',       name: 'Hide comment upvotes',             defaultValue: false },
    ],
  },
  {
    name: 'Search Results',
    options: [
      { id: 'remove_search_suggestions',        name: 'Hide search bar suggestions',      defaultValue: false },
      { id: 'remove_search_promoted',            name: 'Hide promoted videos',             defaultValue: false },
      { id: 'remove_shorts_results',             name: 'Hide shorts in search results',    defaultValue: false },
      { id: 'remove_results_description',        name: 'Hide result descriptions',         defaultValue: false },
      { id: 'remove_extra_results',              name: 'Hide extra results (For You)',      defaultValue: false },
      { id: 'remove_thumbnail_mouseover_effect', name: 'Disable thumbnail slideshow',      defaultValue: false },
      { id: 'remove_infinite_scroll_search',     name: 'Disable infinite scroll - search', defaultValue: false },
    ],
  },
  {
    name: 'Channel Page',
    options: [
      { id: 'disable_channel_autoplay',   name: 'Disable autoplay - channel',         defaultValue: false },
      { id: 'remove_channel_for_you',     name: 'Hide For You section',               defaultValue: false },
      { id: 'reverse_channel_video_list', name: 'Reverse sort channel videos',        defaultValue: false },
    ],
  },
  {
    name: 'Subscriptions Page',
    options: [
      { id: 'remove_sub_shorts',    name: 'Hide shorts',           defaultValue: false },
      { id: 'remove_sub_live',      name: 'Hide live videos',      defaultValue: false },
      { id: 'remove_sub_upcoming',  name: 'Hide upcoming videos',  defaultValue: false },
      { id: 'remove_sub_premiere',  name: 'Hide premiere videos',  defaultValue: false },
      { id: 'remove_sub_vods',      name: 'Hide VODs',             defaultValue: false },
    ],
  },
];

// --- Compute defaults ---
const YT_DEFAULT_SETTINGS = YT_SECTIONS.reduce((acc, section) => {
  section.options.forEach(opt => { acc[opt.id] = opt.defaultValue; });
  return acc;
}, { global_enable: true });
