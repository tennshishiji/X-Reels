// ==UserScript==
// @name         X Reels — TikTok-style video feed for X (Twitter)
// @namespace    benli.ybl
// @version      0.15.5
// @description  Adds a "Reel" entry to x.com's sidebar that turns timeline video posts into a vertical video feed, styled like X's own media viewer or Instagram Reels (switchable), with likes, comments, reposts, bookmarks, translation, playback speed and keyboard shortcuts.
// @author       benli.ybl
// @license      MIT
// @icon         https://abs.twimg.com/favicons/twitter.3.ico
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      cdn.syndication.twimg.com
// @run-at       document-start
// // @inject-into content
// @downloadURL https://update.greasyfork.org/scripts/600242/X%20Reels%20%E2%80%94%20TikTok-style%20video%20feed%20for%20X%20%28Twitter%29.user.js
// @updateURL https://update.greasyfork.org/scripts/600242/X%20Reels%20%E2%80%94%20TikTok-style%20video%20feed%20for%20X%20%28Twitter%29.meta.js
// ==/UserScript==
/* jshint esversion: 11 */

function GM_addStyle(css) {
  const style = document.createElement('style');
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
  return style;
}
GM_addStyle(`
:root {
  --xr-bg: #000;
  --xr-text: #e7e9ea;
  --xr-sec: #71767b;
  --xr-border: #2f3336;
  --xr-like: #f91880;
  --xr-font: TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}

/* ---- nav button (mimics X's primary nav items) ---- */
#xr-nav-btn {
  display: flex;
  width: fit-content;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  color: var(--xr-text);
  font-family: var(--xr-font);
  outline: none;
}
#xr-nav-btn .xr-nav-inner {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px;
  border-radius: 9999px;
  transition: background-color 0.2s;
}
#xr-nav-btn:hover .xr-nav-inner,
#xr-nav-btn:focus-visible .xr-nav-inner {
  background: rgba(231, 233, 234, 0.1);
}
#xr-nav-btn svg { width: 26.25px; height: 26.25px; fill: currentColor; }
#xr-nav-btn .xr-nav-label { display: none; font-size: 20px; line-height: 24px; padding-right: 16px; }
@media (min-width: 1265px) {
  #xr-nav-btn .xr-nav-label { display: block; }
}
#xr-nav-btn.xr-floating {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 9998;
  background: #1d9bf0;
  border-radius: 9999px;
}

/* ---- overlay: mirrors X's own media viewer (dimmed media column + 350px post sidebar) ---- */
.xr-root {
  position: fixed; inset: 0; z-index: 99999; display: flex;
  color: var(--xr-text); font-family: var(--xr-font);
}
.xr-col { position: relative; flex: 1; min-width: 0; background: rgba(0, 0, 0, 0.9); }
.xr-scroller { height: 100%; overflow-y: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain; scrollbar-width: none; }
.xr-scroller::-webkit-scrollbar { display: none; }
.xr-slide { height: 100vh; scroll-snap-align: start; scroll-snap-stop: always; display: flex; flex-direction: column; }
.xr-vwrap { flex: 1; min-height: 0; container-type: size; display: flex; align-items: center; justify-content: center; }
.xr-media {
  position: relative; --ar: 0.5625; background: #000;
  /* Safari versions without container units (or CSS calc multiplication) use the full
     available box; the video itself remains correctly letterboxed by object-fit. */
  width: 100%; height: 100%;
}
@supports (width: 100cqw) {
  .xr-media {
    width: min(100cqw, calc(100cqh * var(--ar)));
    height: min(100cqh, calc(100cqw / var(--ar)));
  }
}
.xr-media video { width: 100%; height: 100%; object-fit: contain; display: block; cursor: pointer; }
.xr-playicon {
  position: absolute; inset: 0; margin: auto;
  width: 72px; height: 72px; border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  display: none; align-items: center; justify-content: center;
  pointer-events: none;
}
.xr-playicon svg { width: 36px; height: 36px; fill: #fff; }
.xr-paused .xr-playicon { display: flex; }
.xr-progress { position: absolute; left: 0; right: 0; bottom: 0; height: 18px; cursor: pointer; display: flex; align-items: flex-end; touch-action: none; }
.xr-track { width: 100%; height: 3px; background: rgba(255, 255, 255, 0.25); transition: height 0.1s; }
.xr-progress:hover .xr-track, .xr-progress.xr-seeking .xr-track { height: 7px; }
.xr-track > i { display: block; height: 100%; width: 0; background: #1d9bf0; }

/* round translucent buttons, same as X's viewer close / hide-post buttons */
.xr-btn36 {
  width: 36px; height: 36px; border-radius: 9999px; border: 0; padding: 0;
  background: rgba(0, 0, 0, 0.75); backdrop-filter: blur(4px); color: var(--xr-text);
  display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.xr-btn36:hover { background: rgba(39, 44, 48, 0.75); }
.xr-btn36 svg { width: 20px; height: 20px; fill: currentColor; }
.xr-close { position: absolute; top: 12px; left: 12px; z-index: 2; }
.xr-sidebtn { position: absolute; top: 12px; right: 12px; z-index: 2; }
.xr-noside .xr-sidebtn svg { transform: scaleX(-1); }
.xr-vmute { position: absolute; right: 12px; bottom: 22px; width: 32px; height: 32px; }
.xr-vmute svg { width: 18px; height: 18px; }

/* action buttons (bottom bar under the video and the sidebar row) */
.xr-bar { flex: none; height: 48px; display: flex; justify-content: center; color: #fff; }
.xr-bar-in { width: 100%; max-width: 600px; display: flex; justify-content: space-between; align-items: center; padding: 0 12px; box-sizing: border-box; }
.xr-act {
  display: flex; align-items: center; background: none; border: 0; padding: 0;
  color: inherit; cursor: pointer; font: 13px/16px var(--xr-font);
}
.xr-act .xr-circle {
  width: 36px; height: 36px; margin: -8px 0; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  transition: background-color 0.2s, color 0.2s;
}
.xr-act span { padding: 0 4px; min-width: 1ch; transition: color 0.2s; }
.xr-act svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.xr-act svg.xr-native { fill: currentColor; stroke: none; }
.xr-act[data-hue="blue"]:hover { color: #1d9bf0; }
.xr-act[data-hue="blue"]:hover .xr-circle { background: rgba(29, 155, 240, 0.1); }
.xr-act[data-hue="green"]:hover { color: #00ba7c; }
.xr-act[data-hue="green"]:hover .xr-circle { background: rgba(0, 186, 124, 0.1); }
.xr-act[data-hue="pink"]:hover { color: var(--xr-like); }
.xr-act[data-hue="pink"]:hover .xr-circle { background: rgba(249, 24, 128, 0.1); }
.xr-act.xr-static { cursor: default; }
.xr-rate-label { font: 700 13px var(--xr-font); }
html.xr-open #layers { z-index: 2147483000 !important; }
html.xr-open [data-xr-menu] { position: fixed !important; z-index: 2147483000 !important; transform: none !important; max-height: calc(100vh - 16px) !important; overflow-y: auto !important; }
/* X style: the menu's top-right corner sits on the button. Instagram style: a popover opening upward from it. */
html.xr-open [data-xr-menu="x"] { right: var(--xr-mr) !important; top: var(--xr-mt) !important; left: auto !important; bottom: auto !important; }
html.xr-open [data-xr-menu="ig"] { left: var(--xr-mx) !important; bottom: var(--xr-my) !important; top: auto !important; right: auto !important; }
.xr-act.xr-on[data-kind="liked"] .xr-heart path,
.xr-act.xr-on[data-kind="bookmarked"] .xr-bm path { fill: currentColor; }

.xr-status {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  color: var(--xr-sec); font-size: 15px; pointer-events: none;
}
.xr-toast {
  position: fixed; left: 50%; bottom: 40px; transform: translateX(-50%);
  background: #1d9bf0; color: #fff; padding: 12px 16px; border-radius: 4px;
  font-size: 15px; z-index: 2147483001;
}

/* ---- post sidebar ---- */
.xr-side {
  flex: none; width: 350px; box-sizing: border-box; height: 100%;
  background: #000; border-left: 1px solid var(--xr-border);
  overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;
}
.xr-noside .xr-side { display: none; }
.xr-post { padding: 12px 16px 0; }
.xr-post-head { display: flex; align-items: flex-start; gap: 8px; }
.xr-user { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; text-decoration: none; color: inherit; }
.xr-user > div { min-width: 0; }
.xr-avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--xr-border); object-fit: cover; flex: none; }
.xr-name, .xr-handle { font-size: 15px; line-height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.xr-name { font-weight: 700; }
.xr-user:hover .xr-name { text-decoration: underline; }
.xr-handle { color: var(--xr-sec); }
.xr-hicons { display: flex; color: var(--xr-sec); }
.xr-hicons .xr-act span { display: none; }
.xr-hicons .xr-act .xr-circle { margin: -6px 0; width: 34px; height: 34px; }
.xr-hicons .xr-act svg { width: 19px; height: 19px; }
.xr-text { margin-top: 12px; font-size: 17px; line-height: 24px; white-space: pre-wrap; word-break: break-word; }
.xr-trans { margin-top: 12px; font-size: 13px; line-height: 16px; color: var(--xr-sec); }
.xr-trans button { background: none; border: 0; padding: 0; color: #1d9bf0; font: inherit; cursor: pointer; }
.xr-trans button:hover { text-decoration: underline; }
.xr-meta { margin: 16px 0; font-size: 15px; line-height: 20px; color: var(--xr-sec); }
.xr-meta b { color: var(--xr-text); }
.xr-srow {
  height: 48px; display: flex; justify-content: space-between; align-items: center; padding: 0 4px;
  border-top: 1px solid var(--xr-border); color: var(--xr-sec);
}
.xr-compose {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 12px 16px; box-sizing: border-box;
  background: none; border: 0; border-top: 1px solid var(--xr-border); border-bottom: 1px solid var(--xr-border);
  color: var(--xr-sec); font: 20px/24px var(--xr-font); text-align: left; cursor: pointer;
}
.xr-compose .xr-avatar { width: 40px; height: 40px; }
.xr-compose span { flex: 1; }
.xr-compose b { font: 700 15px/20px var(--xr-font); color: #0f1419; background: var(--xr-text); border-radius: 9999px; padding: 6px 16px; opacity: 0.5; }
.xr-c { display: flex; gap: 8px; padding: 12px 16px; border-bottom: 1px solid var(--xr-border); }
.xr-c-kids .xr-c { padding: 12px 0 0; border-bottom: 0; }
.xr-c-av { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; flex: none; background: var(--xr-border); }
.xr-c-body { flex: 1; min-width: 0; }
.xr-c-head { font-size: 15px; line-height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--xr-sec); }
.xr-c-head b { color: var(--xr-text); margin-right: 4px; }
.xr-c-text { font-size: 15px; line-height: 20px; white-space: pre-wrap; word-break: break-word; }
.xr-c-media { display: block; max-width: 100%; max-height: 260px; border-radius: 16px; border: 1px solid var(--xr-border); margin-top: 12px; }
.xr-c-acts { display: flex; gap: 48px; margin-top: 12px; color: var(--xr-sec); }
.xr-c-acts .xr-circle { width: 32px; height: 32px; }
.xr-c-acts svg { width: 17px; height: 17px; }
.xr-c-more { background: none; border: 0; color: #1d9bf0; font: 15px var(--xr-font); padding: 12px 0 0; cursor: pointer; }
.xr-c-more:hover { text-decoration: underline; }
.xr-c-kids[hidden] { display: none; }
.xr-pstatus { text-align: center; color: var(--xr-sec); font-size: 15px; padding: 16px; }

/* ---- Instagram-style layout (style button / V) ---- */
.xr-stylebtn { position: absolute; top: 12px; left: 56px; z-index: 2; }
.xr-rail, .xr-info, .xr-phead { display: none; }
.xr-ig .xr-col { background: #000; }
.xr-ig .xr-bar, .xr-ig .xr-sidebtn, .xr-ig .xr-post { display: none; }
.xr-ig .xr-vwrap { padding: 12px 76px; }
.xr-ig:not(.xr-noside) .xr-col { padding-right: 424px; }
.xr-ig .xr-media { border: 1px solid var(--xr-border); border-radius: 16px; }
.xr-ig .xr-media video { border-radius: 15px; }
.xr-ig .xr-progress { border-radius: 0 0 15px 15px; overflow: hidden; }
.xr-ig .xr-vmute { bottom: auto; top: 12px; }
.xr-ig .xr-rail {
  display: flex; position: absolute; left: calc(100% + 12px); bottom: 0;
  flex-direction: column; align-items: center; gap: 8px; padding-bottom: 8px;
}
.xr-ig .xr-rail .xr-act { flex-direction: column; gap: 2px; color: var(--xr-sec); }
.xr-ig .xr-rail .xr-act .xr-circle { width: 44px; height: 44px; margin: 0; }
.xr-ig .xr-rail .xr-act svg { width: 22px; height: 22px; }
.xr-ig .xr-rail .xr-act:hover { color: var(--xr-text); }
.xr-ig .xr-rail .xr-act:hover .xr-circle { background: rgba(231, 233, 234, 0.1); }
.xr-ig .xr-rail .xr-act.xr-static:hover { color: var(--xr-sec); }
.xr-ig .xr-rail .xr-act.xr-static:hover .xr-circle { background: none; }
.xr-ig .xr-rail .xr-rate-label { font-size: 14px; color: var(--xr-text); }
.xr-ig .xr-info {
  display: block; position: absolute; left: 0; right: 0; bottom: 0;
  padding: 48px 16px 24px; border-radius: 0 0 15px 15px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.85)); pointer-events: none;
}
.xr-info > * { pointer-events: auto; }
.xr-info .xr-user { flex: none; display: inline-flex; max-width: 100%; }
.xr-urow { display: flex; align-items: center; min-width: 0; }
.xr-info .xr-urow .xr-user { flex: 0 1 auto; min-width: 0; }
/* author Follow: X's white pill in the sidebar, Instagram's "• Follow" text in the caption overlay */
.xr-follow {
  flex: none; align-self: center; height: 32px; padding: 0 16px; border: 0; border-radius: 9999px;
  background: var(--xr-text); color: #0f1419; font: 700 14px/1 var(--xr-font); cursor: pointer; white-space: nowrap;
}
.xr-follow:hover { background: #d7dbdc; }
.xr-follow[hidden] { display: none; }
.xr-follow.xr-followed { background: none; color: var(--xr-text); box-shadow: inset 0 0 0 1px #536471; cursor: default; }
.xr-ig .xr-info .xr-follow { height: auto; padding: 0; background: none; color: #0095f6; font-size: 15px; line-height: 20px; }
.xr-ig .xr-info .xr-follow::before { content: "•"; color: var(--xr-text); margin: 0 6px 0 8px; font-weight: 400; }
.xr-ig .xr-info .xr-follow:hover { color: #e7e9ea; }
.xr-ig .xr-info .xr-follow.xr-followed { box-shadow: none; color: var(--xr-sec); }
.xr-info .xr-trans { margin-top: 8px; }
.xr-info .xr-text {
  margin-top: 10px; font-size: 15px; line-height: 20px; cursor: pointer;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.xr-info .xr-text.xr-expanded { -webkit-line-clamp: unset; max-height: 40vh; overflow-y: auto; display: block; }
.xr-ig .xr-side {
  position: absolute; top: 12px; right: 12px; bottom: 12px; width: min(400px, calc(100vw - 24px)); height: auto;
  background: #16181c; border: 1px solid var(--xr-border); border-radius: 16px; z-index: 3;
}
.xr-ig .xr-phead {
  display: flex; align-items: center; height: 53px; padding: 0 12px; position: sticky; top: 0; z-index: 1;
  background: #16181c; border-bottom: 1px solid var(--xr-border); font-weight: 700; font-size: 17px;
}
.xr-phead button { width: 34px; height: 34px; border-radius: 50%; border: 0; background: none; color: var(--xr-text); cursor: pointer; display: flex; align-items: center; justify-content: center; }
.xr-phead button:hover { background: rgba(231, 233, 234, 0.1); }
.xr-phead svg { width: 20px; height: 20px; fill: currentColor; }
.xr-ptitle { flex: 1; text-align: center; margin-right: 34px; }
.xr-ig .xr-compose { border-top: 0; }
/* toggled states win over hover and rail colors */
.xr-root .xr-act.xr-on[data-kind="liked"] { color: var(--xr-like); }
.xr-root .xr-act.xr-on[data-kind="retweeted"] { color: #00ba7c; }
.xr-root .xr-act.xr-on[data-kind="bookmarked"],
.xr-root .xr-act.xr-on[data-key="loop"] { color: #1d9bf0; }

@media (max-width: 700px) {
  .xr-side { position: absolute; top: 0; right: 0; bottom: 0; width: min(350px, 100%); z-index: 3; }
}
`);

(() => {
  "use strict";

  const tokenFor = (id) =>
    ((Number(id) / 1e15) * Math.PI).toString(6 ** 2).replace(/(0+|\.)/g, "");

  const gmJson = (url) =>
    new Promise((resolve, reject) =>
      GM_xmlhttpRequest({
        method: "GET",
        url,
        responseType: "json",
        onload: (r) => (r.status === 200 ? resolve(r.response) : reject(new Error("syndication " + r.status))),
        onerror: reject,
      })
    );

  // Picks the smallest mp4 variant that still fills the screen (faster first frame, cheaper preloading) and
  // the video's aspect ratio, so the slide has its final size before any byte of video arrives.
  // Variant URLs carry their size (".../vid/avc1/720x1280/..."); GIF variants do not, so they take the best one.
  function pickVideo(media) {
    const mp4s = (media?.video_info?.variants || [])
      .filter((v) => v.content_type === "video/mp4")
      .map((v) => {
        const [, w, h] = v.url.match(/\/(\d+)x(\d+)\//) || [];
        return { url: v.url, bitrate: v.bitrate || 0, w: Number(w) || 0, h: Number(h) || 0 };
      })
      .sort((a, b) => a.bitrate - b.bitrate);
    if (!mp4s.length) return null;
    const ar = media.video_info.aspect_ratio;
    const size = media.original_info;
    const sized = mp4s.find((v) => v.w && v.h);
    const aspect = ar ? ar[0] / ar[1] : size?.width && size?.height ? size.width / size.height : sized ? sized.w / sized.h : 0;
    const dpr = window.devicePixelRatio || 1;
    // Displayed width when the video is fitted into the viewport, in device pixels.
    const need = aspect ? Math.min(innerWidth, innerHeight * aspect) * dpr : Infinity;
    const best = mp4s.find((v) => v.w >= need) || mp4s[mp4s.length - 1];
    return { url: best.url, aspect };
  }

  async function fetchTweetData(id) {
    const t = await gmJson(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${tokenFor(id)}`);
    const media = (t.mediaDetails || []).find((m) => m.type === "video" || m.type === "animated_gif");
    const mp4 = pickVideo(media);
    if (!mp4) throw new Error("no mp4 variant");
    return {
      id,
      text: (t.text || "").replace(/\s*https:\/\/t\.co\/\w+\s*$/, ""),
      name: t.user?.name || "",
      handle: t.user?.screen_name || "",
      avatar: (t.user?.profile_image_url_https || "").replace("_normal", "_bigger"),
      verified: !!(t.user?.is_blue_verified || t.user?.verified),
      likes: t.favorite_count || 0,
      replies: t.conversation_count || 0,
      video: mp4.url,
      poster: media.media_url_https || "",
      gif: media.type === "animated_gif",
      aspect: mp4.aspect,
    };
  }

  // Catalog of video tweets, filled by intercepting X's own GraphQL responses.
  // (Timeline <video> tags are lazy and syndication returns tombstones for many posts.)
  const catalog = new Map();
  const MAX_ENTRIES = 3000; // keep long scrolling sessions bounded
  const remember = (map, key, value) => {
    map.delete(key); // re-insert so the newest entries survive the trim
    map.set(key, value);
    if (map.size > MAX_ENTRIES) map.delete(map.keys().next().value);
  };
  const quotes = new Map(); // quote post id -> quoted post id
  const W = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;

  // Two post schemas: the classic one (everything under `legacy`) and the 2026-11 redesign's
  // (`details`, `counts`, `perspective`, `media_entities2`; `legacy` keeps only a few fields).
  const postMedia = (o) => o.legacy?.extended_entities?.media || o.media_entities2 || [];
  function toItem(o) {
    const media = postMedia(o).find((m) => m.video_info);
    const mp4 = pickVideo(media);
    const u = o.core?.user_results?.result;
    if (!mp4 || !u) return null;
    const lg = o.legacy || {};
    const n = { ...o.counts, ...o.perspective, ...lg }; // counts and viewer state, wherever this schema keeps them
    const created = lg.created_at || (o.details?.created_at_ms ? new Date(o.details.created_at_ms).toISOString() : "");
    return {
      id: o.rest_id,
      text: (lg.full_text ?? o.details?.full_text ?? "").replace(/\s*https:\/\/t\.co\/\w+\s*$/, ""),
      name: u.core?.name ?? u.legacy?.name ?? "",
      handle: u.core?.screen_name ?? u.legacy?.screen_name ?? "",
      avatar: (u.avatar?.image_url ?? u.legacy?.profile_image_url_https ?? "").replace("_normal", "_bigger"),
      verified: !!(u.is_blue_verified || u.verification?.is_blue_verified),
      uid: u.rest_id || "",
      following: u.relationship_perspectives?.following ?? u.legacy?.following, // undefined = unknown
      likes: n.favorite_count || 0,
      replies: n.reply_count || 0,
      liked: !!n.favorited,
      retweets: n.retweet_count || 0,
      retweeted: !!n.retweeted,
      bookmarked: !!n.bookmarked, // the redesign omits it; addSlide reads it from the timeline button
      views: Number(o.views?.count) || 0,
      created,
      video: mp4.url,
      poster: media.media_url_https || "",
      gif: media.type === "animated_gif",
      translation: o.grok_translated_post_with_availability?.data?.translation || "",
      srcLang: o.grok_translated_post_with_availability?.data?.source_language || "",
      aspect: mp4.aspect,
    };
  }

  function ingest(text) {
    if (!text.includes('"video_info"')) return; // no video anywhere in this response
    let json;
    try { json = JSON.parse(text); } catch (_) { return; }
    const stack = [json];
    let parsed = 0;
    while (stack.length) {
      const o = stack.pop();
      if (!o || typeof o !== "object") continue;
      if (o.rest_id && (o.legacy?.extended_entities?.media || o.media_entities2)) {
        const item = toItem(o);
        if (item) { remember(catalog, item.id, item); parsed++; }
      }
      const quoted = o.rest_id && (o.quoted_status_result || o.quoted_tweet_results)?.result;
      if (quoted) {
        const qid = (quoted.tweet || quoted).rest_id;
        if (qid) remember(quotes, o.rest_id, qid);
      }
      for (const k in o) stack.push(o[k]);
    }
    if (!parsed) warnOnce("schema", "a GraphQL response has video_info but no post could be parsed; X may have changed its post schema");
  }

  // Early, one-time console signal that X changed something this script depends on.
  const warned = new Set();
  const warnOnce = (key, msg) => {
    if (warned.has(key)) return;
    warned.add(key);
    console.warn("[X Reels] " + msg);
  };

  const nativeFetch = W.fetch;
  W.fetch = function (...args) {
    const p = nativeFetch.apply(this, args);
    try {
      const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
      if (url.includes("/graphql/")) p.then((r) => r.clone().text()).then(ingest).catch(() => {});
    } catch (_) { /* ignore */ }
    return p;
  };
  const nativeOpen = W.XMLHttpRequest.prototype.open;
  W.XMLHttpRequest.prototype.open = function (method, url) {
    if (String(url).includes("/graphql/")) {
      this.addEventListener("load", () => { try { ingest(this.responseText); } catch (_) { /* ignore */ } });
    }
    return nativeOpen.apply(this, arguments);
  };

  const BTN_ID = "xr-nav-btn";
  const LINK_ID = "xr-nav-link";
  const BOOT_AT = Date.now();
  const FALLBACK_DELAY_MS = 6000;
  const ICON_PLAY_CIRCLE = "M10 16.5l6-4.5-6-4.5v9zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z";
  // Public web-client bearer token + GraphQL ids, used only as a fallback when the
  // original timeline article was virtualized away and cannot be clicked.
  const BEARER =
    "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";
  // queryIds are only a fallback for when the original article is gone (unverified, may go stale).
  const KINDS = {
    liked: { off: "like", on: "unlike", sel: '[data-engagement-action="like"] button', count: "likes", api: { on: ["lI07N61twFgted2EgXILM7A", "FavoriteTweet", "tweet_id"], off: ["ZYKSe-w7KEslx3JhSIk5LA", "UnfavoriteTweet", "tweet_id"] } },
    retweeted: { off: "retweet", on: "unretweet", sel: '[data-engagement-action="retweet"] button', count: "retweets", confirm: '[data-testid="retweetConfirm"],[data-testid="unretweetConfirm"]', api: { on: ["ojPdsZsimiJrUGLR1sjUtA", "CreateRetweet", "tweet_id"], off: ["iQtK4dl5hBmXewYZuEOKVw", "DeleteRetweet", "source_tweet_id"] } },
    bookmarked: { off: "bookmark", on: "removeBookmark", sel: "", api: { on: ["aoDbu3RHznuiSkQ9aNM67Q", "CreateBookmark", "tweet_id"], off: ["Wlmlj2-xzyS1GN3a6cj-mQ", "DeleteBookmark", "tweet_id"] } },
  };

  // A post's like/repost/bookmark button: old testids, or the redesign's button whose state is aria-pressed.
  const kindBtn = (art, kind) => {
    if (!art) return null;
    const cfg = KINDS[kind];
    const direct = art.querySelector(`[data-testid="${cfg.on}"],[data-testid="${cfg.off}"],${cfg.sel || "button[data-engagement-action]"}`);
    if (direct || kind !== "bookmarked") return direct;
    // Older Safari lacks :has(), so locate the redesign's bookmark button in two steps.
    return [...art.querySelectorAll("button")].find((button) => button.querySelector('use[href^="#icon-bookmark"]')) || null;
  };
  const kindOn = (btn, kind) => btn.dataset.testid === KINDS[kind].on || btn.getAttribute("aria-pressed") === "true";

  const ICON = {
    reels: '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2zm6 4v8l6-4-6-4z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
    heart: '<svg class="xr-heart" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
    comment: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></svg>',
    repost: '<svg viewBox="0 0 24 24"><path d="M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3"/></svg>',
    views: '<svg viewBox="0 0 24 24"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>',
    bookmark: '<svg class="xr-bm" viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8M16 6l-4-4-4 4M12 2v13"/></svg>',
    volOn: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>',
    volOff: '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    more: '<svg class="xr-native" viewBox="0 0 24 24"><path d="M3 12c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2-2-.9-2-2zm9 2c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm7 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z"/></svg>',
    grok: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M7.5 16.5l9-9"/></svg>',
    style: '<svg viewBox="0 0 24 24"><path d="M3 3h8v18H3V3zm2 2v14h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zm-2 8h8v8h-8v-8zm2 2v4h4v-4h-4z"/></svg>',
    loop: '<svg viewBox="0 0 24 24"><path d="M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3M11 10l1.5-1v6"/></svg>',
    side: '<svg viewBox="0 0 24 24"><path d="M13.59 4.59L21 12l-7.41 7.41L12.17 18l6-6-6-6 1.42-1.41zM5.59 4.59L13 12l-7.41 7.41L4.17 18l6-6-6-6 1.42-1.41z"/></svg>',
  };

  const state = { open: false, items: [], seen: new Set(), queue: [], draining: false, muted: false, active: -1, root: null, scroller: null, side: null, sideBtn: null, io: null, timer: null, rate: 1, statusEl: null, panel: null, startId: null,
    sideOpen: typeof GM_getValue === "function" ? GM_getValue("sideOpen", true) : true,
    style: typeof GM_getValue === "function" ? GM_getValue("style", "x") : "x",
    loop: typeof GM_getValue === "function" ? GM_getValue("loop", false) : false, igSide: false, styleBtn: null, armed: null };

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  // UI language follows X's own setting (lang cookie, readable at document-start; then <html lang>), else the browser's.
  // Only a valid BCP 47 tag is taken, so a junk cookie cannot make the Intl constructors below throw.
  const uiLang = [document.cookie.match(/(?:^|; )lang=([^;]+)/)?.[1], document.documentElement?.lang, navigator.language]
    .find((tag) => { try { return !!tag && Intl.getCanonicalLocales(tag).length > 0; } catch (_) { return false; } }) || "en";
  const compact = new Intl.NumberFormat(uiLang, { notation: "compact", maximumFractionDigits: 1 });
  const fmt = (n) => (n ? compact.format(n) : "");

  // ---------- nav button ----------
  // Old layout: <header><nav role="navigation">. Redesigned layout (2026-11): a plain <nav> holding the same links.
  // Avoid :has() here: Safari versions before 15.4 throw a SyntaxError while parsing
  // the selector, which prevents the navigation button from being added at all.
  const xNav = () => document.querySelector('header nav[role="navigation"]') ||
    [...document.querySelectorAll("nav")].find((nav) => nav.querySelector('a[href="/explore"]')) || null;
  // The account menu button in the sidebar (old testid, or the redesign's menu trigger holding your avatar).
  const accountBtn = () =>
    document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]') ||
    [...document.querySelectorAll('button[data-slot="xds-menu-trigger"]')].find((b) => !b.closest("article") && b.querySelector('img[src*="profile_images"]'));

  // Clone a native nav link so the entry inherits X's exact styling (icon size, label, hover, collapse).
  function nativeNavLink() {
    const nav = xNav();
    if (!nav) return null;
    const anchor = nav.querySelector('a[href="/i/grok"]') || nav.querySelector('a[href="/explore"]');
    if (!anchor) return null;
    const link = anchor.cloneNode(true);
    link.id = LINK_ID;
    link.href = "#";
    link.removeAttribute("aria-current");
    link.removeAttribute("data-testid");
    link.setAttribute("aria-label", "Reel");
    const svgs = link.querySelectorAll("svg"); // the redesign has an outline and a filled (active) icon
    if (!svgs.length) return null;
    svgs.forEach((svg) => {
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.innerHTML = `<g><path d="${ICON_PLAY_CIRCLE}"/></g>`;
    });
    const label = [...link.querySelectorAll("span")].find((n) => !n.children.length && n.textContent.trim());
    if (label) label.textContent = "Reel";
    link.querySelectorAll('[aria-live], [data-testid="badge"]').forEach((n) => n.remove());
    link.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openReels(); });
    anchor.after(link);
    return link;
  }

  function ensureButton() {
    if (document.getElementById(LINK_ID)?.isConnected) return;
    if (nativeNavLink()) {
      document.getElementById(BTN_ID)?.remove(); // drop the floating fallback once the nav exists
      return;
    }
    if (document.getElementById(BTN_ID)?.isConnected) return;
    if (Date.now() - BOOT_AT < FALLBACK_DELAY_MS) return; // give X time to render its nav before using the fallback
    const btn = el("button");
    btn.id = BTN_ID;
    btn.setAttribute("aria-label", "Reel");
    btn.innerHTML = `<div class="xr-nav-inner">${ICON.reels}<span class="xr-nav-label">Reel</span></div>`;
    btn.addEventListener("click", openReels);
    const nav = xNav();
    if (nav) nav.appendChild(btn);
    else {
      btn.classList.add("xr-floating");
      document.body.appendChild(btn);
    }
  }

  // ---------- collecting video tweets ----------
  const tweetId = (art) => {
    const link = [...art.querySelectorAll('a[href*="/status/"]')].find((l) =>
      l.querySelector("time") || (l.hasAttribute("data-base-ui-tooltip-trigger") && /^\/\w+\/status\/\d+$/.test(l.getAttribute("href"))));
    return link?.getAttribute("href").match(/\/status\/(\d+)/)?.[1];
  };
  // A quote post without its own video plays the quoted post's video, so the reel shows that post.
  const videoId = (art) => {
    const id = tweetId(art);
    return id && !catalog.has(id) && catalog.has(quotes.get(id)) ? quotes.get(id) : id;
  };
  // The post's own article only: a quote post's card can also link to /status/<id>.
  const findArticle = (id) =>
    [...document.querySelectorAll(`article a[href$="/status/${id}"]`)].map((a) => a.closest("article")).find((art) => art && tweetId(art) === id);

  const isVideoArticle = (art) =>
    !!art.querySelector('video,[data-testid="videoPlayer"],[data-testid="playButton"],img[src*="amplify_video_thumb"],img[src*="ext_tw_video_thumb"],img[src*="tweet_video_thumb"]');

  function scan(first) {
    document.querySelectorAll("video:not(.xr-video)").forEach((v) => { v.muted = true; v.pause(); });
    let started = false;
    let recognized = 0;
    for (const art of document.querySelectorAll('article[data-testid="tweet"], article:not([data-testid])')) {
      if (!isVideoArticle(art)) continue;
      const id = videoId(art);
      if (id) recognized++;
      if (state.startId && !started) {
        if (id !== state.startId) {
          if (id) state.seen.add(id); // videos above the clicked one are not part of this reel
          continue;
        }
        started = true;
      } else if (first && !state.startId && art.getBoundingClientRect().bottom <= 0) continue;
      if (!id || state.seen.has(id)) continue;
      state.seen.add(id);
      state.queue.push(id);
    }
    if (state.statusEl && !state.queue.length && !state.items.length) {
      const drift = !recognized && !!document.querySelector('main video, main img[src*="video_thumb"]');
      if (drift) warnOnce("dom", "videos are on the page but no post was recognized; X may have changed its layout");
      state.statusEl.textContent = drift ? L.layoutChanged : L.noVideos;
    }
    if (started) state.startId = null; // later scans append everything new below the start point
    drain();
  }

  async function drain() {
    if (state.draining) return;
    state.draining = true;
    const queue = state.queue; // a reopened reel gets a new queue; stop feeding this one into it
    while (queue === state.queue && queue.length && state.open) {
      const id = queue.shift();
      try {
        const data = catalog.get(id) || (await fetchDetail(id)) || (await fetchTweetData(id));
        if (data && state.open && queue === state.queue) addSlide(data);
      } catch (e) {
        console.warn("[X Reels] tweet", id, "failed:", e);
        if (state.statusEl) state.statusEl.textContent = L.loadFail(id, e?.message || e);
      }
    }
    state.draining = false;
    if (state.open && state.queue.length) drain();
  }

  // ---------- slides ----------
  function addSlide(item) {
    const art = findArticle(item.id);
    if (art) {
      for (const kind of Object.keys(KINDS)) {
        const btn = kindBtn(art, kind);
        if (btn) item[kind] = kindOn(btn, kind);
      }
    }
    item.showTranslated = !!item.translation; // like X: auto-translated text first, original on demand
    state.items.push(item);
    if (state.statusEl) { state.statusEl.remove(); state.statusEl = null; }

    const slide = el("section", "xr-slide");
    slide.dataset.index = state.items.length - 1;

    const media = el("div", "xr-media");
    if (item.aspect) media.style.setProperty("--ar", item.aspect);
    const video = el("video", "xr-video");
    video.addEventListener("loadedmetadata", () => {
      if (video.videoWidth && video.videoHeight) media.style.setProperty("--ar", video.videoWidth / video.videoHeight);
    });
    if (item.gif) video.dataset.gif = "";
    video.loop = state.loop || !!item.gif; // GIFs (and every video in loop mode) repeat; otherwise advance when one ends
    video.addEventListener("ended", () => {
      const i = Number(slide.dataset.index);
      if (i !== state.active || progress.classList.contains("xr-seeking")) return; // dragging to the end is not "finished"
      if (i < state.items.length - 1) return step(1);
      loadMore(); // last one: fetch more and replay meanwhile
      video.play().catch(() => {});
    });
    video.playsInline = true;
    video.preload = "none";
    video.poster = item.poster;
    video.dataset.src = item.video;
    video.addEventListener("click", () => (video.paused ? video.play() : video.pause()));
    video.addEventListener("play", () => media.classList.remove("xr-paused"));
    video.addEventListener("pause", () => { if (!video.ended) media.classList.add("xr-paused"); }); // no play-icon flash on auto-advance
    const progress = el("div", "xr-progress");
    const track = el("div", "xr-track");
    const fill = el("i");
    track.appendChild(fill);
    progress.appendChild(track);
    const seek = (e) => {
      const r = progress.getBoundingClientRect();
      if (video.duration) video.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * video.duration;
    };
    progress.addEventListener("pointerdown", (e) => { progress.setPointerCapture(e.pointerId); progress.classList.add("xr-seeking"); seek(e); });
    progress.addEventListener("pointermove", (e) => { if (progress.hasPointerCapture(e.pointerId)) seek(e); });
    const endSeek = () => { // capture is released implicitly on up/cancel
      progress.classList.remove("xr-seeking");
      if (video.paused) media.classList.add("xr-paused"); // scrubbed to the end: show the play icon instead of a frozen frame
    };
    progress.addEventListener("pointerup", endSeek);
    progress.addEventListener("pointercancel", endSeek);
    video.addEventListener("timeupdate", () => { fill.style.width = (video.currentTime / (video.duration || 1)) * 100 + "%"; });
    const playIcon = el("div", "xr-playicon");
    playIcon.innerHTML = ICON.play;
    const mute = el("button", "xr-btn36 xr-vmute");
    mute.title = L.mute;
    mute.setAttribute("aria-label", L.mute);
    mute.innerHTML = state.muted ? ICON.volOff : ICON.volOn;
    mute.addEventListener("click", () => { state.muted = !state.muted; syncMute(); });
    // Instagram-style extras (hidden in X style): caption overlay and the action rail beside the video.
    const info = el("div", "xr-info");
    const urow = el("div", "xr-urow");
    urow.append(userLink(item), followBtn(item));
    info.append(urow, ...transView(item));
    const rail = el("div", "xr-rail");
    const [repost, like, views, bookmark, share] = postActions(item);
    const igComment = action(ICON.comment, fmt(item.replies), L.repliesKey, null, "blue");
    igComment.addEventListener("click", toggleSide);
    rail.append(
      rateBtn(), loopBtn(), like, igComment, repost, views, bookmark, share,
      proxyBtn(item, ICON.grok, "Grok", SEL_GROK),
      proxyBtn(item, ICON.more, L.more, SEL_CARET),
    );
    media.append(video, playIcon, info, rail, mute, progress);
    const vwrap = el("div", "xr-vwrap");
    vwrap.append(media);

    // Bottom bar, like X's viewer: reply, repost, like, views, share (+ bookmark and speed).
    const bar = el("div", "xr-bar");
    const row = el("div", "xr-bar-in");
    const comment = action(ICON.comment, fmt(item.replies), L.repliesKey, null, "blue");
    comment.dataset.key = "comments";
    comment.addEventListener("click", toggleSide);
    row.append(comment, ...postActions(item), rateBtn(), loopBtn());
    bar.append(row);

    slide.append(vwrap, bar);
    state.scroller.appendChild(slide);
    state.io.observe(slide);
    if (state.items.length === 1) setActive(0);
    else if (state.items.length - 1 === state.active + 1) { // arrived after setActive ran: preload it as the next one
      video.preload = "auto";
      video.src = video.dataset.src;
    }
  }

  // Repost, like, views, bookmark, share: shared by the bottom bar and the sidebar row.
  function postActions(item) {
    const toggleBtn = (kind, icon, countKey, title, hue) => {
      const b = action(icon, fmt(countKey ? item[countKey] : 0), title, kind, hue);
      b.dataset.id = item.id;
      b.classList.toggle("xr-on", !!item[kind]);
      b.addEventListener("click", () => toggle(item, kind));
      return b;
    };
    const views = action(ICON.views, fmt(item.views), L.viewsTitle, null, "blue");
    views.classList.add("xr-static");
    const share = action(ICON.link, "", L.copyLink, null, "blue");
    share.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(`https://x.com/${item.handle}/status/${item.id}`); toast(L.copied); }
      catch (_) { toast(L.copyFail); }
    });
    return [
      toggleBtn("retweeted", ICON.repost, "retweets", L.repost, "green"),
      toggleBtn("liked", ICON.heart, "likes", L.likeKey, "pink"),
      views,
      toggleBtn("bookmarked", ICON.bookmark, null, L.bookmark, "blue"),
      share,
    ];
  }

  function rateBtn() {
    const rate = action("", "", L.speed, null, "blue");
    rate.dataset.key = "rate";
    const label = rate.querySelector(".xr-circle");
    label.classList.add("xr-rate-label");
    label.textContent = state.rate + "×";
    rate.addEventListener("click", () => {
      state.rate = RATES[(RATES.indexOf(state.rate) + 1) % RATES.length];
      syncRate();
    });
    return rate;
  }

  function loopBtn() {
    const b = action(ICON.loop, "", L.loop, null, "blue");
    b.dataset.key = "loop";
    b.classList.toggle("xr-on", state.loop);
    b.addEventListener("click", () => {
      state.loop = !state.loop;
      if (typeof GM_setValue === "function") GM_setValue("loop", state.loop);
      syncLoop();
      toast(L.loopToast(state.loop));
    });
    return b;
  }

  // Instagram-style Follow next to the author; hidden for your own posts and when already following (or unknown).
  // Follows made here are remembered, since later (or cached) GraphQL data can still say following:false.
  const followedUids = new Set();
  function isMe(item) {
    const id = decodeURIComponent(document.cookie.match(/(?:^|; )twid=([^;]+)/)?.[1] || "").replace(/^u=/, "");
    if (id) return item.uid === id;
    const handle = accountBtn()?.textContent.match(/@(\w+)/)?.[1];
    return !!handle && handle.toLowerCase() === item.handle.toLowerCase();
  }
  function followBtn(item) {
    const b = el("button", "xr-follow", L.follow);
    b.dataset.uid = item.uid;
    b.hidden = !item.uid || item.following !== false || followedUids.has(item.uid) || isMe(item);
    b.addEventListener("click", async () => {
      b.disabled = true;
      const result = await followUser(item.uid);
      if (!result) { b.disabled = false; return toast(L.failLike); }
      followedUids.add(item.uid);
      state.root?.querySelectorAll(`.xr-follow[data-uid="${item.uid}"]`).forEach((x) => {
        x.textContent = result === "pending" ? L.pending : L.followed;
        x.classList.add("xr-followed");
        x.disabled = true;
      });
    });
    return b;
  }

  function userLink(item) {
    const user = el("a", "xr-user");
    user.href = `/${item.handle}`;
    user.addEventListener("click", (e) => { e.preventDefault(); goTo(`/${item.handle}`, null); });
    const avatar = el("img", "xr-avatar");
    avatar.src = item.avatar;
    const names = el("div");
    names.append(el("div", "xr-name", item.name), el("div", "xr-handle", "@" + item.handle));
    user.append(avatar, names);
    return user;
  }

  // Post text with X's translation bar; every copy of the same post (overlay, sidebar) stays in sync.
  function transView(item) {
    const text = el("div", "xr-text");
    text.addEventListener("click", () => text.classList.toggle("xr-expanded"));
    const tbar = el("div", "xr-trans");
    const tlabel = el("span");
    const tbtn = el("button");
    tbar.append(tlabel, tbtn);
    const render = () => {
      if (item.translation) {
        tlabel.textContent = L.translatedFrom(langName(item.srcLang)) + " · ";
        tbtn.textContent = item.showTranslated ? L.showOriginal : L.showTranslation;
      } else {
        tlabel.textContent = "";
        tbtn.textContent = L.translate;
      }
      text.textContent = item.translation && item.showTranslated ? item.translation : item.text;
    };
    item.renders = (item.renders || []).filter((r) => r.node.isConnected);
    item.renders.push({ node: text, render });
    const renderAll = () => item.renders.forEach((r) => r.render());
    tbtn.addEventListener("click", async () => {
      if (item.translation) { item.showTranslated = !item.showTranslated; return renderAll(); }
      tbtn.textContent = L.loading;
      const tr = await fetchTranslation(item.id).catch(() => null);
      if (!tr?.translation) { toast(L.noTranslation); return render(); }
      Object.assign(item, tr);
      item.showTranslated = true;
      renderAll();
    });
    render();
    return [tbar, text];
  }

  function action(icon, label, title, kind, hue) {
    const b = el("button", "xr-act");
    if (kind) b.dataset.kind = kind;
    if (hue) b.dataset.hue = hue;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = `<div class="xr-circle">${icon}</div><span>${label}</span>`;
    return b;
  }

  function setActive(i) {
    if (i === state.active || i < 0 || i >= state.items.length) return;
    state.active = i;
    const slides = state.scroller.children;
    [...slides].forEach((s, idx) => {
      const v = s.querySelector("video");
      if (!v) return;
      v.preload = idx === i || idx === i + 1 ? "auto" : idx === i - 1 ? "metadata" : "none";
      if (Math.abs(idx - i) <= 1 && !v.src) v.src = v.dataset.src;
      if (idx !== i) { v.pause(); if (Math.abs(idx - i) > 1) { v.removeAttribute("src"); v.load(); } }
    });
    const v = slides[i].querySelector("video");
    v.currentTime = 0;
    v.muted = state.muted;
    v.defaultPlaybackRate = v.playbackRate = state.rate;
    v.play().catch((err) => {
      if (err?.name !== "NotAllowedError") return; // AbortError = interrupted by a fast scroll, not an autoplay block
      v.muted = true; state.muted = true; syncMute(); v.play().catch(() => {});
    });
    if (sideIsOpen()) renderSide(state.items[i]);
    if (i >= state.items.length - 2) loadMore();
  }

  const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
  function syncRate() {
    state.scroller?.querySelectorAll(".xr-rate-label").forEach((l) => { l.textContent = state.rate + "×"; });
    state.scroller?.querySelectorAll("video").forEach((v) => { v.defaultPlaybackRate = v.playbackRate = state.rate; });
  }

  function syncLoop() {
    state.scroller?.querySelectorAll('[data-key="loop"]').forEach((b) => b.classList.toggle("xr-on", state.loop));
    state.scroller?.querySelectorAll("video").forEach((v) => { v.loop = state.loop || "gif" in v.dataset; });
  }

  function syncMute() {
    state.root?.querySelectorAll(".xr-vmute").forEach((b) => { b.innerHTML = state.muted ? ICON.volOff : ICON.volOn; });
    state.scroller?.querySelectorAll("video").forEach((v) => { v.muted = state.muted; });
  }

  function loadMore() {
    window.scrollBy(0, window.innerHeight * 2); // nudge the hidden timeline so X loads more tweets
    setTimeout(() => state.open && scan(false), 800);
  }

  const step = (d) => {
    const i = Math.max(0, Math.min(state.items.length - 1, state.active + d));
    state.scroller.scrollTo({ top: i * state.scroller.clientHeight, behavior: "smooth" });
  };

  // ---------- comments panel ----------
  // UI strings: Traditional Chinese (TW/HK/MO, Hant), Simplified Chinese (other zh), else English.
  // Each locale falls back to English for any key it lacks.
  const L_EN = { translatedFrom: (l) => `Translated from ${l}`, showOriginal: "Show original", showTranslation: "Show translation", translate: "Translate post", noTranslation: "No translation available", empty: "No replies yet", loading: "Loading…", showReplies: (n) => `Show ${n} replies`, hideReplies: "Hide replies", postReply: "Post your reply", reply: "Reply", views: "Views", fail: "Could not load replies", failLike: "Could not update", copied: "Link copied", copyFail: "Could not copy link", hideSide: "Hide post (C)", showSide: "Show post (C)", title: "Comments", toIG: "Switch to Instagram style (V)", toX: "Switch to X style (V)", follow: "Follow", followed: "Following", pending: "Pending", loop: "Loop video", loopToast: (on) => `Loop: ${on ? "on" : "off"}`,
        searching: "Looking for videos in your timeline…", noVideos: "No video posts found yet. Scroll the timeline a bit, or open the For you tab.", layoutChanged: "Videos are on the page, but X Reels cannot recognize the posts. X may have changed its layout; please report it in Feedback.", loadFail: (id, msg) => `Failed to load video ${id}: ${msg}`, close: "Close (Esc)", mute: "Mute (M)", replies: "Replies", repliesKey: "Replies (C)", repost: "Repost (R)", like: "Like", likeKey: "Like (L)", bookmark: "Bookmark (B)", copyLink: "Copy link", viewsTitle: "Views", speed: "Playback speed (S)", more: "More", repostAgain: "Press R again to repost", unrepostAgain: "Press R again to undo the repost", autoOpenMenu: "Toggle: open Reels when clicking a video", autoOpenToast: (on) => `Open Reels on video click: ${on ? "ON" : "OFF"}` };
  const L_TW = { translatedFrom: (l) => `翻譯自${l}`, showOriginal: "顯示原文", showTranslation: "顯示翻譯", translate: "翻譯貼文", noTranslation: "沒有可用的翻譯", empty: "還沒有回覆", loading: "載入中…", showReplies: (n) => `顯示 ${n} 則回覆`, hideReplies: "隱藏回覆", postReply: "發佈你的回覆", reply: "回覆", views: "次查看", fail: "無法載入回覆", failLike: "無法更新", copied: "已複製連結", copyFail: "無法複製連結", hideSide: "隱藏貼文 (C)", showSide: "顯示貼文 (C)", title: "留言", toIG: "切換成 Instagram 樣式 (V)", toX: "切換成 X 樣式 (V)", follow: "追蹤", followed: "已追蹤", pending: "已送出請求", loop: "循環播放", loopToast: (on) => `循環播放：${on ? "開" : "關"}`,
        searching: "正在時間軸中尋找影片…", noVideos: "還沒找到影片貼文。請先捲動一下時間軸，或切到「為你推薦」。", layoutChanged: "頁面上有影片，但 X Reels 認不出貼文。X 可能改版了，請在 Feedback 回報。", loadFail: (id, msg) => `無法載入影片 ${id}：${msg}`, close: "關閉 (Esc)", mute: "靜音 (M)", replies: "回覆", repliesKey: "回覆 (C)", repost: "轉發 (R)", like: "喜歡", likeKey: "喜歡 (L)", bookmark: "書籤 (B)", copyLink: "複製連結", viewsTitle: "查看次數", speed: "播放速度 (S)", more: "更多", repostAgain: "再按一次 R 轉發", unrepostAgain: "再按一次 R 取消轉發", autoOpenMenu: "切換：點擊影片時開啟 Reels", autoOpenToast: (on) => `點擊影片開啟 Reels：${on ? "開" : "關"}` };
  const L_CN = { translatedFrom: (l) => `翻译自${l}`, showOriginal: "显示原文", showTranslation: "显示翻译", translate: "翻译帖子", noTranslation: "没有可用的翻译", empty: "还没有回复", loading: "加载中…", showReplies: (n) => `显示 ${n} 条回复`, hideReplies: "隐藏回复", postReply: "发布你的回复", reply: "回复", views: "次查看", fail: "无法加载回复", failLike: "无法更新", copied: "已复制链接", copyFail: "无法复制链接", hideSide: "隐藏帖子 (C)", showSide: "显示帖子 (C)", title: "评论", toIG: "切换为 Instagram 样式 (V)", toX: "切换为 X 样式 (V)", follow: "关注", followed: "已关注", pending: "已发送请求", loop: "循环播放", loopToast: (on) => `循环播放：${on ? "开" : "关"}`,
        searching: "正在时间线中查找视频…", noVideos: "还没找到视频帖子。请先滚动一下时间线，或切换到「为你推荐」。", layoutChanged: "页面上有视频，但 X Reels 认不出帖子。X 可能改版了，请在 Feedback 反馈。", loadFail: (id, msg) => `无法加载视频 ${id}：${msg}`, close: "关闭 (Esc)", mute: "静音 (M)", replies: "回复", repliesKey: "回复 (C)", repost: "转帖 (R)", like: "喜欢", likeKey: "喜欢 (L)", bookmark: "书签 (B)", copyLink: "复制链接", viewsTitle: "查看次数", speed: "播放速度 (S)", more: "更多", repostAgain: "再按一次 R 转帖", unrepostAgain: "再按一次 R 取消转帖", autoOpenMenu: "切换：点击视频时打开 Reels", autoOpenToast: (on) => `点击视频打开 Reels：${on ? "开" : "关"}` };
  const isZh = /^zh/i.test(uiLang);
  const L = { ...L_EN, ...(/Hans/i.test(uiLang) || (isZh && !/^zh-(TW|HK|MO)|Hant/i.test(uiLang)) ? L_CN : isZh ? L_TW : {}) };

  const rtf = new Intl.RelativeTimeFormat(uiLang, { numeric: "auto", style: "narrow" });
  function ago(date) {
    const sec = (Date.now() - new Date(date)) / 1000;
    for (const [unit, size] of [["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]]) {
      if (sec >= size) return rtf.format(-Math.floor(sec / size), unit);
    }
    return rtf.format(0, "second");
  }

  // GraphQL queryIds rotate; read the current ones from X's own web bundles once.
  const FALLBACK_QID = { TweetDetail: "3BlMtudy4N-d78ch7zTLZQ" };
  // Cached as a promise so concurrent callers wait for the same scan instead of seeing a half-filled map.
  let qidMap = null;
  async function loadQueryIds() {
    const map = {};
    const srcs = [...document.scripts].map((s) => s.src).filter((u) => /abs\.twimg\.com\/.*\.js/.test(u));
    await Promise.all(srcs.map(async (u) => {
      try {
        const t = await (await fetch(u)).text();
        for (const m of t.matchAll(/queryId:"([\w-]+)",operationName:"(\w+)"/g)) map[m[2]] = m[1];
      } catch (_) { /* ignore */ }
    }));
    return map;
  }
  async function queryId(op) {
    if (!qidMap) qidMap = loadQueryIds();
    return (await qidMap)[op] || FALLBACK_QID[op];
  }

  const xHeaders = () => ({
    authorization: "Bearer " + BEARER,
    "x-csrf-token": document.cookie.match(/(?:^|; )ct0=([^;]+)/)?.[1] || "",
    "x-twitter-auth-type": "OAuth2Session",
    "x-twitter-active-user": "yes",
  });

  function toComment(t) {
    const o = t?.tweet || t;
    const u = o?.core?.user_results?.result;
    if (!o?.legacy || !u) return null;
    const long = o.note_tweet?.note_tweet_results?.result?.text;
    const [from = 0] = o.legacy.display_text_range || [];
    const text = (long ?? [...o.legacy.full_text].slice(from).join("")).replace(/\s*https:\/\/t\.co\/\w+\s*$/, "").trim();
    return {
      id: o.rest_id,
      handle: u.core?.screen_name ?? u.legacy?.screen_name ?? "",
      name: u.core?.name ?? u.legacy?.name ?? "",
      avatar: (u.avatar?.image_url ?? u.legacy?.profile_image_url_https ?? "").replace("_normal", "_bigger"),
      text,
      likes: o.legacy.favorite_count || 0,
      replies: o.legacy.reply_count || 0,
      liked: !!o.legacy.favorited,
      created: o.legacy.created_at,
      media: (o.legacy.extended_entities?.media || o.legacy.entities?.media || []).map((m) => m.media_url_https),
    };
  }

  // A post's own data via TweetDetail, for posts X never sent through a GraphQL call we saw
  // (the redesign server-renders the first page, e.g. a status page opened directly).
  async function fetchDetail(id) {
    try {
      const qid = await queryId("TweetDetail");
      const vars = { focalTweetId: id, with_rux_injections: false, rankingMode: "Relevance", includePromotedContent: false, withCommunity: true, withQuickPromoteEligibilityTweetFields: false, withBirdwatchNotes: false, withVoice: false };
      const res = await fetch(`/i/api/graphql/${qid}/TweetDetail?variables=${encodeURIComponent(JSON.stringify(vars))}&features=%7B%7D`, { credentials: "include", headers: xHeaders() });
      if (res.ok) ingest(await res.text());
    } catch (_) { /* fall back to syndication */ }
    return catalog.get(id) || null;
  }

  // Top-level replies to `id` (one page) plus the cursor for the next page.
  async function fetchReplies(id, cursor) {
    const qid = await queryId("TweetDetail");
    const vars = { focalTweetId: id, with_rux_injections: false, rankingMode: "Relevance", includePromotedContent: false, withCommunity: true, withQuickPromoteEligibilityTweetFields: false, withBirdwatchNotes: false, withVoice: false, ...(cursor ? { cursor } : {}) };
    const res = await fetch(`/i/api/graphql/${qid}/TweetDetail?variables=${encodeURIComponent(JSON.stringify(vars))}&features=%7B%7D`, { credentials: "include", headers: xHeaders() });
    if (!res.ok) throw new Error("TweetDetail " + res.status);
    const json = await res.json();
    const entries = (json.data?.threaded_conversation_with_injections_v2?.instructions || []).flatMap((i) => [...(i.entries || []), ...(i.moduleItems || [])]);
    const comments = [];
    let next = null;
    for (const e of entries) {
      if (e.entryId?.startsWith("conversationthread-")) {
        const c = toComment(e.content?.items?.[0]?.item?.itemContent?.tweet_results?.result);
        if (c && c.id !== id) comments.push(c);
      } else if (e.content?.cursorType === "Bottom") next = e.content.value;
    }
    return { comments, next };
  }

  const langName = (code) => {
    try { return new Intl.DisplayNames([uiLang], { type: "language" }).of(code); } catch (_) { return code; }
  };

  // X's own (Grok) translation of a post, same data its "Translated from ..." bar uses.
  async function fetchTranslation(id) {
    const qid = await queryId("TweetDetail");
    const vars = { focalTweetId: id, with_rux_injections: false, rankingMode: "Relevance", includePromotedContent: false, withCommunity: true, withQuickPromoteEligibilityTweetFields: false, withBirdwatchNotes: false, withVoice: false };
    const features = { responsive_web_grok_show_grok_translated_post: true };
    const res = await fetch(`/i/api/graphql/${qid}/TweetDetail?variables=${encodeURIComponent(JSON.stringify(vars))}&features=${encodeURIComponent(JSON.stringify(features))}`, { credentials: "include", headers: xHeaders() });
    if (!res.ok) throw new Error("TweetDetail " + res.status);
    const json = await res.json();
    const entries = (json.data?.threaded_conversation_with_injections_v2?.instructions || []).flatMap((i) => i.entries || []);
    const e = entries.find((x) => x.entryId === "tweet-" + id);
    const r = e?.content?.itemContent?.tweet_results?.result;
    const d = (r?.tweet || r)?.grok_translated_post_with_availability?.data;
    return d?.translation ? { translation: d.translation, srcLang: d.source_language || "" } : null;
  }

  function commentEl(c) {
    const row = el("div", "xr-c");
    const av = el("img", "xr-c-av");
    av.src = c.avatar;
    const body = el("div", "xr-c-body");
    const head = el("div", "xr-c-head");
    head.append(el("b", null, c.name || c.handle), document.createTextNode(`@${c.handle} · ${ago(c.created)}`));
    body.append(head);
    if (c.text) body.append(el("div", "xr-c-text", c.text));
    for (const url of c.media) {
      const img = el("img", "xr-c-media");
      img.src = url;
      img.loading = "lazy";
      body.append(img);
    }
    const acts = el("div", "xr-c-acts");
    const replies = action(ICON.comment, fmt(c.replies), L.replies, null, "blue");
    replies.classList.add("xr-static");
    const like = action(ICON.heart, fmt(c.likes), L.like, "liked", "pink");
    like.classList.toggle("xr-on", c.liked);
    like.addEventListener("click", async () => {
      const want = !c.liked;
      like.classList.toggle("xr-on", want);
      const ok = await apiCall(c.id, KINDS.liked.api[want ? "on" : "off"]);
      if (!ok) { like.classList.toggle("xr-on", c.liked); return toast(L.failLike); }
      c.liked = want;
      c.likes = Math.max(0, c.likes + (want ? 1 : -1));
      like.querySelector("span").textContent = fmt(c.likes);
    });
    acts.append(replies, like);
    body.append(acts);
    if (c.replies > 0) {
      const more = el("button", "xr-c-more", L.showReplies(c.replies));
      const kids = el("div", "xr-c-kids");
      kids.hidden = true;
      more.addEventListener("click", async () => {
        if (kids.dataset.loaded) {
          kids.hidden = !kids.hidden;
          more.textContent = kids.hidden ? L.showReplies(c.replies) : L.hideReplies;
          return;
        }
        more.textContent = L.loading;
        try {
          const { comments } = await fetchReplies(c.id);
          comments.forEach((k) => kids.append(commentEl(k)));
          kids.dataset.loaded = "1";
          kids.hidden = false;
          more.textContent = L.hideReplies;
        } catch (_) { more.textContent = L.fail; }
      });
      body.append(more, kids);
    }
    row.append(av, body);
    return row;
  }

  // ---------- post sidebar (X's viewer: post, action row, reply box, replies) ----------
  const timeFmt = new Intl.DateTimeFormat(uiLang, { hour: "numeric", minute: "2-digit" });
  const dateFmt = new Intl.DateTimeFormat(uiLang, { year: "numeric", month: "short", day: "numeric" });

  // Header actions (Grok, "...") reuse the original timeline article's native icon and menu.
  const SEL_GROK = '[aria-label*="Grok"],button[data-testid*="grok"]';
  const SEL_CARET = '[data-testid="caret"],button[aria-label*="More"]';
  function proxyBtn(item, fallback, title, selector) {
    const icon = findArticle(item.id)?.querySelector(selector)?.querySelector("svg")?.cloneNode(true);
    icon?.setAttribute("class", "xr-native");
    const b = action(icon ? icon.outerHTML : fallback, "", title, null, "blue");
    b.addEventListener("click", async () => {
      const target = findArticle(item.id)?.querySelector(selector);
      if (!target) return toast(L.failLike);
      target.scrollIntoView({ block: "center", behavior: "instant" }); // native menus anchor to the button
      await scrollSettled();
      target.click();
      if (selector === SEL_CARET) placeMenu(b);
    });
    return b;
  }

  // X anchors its menu to the (hidden) timeline button, so re-anchor it to ours:
  // X style puts the menu's top-right corner on the button (like X's viewer),
  // Instagram style opens a popover upward from it (like Instagram Reels).
  const visibleMenu = () => [...document.querySelectorAll('[role="menu"]')].find((m) => m.getClientRects().length && !m.closest(".xr-root"));
  async function placeMenu(btn) {
    const found = await waitFor(visibleMenu, 1500);
    if (!found) return;
    // The redesign positions the menu through its parent (a base-ui positioner carrying data-side).
    const menu = found.parentElement?.hasAttribute("data-side") ? found.parentElement : found;
    const r = btn.getBoundingClientRect();
    const { width: w, height: h } = menu.getBoundingClientRect();
    const vw = document.documentElement.clientWidth; // excludes the page scrollbar, like position: fixed
    const rootStyle = document.documentElement.style;
    if (state.style === "ig") {
      rootStyle.setProperty("--xr-mx", Math.max(8, Math.min(r.left, vw - w - 8)) + "px");
      rootStyle.setProperty("--xr-my", innerHeight - r.top + 8 + "px");
    } else {
      rootStyle.setProperty("--xr-mr", Math.max(8, vw - r.right) + "px");
      rootStyle.setProperty("--xr-mt", Math.max(8, Math.min(r.top, innerHeight - h - 8)) + "px");
    }
    menu.setAttribute("data-xr-menu", state.style); // styled via stylesheet: X re-writes inline top/left on re-render
  }

  function renderSide(item) {
    const side = state.side;
    side.textContent = "";
    side.scrollTop = 0;

    // Instagram style shows only a "Comments" header above the replies.
    const phead = el("div", "xr-phead");
    const pclose = el("button");
    pclose.innerHTML = ICON.close;
    pclose.addEventListener("click", toggleSide);
    phead.append(pclose, el("div", "xr-ptitle", L.title));

    const post = el("div", "xr-post");
    const head = el("div", "xr-post-head");
    const user = userLink(item);
    const icons = el("div", "xr-hicons");
    icons.append(
      proxyBtn(item, ICON.grok, "Grok", SEL_GROK),
      proxyBtn(item, ICON.more, L.more, SEL_CARET),
    );
    head.append(user, followBtn(item), icons);

    const [tbar, text] = transView(item);

    const meta = el("div", "xr-meta");
    if (item.created) {
      const d = new Date(item.created);
      meta.append(`${timeFmt.format(d)} · ${dateFmt.format(d)}`);
    }
    if (item.views) {
      if (item.created) meta.append(" · ");
      meta.append(el("b", null, fmt(item.views)), " " + L.views);
    }

    const srow = el("div", "xr-srow");
    const reply = action(ICON.comment, fmt(item.replies), L.reply, null, "blue");
    reply.addEventListener("click", () => goTo(`/${item.handle}/status/${item.id}`, item.id));
    srow.append(reply, ...postActions(item).filter((b) => !b.classList.contains("xr-static")));
    post.append(head, text, tbar, meta, srow);

    // X's reply box; replying itself happens on the post page.
    const compose = el("button", "xr-compose");
    const me = el("img", "xr-avatar");
    me.src = accountBtn()?.querySelector("img")?.src || "";
    compose.append(me, el("span", null, L.postReply), el("b", null, L.reply));
    compose.addEventListener("click", () => goTo(`/${item.handle}/status/${item.id}`, item.id));

    const list = el("div", "xr-plist");
    side.append(phead, post, compose, list);
    state.panel = { list, id: item.id, cursor: null, done: false, loading: false };
    loadComments();
  }

  // X style keeps the sidebar open by default (remembered); Instagram style opens comments on demand.
  const sideIsOpen = () => (state.style === "ig" ? state.igSide : state.sideOpen);

  function toggleSide() {
    if (state.style === "ig") state.igSide = !state.igSide;
    else {
      state.sideOpen = !state.sideOpen;
      if (typeof GM_setValue === "function") GM_setValue("sideOpen", state.sideOpen);
    }
    syncSide();
  }

  function toggleStyle() {
    state.style = state.style === "ig" ? "x" : "ig";
    if (typeof GM_setValue === "function") GM_setValue("style", state.style);
    state.igSide = false;
    syncSide();
  }

  function syncSide() {
    state.root?.classList.toggle("xr-ig", state.style === "ig");
    state.root?.classList.toggle("xr-noside", !sideIsOpen());
    for (const [btn, label] of [[state.sideBtn, state.sideOpen ? L.hideSide : L.showSide], [state.styleBtn, state.style === "ig" ? L.toX : L.toIG]]) {
      if (!btn) continue;
      btn.title = label;
      btn.setAttribute("aria-label", label);
    }
    const item = state.items[state.active];
    if (sideIsOpen() && item && state.panel?.id !== item.id) renderSide(item);
  }

  async function loadComments() {
    const p = state.panel;
    if (!p || p.loading || p.done) return;
    p.loading = true;
    const status = el("div", "xr-pstatus", L.loading);
    p.list.append(status);
    try {
      const { comments, next } = await fetchReplies(p.id, p.cursor);
      if (state.panel !== p) return;
      comments.forEach((c) => p.list.insertBefore(commentEl(c), status));
      p.cursor = next;
      if (!next || !comments.length) p.done = true;
      if (p.list.querySelector(".xr-c")) status.remove();
      else status.textContent = L.empty;
    } catch (e) {
      console.warn("[X Reels] comments failed:", e);
      status.textContent = L.fail;
      p.done = true;
    }
    p.loading = false;
    if (!p.done && state.side && state.side.scrollHeight <= state.side.clientHeight + 300) loadComments();
  }

  // ---------- actions ----------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function scrollSettled() {
    let last = -1;
    let same = 0;
    for (let i = 0; i < 30 && same < 3; i++) {
      await sleep(50);
      same = window.scrollY === last ? same + 1 : 0;
      last = window.scrollY;
    }
  }

  const waitFor = async (fn, ms) => {
    for (let t = 0; t < ms; t += 50) {
      const v = fn();
      if (v) return v;
      await sleep(50);
    }
    return null;
  };

  async function toggle(item, kind) {
    const cfg = KINDS[kind];
    const art = findArticle(item.id);
    const target = kindBtn(art, kind);
    let ok = false;
    if (target && kindOn(target, kind) === Boolean(item[kind])) {
      const shown = new Set([...document.querySelectorAll('[role="menu"]')].filter((m) => m.getClientRects().length));
      target.click();
      if (cfg.confirm) {
        // The redesign's repost menu has no testids; its first item is Repost / Undo repost.
        // Only a menu that just appeared counts, so another open menu (e.g. "...") is never clicked.
        const fresh = () => [...document.querySelectorAll('[role="menu"]')].find((m) => !shown.has(m) && m.getClientRects().length && !m.closest(".xr-root"));
        const confirm = await waitFor(() => document.querySelector(cfg.confirm) || fresh()?.querySelector('[role="menuitem"]'), 1500);
        if (confirm) { confirm.click(); ok = true; }
      } else ok = true;
    } else ok = await apiCall(item.id, cfg.api[item[kind] ? "off" : "on"]);
    if (!ok) return toast(L.failLike);
    item[kind] = !item[kind];
    if (cfg.count) item[cfg.count] = Math.max(0, item[cfg.count] + (item[kind] ? 1 : -1));
    state.root?.querySelectorAll(`.xr-act[data-id="${item.id}"][data-kind="${kind}"]`).forEach((b) => {
      b.classList.toggle("xr-on", item[kind]);
      if (cfg.count) b.querySelector("span").textContent = fmt(item[cfg.count]);
    });
  }

  // X's REST follow endpoint (the web client's Follow button uses it too).
  // Returns "following", "pending" (protected account: only a request was sent) or null on failure.
  async function followUser(uid) {
    try {
      const res = await fetch("/i/api/1.1/friendships/create.json", {
        method: "POST",
        credentials: "include",
        headers: { ...xHeaders(), "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ user_id: uid }).toString(),
      });
      if (!res.ok) return null;
      const user = await res.json().catch(() => null);
      return user?.protected && !user.following ? "pending" : "following";
    } catch (_) { return null; }
  }

  async function apiCall(id, [qid0, op, key]) {
    const ct0 = document.cookie.match(/(?:^|; )ct0=([^;]+)/)?.[1];
    if (!ct0) return false;
    try {
      const qid = (await queryId(op)) || qid0;
      const res = await fetch(`/i/api/graphql/${qid}/${op}`, {
        method: "POST",
        credentials: "include",
        headers: { ...xHeaders(), "content-type": "application/json" },
        body: JSON.stringify({ variables: { [key]: id, ...(op === "CreateRetweet" ? { dark_request: false } : {}) }, queryId: qid }),
      });
      return res.ok;
    } catch (_) { return false; }
  }

  // Leaves reel mode and opens a page inside X's SPA (click the real link when possible).
  function goTo(path, id) {
    const link = id ? document.querySelector(`article a[href$="/status/${id}"]`) : null;
    closeReels();
    if (link) link.click();
    else location.assign(path);
  }

  function toast(msg) {
    const t = el("div", "xr-toast", msg);
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  }

  // ---------- open / close ----------
  function onKey(e) {
    // Only yield to X when the key is typed inside its own menu/dialog or a text field. (Checking for the mere
    // presence of a menu node is wrong: X leaves closed menus in the DOM, which silently killed every shortcut.)
    const owner = e.target.closest?.('#layers [role="menu"], #layers [role="dialog"], [data-slot="xds-menu-content"], input, textarea, [contenteditable="true"]');
    if (owner && owner.getClientRects().length) return; // a hidden leftover X menu must not swallow keys
    if (e.ctrlKey || e.metaKey || e.altKey) return; // keep browser shortcuts (Ctrl+L, ...)
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const slide = state.scroller.children[state.active];
    const video = slide?.querySelector("video");
    const seekBy = (d) => { if (video) video.currentTime = Math.max(0, video.currentTime + d); };
    const press = (sel) => slide?.querySelector(sel)?.click();
    const map = {
      ArrowLeft: () => seekBy(-5),
      ArrowRight: () => seekBy(5),
      ArrowDown: () => step(1),
      ArrowUp: () => step(-1),
      j: () => step(1),
      k: () => step(-1),
      " ": () => video && (video.paused ? video.play() : video.pause()),
      m: () => { state.muted = !state.muted; syncMute(); },
      s: () => press('[data-key="rate"]'),
      l: () => press('[data-kind="liked"]'),
      r: () => {
        // A stray R must not publish a repost: the first press arms, a second press within 2 s confirms.
        const item = state.items[state.active];
        if (!item) return;
        if (state.armed?.id === item.id && Date.now() - state.armed.at < 2000) {
          state.armed = null;
          return press('[data-kind="retweeted"]');
        }
        state.armed = { id: item.id, at: Date.now() };
        toast(item.retweeted ? L.unrepostAgain : L.repostAgain);
      },
      b: () => press('[data-kind="bookmarked"]'),
      c: toggleSide,
      v: toggleStyle,
      t: () => {
        if (state.style === "ig") return press(".xr-info .xr-trans button");
        if (!sideIsOpen()) toggleSide();
        state.side.querySelector(".xr-trans button")?.click();
      },
      Escape: () => (state.style === "ig" && state.igSide ? toggleSide() : closeReels()),
    };
    if (!map[k]) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat && !/^(Arrow\w+|j|k)$/.test(k)) return; // only navigation repeats; a held key must not spam likes, reposts or bookmarks
    map[k]();
  }

  function openReels(startId) {
    if (state.open) return;
    Object.assign(state, { open: true, items: [], seen: new Set(), queue: [], active: -1, startId: typeof startId === "string" ? startId : null });

    const root = el("div", "xr-root");
    const col = el("div", "xr-col");
    const scroller = el("div", "xr-scroller");
    const closeBtn = el("button", "xr-btn36 xr-close");
    closeBtn.title = L.close;
    closeBtn.setAttribute("aria-label", L.close);
    closeBtn.innerHTML = ICON.close;
    closeBtn.addEventListener("click", closeReels);
    const sideBtn = el("button", "xr-btn36 xr-sidebtn");
    sideBtn.innerHTML = ICON.side;
    sideBtn.addEventListener("click", toggleSide);
    const styleBtn = el("button", "xr-btn36 xr-stylebtn");
    styleBtn.innerHTML = ICON.style;
    styleBtn.addEventListener("click", toggleStyle);
    state.statusEl = el("div", "xr-status", L.searching);
    col.append(scroller, closeBtn, styleBtn, sideBtn, state.statusEl);
    const side = el("aside", "xr-side");
    side.addEventListener("scroll", () => {
      if (side.scrollTop + side.clientHeight >= side.scrollHeight - 300) loadComments();
    });
    root.append(col, side);
    // #layers sits in its own z-index:0 stacking context; the reel must be a sibling of #layers
    // (same parent) so that raising #layers' z-index actually places X's menus above the reel.
    (document.getElementById("layers")?.parentElement || document.body).appendChild(root);
    Object.assign(state, { root, scroller, side, sideBtn, styleBtn, panel: null, igSide: false });
    syncSide();
    syncMute();
    syncRate();

    state.io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) setActive(Number(en.target.dataset.index));
    }, { root: scroller, threshold: 0.6 });

    window.addEventListener("keydown", onKey, true); // window capture runs before any document-level handler
    document.documentElement.classList.add("xr-open");
    scan(true);
    state.timer = setInterval(() => scan(false), 1500);
  }

  function closeReels() {
    if (!state.open) return;
    document.documentElement.classList.remove("xr-open");
    state.open = false;
    clearInterval(state.timer);
    state.io?.disconnect();
    window.removeEventListener("keydown", onKey, true);
    state.scroller?.querySelectorAll("video").forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); });
    state.root?.remove();
    state.root = state.scroller = state.side = state.sideBtn = state.styleBtn = state.statusEl = state.panel = null;
  }

  // ---------- click a timeline video -> open it in Reels (like Instagram) ----------
  const autoOpen = () => (typeof GM_getValue === "function" ? GM_getValue("autoOpen", true) : true);
  if (typeof GM_registerMenuCommand === "function") {
    GM_registerMenuCommand(L.autoOpenMenu, () => {
      GM_setValue("autoOpen", !autoOpen());
      toast(L.autoOpenToast(autoOpen()));
    });
  }

  document.addEventListener("click", (e) => {
    if (state.open || !autoOpen() || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const art = e.target.closest?.('article[data-testid="tweet"], article:not([data-testid])');
    if (!art || !isVideoArticle(art)) return;
    const hit = e.target.closest('[data-testid="videoPlayer"],[data-testid="previewInterstitial"],[data-testid="playButton"],a[href*="/video/"],[data-press-control],[data-slot="xds-context-menu-trigger"]');
    // the poster <img> leaves the redesign's overlay once playing, so check the whole media box
    const media = hit?.closest('[data-testid="videoPlayer"],[data-press-control]') || hit;
    if (!hit || !art.contains(hit) || !media.querySelector('video, img[src*="video_thumb"]')) return; // not a photo
    const link = e.target.closest("a[href]"); // e.g. the redesign's "From @user" link inside the video overlay
    if (link && hit.contains(link) && !link.getAttribute("href").includes("/video/")) return;
    // keep the native player's own controls (volume, scrubber, ...) working; the redesign's media overlay
    // buttons (view media, play/pause) carry no data-slot, and its big play button shows the play icon
    const control = e.target.closest('button,[role="slider"],[role="switch"]');
    const overlay = control?.tagName === "BUTTON" && control.closest('[data-slot="xds-context-menu-trigger"]') &&
      (!control.hasAttribute("data-slot") || control.querySelector('svg[data-icon="icon-player-play"]'));
    if (control && control.dataset.testid !== "playButton" && !overlay) return;
    const id = videoId(art);
    if (!id) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openReels(id);
  }, true);

  // ---------- boot ----------
  // Throttled per frame (not debounced): X mutates the DOM constantly while the timeline loads,
  // and a debounce would never fire until it settled.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (document.body) ensureButton();
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(ensureButton, FALLBACK_DELAY_MS + 500);
})();
