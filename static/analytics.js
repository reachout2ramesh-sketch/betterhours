(() => {
  "use strict";
  let last = Date.now();
  const ping = (force = false) => {
    const now = Date.now();
    const seconds = Math.min(30, Math.max(0, Math.floor((now - last) / 1000)));
    last = now;
    if (!seconds || (!force && document.visibilityState !== "visible")) return;
    const body = new URLSearchParams({seconds:String(seconds)});
    if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics/ping", body);
    else fetch("/api/analytics/ping", {method:"POST",body,credentials:"same-origin",keepalive:true});
  };
  window.setInterval(() => { if (document.visibilityState === "visible") ping(); }, 15000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") ping(true);
    else last = Date.now();
  });
  window.addEventListener("pagehide", () => ping(true));
})();