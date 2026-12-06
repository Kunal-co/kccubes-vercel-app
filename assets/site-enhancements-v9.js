(() => {
  // v7: Vellum flax liquid wave + full-window Create Note (image-4/5) + 60fps choreographed showcase.
  const VELLUM_URL = "https://vellum-board.vercel.app/";
  const VELLUM_DESCRIPTION =
    "Vellum is a local-first visual notebook for notes, code, tables, charts and graphs. Connect ideas on an open canvas, and take your workspace across desktop and Android.";
  const ONIX_TAGS = ["Desktop app", "Developer tools", "Productivity"];
  const VELLUM_TAGS = ["Desktop app", "Android app", "Productivity"];
  const HIDDEN_FILTER_TYPES = ["Web app"];

  const root = document.documentElement;
  let replayingThemeClick = false;
  let themeTransitionActive = false;
  let activeViewTransition = null;

  // Exact cubic-bezier liquid wave clip-path from https://vellum-flax.vercel.app/
  function liquidWaveClipPath(progress, width, height, invertSheet = false) {
    const tilt = Math.min(width * 0.38, 500);
    const travel = height + tilt + 180;
    const waveY = (x) =>
      progress * travel -
      tilt * (1 - x / width) -
      90 +
      Math.sin((x / width) * Math.PI * 2 + progress * Math.PI * 1.5) *
        64 *
        Math.sin(Math.PI * progress);
    return `path("M -2 ${invertSheet ? height + 2 : -2} H ${width + 2} V ${waveY(width)} C ${width * 0.82} ${waveY(width * 0.82)} ${width * 0.66} ${waveY(width * 0.66)} ${width * 0.5} ${waveY(width * 0.5)} S ${width * 0.16} ${waveY(width * 0.16)} -2 ${waveY(0)} Z")`;
  }

  // Sheet fallback matching vellum-flax.vercel.app when startViewTransition is unavailable
  function createLiquidThemeSheet(previousTheme, triggerButton) {
    const appRoot = document.getElementById("root");
    if (!appRoot) return null;

    const sheet = document.createElement("div");
    sheet.className = "liquid-theme-sheet";
    sheet.setAttribute("aria-hidden", "true");
    sheet.inert = true;
    Object.assign(sheet.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483000",
      pointerEvents: "none",
      overflow: "hidden",
    });

    const rect = triggerButton?.getBoundingClientRect();
    if (rect) {
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      sheet.style.maskImage = `linear-gradient(black, black), radial-gradient(ellipse 24px 24px at ${cx}px ${cy}px, black 94%, transparent 100%)`;
      sheet.style.maskComposite = "exclude";
    }

    const shadow = sheet.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    const collectedCss = Array.from(document.styleSheets)
      .map((ss) => {
        try {
          return Array.from(ss.cssRules)
            .map((rule) => rule.cssText)
            .join("\n");
        } catch {
          return "";
        }
      })
      .join("\n");
    style.textContent =
      collectedCss +
      "\n*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";

    const hostWrap = document.createElement("div");
    hostWrap.dataset.theme = previousTheme;
    Object.assign(hostWrap.style, {
      position: "absolute",
      width: "100%",
      minHeight: "100vh",
      left: "0",
      top: `${-window.scrollY}px`,
      background: previousTheme === "light" ? "#faf9fd" : "#08080e",
      color: previousTheme === "light" ? "#211b31" : "#f3f0f7",
    });

    const clonedRoot = appRoot.cloneNode(true);
    clonedRoot.style.width = `${appRoot.getBoundingClientRect().width}px`;
    clonedRoot.querySelectorAll("script,iframe,dialog").forEach((el) => el.remove());

    const liveHeader = appRoot.querySelector("header");
    const clonedHeader = clonedRoot.querySelector("header");
    if (liveHeader && clonedHeader) {
      const hRect = liveHeader.getBoundingClientRect();
      Object.assign(clonedHeader.style, {
        position: "fixed",
        top: `${hRect.top}px`,
        left: `${hRect.left}px`,
        width: `${hRect.width}px`,
      });
    }

    const liveCanvases = appRoot.querySelectorAll("canvas");
    clonedRoot.querySelectorAll("canvas").forEach((canvasClone, idx) => {
      const src = liveCanvases[idx];
      if (src && src.width > 0 && src.height > 0) {
        canvasClone.width = src.width;
        canvasClone.height = src.height;
        try {
          canvasClone.getContext("2d")?.drawImage(src, 0, 0);
        } catch {}
      }
    });

    hostWrap.append(clonedRoot);
    shadow.append(style, hostWrap);
    document.body.append(sheet);

    return {
      play: () =>
        sheet.animate(
          Array.from({ length: 25 }, (_, i) => ({
            clipPath: liquidWaveClipPath(i / 24, window.innerWidth, window.innerHeight, true),
            offset: i / 24,
          })),
          {
            duration: 1150,
            easing: "cubic-bezier(.22,.6,.28,1)",
            fill: "both",
          },
        ),
      remove: () => sheet.remove(),
    };
  }

  function applyReactThemeClick(button, expectedTheme) {
    const previousLabel = button.getAttribute("aria-label");
    return new Promise((resolve) => {
      let settled = false;
      let modeRendered = false;
      let themeRendered = root.dataset.theme === expectedTheme;
      let timeoutId = 0;

      const finish = () => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        window.clearTimeout(timeoutId);
        resolve();
      };

      const observer = new MutationObserver(() => {
        modeRendered = button.getAttribute("aria-label") !== previousLabel;
        themeRendered = root.dataset.theme === expectedTheme;
        if (modeRendered && themeRendered) finish();
      });

      observer.observe(button, { attributes: true, attributeFilter: ["aria-label"] });
      observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
      timeoutId = window.setTimeout(finish, 250);

      replayingThemeClick = true;
      try {
        button.click();
      } finally {
        replayingThemeClick = false;
      }

      modeRendered = button.getAttribute("aria-label") !== previousLabel;
      themeRendered = root.dataset.theme === expectedTheme;
      if (modeRendered && themeRendered) finish();
    });
  }

  document.addEventListener(
    "click",
    (event) => {
      if (replayingThemeClick || !(event.target instanceof Element)) return;
      const button = event.target.closest(".theme-switch");
      if (!button) return;

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      if (themeTransitionActive) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      const currentMode = button.getAttribute("aria-label")?.match(/^Theme: (system|light|dark)\./)?.[1];
      if (!currentMode) return;

      const nextMode = { system: "light", light: "dark", dark: "system" }[currentMode];
      const expectedTheme =
        nextMode === "system"
          ? window.matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark"
          : nextMode;
      const previousTheme = root.dataset.theme === "light" ? "light" : "dark";

      if (previousTheme === expectedTheme) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      if (typeof document.startViewTransition !== "function") {
        const sheet = createLiquidThemeSheet(previousTheme, button);
        if (!sheet) {
          replayingThemeClick = true;
          try {
            button.click();
          } finally {
            replayingThemeClick = false;
          }
          return;
        }
        themeTransitionActive = true;
        root.dataset.themeEngine = "sheet";
        root.dataset.themeFlow = "pouring";
        applyReactThemeClick(button, expectedTheme).then(() => {
          const anim = sheet.play();
          const abort = () => anim.cancel();
          const reduceMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
          window.addEventListener("resize", abort, { once: true });
          reduceMedia.addEventListener("change", abort, { once: true });
          anim.finished
            .catch(() => {})
            .finally(() => {
              sheet.remove();
              delete root.dataset.themeFlow;
              delete root.dataset.themeEngine;
              themeTransitionActive = false;
              window.removeEventListener("resize", abort);
              reduceMedia.removeEventListener("change", abort);
            });
        });
        return;
      }

      themeTransitionActive = true;
      button.dataset.activeThemeSwitch = "true";
      root.dataset.themeEngine = "native";
      root.dataset.themeFlow = "pouring";

      let transition;
      try {
        transition = document.startViewTransition(() => applyReactThemeClick(button, expectedTheme));
      } catch {
        delete button.dataset.activeThemeSwitch;
        delete root.dataset.themeFlow;
        delete root.dataset.themeEngine;
        themeTransitionActive = false;
        replayingThemeClick = true;
        try {
          button.click();
        } finally {
          replayingThemeClick = false;
        }
        return;
      }

      activeViewTransition = transition;
      transition.ready
        .then(() => {
          const keyframes = Array.from({ length: 25 }, (_, i) => ({
            clipPath: liquidWaveClipPath(i / 24, window.innerWidth, window.innerHeight, false),
            offset: i / 24,
          }));
          const anim = root.animate(keyframes, {
            duration: 1150,
            easing: "cubic-bezier(.22,.6,.28,1)",
            fill: "both",
            pseudoElement: "::view-transition-new(root)",
          });
          const abort = () => {
            anim.cancel();
            transition.skipTransition();
          };
          const reduceMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
          window.addEventListener("resize", abort, { once: true });
          reduceMedia.addEventListener("change", abort, { once: true });
          anim.finished
            .catch(() => {})
            .finally(() => {
              window.removeEventListener("resize", abort);
              reduceMedia.removeEventListener("change", abort);
            });
        })
        .catch(() => {
          transition.skipTransition();
        });

      transition.finished
        .catch(() => {})
        .finally(() => {
          if (activeViewTransition === transition) activeViewTransition = null;
          delete button.dataset.activeThemeSwitch;
          delete root.dataset.themeFlow;
          delete root.dataset.themeEngine;
          themeTransitionActive = false;
        });
    },
    true,
  );

  // Smooth cubic ease-in-out for 60fps rAF animations
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // Build smooth SVG wave curve for the Notes Graph block (matches image-3 sin(x) graph)
  function buildGraphWavePoints(formulaSeed = 0) {
    const width = 220;
    const height = 54;
    const midY = height / 2;
    const coords = [];
    for (let i = 0; i <= 48; i += 1) {
      const t = i / 48;
      const x = t * width;
      const angle = t * Math.PI * 3.2 + formulaSeed * 0.7;
      const y =
        midY -
        Math.sin(angle) * 15.5 -
        (formulaSeed % 2 === 1 ? Math.cos(angle * 1.6) * 4.2 : 0);
      coords.push({ x, y });
    }
    return coords;
  }

  function createVellumPreview() {
    const stage = document.createElement("div");
    stage.className = "vellum-preview-stage";
    stage.dataset.vellumAppPreview = "true";

    const uid = Math.random().toString(36).slice(2, 8);
    const arrowId = `vellum-arrow-${uid}`;
    const markBgId = `vellum-mark-bg-${uid}`;
    const markLeafId = `vellum-mark-leaf-${uid}`;

    stage.innerHTML = `
      <div class="vellum-scene-grid" aria-hidden="true"></div>
      <div class="vellum-scene-orb vellum-scene-orb-top" aria-hidden="true"></div>
      <div class="vellum-scene-orb vellum-scene-orb-bottom" aria-hidden="true"></div>
      <div class="vellum-mini-app" aria-hidden="true" inert>
        <div class="vellum-mini-header">
          <div class="vellum-mini-brand">
            <svg class="vellum-mini-mark" viewBox="0 0 64 64" aria-hidden="true">
              <defs>
                <linearGradient id="${markBgId}" x2="1" y2="1">
                  <stop stop-color="#248974"></stop>
                  <stop offset="1" stop-color="#103f3b"></stop>
                </linearGradient>
                <linearGradient id="${markLeafId}" x2="1" y2="1">
                  <stop stop-color="#e3f4db"></stop>
                  <stop offset="1" stop-color="#86c7ad"></stop>
                </linearGradient>
              </defs>
              <rect x="1" y="1" width="62" height="62" rx="16" fill="url(#${markBgId})"></rect>
              <rect x="2" y="2" width="60" height="60" rx="15" fill="none" stroke="white" stroke-opacity=".18"></rect>
              <path d="m12 18 12-4 14 31-10 5Z" fill="#75b49f"></path>
              <path d="m14 17 12 2 12 27-10 4Z" fill="#fbfff1"></path>
              <path d="m32 48-7-15 12-18 15-2-15 34Z" fill="url(#${markLeafId})"></path>
              <path d="m32 48 5-1 15-34-11 8Z" fill="#b9e5cc"></path>
              <path d="M17 54h24" stroke="#dca274" stroke-width="1.8" stroke-linecap="round"></path>
              <circle cx="48" cy="46" r="3.2" fill="#efb17d"></circle>
            </svg>
            <span class="vellum-mini-wordmark">vellum.</span>
          </div>
          <button class="vellum-new-note" type="button" data-vellum-new-btn><b aria-hidden="true">+</b> New note</button>
          <label class="vellum-mini-search">
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"></circle><path d="m12.5 12.5 4 4"></path></svg>
            <input type="search" placeholder="Search notes, tags, content..." tabindex="-1" readonly>
          </label>
        </div>

        <div class="vellum-mini-toolbar">
          <div class="vellum-view-tabs">
            <button type="button" class="vellum-view-tab" data-vellum-view="notes">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3.5A1.5 1.5 0 0 1 3.5 2H7a2 2 0 0 1 1 .27A2 2 0 0 1 9 2h3.5A1.5 1.5 0 0 1 14 3.5v9a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 0-1 .38A1.5 1.5 0 0 0 7 14H3.5A1.5 1.5 0 0 1 2 12.5z"></path><path d="M8 2.5v11.2"></path></svg>
              <span>Notes</span>
            </button>
            <button type="button" class="vellum-view-tab is-active" data-vellum-view="canvas">
              <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="1.8" width="5" height="3.4" rx="0.8"></rect><rect x="1.5" y="10.5" width="5" height="3.4" rx="0.8"></rect><rect x="9.5" y="10.5" width="5" height="3.4" rx="0.8"></rect><path d="M8 5.2v2.6M4 10.5V7.8h8v2.7"></path></svg>
              <span>Canvas</span>
            </button>
          </div>

          <div class="vellum-filter-controls">
            <div class="vellum-filter-control">
              <button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12M4 7h8M6 11h4"></path></svg><span>Priority</span><i></i></button>
            </div>
            <div class="vellum-filter-control">
              <button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12M4 7h8M6 11h4"></path></svg><span>Status</span><i></i></button>
            </div>
            <div class="vellum-filter-control">
              <button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h6l6 6-5 5-6-6z"></path><circle cx="5.5" cy="5.5" r=".8"></circle></svg><span>Tags</span><i></i></button>
            </div>
          </div>
        </div>

        <div class="vellum-workspace">
          <!-- Canvas View -->
          <div class="vellum-board-shell" data-vellum-panel="canvas">
            <div class="vellum-mini-canvas">
              <div class="vellum-mini-world" data-vellum-world>
                <svg class="vellum-mini-connections" aria-hidden="true">
                  <defs>
                    <marker id="${arrowId}" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                      <path d="M0,0 L7,3.5 L0,7 z"></path>
                    </marker>
                  </defs>
                  <g data-vellum-connection-layer></g>
                  <g data-vellum-live-wire-layer></g>
                </svg>
              </div>
            </div>
            <div class="vellum-zoom-controls">
              <button type="button">+</button>
              <button type="button">-</button>
            </div>
          </div>

          <!-- Notes Section View (Matches image-3) -->
          <div class="vellum-notes-shell is-hidden-panel" data-vellum-panel="notes">
            <aside class="vellum-library-pane">
              <span class="vellum-pane-eyebrow">Your library</span>
              <button type="button" class="vellum-folder-btn is-active">
                <span>All notes</span><small data-folder-count="all">4</small>
              </button>
              <button type="button" class="vellum-folder-btn">
                <span>Unfiled</span><small data-folder-count="unfiled">4</small>
              </button>
              <span class="vellum-pane-eyebrow" style="margin-top:4px">Folders</span>
              <button type="button" class="vellum-folder-btn">
                <span>Ideas</span><small data-folder-count="ideas">2</small>
              </button>
              <button type="button" class="vellum-folder-btn">
                <span>Research</span><small data-folder-count="research">1</small>
              </button>
              <div class="vellum-library-footer">● Local-first. Yours by design.</div>
            </aside>

            <div class="vellum-notelist-pane">
              <div class="vellum-notelist-top">
                <div class="vellum-notelist-heading">
                  <strong>All notes</strong>
                  <span data-notelist-count>4 notes</span>
                </div>
                <span class="vellum-notelist-add">+</span>
              </div>
              <div class="vellum-notelist-items" data-vellum-notelist></div>
              <div class="vellum-notelist-footer">⊞ Canvas view</div>
            </div>

            <div class="vellum-reader-pane">
              <div class="vellum-reader-topbar">
                <span class="vellum-reader-crumb">Unfiled › <b data-reader-crumb>Untitled note</b></span>
                <div class="vellum-reader-mode">
                  <span class="is-active">Read</span>
                  <span class="is-disabled">Edit</span>
                </div>
              </div>
              <div class="vellum-reader-content" data-vellum-reader></div>
            </div>
          </div>
        </div>

        <div class="vellum-mini-status">
          <div class="vellum-mini-status-left">
            <span class="vellum-mini-live-dot"></span>
            <span data-vellum-status>A living canvas of connected notes.</span>
          </div>
          <span class="vellum-mini-count" data-vellum-counter>4 notes</span>
        </div>

        <!-- Full-Window "New note" Create Menu (Matches image-4.png & image-5.png!) -->
        <div class="vellum-create-screen" data-vellum-create>
          <div class="vellum-create-topbar">
            <strong>New note</strong>
            <div class="vellum-create-top-actions">
              <span class="vellum-create-icon-btn">Raw</span>
              <span class="vellum-create-icon-btn">
                <svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5"></circle><path d="m10.5 10.5 3.2 3.2"></path></svg>
              </span>
              <span class="vellum-create-icon-btn">
                <svg viewBox="0 0 16 16"><path d="M4.2 4.2 11.8 11.8M11.8 4.2 4.2 11.8"></path></svg>
              </span>
            </div>
          </div>

          <div class="vellum-create-body">
            <div class="vellum-create-main">
              <div>
                <span class="vellum-create-label">Title</span>
                <div class="vellum-create-title-input" data-create-title-box>
                  <span data-create-title-text class="vellum-create-title-placeholder">What needs doing?</span>
                  <span class="vellum-create-caret" data-create-caret hidden></span>
                </div>
              </div>

              <div>
                <span class="vellum-create-label">Content <small>(Ctrl+Enter for text, images, tables, charts, graphs)</small></span>

                <!-- Initial empty prompt matching image-4 -->
                <div class="vellum-create-empty" data-create-empty>
                  <div class="vellum-create-dashed">
                    <span>Nothing here yet. Press <b>Ctrl + Enter</b> to add text, images, a table, a chart or a graph.</span>
                  </div>
                  <div class="vellum-create-slash-hint">Write something, / for commands, @ to mention...</div>
                </div>

                <!-- Populated rich blocks matching image-5 -->
                <div class="vellum-create-blocks" data-create-blocks hidden>
                  <div class="vellum-create-block-card">
                    <div class="vellum-create-block-head">
                      <span>⠿ TEXT</span>
                      <span class="vellum-block-trash">
                        <svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.2 4.5V3h3.6v1.5M4.6 4.5l.6 8.5h5.6l.6-8.5"></path></svg>
                      </span>
                    </div>
                    <div class="vellum-create-text-box" data-create-text-val>
                      Start with sin(x). Plot a derivative and watch a pattern emerge.
                    </div>
                  </div>

                  <div class="vellum-create-block-card">
                    <div class="vellum-create-block-head">
                      <span>⠿ GRAPH</span>
                      <span class="vellum-block-trash">
                        <svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.2 4.5V3h3.6v1.5M4.6 4.5l.6 8.5h5.6l.6-8.5"></path></svg>
                      </span>
                    </div>
                    <div class="vellum-create-graph-inner">
                      <div class="vellum-create-graph-row">
                        <div class="vellum-create-fn-input">
                          <span class="vellum-graph-swatch"></span>
                          <span data-create-fn-val>sin(x)</span>
                        </div>
                        <span class="vellum-block-actions">
                          <span class="vellum-block-eye">
                            <svg viewBox="0 0 16 16"><path d="M1.8 8s2.3-4 6.2-4 6.2 4 6.2 4-2.3 4-6.2 4-6.2-4-6.2-4Z"></path><circle cx="8" cy="8" r="1.8"></circle></svg>
                          </span>
                          <span class="vellum-block-trash">
                            <svg viewBox="0 0 16 16"><path d="M3 4.5h10M6.2 4.5V3h3.6v1.5M4.6 4.5l.6 8.5h5.6l.6-8.5"></path></svg>
                          </span>
                        </span>
                      </div>
                      <div class="vellum-create-fn-select">
                        <span>Function of x</span><span>▾</span>
                      </div>
                      <div class="vellum-graph-pills">
                        <span>Σ Integral</span>
                        <span>f' Derivative</span>
                        <span>f'' 2nd derivative</span>
                        <span>Roots &amp; turning points</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="vellum-create-side">
              <div class="vellum-create-side-card">
                <div>
                  <span class="vellum-create-label">Priority</span>
                  <div class="vellum-create-select" data-create-priority-box>
                    <span data-create-priority>Medium</span><span>▾</span>
                  </div>
                </div>
                <div>
                  <span class="vellum-create-label">Status</span>
                  <div class="vellum-create-select" data-create-status-box>
                    <span data-create-status>To Do</span><span>▾</span>
                  </div>
                </div>
                <div>
                  <span class="vellum-create-label">Due date</span>
                  <div class="vellum-create-select">
                    <span data-create-date>dd-mm-yyyy</span>
                    <svg viewBox="0 0 16 16"><rect x="2.5" y="3.5" width="11" height="10" rx="1.8"></rect><path d="M5.5 2v3M10.5 2v3M2.5 6.8h11"></path></svg>
                  </div>
                </div>
              </div>

              <div class="vellum-create-side-card">
                <span class="vellum-create-label">Tags</span>
                <div class="vellum-create-tags-row">
                  <span class="vellum-create-tag-plus" data-create-tag-plus>+</span>
                  <span class="vellum-create-tags-empty" data-create-tag-empty>No tags yet — use + to add one.</span>
                  <span class="vellum-tag-chip" data-create-tag-chip hidden>RESEARCH</span>
                </div>
              </div>
            </div>
          </div>

          <div class="vellum-create-footbar">
            <span class="vellum-create-cancel">Cancel</span>
            <span class="vellum-create-submit" data-create-submit>Create note</span>
          </div>
        </div>

        <!-- Choreographed Demo Pointer -->
        <div class="vellum-demo-cursor" data-vellum-cursor>
          <span class="vellum-cursor-ripple"></span>
          <svg viewBox="0 0 20 20" fill="none">
            <path d="M3.2 2.4 16.6 8.9c.7.34.64 1.36-.1 1.6l-5.3 1.72-2.25 5.1c-.32.72-1.36.67-1.6-.08L3.02 3.5c-.2-.64.45-1.22 1.08-.92Z" fill="#ffffff" stroke="#0d1b16" stroke-width="1.4" stroke-linejoin="round"></path>
          </svg>
        </div>
      </div>

      <span class="vellum-corner-arrow absolute bottom-5 right-5 grid h-12 w-12 place-items-center rounded-full bg-white text-[#08080e] transition-all duration-500 group-hover:rotate-45 group-hover:bg-violet group-hover:shadow-[0_0_30px_rgba(178,122,255,0.8)]" aria-hidden="true">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-right" aria-hidden="true">
          <path d="M7 7h10v10"></path>
          <path d="M7 17 17 7"></path>
        </svg>
      </span>
      <a class="vellum-preview-visit" href="${VELLUM_URL}" target="_blank" rel="noreferrer" aria-label="Open Vellum notebook" title="Open Vellum"></a>`;

    const miniApp = stage.querySelector(".vellum-mini-app");
    const newNoteBtn = stage.querySelector("[data-vellum-new-btn]");
    const notesTabBtn = stage.querySelector('.vellum-view-tab[data-vellum-view="notes"]');
    const canvasTabBtn = stage.querySelector('.vellum-view-tab[data-vellum-view="canvas"]');
    const world = stage.querySelector("[data-vellum-world]");
    const canvas = stage.querySelector(".vellum-mini-canvas");
    const canvasPanel = stage.querySelector('[data-vellum-panel="canvas"]');
    const notesPanel = stage.querySelector('[data-vellum-panel="notes"]');
    const noteListEl = stage.querySelector("[data-vellum-notelist]");
    const noteListCountEl = stage.querySelector("[data-notelist-count]");
    const readerCrumbEl = stage.querySelector("[data-reader-crumb]");
    const readerEl = stage.querySelector("[data-vellum-reader]");
    const svg = stage.querySelector(".vellum-mini-connections");
    const connectionLayer = stage.querySelector("[data-vellum-connection-layer]");
    const liveWireLayer = stage.querySelector("[data-vellum-live-wire-layer]");
    const statusEl = stage.querySelector("[data-vellum-status]");
    const counterEl = stage.querySelector("[data-vellum-counter]");
    const cursorEl = stage.querySelector("[data-vellum-cursor]");

    const createScreen = stage.querySelector("[data-vellum-create]");
    const createTitleBox = stage.querySelector("[data-create-title-box]");
    const createTitleText = stage.querySelector("[data-create-title-text]");
    const createCaret = stage.querySelector("[data-create-caret]");
    const createEmpty = stage.querySelector("[data-create-empty]");
    const createBlocks = stage.querySelector("[data-create-blocks]");
    const createTextVal = stage.querySelector("[data-create-text-val]");
    const createFnVal = stage.querySelector("[data-create-fn-val]");
    const createPriorityBox = stage.querySelector("[data-create-priority-box]");
    const createPriorityEl = stage.querySelector("[data-create-priority]");
    const createStatusBox = stage.querySelector("[data-create-status-box]");
    const createStatusEl = stage.querySelector("[data-create-status]");
    const createDateEl = stage.querySelector("[data-create-date]");
    const createTagPlus = stage.querySelector("[data-create-tag-plus]");
    const createTagEmpty = stage.querySelector("[data-create-tag-empty]");
    const createTagChip = stage.querySelector("[data-create-tag-chip]");
    const createSubmitBtn = stage.querySelector("[data-create-submit]");

    let activeView = "canvas";
    let activeNoteId = "big-ideas";
    let drawFrame = 0;

    const baseNotes = [
      {
        id: "big-ideas",
        status: "In Progress",
        priority: "Medium",
        title: "A little room for big ideas",
        body: "Start anywhere. See where it goes. Welcome to Vellum — a local-first notebook for the ideas on your mind.",
        formula: "sin(x)",
        tags: ["Ideas"],
        x: 5,
        y: 26,
        width: 32,
      },
      {
        id: "reading",
        status: "To Do",
        priority: "Low",
        title: "Notes from the reading corner",
        body: "Small observations add up. Follow your curiosity, leave room for questions, and come back to the notes that matter.",
        formula: "0.8*sin(x)",
        tags: ["Personal", "Research"],
        x: 39,
        y: 5,
        width: 31,
      },
      {
        id: "just-because",
        status: "To Do",
        priority: "Low",
        title: "Make something just because",
        body: "Sketch a room you want to be in. Build a tiny thing that makes you smile. Every good thought starts small.",
        formula: "cos(x)",
        tags: ["Personal"],
        x: 15,
        y: 63,
        width: 34,
      },
      {
        id: "good-bits",
        status: "Done",
        priority: "Medium",
        title: "Keep the good bits",
        body: "Connect related notes, add tags, switch between Notes and Canvas, and export a backup when your notebook matters.",
        formula: "sin(x) + 0.3*cos(2*x)",
        tags: ["Ideas"],
        x: 54,
        y: 63,
        width: 35,
      },
    ];

    const showcaseVariants = [
      {
        status: "In Progress",
        priority: "High",
        title: "What does curiosity look like?",
        body: "Start with sin(x). Plot a derivative, shade an integral, and watch a pattern emerge.",
        formula: "sin(x)",
        tags: ["Research"],
      },
      {
        status: "To Do",
        priority: "Medium",
        title: "Harmonic wave notebook",
        body: "Combine two frequencies on a graph block and trace roots & turning points.",
        formula: "sin(x) + 0.5*cos(2*x)",
        tags: ["Ideas"],
      },
    ];

    const notes = baseNotes.map((n) => ({ ...n, tags: [...n.tags] }));
    const connections = [
      { from: "big-ideas", to: "reading" },
      { from: "big-ideas", to: "just-because" },
      { from: "reading", to: "good-bits" },
    ];

    function slug(value) {
      return value.toLowerCase().replace(/\s+/g, "-");
    }

    function setStatus(message) {
      if (statusEl.textContent !== message) statusEl.textContent = message;
    }

    function updateCounter() {
      counterEl.textContent = `${notes.length} notes`;
    }

    // Compute local pixel coordinates inside miniApp (immune to 3D tilt & scroll)
    function getPointInApp(el, anchorX = 0.5, anchorY = 0.5) {
      let x = el.offsetWidth * anchorX;
      let y = el.offsetHeight * anchorY;
      let cur = el;
      while (cur && cur !== miniApp) {
        x += cur.offsetLeft;
        y += cur.offsetTop;
        cur = cur.offsetParent;
      }
      return { x, y };
    }

    function moveCursorTo(xPx, yPx, durationMs = 520) {
      if (durationMs <= 0) {
        cursorEl.classList.add("is-instant");
        cursorEl.style.left = `${xPx.toFixed(1)}px`;
        cursorEl.style.top = `${yPx.toFixed(1)}px`;
        void cursorEl.offsetWidth;
        cursorEl.classList.remove("is-instant");
        return;
      }
      cursorEl.style.setProperty("--cursor-ms", `${durationMs}ms`);
      cursorEl.style.left = `${xPx.toFixed(1)}px`;
      cursorEl.style.top = `${yPx.toFixed(1)}px`;
    }

    function moveCursorToElement(el, durationMs = 520, anchorX = 0.5, anchorY = 0.5) {
      if (!el) return;
      const pt = getPointInApp(el, anchorX, anchorY);
      moveCursorTo(pt.x, pt.y, durationMs);
    }

    function pulseCursorClick(targetEl = null) {
      cursorEl.classList.remove("is-rippling");
      cursorEl.classList.add("is-clicking");
      void cursorEl.offsetWidth;
      cursorEl.classList.add("is-rippling");
      if (targetEl) targetEl.classList.add("is-demo-pressed");
      window.setTimeout(() => {
        cursorEl.classList.remove("is-clicking");
        if (targetEl) targetEl.classList.remove("is-demo-pressed");
      }, 170);
    }

    function createCanvasCardElement(item, animateIn = false) {
      const card = document.createElement("article");
      card.className = `vellum-note-card${animateIn ? " is-entering" : ""}`;
      card.dataset.noteId = item.id;
      card.style.left = `${item.x}%`;
      card.style.top = `${item.y}%`;
      card.style.width = `${item.width}%`;

      const meta = document.createElement("div");
      meta.className = "vellum-card-meta";
      const statusPill = document.createElement("span");
      statusPill.className = `vellum-status-pill vellum-status-${slug(item.status)}`;
      statusPill.textContent = item.status;
      const priorityPill = document.createElement("span");
      priorityPill.className = `vellum-priority-pill vellum-priority-${item.priority.toLowerCase()}`;
      priorityPill.textContent = item.priority.toUpperCase();
      meta.append(statusPill, priorityPill);

      const title = document.createElement("h4");
      title.className = "vellum-card-title";
      title.textContent = item.title;

      const body = document.createElement("p");
      body.className = "vellum-card-body";
      body.textContent = item.body;

      const more = document.createElement("button");
      more.className = "vellum-read-more";
      more.type = "button";
      more.textContent = "Read more...";

      const tags = document.createElement("div");
      tags.className = "vellum-card-tags";
      for (const value of item.tags) {
        const tag = document.createElement("span");
        tag.className = `vellum-tag-chip vellum-tag-${slug(value)}`;
        tag.textContent = value.toUpperCase();
        tags.append(tag);
      }

      const actions = document.createElement("div");
      actions.className = "vellum-card-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.dataset.cardAction = "edit";
      edit.disabled = true;
      edit.textContent = "Edit";

      const remove = document.createElement("button");
      remove.type = "button";
      remove.dataset.cardAction = "delete";
      remove.textContent = "Delete";

      actions.append(edit, remove);
      card.append(meta, title, body, more, tags, actions);
      return card;
    }

    function drawConnections() {
      svg.setAttribute("viewBox", `0 0 ${Math.max(world.clientWidth, 1)} ${Math.max(world.clientHeight, 1)}`);
      connectionLayer.replaceChildren();
      for (const connection of connections) {
        const from = world.querySelector(`[data-note-id="${connection.from}"]`);
        const to = world.querySelector(`[data-note-id="${connection.to}"]`);
        if (!from || !to) continue;
        const fromX = from.offsetLeft + from.offsetWidth / 2;
        const fromY = from.offsetTop + from.offsetHeight / 2;
        const toX = to.offsetLeft + to.offsetWidth / 2;
        const toY = to.offsetTop + to.offsetHeight / 2;
        let x1 = fromX;
        let y1 = fromY;
        let x2 = toX;
        let y2 = toY;
        let pathData;
        if (Math.abs(toX - fromX) >= Math.abs(toY - fromY)) {
          const direction = toX >= fromX ? 1 : -1;
          x1 = from.offsetLeft + (direction > 0 ? from.offsetWidth : 0);
          x2 = to.offsetLeft + (direction > 0 ? 0 : to.offsetWidth);
          pathData = `M ${x1} ${y1} H ${(x1 + x2) / 2} V ${y2} H ${x2}`;
        } else {
          const direction = toY >= fromY ? 1 : -1;
          y1 = from.offsetTop + (direction > 0 ? from.offsetHeight : 0);
          y2 = to.offsetTop + (direction > 0 ? 0 : to.offsetHeight);
          pathData = `M ${x1} ${y1} V ${(y1 + y2) / 2} H ${x2} V ${y2}`;
        }
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.classList.add("vellum-connection-line");
        if (connection.highlight) path.classList.add("is-Highlighted");
        if (connection.fading) path.classList.add("is-fading-out");
        path.setAttribute("d", pathData);
        path.setAttribute("marker-end", `url(#${arrowId})`);
        connectionLayer.append(path);
      }
    }

    function scheduleConnectionDraw() {
      if (drawFrame) return;
      drawFrame = window.requestAnimationFrame(() => {
        drawFrame = 0;
        drawConnections();
      });
    }

    function renderNotesView(animateCurve = false) {
      stage.querySelector('[data-folder-count="all"]').textContent = String(notes.length);
      stage.querySelector('[data-folder-count="unfiled"]').textContent = String(notes.length);
      stage.querySelector('[data-folder-count="ideas"]').textContent = String(
        notes.filter((n) => n.tags.some((t) => t.toLowerCase() === "ideas")).length,
      );
      stage.querySelector('[data-folder-count="research"]').textContent = String(
        notes.filter((n) => n.tags.some((t) => t.toLowerCase() === "research")).length,
      );
      noteListCountEl.textContent = `${notes.length} notes`;

      noteListEl.replaceChildren();
      const ordered = [
        ...notes.filter((n) => n.id === activeNoteId),
        ...notes.filter((n) => n.id !== activeNoteId),
      ];
      for (const item of ordered) {
        const card = document.createElement("div");
        card.className = `vellum-notelist-item${item.id === activeNoteId ? " is-active" : ""}`;
        card.innerHTML = `
          <div class="vellum-notelist-item-title"></div>
          <div class="vellum-notelist-item-body"></div>
          <div class="vellum-notelist-item-meta"><span>Dec 7 · Unfiled</span><span></span></div>`;
        card.querySelector(".vellum-notelist-item-title").textContent = `📄 ${item.title}`;
        card.querySelector(".vellum-notelist-item-body").textContent = item.body;
        card.querySelector(".vellum-notelist-item-meta span:last-child").textContent = item.status;
        noteListEl.append(card);
      }

      readerEl.replaceChildren();
      const selected = notes.find((n) => n.id === activeNoteId) || notes[0];
      if (!selected) return;

      readerCrumbEl.textContent = selected.title;
      const head = document.createElement("div");
      head.className = "vellum-reader-note-head";
      const h4 = document.createElement("h4");
      h4.textContent = selected.title;
      const p = document.createElement("p");
      p.textContent = selected.body;
      head.append(h4, p);

      const seed = Math.max(0, notes.indexOf(selected));
      const coords = buildGraphWavePoints(seed);
      const wavePath = coords
        .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(" ");

      const graph = document.createElement("div");
      graph.className = "vellum-graph-block";
      graph.innerHTML = `
        <div class="vellum-graph-eyebrow">
          <span>⠿ GRAPH</span>
          <span>Function of x</span>
        </div>
        <div class="vellum-graph-formula-row">
          <span class="vellum-graph-swatch"></span>
          <span></span>
        </div>
        <div class="vellum-graph-pills">
          <span>Σ Integral</span>
          <span>f' Derivative</span>
          <span>f'' 2nd derivative</span>
          <span>Roots &amp; turning points</span>
        </div>
        <div class="vellum-graph-plot">
          <svg viewBox="0 0 220 54" preserveAspectRatio="none">
            <g stroke="currentColor" stroke-opacity="0.09" stroke-width="0.7">
              <line x1="0" y1="13.5" x2="220" y2="13.5"></line>
              <line x1="0" y1="27" x2="220" y2="27" stroke-opacity="0.18"></line>
              <line x1="0" y1="40.5" x2="220" y2="40.5"></line>
              <line x1="44" y1="0" x2="44" y2="54"></line>
              <line x1="88" y1="0" x2="88" y2="54"></line>
              <line x1="132" y1="0" x2="132" y2="54"></line>
              <line x1="176" y1="0" x2="176" y2="54"></line>
            </g>
            <path class="vellum-graph-curve${animateCurve ? " is-drawing" : ""}" d="${wavePath}" fill="none" stroke="#4f86f7" stroke-width="1.8" stroke-linecap="round"></path>
            <circle data-graph-tracer cx="${coords[0].x}" cy="${coords[0].y}" r="2.6" fill="#4f86f7"></circle>
          </svg>
        </div>`;
      graph.querySelector(".vellum-graph-formula-row span:last-child").textContent =
        selected.formula || "sin(x)";
      readerEl.append(head, graph);
      return { coords, tracer: graph.querySelector("[data-graph-tracer]") };
    }

    function syncAllViews() {
      for (const card of world.querySelectorAll(".vellum-note-card")) {
        card.classList.toggle("is-selected", card.dataset.noteId === activeNoteId);
      }
      updateCounter();
      renderNotesView(false);
      scheduleConnectionDraw();
    }

    function setView(nextView) {
      activeView = nextView;
      canvasPanel.classList.toggle("is-hidden-panel", activeView !== "canvas");
      notesPanel.classList.toggle("is-hidden-panel", activeView !== "notes");
      notesTabBtn.classList.toggle("is-active", activeView === "notes");
      canvasTabBtn.classList.toggle("is-active", activeView === "canvas");
      if (activeView === "canvas") {
        scheduleConnectionDraw();
      }
    }

    // Populate initial 4 notes
    for (const item of notes) {
      world.append(createCanvasCardElement(item, false));
    }
    syncAllViews();

    // =========================================================================
    // CHOREOGRAPHED 60FPS AUTONOMOUS SHOWCASE LOOP
    // =========================================================================
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = new Set();
    let rafId = 0;
    let running = false;
    let cycleIndex = 0;

    function later(fn, delayMs) {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (running && stage.isConnected) fn();
      }, delayMs);
      timers.add(id);
    }

    function runTween(durationMs, onFrame, onComplete) {
      cancelAnimationFrame(rafId);
      const start = performance.now();
      const tick = (now) => {
        if (!running || !stage.isConnected) return;
        const raw = Math.max(0, Math.min(1, (now - start) / durationMs));
        onFrame(easeInOutCubic(raw), raw);
        if (raw < 1) {
          rafId = requestAnimationFrame(tick);
        } else if (onComplete) {
          onComplete();
        }
      };
      rafId = requestAnimationFrame(tick);
    }

    function resetToBaseBoard() {
      cancelAnimationFrame(rafId);
      liveWireLayer.replaceChildren();
      createScreen.classList.remove("is-open");

      notes.splice(
        0,
        notes.length,
        ...baseNotes.map((n) => ({ ...n, tags: [...n.tags] })),
      );
      connections.splice(
        0,
        connections.length,
        { from: "big-ideas", to: "reading" },
        { from: "big-ideas", to: "just-because" },
        { from: "reading", to: "good-bits" },
      );

      world.querySelectorAll(".vellum-note-card").forEach((el) => el.remove());
      for (const item of notes) {
        world.append(createCanvasCardElement(item, false));
      }
      activeNoteId = "big-ideas";
      setView("canvas");
      syncAllViews();
    }

    function stopShowcase() {
      running = false;
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      cancelAnimationFrame(rafId);
      resetToBaseBoard();
    }

    function runCycle() {
      if (!running || !stage.isConnected) return;

      const variant = showcaseVariants[cycleIndex % showcaseVariants.length];
      const newNoteId = `showcase-note-${cycleIndex}`;
      cycleIndex += 1;

      const createdNote = {
        id: newNoteId,
        status: variant.status,
        priority: variant.priority,
        title: variant.title,
        body: variant.body,
        formula: variant.formula,
        tags: [...variant.tags],
        x: 72,
        y: 36,
        width: 24,
      };

      // Step 1: Glide cursor to "+ New note" and open full-window Create Note screen (image-4)
      setStatus("Ready · click anywhere to open Vellum.");
      later(() => {
        moveCursorToElement(newNoteBtn, 520, 0.5, 0.55);
      }, 320);

      later(() => {
        pulseCursorClick(newNoteBtn);
        // Reset Create Note screen to clean image-4 state
        createTitleBox.classList.remove("is-focused");
        createTitleText.textContent = "What needs doing?";
        createTitleText.classList.add("vellum-create-title-placeholder");
        createCaret.hidden = true;
        createEmpty.hidden = false;
        createBlocks.hidden = true;
        createTextVal.textContent = createdNote.body;
        createFnVal.textContent = createdNote.formula;
        createPriorityEl.textContent = "Medium";
        createStatusEl.textContent = "To Do";
        createDateEl.textContent = "dd-mm-yyyy";
        createPriorityBox.classList.remove("is-updated");
        createStatusBox.classList.remove("is-updated");
        createTagEmpty.hidden = false;
        createTagChip.hidden = true;
        createTagChip.textContent = createdNote.tags[0].toUpperCase();
        createScreen.classList.add("is-open");
        setStatus("Creating a new note...");
      }, 900);

      // Step 2: Focus Title input & type title smoothly
      later(() => {
        moveCursorToElement(createTitleBox, 420, 0.28, 0.55);
      }, 1180);

      later(() => {
        pulseCursorClick(createTitleBox);
        createTitleBox.classList.add("is-focused");
        createTitleText.textContent = "";
        createTitleText.classList.remove("vellum-create-title-placeholder");
        createCaret.hidden = false;

        const chars = [...createdNote.title];
        const stepMs = Math.max(16, Math.floor(560 / chars.length));
        chars.forEach((_, idx) => {
          later(() => {
            createTitleText.textContent = createdNote.title.slice(0, idx + 1);
          }, (idx + 1) * stepMs);
        });
      }, 1620);

      // Step 3: Populate TEXT + GRAPH blocks (image-5) + sidebar metadata & tag
      later(() => {
        createEmpty.hidden = true;
        createBlocks.hidden = false;
        createPriorityEl.textContent = createdNote.priority;
        createStatusEl.textContent = createdNote.status;
        createDateEl.textContent = "07-12-2026";
        createPriorityBox.classList.add("is-updated");
        createStatusBox.classList.add("is-updated");
        moveCursorToElement(createTagPlus, 380, 0.5, 0.5);
      }, 2420);

      later(() => {
        pulseCursorClick(createTagPlus);
        createTagEmpty.hidden = true;
        createTagChip.hidden = false;
      }, 2840);

      // Step 4: Glide cursor to mint "Create note" button and submit
      later(() => {
        moveCursorToElement(createSubmitBtn, 460, 0.5, 0.55);
      }, 3180);

      later(() => {
        pulseCursorClick(createSubmitBtn);
      }, 3680);

      later(() => {
        createCaret.hidden = true;
        createScreen.classList.remove("is-open");
        notes.push(createdNote);
        activeNoteId = createdNote.id;
        const cardEl = createCanvasCardElement(createdNote, true);
        world.append(cardEl);
        syncAllViews();
        setStatus("Note added to canvas.");
      }, 3880);

      // Step 5: Pull a live connection wire from "Notes from the reading corner" -> new note!
      later(() => {
        const fromCard = world.querySelector('[data-note-id="reading"]');
        if (fromCard) moveCursorToElement(fromCard, 460, 0.98, 0.5);
        setStatus("Connecting related notes...");
      }, 4350);

      later(() => {
        const fromCard = world.querySelector('[data-note-id="reading"]');
        const toCard = world.querySelector(`[data-note-id="${newNoteId}"]`);
        if (!fromCard || !toCard) return;

        pulseCursorClick();
        const startWorldX = fromCard.offsetLeft + fromCard.offsetWidth;
        const startWorldY = fromCard.offsetTop + fromCard.offsetHeight * 0.5;
        const endWorldX = toCard.offsetLeft;
        const endWorldY = toCard.offsetTop + toCard.offsetHeight * 0.45;

        const startAppPt = getPointInApp(fromCard, 1, 0.5);
        const endAppPt = getPointInApp(toCard, 0.04, 0.45);

        const wire = document.createElementNS("http://www.w3.org/2000/svg", "path");
        wire.classList.add("vellum-live-wire");
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.classList.add("vellum-wire-dot");
        dot.setAttribute("r", "2.8");
        liveWireLayer.replaceChildren(wire, dot);

        runTween(
          760,
          (eased) => {
            const cx = startWorldX + (endWorldX - startWorldX) * eased;
            const cy = startWorldY + (endWorldY - startWorldY) * eased;
            const midX = (startWorldX + cx) / 2;
            wire.setAttribute("d", `M ${startWorldX} ${startWorldY} C ${midX} ${startWorldY}, ${midX} ${cy}, ${cx} ${cy}`);
            dot.setAttribute("cx", cx.toFixed(1));
            dot.setAttribute("cy", cy.toFixed(1));

            const appX = startAppPt.x + (endAppPt.x - startAppPt.x) * eased;
            const appY = startAppPt.y + (endAppPt.y - startAppPt.y) * eased;
            moveCursorTo(appX, appY, 0);
          },
          () => {
            liveWireLayer.replaceChildren();
            toCard.classList.add("is-connect-target");
            connections.push(
              { from: "reading", to: newNoteId, highlight: true },
              { from: newNoteId, to: "good-bits", highlight: true },
            );
            drawConnections();
            later(() => toCard.classList.remove("is-connect-target"), 360);
            setStatus("Connected ideas on the canvas.");
          },
        );
      }, 4850);

      // Step 6: Grab & drag the connected note smoothly across the canvas at 60fps
      later(() => {
        const toCard = world.querySelector(`[data-note-id="${newNoteId}"]`);
        if (toCard) moveCursorToElement(toCard, 360, 0.5, 0.35);
      }, 5820);

      later(() => {
        const toCard = world.querySelector(`[data-note-id="${newNoteId}"]`);
        if (!toCard) return;
        toCard.classList.add("is-dragging");
        setStatus("Arranging notes on the freeform canvas...");

        const startX = createdNote.x; // 72
        const startY = createdNote.y; // 36
        const wayX = 68;
        const wayY = 14;
        const finalX = 73;
        const finalY = 26;

        runTween(
          1250,
          (eased) => {
            // Smooth quadratic Bezier drag arc through (wayX, wayY) to (finalX, finalY)
            const u = 1 - eased;
            const curX = u * u * startX + 2 * u * eased * wayX + eased * eased * finalX;
            const curY = u * u * startY + 2 * u * eased * wayY + eased * eased * finalY;
            createdNote.x = curX;
            createdNote.y = curY;
            toCard.style.left = `${curX.toFixed(2)}%`;
            toCard.style.top = `${curY.toFixed(2)}%`;
            drawConnections();

            const pt = getPointInApp(toCard, 0.5, 0.35);
            moveCursorTo(pt.x, pt.y, 0);
          },
          () => {
            toCard.classList.remove("is-dragging");
            for (const c of connections) c.highlight = false;
            drawConnections();
          },
        );
      }, 6220);

      // Step 7: Switch to "Notes" tab (image-3) and trace sin(x) graph smoothly
      later(() => {
        moveCursorToElement(notesTabBtn, 480, 0.5, 0.55);
      }, 7700);

      later(() => {
        pulseCursorClick(notesTabBtn);
        activeNoteId = newNoteId;
        setView("notes");
        const graphRef = renderNotesView(true);
        setStatus("Notes view · inspecting rich text & sin(x) graph.");

        if (graphRef?.tracer && graphRef.coords.length) {
          const pts = graphRef.coords;
          later(() => {
            runTween(1450, (eased) => {
              const idx = Math.max(0, Math.min(pts.length - 1, Math.floor(eased * (pts.length - 1))));
              graphRef.tracer.setAttribute("cx", pts[idx].x.toFixed(1));
              graphRef.tracer.setAttribute("cy", pts[idx].y.toFixed(1));
            });
          }, 220);
        }
      }, 8220);

      // Step 8: Switch back to "Canvas" tab
      later(() => {
        moveCursorToElement(canvasTabBtn, 460, 0.5, 0.55);
      }, 10350);

      later(() => {
        pulseCursorClick(canvasTabBtn);
        setView("canvas");
        setStatus("Canvas view · connected workspace.");
      }, 10850);

      // Step 9: Glide cursor to "Delete" on the showcase note and dissolve it seamlessly
      later(() => {
        const deleteBtn = world.querySelector(
          `[data-note-id="${newNoteId}"] [data-card-action="delete"]`,
        );
        if (deleteBtn) moveCursorToElement(deleteBtn, 500, 0.5, 0.5);
      }, 11300);

      later(() => {
        const cardEl = world.querySelector(`[data-note-id="${newNoteId}"]`);
        const deleteBtn = cardEl?.querySelector('[data-card-action="delete"]');
        pulseCursorClick(deleteBtn);

        if (cardEl) cardEl.classList.add("is-deleting");
        for (const c of connections) {
          if (c.from === newNoteId || c.to === newNoteId) c.fading = true;
        }
        drawConnections();
        setStatus("Note deleted · tidy board.");
      }, 11850);

      later(() => {
        const idx = notes.findIndex((n) => n.id === newNoteId);
        if (idx !== -1) notes.splice(idx, 1);
        for (let i = connections.length - 1; i >= 0; i -= 1) {
          if (connections[i].from === newNoteId || connections[i].to === newNoteId) {
            connections.splice(i, 1);
          }
        }
        world.querySelector(`[data-note-id="${newNoteId}"]`)?.remove();
        activeNoteId = "big-ideas";
        syncAllViews();

        // Rest cursor gently in open canvas space before next seamless cycle
        const restCard = world.querySelector('[data-note-id="reading"]');
        if (restCard) {
          const pt = getPointInApp(restCard, 0.5, 1.35);
          moveCursorTo(pt.x, pt.y, 560);
        }
      }, 12260);

      later(runCycle, 13200);
    }

    if (!reducedMotion && "IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          if (visible && !running) {
            running = true;
            resetToBaseBoard();
            runCycle();
          } else if (!visible && running) {
            stopShowcase();
          }
        },
        { threshold: 0.15 },
      ).observe(stage);
    } else {
      resetToBaseBoard();
    }

    if ("ResizeObserver" in window) new ResizeObserver(scheduleConnectionDraw).observe(canvas);
    window.requestAnimationFrame(drawConnections);
    return stage;
  }

  function syncTagPills(tagRow, desiredTags) {
    if (!tagRow) return;
    const baseChip = tagRow.querySelector("span:not([data-enhanced-tag])") || tagRow.firstElementChild;
    if (!baseChip) return;
    const reactChips = [...tagRow.querySelectorAll(":scope > span:not([data-enhanced-tag])")];
    const extraChips = [...tagRow.querySelectorAll(":scope > span[data-enhanced-tag]")];

    for (let i = 0; i < reactChips.length; i += 1) {
      if (i < desiredTags.length) {
        reactChips[i].style.display = "";
        if (reactChips[i].textContent.trim() !== desiredTags[i]) {
          reactChips[i].textContent = desiredTags[i];
        }
      } else {
        reactChips[i].style.display = "none";
      }
    }

    for (let i = reactChips.length; i < desiredTags.length; i += 1) {
      const extraIdx = i - reactChips.length;
      let chip = extraChips[extraIdx];
      if (!chip) {
        chip = baseChip.cloneNode(false);
        chip.style.display = "";
        chip.dataset.enhancedTag = "true";
        tagRow.append(chip);
      }
      if (chip.textContent.trim() !== desiredTags[i]) chip.textContent = desiredTags[i];
    }

    for (let j = Math.max(0, desiredTags.length - reactChips.length); j < extraChips.length; j += 1) {
      extraChips[j].remove();
    }
  }

  function updateProjectCards(app) {
    for (const card of app.querySelectorAll("article")) {
      const heading = card.querySelector("h3");
      if (!heading) continue;
      const name = heading.textContent.trim();

      // O(n)ix Studio card: "LEARN WHILE BUILD" eyebrow + "Productivity" tag
      if (name === "O(n)ix Studio") {
        const description = card.querySelector("p");
        const tagRow = description?.nextElementSibling;
        syncTagPills(tagRow, ONIX_TAGS);
        const eyebrow = heading.previousElementSibling?.querySelector(".mono-label");
        if (eyebrow && eyebrow.textContent.trim() !== "LEARN WHILE BUILD") {
          eyebrow.textContent = "LEARN WHILE BUILD";
        }
        continue;
      }

      // Vellum card
      if (!["Task Board", "Vellum"].includes(name)) continue;
      const description = card.querySelector("p");
      const previewLink = card.querySelector('a[aria-label^="Open "]');
      if (!description || !previewLink) continue;

      if (name !== "Vellum") heading.textContent = "Vellum";
      if (description.textContent !== VELLUM_DESCRIPTION) description.textContent = VELLUM_DESCRIPTION;

      const metadata = heading.previousElementSibling;
      const category = metadata?.querySelector(".mono-label");
      if (category && category.textContent.trim() !== "Local-first notebook") {
        category.textContent = "Local-first notebook";
      }
      const status = metadata?.querySelector(".text-mint");
      const statusText = status && [...status.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
      if (statusText && statusText.nodeValue.trim() !== "Desktop + Android") {
        statusText.nodeValue = "Desktop + Android";
      }

      syncTagPills(description.nextElementSibling, VELLUM_TAGS);

      previewLink.classList.add("vellum-project-preview");
      previewLink.setAttribute("aria-hidden", "true");
      previewLink.href = VELLUM_URL;
      previewLink.setAttribute("tabindex", "-1");
      const projectShell = previewLink.parentElement;
      projectShell.classList.add("vellum-project-shell");
      projectShell.classList.toggle("is-flipped", previewLink.classList.contains("lg:order-2"));

      for (const link of card.querySelectorAll("a")) {
        if (link.getAttribute("href") !== VELLUM_URL) link.setAttribute("href", VELLUM_URL);
      }

      if (!projectShell.querySelector("[data-vellum-app-preview]")) {
        projectShell.append(createVellumPreview());
      }

      const actionLink = [...card.querySelectorAll("a")].find(
        (link) => link !== previewLink && !link.classList.contains("vellum-preview-visit"),
      );
      const actionText = actionLink && [...actionLink.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
      if (actionText && actionText.nodeValue.trim() !== "Get the app") {
        actionText.nodeValue = "Get the app";
      }
      const actionSvg = actionLink?.querySelector("svg");
      if (actionSvg && actionSvg.dataset.vellumDownloadIcon !== "true") {
        actionSvg.dataset.vellumDownloadIcon = "true";
        actionSvg.setAttribute("class", "lucide lucide-download");
        actionSvg.innerHTML =
          '<path d="M12 15V3"></path><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><path d="m7 10 5 5 5-5"></path>';
      }
    }
  }

  async function updateProjectData(app) {
    const bundleScript = [...document.querySelectorAll('script[type="module"][src]')].find((s) =>
      s.getAttribute("src")?.includes("/assets/index-"),
    );
    if (!bundleScript?.src) return;
    try {
      const { a: projectTypes, p: projects } = await import(bundleScript.src);
      const onix = projects.find((item) => item.id === "onix");
      if (onix) {
        onix.type = [...ONIX_TAGS];
      }
      const vellum = projects.find((item) => item.id === "task");
      if (vellum) {
        Object.assign(vellum, {
          name: "Vellum",
          description: VELLUM_DESCRIPTION,
          visitLink: VELLUM_URL,
          type: [...VELLUM_TAGS, ...HIDDEN_FILTER_TYPES],
        });
      }
      const desiredOrder = ["Desktop app", "Developer tools", "Android app", "Productivity"];
      const available = new Set(
        projects.flatMap((item) => item.type).filter((t) => !HIDDEN_FILTER_TYPES.includes(t)),
      );
      const updatedTypes = [
        ...desiredOrder.filter((t) => available.has(t)),
        ...[...available].filter((t) => !desiredOrder.includes(t)),
      ];
      projectTypes.splice(0, projectTypes.length, ...updatedTypes);
      updateProjectCards(app);
    } catch {
      updateProjectCards(app);
    }
  }

  function updateProjectFilters(app) {
    const filterGroup = app.querySelector('[aria-label="Project category"]');
    if (!filterGroup) return;
    for (const button of filterGroup.querySelectorAll("button")) {
      const label = button.querySelector(".relative");
      if (label && label.textContent.trim() === "Web app") {
        label.textContent = "Android app";
      }
    }
  }

  function observeProjectCards() {
    const app = document.getElementById("root");
    if (!app) return;
    let updateScheduled = false;
    const scheduleUpdate = () => {
      if (updateScheduled) return;
      updateScheduled = true;
      window.requestAnimationFrame(() => {
        updateScheduled = false;
        updateProjectCards(app);
        updateProjectFilters(app);
      });
    };
    new MutationObserver(scheduleUpdate).observe(app, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    updateProjectCards(app);
    updateProjectFilters(app);
    updateProjectData(app);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeProjectCards, { once: true });
  } else {
    observeProjectCards();
  }
})();
