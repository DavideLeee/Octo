// Independent safety net for the browser-hosted (Windows) app.
// If app.js fails to load or throws before its own splash timer runs, the user
// must never be left staring at a spinner forever. Loaded as an external file
// because the server CSP forbids inline scripts.
(function () {
  function bail() {
    if (window.__octoBooted) return;
    var el = document.getElementById("bootSplash");
    if (el) {
      el.classList.add("isReady");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 500);
    }
    var t = document.getElementById("toast");
    if (t) {
      t.textContent = "启动超时，请关闭后重新打开 Octo。";
      t.hidden = false;
    }
  }
  window.addEventListener("error", bail, true);
  window.addEventListener("unhandledrejection", bail);
  setTimeout(bail, 12000);
})();
