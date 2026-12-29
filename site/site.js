(() => {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("octo-site-theme");
  if (savedTheme === "dark" || savedTheme === "light") root.dataset.theme = savedTheme;

  const savedLang = localStorage.getItem("octo-site-lang");
  const initialLang = savedLang === "en" || savedLang === "zh" ? savedLang : "zh";
  root.dataset.lang = initialLang;
  root.lang = initialLang === "en" ? "en" : "zh-CN";

  const themeBtn = document.querySelector("[data-toggle-theme]");
  const langBtn = document.querySelector("[data-toggle-lang]");

  function syncButtons() {
    if (themeBtn) {
      const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
      themeBtn.textContent = dark ? "☀" : "☾";
      themeBtn.title = dark ? "浅色模式 / Light" : "深色模式 / Dark";
    }
    if (langBtn) {
      langBtn.textContent = root.dataset.lang === "en" ? "中文" : "EN";
    }
  }

  themeBtn?.addEventListener("click", () => {
    const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("octo-site-theme", next);
    syncButtons();
  });

  langBtn?.addEventListener("click", () => {
    const next = root.dataset.lang === "en" ? "zh" : "en";
    root.dataset.lang = next;
    root.lang = next === "en" ? "en" : "zh-CN";
    localStorage.setItem("octo-site-lang", next);
    syncButtons();
  });

  syncButtons();

  // Interactive Done / Chat / Plan preview tabs + clickable project rows
  const tabs = document.querySelectorAll("[data-preview-tab]");
  const panes = document.querySelectorAll("[data-preview-pane]");
  const setTab = (key) => {
    tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.previewTab === key)));
    panes.forEach((p) => { p.hidden = p.dataset.previewPane !== key; });
  };
  tabs.forEach((btn) => btn.addEventListener("click", () => setTab(btn.dataset.previewTab)));

  const projBtns = document.querySelectorAll("[data-proj-pick]");
  projBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      projBtns.forEach((b) => b.classList.toggle("active", b === btn));
      setTab(btn.dataset.projPick);
    });
  });

  // Check latest GitHub release assets without blocking render
  const dlMac = document.querySelectorAll("[data-download-mac]");
  const dlWin = document.querySelectorAll("[data-download-win]");
  const verNodes = document.querySelectorAll("[data-latest-version]");
  if (dlMac.length || dlWin.length) {
    fetch("https://api.github.com/repos/DavideLeee/Octo/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((rel) => {
        if (!rel || rel.draft || rel.prerelease) return;
        const m = /^v(\d+\.\d+\.\d+)$/.exec(rel.tag_name || "");
        if (!m) return;
        const ver = m[1];
        const assets = rel.assets || [];
        const macAsset = assets.find((a) => a.name === `Octo-${ver}-macos-arm64.pkg`) || assets.find((a) => a.name === `Octo-${ver}-macos-arm64.zip`);
        const winAsset = assets.find((a) => a.name === `Octo-${ver}-windows-setup.exe`) || assets.find((a) => a.name === `Octo-${ver}-windows.zip`);
        if (macAsset?.browser_download_url) dlMac.forEach((a) => a.setAttribute("href", macAsset.browser_download_url));
        if (winAsset?.browser_download_url) dlWin.forEach((a) => a.setAttribute("href", winAsset.browser_download_url));
        if (macAsset || winAsset) verNodes.forEach((n) => { n.textContent = "v" + ver; });
      })
      .catch(() => {});
  }
})();
