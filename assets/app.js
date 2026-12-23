(() => {
  const rootPrefix = document.documentElement.dataset.root || '';
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(rootPrefix + 'sw.js').catch(() => {});
    });
  }
  const moreBtn = document.getElementById('more-btn');
  const moreMenu = document.getElementById('more-menu');
  const searchBox = document.getElementById('search-box');
  const mobileSearchBtn = document.getElementById('mobile-search-btn');
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  const searchResults = document.getElementById('search-results');

  let gamesCache = null;
  let loadingGames = null;

  function loadGames() {
    if (gamesCache) return Promise.resolve(gamesCache);
    if (!loadingGames) {
      loadingGames = fetch(rootPrefix + 'assets/games.json')
        .then((r) => r.json())
        .then((data) => {
          gamesCache = data;
          return data;
        })
        .catch(() => []);
    }
    return loadingGames;
  }

  // More dropdown
  if (moreBtn && moreMenu) {
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = moreBtn.getAttribute('aria-expanded') === 'true';
      moreBtn.setAttribute('aria-expanded', String(!open));
      moreMenu.hidden = open;
    });
    document.addEventListener('click', (e) => {
      if (!moreMenu.hidden && !moreMenu.contains(e.target) && !moreBtn.contains(e.target)) {
        moreBtn.setAttribute('aria-expanded', 'false');
        moreMenu.hidden = true;
      }
    });
  }

  // Mobile search toggle
  if (mobileSearchBtn && searchBox && searchInput) {
    mobileSearchBtn.addEventListener('click', () => {
      const open = searchBox.classList.toggle('is-open');
      if (open) {
        searchInput.focus();
        loadGames();
      }
    });
  }

  const QUICK_TAGS = [
    { slug: 'two-player-games', label: '2 Player' },
    { slug: 'popular-games', label: 'Popular' },
    { slug: 'car-games', label: 'Car' },
    { slug: 'sports-games', label: 'Sports' },
    { slug: 'puzzle-games', label: 'Puzzle' },
    { slug: 'shooting-games', label: 'Shooting' },
  ];

  const RECOMMENDED_SLUGS = [
    'rooftop-snipers-2',
    'basketball-legends',
    'boxing-random',
    'getaway-shootout',
    'house-of-hazards',
    'fireboy-and-watergirl-1-forest-temple',
  ];

  const FLAME_SVG =
    '<svg class="search-flame" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>';
  const MINI_PLAY_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6,4 20,12 6,20"></polygon></svg>';

  let activeSearchIdx = -1;
  let currentMatches = [];

  function highlightMatch(name, q) {
    if (!q) return escapeHtml(name);
    const idx = name.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return escapeHtml(name);
    return (
      escapeHtml(name.slice(0, idx)) +
      `<mark>${escapeHtml(name.slice(idx, idx + q.length))}</mark>` +
      escapeHtml(name.slice(idx + q.length))
    );
  }

  function updateActiveItem() {
    if (!searchResults) return;
    const links = searchResults.querySelectorAll('.search-item');
    links.forEach((el, i) => el.classList.toggle('is-active', i === activeSearchIdx));
  }

  // Instant search + default recommendations dropdown (matching 2playeronline polish)
  function renderSearch(query) {
    if (!searchResults) return;
    const trimmed = query.trim();
    const q = trimmed.toLowerCase();
    activeSearchIdx = -1;

    loadGames().then((list) => {
      if (!q) {
        const bySlug = new Map(list.map((g) => [g.s, g]));
        const recs = RECOMMENDED_SLUGS.map((s) => bySlug.get(s)).filter(Boolean);
        currentMatches = recs.length ? recs : list.filter((g) => g.d === 1).slice(0, 6);

        const tagsHtml = QUICK_TAGS.map(
          (t) =>
            `<a class="search-tag" href="${rootPrefix}category/${t.slug}.html">${escapeHtml(t.label)}</a>`
        ).join('');
        const recHtml = currentMatches
          .map(
            (g) =>
              `<a class="search-item" href="${rootPrefix}play/${g.s}.html">` +
              `<img src="${rootPrefix}assets/thumbs/class-${g.i}.jpg" alt="" width="48" height="48" loading="eager">` +
              `<span class="search-item-info"><span class="search-item-name">${escapeHtml(g.n)}</span></span>` +
              `<span class="search-item-play" aria-hidden="true">${MINI_PLAY_SVG}</span>` +
              `</a>`
          )
          .join('');
        searchResults.innerHTML =
          `<div class="search-tags">${tagsHtml}</div>` +
          `<div class="search-head"><span class="search-head-label">${FLAME_SVG}Popular Games</span></div>` +
          `<div class="search-list is-grid">${recHtml}</div>`;
        searchResults.hidden = false;
        return;
      }

      const starts = [];
      const contains = [];
      for (let i = 0; i < list.length; i++) {
        const g = list[i];
        const lower = g.n.toLowerCase();
        if (lower.startsWith(q)) starts.push(g);
        else if (lower.includes(q) || g.s.includes(q)) contains.push(g);
      }
      currentMatches = [...starts, ...contains].slice(0, 10);

      if (!currentMatches.length) {
        searchResults.innerHTML =
          `<div class="search-head"><span class="search-head-label">Search Results</span><em>0</em></div>` +
          `<div class="search-empty">No games found for "${escapeHtml(trimmed)}".</div>`;
      } else {
        const itemsHtml = currentMatches
          .map(
            (g) =>
              `<a class="search-item" href="${rootPrefix}play/${g.s}.html">` +
              `<img src="${rootPrefix}assets/thumbs/class-${g.i}.jpg" alt="" width="48" height="48" loading="eager">` +
              `<span class="search-item-info"><span class="search-item-name">${highlightMatch(g.n, trimmed)}</span></span>` +
              `<span class="search-item-play" aria-hidden="true">${MINI_PLAY_SVG}</span>` +
              `</a>`
          )
          .join('');
        searchResults.innerHTML =
          `<div class="search-head"><span class="search-head-label">Search Results</span><em>${currentMatches.length}</em></div>` +
          `<div class="search-list">${itemsHtml}</div>`;
      }
      searchResults.hidden = false;
    });
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  if (searchInput && searchResults) {
    searchInput.addEventListener('focus', () => {
      renderSearch(searchInput.value);
    });
    searchInput.addEventListener('click', () => {
      if (searchResults.hidden) renderSearch(searchInput.value);
    });
    searchInput.addEventListener('input', () => {
      if (searchClear) searchClear.hidden = !searchInput.value;
      renderSearch(searchInput.value);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (!currentMatches.length || searchResults.hidden) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeSearchIdx = (activeSearchIdx + 1) % currentMatches.length;
        updateActiveItem();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeSearchIdx = activeSearchIdx <= 0 ? currentMatches.length - 1 : activeSearchIdx - 1;
        updateActiveItem();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const target = currentMatches[activeSearchIdx >= 0 ? activeSearchIdx : 0];
        if (target) window.location.href = `${rootPrefix}play/${target.s}.html`;
      }
    });
    if (searchClear) {
      searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchClear.hidden = true;
        renderSearch('');
        searchInput.focus();
      });
    }
    document.addEventListener('click', (e) => {
      if (!searchResults.hidden && searchBox && !searchBox.contains(e.target)) {
        searchResults.hidden = true;
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (moreBtn && moreMenu && !moreMenu.hidden) {
        moreBtn.setAttribute('aria-expanded', 'false');
        moreMenu.hidden = true;
      }
      if (searchResults && !searchResults.hidden) {
        searchResults.hidden = true;
      }
    }
  });

  // Random 2P game button
  document.querySelectorAll('[data-random-2p]').forEach((btn) => {
    btn.addEventListener('click', () => {
      loadGames().then((list) => {
        const twoP = list.filter((g) => g.d === 1);
        const pool = twoP.length ? twoP : list;
        if (!pool.length) return;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        window.location.href = `${rootPrefix}play/${pick.s}.html`;
      });
    });
  });

  // Progressive grid reveal for large categories
  const loadMoreBtn = document.getElementById('load-more-btn');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      const hidden = document.querySelectorAll('.game-card.is-hidden');
      const step = 42;
      const revealCount = Math.min(step, hidden.length);
      for (let i = 0; i < revealCount; i++) {
        hidden[i].classList.remove('is-hidden');
        hidden[i].hidden = false;
      }
      const left = hidden.length - revealCount;
      if (left <= 0) {
        loadMoreBtn.parentElement.hidden = true;
      } else {
        const baseLabel = loadMoreBtn.dataset.label || 'Load More';
        loadMoreBtn.textContent = `${baseLabel} (${left})`;
      }
    });
  }

  // Game player page interactive cyber-neon effects & controls
  const playerShell = document.getElementById('player-shell');
  const playerStage = document.getElementById('player-stage');
  const playNowBtn = document.getElementById('play-now-btn');
  const playBtnText = document.getElementById('play-btn-text');
  const coverPosterBtn = document.getElementById('cover-poster-btn');
  const neonLights = document.getElementById('neon-lights');
  const stageSparks = document.getElementById('stage-sparks');
  const stageGreeting = document.getElementById('stage-greeting');
  const fxAmbientBtn = document.getElementById('fx-ambient-btn');
  const fxSparksBtn = document.getElementById('fx-sparks-btn');
  const fsBtn = document.getElementById('fs-btn');
  const reloadBtn = document.getElementById('reload-btn');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NEON_COLORS = ['#22d3ee', '#38bdf8', '#fb923c', '#facc15'];

  function readPref(key, fallback) {
    try {
      const v = localStorage.getItem('tpo-' + key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  }
  function savePref(key, val) {
    try {
      localStorage.setItem('tpo-' + key, JSON.stringify(val));
    } catch {}
  }

  function makeParticles(el, count, setup) {
    if (!el) return;
    el.replaceChildren();
    for (let i = 0; i < count; i++) {
      const node = document.createElement('i');
      setup(node, i);
      el.appendChild(node);
    }
  }

  function initSparkRidge(container) {
    if (!container) return;
    const ridge = container.querySelector('.spark-ridge');
    makeParticles(ridge, 28, (b, i) => {
      const w = 3 + Math.random() * 6;
      const h = 2 + Math.random() * 3;
      b.style.cssText =
        `left:${(i * 3.55).toFixed(2)}%;top:${(Math.random() * 4).toFixed(1)}px;` +
        `width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;` +
        `color:${NEON_COLORS[i % NEON_COLORS.length]};opacity:0.85;`;
    });
  }

  function scatterSparks(container, pointer) {
    if (!container || !playerStage || playerStage.classList.contains('is-calm') || reduceMotion) return;
    const ridge = container.querySelector('.spark-ridge');
    if (!ridge) return;
    const rect = ridge.getBoundingClientRect();
    if (pointer && (pointer.clientY < rect.top - 34 || pointer.clientY > rect.bottom + 34)) return;
    for (const b of ridge.children) {
      const bx = rect.left + (parseFloat(b.style.left) * rect.width) / 100;
      const dx = pointer ? bx - pointer.clientX : 0;
      if (pointer && (Math.abs(dx) > 48 || b.getAnimations().length)) continue;
      const x = pointer ? dx * 1.5 + (Math.random() - 0.5) * 68 : (Math.random() - 0.5) * 320;
      const y = pointer ? 14 + Math.random() * 52 : 24 + Math.random() * 110;
      const frames = [
        { transform: 'none', opacity: 0.9 },
        { transform: `translate(${(x * 0.45).toFixed(1)}px, -${y.toFixed(1)}px) scale(1.25)`, offset: 0.28 },
        { transform: `translate(${x.toFixed(1)}px, 78px) scale(0.4)`, opacity: 0, offset: 0.65 },
      ];
      if (pointer) {
        frames.push({ transform: 'translateY(-4px)', opacity: 0, offset: 0.78 }, { transform: 'none', opacity: 0.85 });
      } else {
        frames.push({ opacity: 0 });
      }
      b.animate(frames, { duration: 950 + Math.random() * 650, fill: pointer ? 'none' : 'forwards' });
    }
  }

  if (playerStage) {
    // Dynamic time greeting
    if (stageGreeting) {
      const h = new Date().getHours();
      stageGreeting.textContent =
        h < 12 ? '⚡ Morning Arena · Ready to Play' : h < 18 ? '⚡ Afternoon Duel · Instant Launch' : '⚡ Night Arcade · Full Screen Ready';
    }

    // Rising ambient neon sparks
    makeParticles(stageSparks, 30, (b, i) => {
      const size = 2 + Math.random() * 4;
      b.style.cssText =
        `left:${(Math.random() * 100).toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;` +
        `color:${NEON_COLORS[i % NEON_COLORS.length]};` +
        `animation-duration:${(9 + Math.random() * 9).toFixed(1)}s;` +
        `animation-delay:-${(Math.random() * 12).toFixed(1)}s;` +
        `opacity:${(0.35 + Math.random() * 0.5).toFixed(2)};`;
    });

    // 16-segment neon progress lights
    makeParticles(neonLights, 16, (b, i) => {
      b.style.color = NEON_COLORS[i % NEON_COLORS.length];
    });

    initSparkRidge(coverPosterBtn);
    initSparkRidge(playNowBtn);

    // Toggle switches (Ambient FX & Sparks)
    [
      [fxAmbientBtn, 'ambient', 'is-plain'],
      [fxSparksBtn, 'sparks', 'is-calm'],
    ].forEach(([btn, key, cls]) => {
      if (!btn) return;
      const apply = (on) => {
        playerStage.classList.toggle(cls, !on);
        btn.setAttribute('aria-pressed', String(on));
        savePref(key, on);
      };
      apply(readPref(key, !reduceMotion));
      btn.addEventListener('click', () => apply(playerStage.classList.contains(cls)));
    });

    // Pointer-reactive spark scatter + subtle 3D tilt on poster
    let rafId = 0;
    playerStage.addEventListener('pointermove', (e) => {
      if (reduceMotion || (playNowBtn && playNowBtn.disabled) || rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        scatterSparks(playNowBtn, e);
        scatterSparks(coverPosterBtn, e);
      });
    });
  }

  let launching = false;
  async function mountIframe() {
    if (!playerStage || launching) return;
    const src = playerStage.dataset.src;
    if (!src) return;

    const existing = playerStage.querySelector('iframe');
    if (existing) {
      existing.src = src;
      return;
    }

    launching = true;
    if (playNowBtn) playNowBtn.disabled = true;
    scatterSparks(playNowBtn);
    scatterSparks(coverPosterBtn);
    if (playBtnText) playBtnText.textContent = 'Launching...';
    if (neonLights) neonLights.hidden = false;

    const iframe = document.createElement('iframe');
    iframe.src = src;
    iframe.allow = 'fullscreen; autoplay; gamepad';
    iframe.allowFullscreen = true;
    iframe.title = playerStage.dataset.title || 'Game';

    let loaded = false;
    iframe.addEventListener('load', () => {
      loaded = true;
    });
    playerStage.appendChild(iframe);

    // Light up 16-segment neon bar smoothly while iframe boots
    const segments = neonLights ? Array.from(neonLights.children) : [];
    const maxWaitStart = Date.now();
    for (let i = 0; i < segments.length; i++) {
      while (i === segments.length - 1 && !loaded && Date.now() - maxWaitStart < 3500) {
        await new Promise((r) => setTimeout(r, 80));
      }
      segments[i].classList.add('is-lit');
      await new Promise((r) => setTimeout(r, reduceMotion ? 10 : 65));
    }

    iframe.classList.add('is-ready');
    const cover = playerStage.querySelector('.player-cover');
    const fx = playerStage.querySelector('.stage-fx');
    const bg = playerStage.querySelector('.player-cover-bg');
    const switches = playerStage.querySelector('.stage-switches');
    if (cover) cover.hidden = true;
    if (fx) fx.hidden = true;
    if (bg) bg.hidden = true;
    if (stageSparks) stageSparks.hidden = true;
    if (switches) switches.hidden = true;
    launching = false;
  }

  if (playNowBtn) {
    playNowBtn.addEventListener('click', mountIframe);
  }
  if (coverPosterBtn) {
    coverPosterBtn.addEventListener('click', mountIframe);
  }
  if (reloadBtn) {
    reloadBtn.addEventListener('click', mountIframe);
  }
  if (fsBtn && playerShell) {
    fsBtn.addEventListener('click', () => {
      mountIframe();
      const target = playerStage || playerShell;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (target.requestFullscreen) {
        target.requestFullscreen().catch(() => {
          playerShell.classList.toggle('is-pseudo-fs');
        });
      } else {
        playerShell.classList.toggle('is-pseudo-fs');
      }
    });
  }
})();
