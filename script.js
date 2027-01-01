/* =============================================
   joeldoesdata.com — scroll interactions
   ============================================= */

/* ─── Cabin light switch ──────────────────────── */
(function () {
  const toggle = document.getElementById('theme-switch');
  const state = document.getElementById('theme-state');
  if (!toggle || !state) return;

  const saved = localStorage.getItem('jdd-theme');
  toggle.checked = saved !== 'dark';

  function render() {
    const lightMode = toggle.checked;
    document.documentElement.classList.toggle('theme-dark', !lightMode);
    toggle.setAttribute('aria-label', lightMode ? 'Turn light mode off' : 'Turn light mode on');
    state.textContent = lightMode ? 'ON' : 'OFF';
  }

  toggle.addEventListener('change', () => {
    localStorage.setItem('jdd-theme', toggle.checked ? 'light' : 'dark');
    render();
  });

  render();
})();

/* ─── Hero magnetic dot-matrix field ──────────── */
(function () {
  const hero = document.getElementById('hero');
  const canvas = document.getElementById('heroField');
  if (!hero || !canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: -9999, y: -9999, active: false };
  let cadence = [0.25, 0.2, 0.1, 0.1, 0.15, 0.4, 0.6, 0.45, 0.95, 0.55, 0.9, 1.0];
  let W = 0;
  let H = 0;
  let dpr = 1;
  let visible = true;
  let rafId = null;
  let dotRgb = '39, 36, 29';
  let dotAlphaScale = 1;

  function refreshDotTheme() {
    const cs = getComputedStyle(document.documentElement);
    dotRgb = cs.getPropertyValue('--hero-dot-rgb').trim() || '39, 36, 29';
    const parsed = parseFloat(cs.getPropertyValue('--hero-dot-alpha-scale'));
    dotAlphaScale = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }
  refreshDotTheme();

  fetch('./commit-data.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!Array.isArray(data) || !data.length) return;
      const maxV = Math.max(...data.map((w) => w.total || 0), 1);
      cadence = data.map((w) => (w.total || 0) / maxV);
      if (reduced) draw(0);
    })
    .catch(() => {});

  function resize() {
    const rect = hero.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width;
    H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced || !visible) draw(0);
  }

  function draw(ts) {
    if (W <= 0 || H <= 0) return;
    ctx.clearRect(0, 0, W, H);
    const rgb = dotRgb;
    const spacing = W < 600 ? 24 : 28;
    const cols = Math.ceil(W / spacing);
    const rows = Math.ceil(H / spacing);
    const t = reduced ? 0 : ts * 0.0012;
    const radius = 150;

    for (let c = 0; c <= cols; c++) {
      const bx = c * spacing + spacing * 0.5;
      const xBias = W > 760 ? Math.min(1, Math.max(0.22, (bx / W - 0.15) * 1.15)) : 0.44;
      const weekVal = cadence[c % cadence.length];

      for (let r = 0; r <= rows; r++) {
        const by = r * spacing + spacing * 0.5;
        const wave = reduced ? 0 : Math.sin(c * 0.35 - t + r * 0.22) * 0.5 + 0.5;
        let dx = 0;
        let dy = 0;
        let boost = 0;

        if (pointer.active && !reduced) {
          const vx = pointer.x - bx;
          const vy = pointer.y - by;
          const dist = Math.hypot(vx, vy);
          if (dist < radius && dist > 0.1) {
            const force = Math.pow(1 - dist / radius, 2);
            dx = (vx / dist) * force * 8;
            dy = (vy / dist) * force * 8;
            boost = force;
          }
        }

        const size = 1.35 + wave * 0.85 * (0.4 + weekVal * 0.6) + boost * 3.1;
        const baseAlpha = (0.10 + wave * 0.14 * (0.5 + weekVal * 0.5)) * xBias * dotAlphaScale;
        const alpha = Math.min(0.90, baseAlpha + boost * 0.65);

        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bx + dx, by + dy, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function loop(ts) {
    if (!visible || reduced) {
      rafId = null;
      return;
    }
    draw(ts);
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (reduced || rafId !== null || !visible) return;
    rafId = requestAnimationFrame(loop);
  }

  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.active = true;
  });
  hero.addEventListener('pointerleave', () => { pointer.active = false; });
  hero.addEventListener('pointercancel', () => { pointer.active = false; });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      visible = Boolean(entries[0]?.isIntersecting);
      if (visible) {
        if (reduced) draw(0);
        else startLoop();
      } else if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }, { threshold: 0 });
    io.observe(hero);
  }

  /* Keep dot color synced with Cabin light switch without per-frame style reads */
  if ('MutationObserver' in window) {
    new MutationObserver(() => {
      refreshDotTheme();
      if (reduced) draw(0);
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });
  }

  resize();
  window.addEventListener('resize', resize);
  if (reduced) draw(0);
  else startLoop();
})();

/* ─── Experience Trace Waterfall + Stack sync ─── */
(function () {
  const wfAxis = document.getElementById('wfAxis');
  const wfRows = document.getElementById('wfRows');
  const wfSpan = document.getElementById('wfSpan');

  const ALL_SKILLS = [
    'SQL', 'dbt', 'Snowflake', 'BigQuery', 'Data modelling',
    'Airflow', 'Data pipelines', 'Data quality & testing', 'Semantic layer',
    'Looker', 'Sigma', 'Power BI', 'Metabase', 'HubSpot', 'Data storytelling',
    'Product & GTM analytics', 'Stakeholder comms', 'A/B testing',
    'Python', 'Git', 'HTML / CSS', 'LLM engineering', 'Automation',
    'AI workflow automation', 'System architecture',
    'Agent deployment', 'Claude skill authoring', 'Statistical analysis'
  ];

  const SKILL_MAP = {
    agencyanalytics: ALL_SKILLS.filter((s) => !['Power BI', 'HTML / CSS'].includes(s)),
    boldcommerce: ALL_SKILLS.filter((s) => !['Sigma', 'Power BI', 'Metabase', 'HubSpot', 'Airflow', 'Data pipelines', 'Data quality & testing', 'Semantic layer', 'AI workflow automation', 'System architecture', 'Claude skill authoring', 'Agent deployment'].includes(s)),
    freshbooks: ['SQL', 'dbt', 'BigQuery', 'Data modelling', 'Looker', 'Data storytelling', 'Product & GTM analytics', 'Stakeholder comms', 'A/B testing', 'Statistical analysis', 'Automation', 'Git', 'Python'],
    ctc: ['SQL', 'Data modelling', 'Power BI', 'Stakeholder comms', 'Data storytelling', 'Automation']
  };

  if (wfAxis && wfRows) {
    const now = new Date();
    const nowYear = now.getFullYear() + (now.getMonth() + 0.5) / 12;
    const MIN_Y = 2019.75;
    const MAX_Y = Math.max(2026.95, nowYear + 0.15);

    const aaMonths = Math.max(1, (now.getFullYear() - 2025) * 12 + (now.getMonth() + 1 - 8));
    const aaYrs = Math.floor(aaMonths / 12);
    const aaRem = aaMonths % 12;
    const aaDurStr = aaYrs > 0
      ? (aaRem > 0 ? `${aaYrs}y ${aaRem}mo` : `${aaYrs} yr`)
      : `${aaMonths} mos`;

    if (wfSpan) {
      const totalYrs = Math.max(6, Math.floor(nowYear - 2020.17));
      wfSpan.textContent = `${totalYrs}+ yrs · 2020 → present`;
    }

    const ROLES = [
      {
        id: 'aa', companyKey: 'agencyanalytics', company: 'AgencyAnalytics',
        role: 'Analytics Engineer · Remote', start: 2025.67, end: nowYear,
        dur: aaDurStr, yrLabel: '2025 → now', current: true, tint: 'current',
        note: 'Owning analytics engineering, warehouse modelling, BI, and AI/automation workflows.'
      },
      {
        id: 'bold', companyKey: 'boldcommerce', company: 'Bold Commerce',
        role: 'Data Analyst · Remote', start: 2024.83, end: 2025.67,
        dur: '10 mos', yrLabel: '2024–25', tint: 't1',
        note: 'Product & GTM analytics across Snowflake/dbt, experimentation, and executive reporting.'
      },
      {
        id: 'fb', companyKey: 'freshbooks', company: 'FreshBooks',
        role: 'Data Analyst · Toronto, ON', start: 2022.67, end: 2024.83,
        dur: '2y 2mo', yrLabel: '2022–2024', tint: 't2',
        note: '2+ years on BigQuery, dbt, Looker, A/B testing, and self-serve stakeholder analytics.'
      },
      {
        id: 'ctc-ba', companyKey: 'ctc', company: 'Canadian Tire Corp.',
        role: 'Business Analyst · Toronto, ON', start: 2021.92, end: 2022.67,
        dur: '10 mos', yrLabel: '2021–22', tint: 't3',
        note: 'Enterprise SQL reporting, Power BI dashboards, and cross-functional planning.'
      },
      {
        id: 'ctc-fa', companyKey: 'ctc', company: 'Canadian Tire Corp.',
        role: 'Forecast Analyst · Toronto, ON', start: 2020.17, end: 2021.92,
        dur: '1y 10mo', yrLabel: '2020–2021', tint: 't3',
        note: 'Demand forecasting, inventory models, and automated reporting across retail categories.'
      }
    ];

    const pct = (y) => ((y - MIN_Y) / (MAX_Y - MIN_Y)) * 100;
    const endTickYear = Math.max(2026, now.getFullYear());
    const years = [];
    for (let yr = 2020; yr <= endTickYear; yr++) years.push(yr);
    const nowPct = pct(nowYear);
    const axisYears = years.filter((yr) => nowPct - pct(yr) >= 7);

    wfAxis.innerHTML = axisYears.map((yr) =>
      `<span class="wf-tick" style="left:${pct(yr).toFixed(2)}%">${yr}</span>`
    ).join('') + `<span class="wf-tick" style="left:${nowPct.toFixed(2)}%">NOW</span>`;

    const gridlines = years.map((yr) =>
      `<span class="wf-gridline" style="left:${pct(yr).toFixed(2)}%"></span>`
    ).join('') + `<span class="wf-gridline wf-gridline--now" style="left:${pct(nowYear).toFixed(2)}%"></span>`;

    wfRows.innerHTML = `<div class="wf-gridlines" aria-hidden="true">${gridlines}</div>` + ROLES.map((r) => {
      const left = pct(r.start);
      const width = Math.max(9, pct(r.end) - left);
      const skills = SKILL_MAP[r.companyKey] || [];
      const previewChips = skills.slice(0, 7).map((s) => `<span class="wf-chip">${s}</span>`).join('')
        + (skills.length > 7 ? `<span class="wf-chip">+${skills.length - 7} more</span>` : '');
      return `
        <div class="wf-row wf-row--${r.tint}" data-company="${r.companyKey}" role="button" tabindex="0" aria-expanded="false">
          <div class="wf-row__meta">
            <div class="wf-row__co">
              <span>${r.company}</span>
              <span class="wf-row__role">${r.role}</span>
            </div>
            <span class="wf-row__dur">${r.dur}</span>
          </div>
          <div class="wf-track">
            <div class="wf-bar" style="left:${left.toFixed(2)}%; width:${width.toFixed(2)}%;">
              <span class="wf-bar__yr">${r.yrLabel}</span>
              ${r.current ? '<span class="wf-live-dot" aria-hidden="true"></span>' : ''}
            </div>
          </div>
          <div class="wf-drawer">
            <p class="wf-drawer__note">${r.note}</p>
            <div class="wf-chips">${previewChips}</div>
          </div>
        </div>
      `;
    }).join('');

    const rowEls = wfRows.querySelectorAll('.wf-row');
    function toggleRow(row) {
      const wasOpen = row.classList.contains('is-expanded');
      rowEls.forEach((r) => {
        r.classList.remove('is-expanded');
        r.setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        row.classList.add('is-expanded');
        row.setAttribute('aria-expanded', 'true');
      }
    }
    rowEls.forEach((row) => {
      row.addEventListener('click', () => toggleRow(row));
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleRow(row);
        }
      });
    });
  }

  /* Bidirectional Experience ↔ Stack pill highlighting (hover, focus, + click-to-pin) */
  const companies = document.querySelectorAll('[data-company]');
  const pills = document.querySelectorAll('.stack-pill');
  const syncLabel = document.getElementById('stackSyncLabel');
  const defaultSyncText = `All ${pills.length} skills`;
  const COMPANY_LABELS = {
    agencyanalytics: 'AgencyAnalytics',
    boldcommerce: 'Bold Commerce',
    freshbooks: 'FreshBooks',
    ctc: 'Canadian Tire Corp.'
  };
  const mapLower = Object.fromEntries(
    Object.entries(SKILL_MAP).map(([k, arr]) => [k, arr.map((s) => s.toLowerCase())])
  );
  let pinnedPill = null;

  function pillSkillName(pill) {
    return (pill.dataset.skill || pill.textContent || '').toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function setSyncLabel(txt) {
    if (syncLabel) syncLabel.textContent = txt;
  }
  function highlightCompany(companyKey) {
    const related = mapLower[companyKey] || [];
    let count = 0;
    pills.forEach((pill) => {
      const isRelated = related.includes(pillSkillName(pill));
      if (isRelated) count++;
      pill.classList.toggle('is-related', isRelated);
      pill.classList.toggle('is-muted', Boolean(companyKey) && !isRelated);
    });
    companies.forEach((item) => item.classList.remove('is-related', 'is-muted'));
    setSyncLabel(`${COMPANY_LABELS[companyKey] || companyKey} · ${count}`);
  }
  function highlightPill(pill) {
    const name = pillSkillName(pill);
    pills.forEach((item) => {
      item.classList.toggle('is-related', item === pill);
      item.classList.toggle('is-muted', item !== pill);
    });
    let roleCount = 0;
    companies.forEach((company) => {
      const isRelated = (mapLower[company.dataset.company] || []).includes(name);
      if (isRelated) roleCount++;
      company.classList.toggle('is-related', isRelated);
      company.classList.toggle('is-muted', !isRelated);
    });
    const displayName = pill.dataset.skill || pill.textContent.trim();
    setSyncLabel(`${displayName} · ${roleCount} role${roleCount !== 1 ? 's' : ''}`);
  }
  function clearHighlights(force) {
    if (!force && pinnedPill) {
      highlightPill(pinnedPill);
      return;
    }
    pills.forEach((pill) => {
      pill.classList.remove('is-related', 'is-muted', 'is-pinned');
      pill.setAttribute('aria-pressed', 'false');
    });
    companies.forEach((company) => company.classList.remove('is-related', 'is-muted'));
    pinnedPill = null;
    setSyncLabel(defaultSyncText);
  }

  companies.forEach((company) => {
    company.addEventListener('mouseenter', () => highlightCompany(company.dataset.company));
    company.addEventListener('focus', () => highlightCompany(company.dataset.company));
    company.addEventListener('mouseleave', () => clearHighlights(false));
    company.addEventListener('blur', () => clearHighlights(false));
  });
  pills.forEach((pill) => {
    pill.addEventListener('mouseenter', () => highlightPill(pill));
    pill.addEventListener('focus', () => highlightPill(pill));
    pill.addEventListener('mouseleave', () => clearHighlights(false));
    pill.addEventListener('blur', () => clearHighlights(false));
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pinnedPill === pill) {
        clearHighlights(true);
      } else {
        pills.forEach((p) => {
          p.classList.remove('is-pinned');
          p.setAttribute('aria-pressed', 'false');
        });
        pinnedPill = pill;
        pill.classList.add('is-pinned');
        pill.setAttribute('aria-pressed', 'true');
        highlightPill(pill);
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (pinnedPill && !e.target.closest('.stack-card, .wf-card')) {
      clearHighlights(true);
    }
  });
})();

/* ─── Reveal on scroll ───────────────────────── */

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

/* ─── System Architecture: stacked layers ─────── */
(function () {
  const stack = document.getElementById('layersStack');
  if (!stack) return;
  const tiers = [...stack.querySelectorAll('.tier')];
  tiers.forEach((tier) => {
    const btn = tier.querySelector('.tier__btn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const wasOpen = tier.classList.contains('is-open');
      tiers.forEach((t) => {
        t.classList.remove('is-open');
        t.querySelector('.tier__btn')?.setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        tier.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });
})();

/* ─── Projects fanned card-swap stack ─────────── */
(function () {
  const stage = document.getElementById('swapStage');
  const dotsEl = document.getElementById('swapDots');
  const autoToggle = document.getElementById('autoToggle');
  const autoIcon = document.getElementById('autoIcon');
  if (!stage || !dotsEl || !autoToggle || !autoIcon) return;

  const PROJECTS = [
    {
      num: 1,
      kind: 'Personal AI assistant',
      pill: 'live',
      pillLabel: 'Live',
      href: '#neo-arch',
      external: false,
      name: 'Neo',
      nameDim: '',
      desc: 'Runs 24/7 on a Mac Mini, connected to Discord. Manages recipes, meal planning, shopping lists, real estate tracking, fitness logging, trip planning, and a daily news digest — all from a chat interface.',
      built: 'Built from scratch: Python · Claude API · Discord bot · Cron scheduling · GitHub auto-commit · Cloudflare Tunnel',
      tags: ['Python', 'Claude API', 'Discord', 'Cloudflare', 'Bash']
    },
    {
      num: 2,
      kind: 'Recipe & meal planner',
      pill: 'live',
      pillLabel: 'Live ↗',
      href: 'https://www.jtmeals.com',
      external: true,
      name: 'jtmeals.com',
      nameDim: '',
      desc: 'Recipe browser and weekly meal planner. 70+ recipes with ratings, cost estimates, and filters. Built with vanilla HTML/CSS/JS, served via Cloudflare Tunnel from a local Node.js server.',
      built: 'Fully integrated with Neo — recipes are added by sharing a URL or photo in Discord.',
      tags: ['HTML / CSS / JS', 'Node.js', 'JSON', 'Cloudflare']
    },
    {
      num: 3,
      kind: 'Live data platform',
      pill: 'live',
      pillLabel: 'Live',
      href: null,
      external: false,
      name: 'joeldoesdata.com',
      nameDim: '',
      desc: 'A self-updating data platform that publishes live metrics from my daily workflow. Nightly Python scripts aggregate commit activity and Claude API token usage across repos, committing fresh data that triggers an automated deploy.',
      built: 'GitHub Actions CI/CD · Cloudflare Workers · live charts update nightly without touching the site',
      tags: ['Python', 'GitHub Actions', 'Cloudflare Workers', 'HTML / CSS / JS']
    },
    {
      num: 4,
      kind: 'Collaborative trip planner',
      pill: 'live',
      pillLabel: 'Live ↗',
      href: 'https://planwaypoint.com',
      external: true,
      name: 'Waypoint',
      nameDim: '',
      desc: 'A collaborative trip builder — swipe through AI-curated activity and restaurant decks together in a shared session, land picks in a Group Match shortlist, and assemble a day-by-day itinerary with confirmations imported straight from forwarded emails.',
      built: 'Node.js · Express · SQLite backend, Vite/React/TypeScript frontend · Playwright E2E · early access by waitlist',
      tags: ['Node.js', 'React', 'TypeScript', 'SQLite']
    }
  ];

  const MAX_VISIBLE_DEPTH = PROJECTS.length - 1;
  const PLAY_PATH = 'M8 5v14l11-7z';
  const PAUSE_PATH = 'M7 5h4v14H7zM13 5h4v14h-4z';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let order = PROJECTS.map((_, i) => i);
  let autoplay = !reducedMotion;
  let timer = null;

  function cardInner(p) {
    const pillClass = p.pill === 'live' ? 'pill pill--accent pill--live' : 'pill pill--ghost';
    const pillEl = p.href && p.external
      ? `<a class="${pillClass}" href="${p.href}" target="_blank" rel="noopener">${p.pillLabel}</a>`
      : `<span class="${pillClass}">${p.pillLabel}</span>`;
    return `
      <div class="project__top">
        <span class="project__num"><b>${String(p.num).padStart(2, '0')}</b>${p.kind}</span>
        ${pillEl}
      </div>
      <h3 class="project__name">${p.name}${p.nameDim ? `<span class="project__name-dim">${p.nameDim}</span>` : ''}</h3>
      <p class="project__desc">${p.desc}</p>
      <p class="project__built">${p.built}</p>
      <div class="project__tags">${p.tags.map(t => `<span class="chip">${t}</span>`).join('')}</div>
    `;
  }

  function render() {
    const centerOffset = MAX_VISIBLE_DEPTH / 2;
    stage.innerHTML = order.map((projIdx, stackPos) => {
      const p = PROJECTS[projIdx];
      const depth = stackPos;
      if (depth > MAX_VISIBLE_DEPTH) return '';
      const scale = (1 - depth * 0.045).toFixed(3);
      const xSteps = depth - centerOffset;
      const z = 10 - depth;
      const base = `translate(calc(-50% + ${xSteps} * var(--step-x)), calc(${-depth} * var(--step-y))) skewY(5deg) scale(${scale})`;
      return `<div class="swap-card" data-front="${depth === 0 ? '1' : '0'}" data-tint="${projIdx % 4}" data-base="${base}" style="transform: ${base}; z-index: ${z};">${cardInner(p)}</div>`;
    }).join('');

    dotsEl.innerHTML = PROJECTS.map((_, i) => `<span class="${i === order[0] ? 'active' : ''}"></span>`).join('');

    const front = stage.querySelector('.swap-card[data-front="1"]');
    if (!front) return;

    front.querySelectorAll('a').forEach(a => {
      a.addEventListener('pointerdown', e => e.stopPropagation());
      a.addEventListener('click', e => e.stopPropagation());
    });

    let startX = 0;
    let dragging = false;
    let moved = false;

    front.addEventListener('pointerdown', e => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      front.style.transition = 'none';
    });

    front.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) moved = true;
      front.style.transform = `translate(calc(-50% + ${-centerOffset} * var(--step-x) + ${dx}px), 0px) skewY(5deg) rotate(${dx / 24}deg)`;
    });

    function finishDrag(e) {
      if (!dragging) return;
      dragging = false;
      front.style.transition = '';
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 60) {
        advance();
        scheduleAuto();
      } else {
        front.style.transform = front.dataset.base;
      }
    }

    front.addEventListener('pointerup', finishDrag);
    front.addEventListener('pointercancel', () => {
      if (!dragging) return;
      dragging = false;
      front.style.transition = '';
      front.style.transform = front.dataset.base;
    });

    front.addEventListener('click', () => {
      if (moved) return;
      advance();
      scheduleAuto();
    });
  }

  function advance() {
    order.push(order.shift());
    render();
  }

  function syncToggleUI() {
    autoIcon.querySelector('path').setAttribute('d', autoplay ? PAUSE_PATH : PLAY_PATH);
    autoToggle.setAttribute('aria-label', autoplay ? 'Pause auto-play' : 'Resume auto-play');
  }

  function scheduleAuto() {
    clearTimeout(timer);
    if (autoplay) {
      timer = setTimeout(() => {
        advance();
        scheduleAuto();
      }, 4000);
    }
  }

  autoToggle.addEventListener('click', () => {
    autoplay = !autoplay;
    syncToggleUI();
    scheduleAuto();
  });

  syncToggleUI();
  render();
  scheduleAuto();
})();
