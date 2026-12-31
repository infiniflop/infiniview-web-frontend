"use client";

import { useEffect } from "react";

// Only public page names belong in URLs. Run IDs, search terms, invitation
// parameters, fragments and external referrer paths stay in the browser.
function safeUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (url.origin !== location.origin) return url.protocol === "https:" ? url.origin : "";
    const path = url.pathname.replace(/^\/(runs|approvals|reviews|findings)\/.+/, "/$1/:id");
    return url.origin + path;
  } catch {
    return "";
  }
}

export function ProductAnalytics() {
  useEffect(() => {
    const token = process.env.NEXT_PUBLIC_POSTHOG_TOKEN;
    if (!token?.startsWith("phc_") || navigator.doNotTrack === "1" ||
        Reflect.get(navigator, "globalPrivacyControl") === true) return;
    const disabled = () => document.cookie.split("; ").includes("iv_analytics_off=1");
    if (disabled()) return;
    let cancelled = false;
    void import("posthog-js/dist/module.full.no-external").then(({ default: ph }) => {
      if (cancelled) return;
      ph.init(token, {
        api_host: "/measure",
        get_current_url: () => safeUrl(location.href),
        defaults: "2025-05-24",
        persistence: "cookie",
        cross_subdomain_cookie: true,
        secure_cookie: true,
        respect_dnt: true,
        person_profiles: "identified_only",
        capture_pageview: "history_change",
        capture_pageleave: true,
        autocapture: true,
        mask_all_text: true,
        mask_all_element_attributes: true,
        capture_performance: false,
        disable_external_dependency_loading: true,
        disable_web_experiments: true,
        disable_product_tours: true,
        enable_recording_console_log: false,
        disable_surveys: true,
        capture_exceptions: false,
        disable_capture_url_hashes: true,
        advanced_disable_feature_flags: true,
        save_campaign_params: false,
        save_referrer: false,
        session_recording: {
          maskAllInputs: true,
          maskTextSelector: "*",
          maskAllElementAttributes: true,
          blockSelector: "pre, code, iframe, video, canvas, [contenteditable], [data-private]",
          recordHeaders: false,
          recordBody: false,
          maskCapturedNetworkRequestFn: (request) => Object.keys(request).length === 1
            ? { ...request, name: safeUrl(request.name) } : null,
        },
        before_send(event) {
          if (!event || disabled()) return null;
          for (const props of [event.properties, event.$set, event.$set_once, event.properties?.$set, event.properties?.$set_once]) {
            if (!props) continue;
            for (const key of Object.keys(props)) {
              if (/url|referrer/i.test(key) && typeof props[key] === "string") props[key] = safeUrl(props[key]);
              if (/pathname/i.test(key)) props[key] = new URL(safeUrl(location.href)).pathname;
              if (/title|search_keyword/i.test(key)) delete props[key];
            }
          }
          return event;
        },
      });
    }).catch(() => { /* Analytics never blocks navigation. */ });
    return () => { cancelled = true; };
  }, []);
  return null;
}
