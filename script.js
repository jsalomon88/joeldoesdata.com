/* =============================================
   joeldoesdata.com — scroll interactions
   ============================================= */

/* Center the shorter Experience column against Stack on desktop only. */
window.addEventListener('load', () => {
  const experience = document.getElementById('experience');
  const stack = document.getElementById('stack');
  if (!experience || !stack) return;
  function centerColumns() {
    const desktop = window.matchMedia('(min-width: 1025px)').matches;
    experience.style.transform = '';
    experience.style.setProperty('--stack-content-height', desktop ? `${stack.querySelector('.stack')?.offsetHeight || 0}px` : '0px');
  }
  window.addEventListener('load', centerColumns);
  window.addEventListener('resize', centerColumns);
  requestAnimationFrame(centerColumns);
});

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

/* ─── Experience-to-skill highlighting ───────── */
(function () {
  const companies = document.querySelectorAll('[data-company]');
  const skills = document.querySelectorAll('.skill');
  const allSkills = ['sql', 'dbt', 'snowflake', 'bigquery', 'data modelling', 'looker', 'sigma', 'power bi', 'metabase', 'data storytelling', 'product & gtm analytics', 'stakeholder comms', 'a/b testing', 'python', 'git', 'html / css', 'llm engineering', 'automation', 'agent deployment', 'claude skill authoring', 'statistical analysis'];
  const map = {
    agencyanalytics: allSkills.filter((skill) => skill !== 'power bi'),
    boldcommerce: allSkills.filter((skill) => !['sigma', 'power bi', 'metabase', 'claude skill authoring', 'agent deployment'].includes(skill)),
    freshbooks: ['sql', 'dbt', 'bigquery', 'data modelling', 'looker', 'data storytelling', 'product & gtm analytics', 'stakeholder comms', 'a/b testing', 'statistical analysis', 'automation', 'git', 'python'],
    ctc: ['sql', 'data modelling', 'power bi', 'stakeholder comms', 'data storytelling', 'automation']
  };
  function skillName(skill) {
    return skill.querySelector('.skill__name')?.textContent.toLowerCase().replace(/\s+/g, ' ').trim() || '';
  }
  function highlightCompany(company) {
    const related = map[company] || [];
    skills.forEach((skill) => {
      const isRelated = related.some((item) => skillName(skill).includes(item));
      skill.classList.toggle('is-related', isRelated);
      skill.classList.toggle('is-muted', Boolean(company) && !isRelated);
    });
    companies.forEach((item) => item.classList.remove('is-related', 'is-muted'));
  }
  function highlightSkill(skill) {
    const name = skillName(skill);
    skills.forEach((item) => item.classList.toggle('is-related', item === skill));
    skills.forEach((item) => item.classList.toggle('is-muted', item !== skill));
    companies.forEach((company) => {
      const isRelated = (map[company.dataset.company] || []).some((item) => name.includes(item));
      company.classList.toggle('is-related', isRelated);
      company.classList.toggle('is-muted', !isRelated);
    });
  }
  function clearHighlights() {
    skills.forEach((skill) => skill.classList.remove('is-related', 'is-muted'));
    companies.forEach((company) => company.classList.remove('is-related', 'is-muted'));
  }
  companies.forEach((company) => {
    company.addEventListener('mouseenter', () => highlightCompany(company.dataset.company));
    company.addEventListener('focus', () => highlightCompany(company.dataset.company));
    company.addEventListener('mouseleave', clearHighlights);
    company.addEventListener('blur', clearHighlights);
  });
  skills.forEach((skill) => {
    skill.addEventListener('mouseover', () => highlightSkill(skill));
    skill.addEventListener('focus', () => highlightSkill(skill));
    skill.addEventListener('mouseout', (event) => {
      if (!skill.contains(event.relatedTarget)) clearHighlights();
    });
    skill.addEventListener('blur', clearHighlights);
    skill.setAttribute('tabindex', '0');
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

/* ─── Dynamic role duration ───────────────────── */

document.querySelectorAll('.timeline-duration[data-start]').forEach(el => {
  const [y, m] = el.dataset.start.split('-').map(Number);
  const now = new Date();
  const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  const yrs = Math.floor(months / 12);
  const mos = months % 12;
  el.textContent = yrs > 0
    ? (mos > 0 ? `${yrs} yr ${mos} mo` : `${yrs} yr`)
    : `${months} mos`;
});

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
      kind: 'Sports data platform',
      pill: 'ghost',
      pillLabel: 'In development',
      href: 'https://caliper.joeldoesdata.com',
      external: true,
      name: 'caliper.',
      nameDim: 'joeldoesdata.com',
      desc: 'NHL telemetry at team and player level. Big datasets, fun disguise — built to showcase analytics chops on real-world sports data. Expanding to NBA and NFL.',
      built: 'Nightly ingest · Python · Cloudflare Workers · vanilla chart stack',
      tags: ['Python', 'DuckDB', 'Cloudflare Workers', 'D3']
    },
    {
      num: 4,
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
