/* ============================================================
   joeldoesdata.com — page-specific behavior
   ============================================================ */

/* ---------- Scroll indicator fade-out ---------- */
(function () {
  const ind = document.querySelector('.scroll-indicator');
  if (!ind) return;
  window.addEventListener('scroll', () => {
    const opacity = Math.max(0, 1 - window.scrollY / 120);
    ind.style.opacity = opacity;
    ind.style.pointerEvents = opacity < 0.05 ? 'none' : '';
  }, { passive: true });
})();

/* ---------- Skill bar loading animation ----------
   Uses MutationObserver on each stack__col so bars only fire
   after chrome.js's reveal system has made the column visible.
   An IO would trigger on DOM intersection (including while the
   column is still opacity:0), causing the bars to finish before
   the user ever sees them. */
(function () {
  const cols = document.querySelectorAll('.stack__col');
  if (!cols.length) return;

  const trigger = (col) => {
    col.querySelectorAll('.bar i').forEach((bar, i) => {
      setTimeout(() => {
        bar.style.transition = 'transform 700ms cubic-bezier(0.22,1,0.36,1)';
        bar.style.transform = 'scaleX(1)';
      }, i * 70);
    });
  };

  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type !== 'attributes' || m.attributeName !== 'class') continue;
      const el = m.target;
      if (el.classList.contains('is-visible') && !el.dataset.barsTriggered) {
        el.dataset.barsTriggered = '1';
        trigger(el);
      }
    }
  });

  cols.forEach(col => mo.observe(col, { attributes: true }));
})();

/* ---------- Count-up numbers ---------- */
(function () {
  const els = document.querySelectorAll('[data-count]');
  const observe = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      const target = parseFloat(el.dataset.count);
      const dur = 1400;
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        const v = target * eased;
        el.textContent = Number.isInteger(target)
          ? Math.floor(v).toString()
          : v.toFixed(1);
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target.toString();
      };
      requestAnimationFrame(step);
      observe.unobserve(el);
    }
  }, { threshold: 0.4 });
  els.forEach(el => observe.observe(el));
})();

/* ---------- Pipeline interaction ---------- */
(function () {
  const stages = document.querySelectorAll('.pipeline__stage');
  const quotes = document.querySelectorAll('[data-quote]');
  if (!stages.length) return;

  const isMobile = () => window.matchMedia('(max-width: 900px)').matches;

  let active = 0;
  const setActive = (idx) => {
    active = idx;
    stages.forEach((s, i) => s.classList.toggle('is-active', i === idx));
    quotes.forEach((q, i) => q.hidden = i !== idx);
  };

  stages.forEach((s, i) => {
    s.addEventListener('mouseenter', () => { if (!isMobile()) setActive(i); });
    s.addEventListener('click', () => {
      if (isMobile()) {
        // Accordion: tap active to collapse, tap another to expand
        setActive(s.classList.contains('is-active') ? -1 : i);
      } else {
        setActive(i);
      }
    });
  });

  let timer = setInterval(() => { if (!isMobile()) setActive((active + 1) % stages.length); }, 4800);
  stages.forEach(s => s.addEventListener('mouseenter', () => { if (!isMobile()) clearInterval(timer); }));
})();

/* ---------- Chart tooltip ---------- */
const tip = (function () {
  const el = document.createElement('div');
  el.className = 'chart-tip';
  document.body.appendChild(el);
  const api = {
    show(x, y, html) {
      el.innerHTML = html;
      el.classList.add('is-visible');
      requestAnimationFrame(() => {
        const tw = el.offsetWidth;
        const th = el.offsetHeight;
        el.style.left = Math.min(x + 14, window.innerWidth - tw - 10) + 'px';
        el.style.top = Math.max(y - th - 10, 8) + 'px';
      });
    },
    hide() { el.classList.remove('is-visible'); }
  };
  window.addEventListener('scroll', () => api.hide(), { passive: true });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('svg, .cell, .iso-pillar, .scrub-hit')) api.hide();
  });
  return api;
})();

/* ---------- Scroll-triggered animation helpers ---------- */

function animateBarsOnScroll(svg, baselineY, stagger = 40) {
  const rects = svg.querySelectorAll('rect');
  rects.forEach(rect => {
    rect.style.transformBox = 'fill-box';
    rect.style.transformOrigin = 'bottom';
    rect.style.transform = 'scaleY(0)';
  });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.querySelectorAll('rect').forEach((rect, i) => {
        setTimeout(() => {
          rect.style.transition = `transform 650ms cubic-bezier(0.22,1,0.36,1)`;
          rect.style.transform = 'scaleY(1)';
        }, i * stagger);
      });
      io.unobserve(e.target);
    }
  }, { threshold: 0.15 });
  io.observe(svg);
}

function animateLineOnScroll(svg) {
  requestAnimationFrame(() => {
    const paths = svg.querySelectorAll('path');
    paths.forEach((path, i) => {
      const len = path.getTotalLength();
      path.style.strokeDasharray = len;
      path.style.strokeDashoffset = len;
      path.style.transition = `stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1) ${i * 150}ms`;
    });
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.querySelectorAll('path').forEach(path => {
          path.style.strokeDashoffset = '0';
        });
        io.unobserve(e.target);
      }
    }, { threshold: 0.2 });
    io.observe(svg);
  });
}

function animateCirclesOnScroll(svg, stagger = 80) {
  const circles = svg.querySelectorAll('circle');
  circles.forEach(circle => {
    circle.dataset.targetR = circle.getAttribute('r');
    circle.setAttribute('r', 0);
  });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.querySelectorAll('circle').forEach((c, i) => {
        setTimeout(() => {
          c.style.transition = 'r 500ms cubic-bezier(0.34,1.56,0.64,1)';
          c.setAttribute('r', c.dataset.targetR);
        }, i * stagger);
      });
      io.unobserve(e.target);
    }
  }, { threshold: 0.2 });
  io.observe(svg);
}

/* ---------- SVG tooltip helper ----------
   Maps a mousemove event on an SVG to a data-index and shows a tooltip. */
function addSvgTooltip(svg, viewW, count, labelFn) {
  svg.addEventListener('mousemove', (e) => {
    const rect = svg.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const svgX = (px / rect.width) * viewW;
    const idx = Math.max(0, Math.min(count - 1, Math.floor((svgX / viewW) * count)));
    tip.show(e.clientX, e.clientY, labelFn(idx));
  });
  svg.addEventListener('mouseleave', () => tip.hide());
}

/* ---------- Data-driven charts ---------- */
(async function () {
  const [commitData, tokenData] = await Promise.all([
    fetch('./commit-data.json').then(r => r.json()).catch(() => null),
    fetch('./token-usage.json').then(r => r.json()).catch(() => null),
  ]);

  /* --- Wire commit count card to live data --- */
  if (commitData) {
    const totalCommits = commitData.reduce((s, w) => s + w.total, 0);
    const countEl = document.querySelector('[data-stat="commits"]');
    if (countEl) {
      countEl.dataset.count = totalCommits;
      countEl.textContent = totalCommits.toString();
      const sub = countEl.closest('.num-card')?.querySelector('.num-card__sub');
      if (sub) sub.textContent = 'Last 12 weeks';
    }
  }

  /* --- Linked Commit Trend Range Scrubber + 3D Standing Calendar --- */
  (function () {
    const scrubSvg = document.getElementById('scrubSvg');
    const scrubAxis = document.getElementById('scrubAxis');
    const isoSvg = document.getElementById('isoSvg');
    const brushTrack = document.getElementById('brushTrack');
    const brushSel = document.getElementById('brushSel');
    const handleLeft = document.getElementById('handleLeft');
    const handleRight = document.getElementById('handleRight');
    const resetBtn = document.getElementById('resetBrushBtn');
    const windowBadge = document.getElementById('windowBadge');
    if (!scrubSvg || !isoSvg || !brushTrack || !commitData || !commitData.length) return;

    const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const N = commitData.length;
    const maxWeek = Math.max(...commitData.map(w => w.total), 1);
    const maxDay = Math.max(...commitData.flatMap(w => w.days), 1);

    const maxDayEl = document.getElementById('isoMaxDay');
    if (maxDayEl) maxDayEl.textContent = String(maxDay);

    let rangeStart = 0;
    let rangeEnd = N - 1;
    let hoveredWeek = -1;

    function fmtDate(tsSec) {
      return new Date(tsSec * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    }
    function fmtMonth(tsSec) {
      return new Date(tsSec * 1000).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    }

    /* --- Weekly commit bar chart + dashed trend line --- */
    function buildScrubChart() {
      const W = 960, H = 112;
      const slotW = W / N;
      const barW = slotW * 0.56;

      const pts = commitData.map((w, i) => {
        const x = i * slotW + slotW / 2;
        const y = H - 10 - (w.total / maxWeek) * (H - 22);
        return [x, y];
      });

      let lineD = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const mx = ((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1);
        const my = ((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1);
        lineD += ` Q ${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${mx},${my}`;
      }
      lineD += ` T ${pts[pts.length - 1][0].toFixed(1)},${pts[pts.length - 1][1].toFixed(1)}`;

      let html = `<line x1="0" y1="${H - 8}" x2="${W}" y2="${H - 8}" stroke="var(--hairline-strong)"/>`;
      commitData.forEach((w, i) => {
        const h = w.total === 0 ? 4 : Math.max(6, (w.total / maxWeek) * (H - 24));
        const x = i * slotW + (slotW - barW) / 2;
        const y = H - 8 - h;
        html += `<rect class="scrub-bar" data-wi="${i}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="var(--accent)" opacity="${w.total === 0 ? 0.16 : 0.78}"/>`;
        html += `<rect class="scrub-hit" data-wi="${i}" x="${(i * slotW).toFixed(1)}" y="0" width="${slotW.toFixed(1)}" height="${H}" fill="transparent" style="cursor:pointer"/>`;
      });
      html += `<path d="${lineD}" fill="none" stroke="var(--accent)" stroke-opacity="0.34" stroke-width="1.5" stroke-dasharray="3 3" pointer-events="none"/>`;
      scrubSvg.innerHTML = html;

      scrubSvg.querySelectorAll('.scrub-hit').forEach(hit => {
        const wi = +hit.dataset.wi;
        const showTip = (e) => {
          const w = commitData[wi];
          tip.show(e.clientX, e.clientY, `<span style="opacity:.65">Week of ${fmtDate(w.week)}</span> · <b>${w.total}</b> commit${w.total !== 1 ? 's' : ''}`);
        };
        hit.addEventListener('mouseenter', e => {
          hoveredWeek = wi;
          syncHighlights();
          showTip(e);
        });
        hit.addEventListener('mousemove', showTip);
        hit.addEventListener('mouseleave', () => {
          hoveredWeek = -1;
          syncHighlights();
          tip.hide();
        });
        hit.addEventListener('click', () => {
          if (rangeStart === wi && rangeEnd === wi) {
            rangeStart = 0; rangeEnd = N - 1;
          } else {
            rangeStart = wi; rangeEnd = wi;
          }
          syncAll();
        });
      });

      if (scrubAxis) {
        scrubAxis.style.gridTemplateColumns = `repeat(${N}, 1fr)`;
        scrubAxis.innerHTML = commitData.map((w, i) =>
          `<span data-wi="${i}">${fmtDate(w.week).replace(' ', '\u00A0')}</span>`
        ).join('');
      }
    }

    /* --- 3D Isometric Standing Calendar (CSS-variable themed for light & dark mode) --- */
    const WX = 38, WY = 8.5;
    const DX = -17, DY = 14.5;
    const ORIG_X = 200, ORIG_Y = 66;
    const FILL_RATIO = 0.78;

    function tileCenter(w, d) {
      return [ORIG_X + w * WX + d * DX, ORIG_Y + w * WY + d * DY];
    }

    function pillarLevel(count) {
      if (count === 0) return 0;
      const r = count / maxDay;
      if (r <= 0.16) return 1;
      if (r <= 0.38) return 2;
      if (r <= 0.70) return 3;
      return 4;
    }

    function pillarHeight(count) {
      if (count === 0) return 3;
      return 9 + Math.pow(count / maxDay, 0.72) * 68;
    }

    function buildIsoCalendar() {
      const ux = WX * FILL_RATIO, uy = WY * FILL_RATIO;
      const vx = DX * FILL_RATIO, vy = DY * FILL_RATIO;

      const padU = 0.7, padV = 0.75;
      const pN = tileCenter(-padU, -padV);
      const pE = tileCenter(N - 1 + padU, -padV);
      const pS = tileCenter(N - 1 + padU, 6 + padV);
      const pW = tileCenter(-padU, 6 + padV);
      const plinthD = 12;

      let svg = `
        <g class="iso-plinth">
          <polygon points="${pW[0]},${pW[1]} ${pS[0]},${pS[1]} ${pS[0]},${pS[1] + plinthD} ${pW[0]},${pW[1] + plinthD}" fill="var(--iso-plinth-left)" stroke="var(--iso-plinth-stroke)" stroke-width="1"/>
          <polygon points="${pS[0]},${pS[1]} ${pE[0]},${pE[1]} ${pE[0]},${pE[1] + plinthD} ${pS[0]},${pS[1] + plinthD}" fill="var(--iso-plinth-right)" stroke="var(--iso-plinth-stroke)" stroke-width="1"/>
          <polygon points="${pN[0]},${pN[1]} ${pE[0]},${pE[1]} ${pS[0]},${pS[1]} ${pW[0]},${pW[1]}" fill="var(--iso-plinth-top)" stroke="var(--iso-plinth-stroke)" stroke-width="1.1"/>
        </g>
      `;

      for (let w = 0; w < N; w++) {
        const m = fmtMonth(commitData[w].week);
        const prev = w > 0 ? fmtMonth(commitData[w - 1].week) : null;
        if (m !== prev || w === 0) {
          const [lx, ly] = tileCenter(w, -1.25);
          svg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-family="var(--font-mono)" font-size="10" fill="var(--ink-3)" letter-spacing="0.08em">${m.toUpperCase()}</text>`;
        }
      }

      [0, 2, 4, 6].forEach(d => {
        const [lx, ly] = tileCenter(-1.18, d);
        svg += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--ink-3)">${DAY_NAMES[d]}</text>`;
      });

      for (let w = 0; w < N; w++) {
        for (let d = 0; d < 7; d++) {
          const count = commitData[w].days[d];
          const [cx, cy] = tileCenter(w, d);
          const h = pillarHeight(count);
          const lvl = pillarLevel(count);

          const Nx = cx - ux / 2 - vx / 2, Ny = cy - uy / 2 - vy / 2;
          const Ex = cx + ux / 2 - vx / 2, Ey = cy + uy / 2 - vy / 2;
          const Sx = cx + ux / 2 + vx / 2, Sy = cy + uy / 2 + vy / 2;
          const Wx = cx - ux / 2 + vx / 2, Wy = cy - uy / 2 + vy / 2;

          const leftPts  = `${Wx.toFixed(1)},${Wy.toFixed(1)} ${Sx.toFixed(1)},${Sy.toFixed(1)} ${Sx.toFixed(1)},${(Sy - h).toFixed(1)} ${Wx.toFixed(1)},${(Wy - h).toFixed(1)}`;
          const rightPts = `${Sx.toFixed(1)},${Sy.toFixed(1)} ${Ex.toFixed(1)},${Ey.toFixed(1)} ${Ex.toFixed(1)},${(Ey - h).toFixed(1)} ${Sx.toFixed(1)},${(Sy - h).toFixed(1)}`;
          const topPts   = `${Nx.toFixed(1)},${(Ny - h).toFixed(1)} ${Ex.toFixed(1)},${(Ey - h).toFixed(1)} ${Sx.toFixed(1)},${(Sy - h).toFixed(1)} ${Wx.toFixed(1)},${(Wy - h).toFixed(1)}`;

          const dateStr = `${DAY_NAMES[d]} ${fmtDate(commitData[w].week + d * 86400)}`;
          svg += `
            <g class="iso-pillar" data-wi="${w}" data-di="${d}" data-count="${count}" data-date="${dateStr}">
              <polygon class="p-left" points="${leftPts}" fill="var(--iso-lvl${lvl}-left)" stroke="var(--iso-stroke-${lvl})" stroke-width="0.8" stroke-linejoin="round"/>
              <polygon class="p-right" points="${rightPts}" fill="var(--iso-lvl${lvl}-right)" stroke="var(--iso-stroke-${lvl})" stroke-width="0.8" stroke-linejoin="round"/>
              <polygon class="p-top" points="${topPts}" fill="var(--iso-lvl${lvl}-top)" stroke="var(--iso-stroke-${lvl})" stroke-width="0.9" stroke-linejoin="round"/>
            </g>
          `;
        }
      }

      isoSvg.innerHTML = svg;

      isoSvg.querySelectorAll('.iso-pillar').forEach(p => {
        const wi = +p.dataset.wi;
        const count = +p.dataset.count;
        const dateStr = p.dataset.date;
        const showTip = (e) => {
          tip.show(e.clientX, e.clientY, `<span style="opacity:.65">${dateStr}</span> · <b>${count}</b> commit${count !== 1 ? 's' : ''}`);
        };
        p.addEventListener('mouseenter', e => {
          p.classList.add('is-active');
          hoveredWeek = wi;
          syncHighlights();
          showTip(e);
        });
        p.addEventListener('mousemove', showTip);
        p.addEventListener('mouseleave', () => {
          p.classList.remove('is-active');
          hoveredWeek = -1;
          syncHighlights();
          tip.hide();
        });
      });
    }

    function syncBrushPosition() {
      const leftPct = (rangeStart / N) * 100;
      const rightPct = ((rangeEnd + 1) / N) * 100;
      brushSel.style.left = leftPct + '%';
      brushSel.style.width = (rightPct - leftPct) + '%';
      handleLeft.style.left = leftPct + '%';
      handleRight.style.left = rightPct + '%';
      handleLeft.setAttribute('aria-valuemax', String(N - 1));
      handleRight.setAttribute('aria-valuemax', String(N - 1));
      handleLeft.setAttribute('aria-valuenow', String(rangeStart));
      handleRight.setAttribute('aria-valuenow', String(rangeEnd));
      handleLeft.setAttribute('aria-valuetext', `Week of ${fmtDate(commitData[rangeStart].week)}`);
      handleRight.setAttribute('aria-valuetext', `Week of ${fmtDate(commitData[rangeEnd].week)}`);
    }

    function syncStats() {
      const slice = commitData.slice(rangeStart, rangeEnd + 1);
      const total = slice.reduce((s, w) => s + w.total, 0);
      const allDays = slice.flatMap(w =>
        w.days.map((c, di) => ({ c, label: `${DAY_NAMES[di]} ${fmtDate(w.week + di * 86400)}` }))
      );
      const peak = allDays.reduce((best, cur) => cur.c > best.c ? cur : best, { c: 0, label: '—' });
      const activeDays = allDays.filter(d => d.c > 0).length;
      const wks = slice.length;

      const elTotal = document.getElementById('statTotal');
      const elTotalLbl = document.getElementById('statTotalLbl');
      const elPeak = document.getElementById('statPeakDay');
      const elPeakLbl = document.getElementById('statPeakDayLbl');
      const elActive = document.getElementById('statActiveDays');
      const elActiveLbl = document.getElementById('statActiveDaysLbl');

      if (elTotal) elTotal.textContent = String(total);
      if (elTotalLbl) elTotalLbl.textContent = `Commits · ${wks} wk${wks !== 1 ? 's' : ''}`;
      if (elPeak) elPeak.textContent = String(peak.c);
      if (elPeakLbl) elPeakLbl.textContent = peak.c > 0 ? `Peak · ${peak.label}` : 'Peak day';
      if (elActive) elActive.textContent = String(activeDays);
      if (elActiveLbl) elActiveLbl.textContent = `Active of ${wks * 7} days`;

      const isFull = rangeStart === 0 && rangeEnd === N - 1;
      if (resetBtn) resetBtn.classList.toggle('is-visible', !isFull);
      if (windowBadge) {
        windowBadge.textContent = isFull
          ? `All ${N} weeks`
          : `${fmtDate(commitData[rangeStart].week)} → ${fmtDate(commitData[rangeEnd].week + 6 * 86400)}`;
      }
    }

    function syncHighlights() {
      scrubSvg.querySelectorAll('.scrub-bar').forEach(b => {
        const wi = +b.dataset.wi;
        const inRange = wi >= rangeStart && wi <= rangeEnd;
        b.classList.toggle('is-dim', !inRange);
        b.classList.toggle('is-hover', wi === hoveredWeek);
      });
      if (scrubAxis) {
        scrubAxis.querySelectorAll('span').forEach(sp => {
          const wi = +sp.dataset.wi;
          sp.classList.toggle('in-range', wi >= rangeStart && wi <= rangeEnd);
        });
      }
      isoSvg.querySelectorAll('.iso-pillar').forEach(p => {
        const wi = +p.dataset.wi;
        const inRange = wi >= rangeStart && wi <= rangeEnd;
        p.classList.toggle('is-dim', !inRange);
        p.classList.toggle('is-week-hl', wi === hoveredWeek && inRange);
      });
    }

    function syncAll() {
      syncBrushPosition();
      syncStats();
      syncHighlights();
    }

    function attachDrag(el, mode) {
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        el.classList.add('is-dragging');
        const rect = brushTrack.getBoundingClientRect();
        if (!rect.width) return;
        const startX = e.clientX;
        const origS = rangeStart, origE = rangeEnd;
        const span = origE - origS;

        function onMove(ev) {
          const frac = (ev.clientX - rect.left) / rect.width;
          if (mode === 'left') {
            const idx = Math.max(0, Math.min(rangeEnd, Math.round(frac * N)));
            if (idx !== rangeStart) { rangeStart = idx; syncAll(); }
          } else if (mode === 'right') {
            const idx = Math.max(rangeStart, Math.min(N - 1, Math.round(frac * N) - 1));
            if (idx !== rangeEnd) { rangeEnd = idx; syncAll(); }
          } else if (mode === 'window') {
            const deltaWks = Math.round(((ev.clientX - startX) / rect.width) * N);
            const nextS = Math.max(0, Math.min(N - 1 - span, origS + deltaWks));
            if (nextS !== rangeStart) {
              rangeStart = nextS;
              rangeEnd = nextS + span;
              syncAll();
            }
          }
        }
        function onUp() {
          el.classList.remove('is-dragging');
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerup', onUp);
          el.removeEventListener('pointercancel', onUp);
        }
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      });
    }

    function attachKeys(el, mode) {
      el.addEventListener('keydown', e => {
        let handled = true;
        if (e.key === 'ArrowLeft') {
          if (mode === 'left') rangeStart = Math.max(0, rangeStart - 1);
          else rangeEnd = Math.max(rangeStart, rangeEnd - 1);
        } else if (e.key === 'ArrowRight') {
          if (mode === 'left') rangeStart = Math.min(rangeEnd, rangeStart + 1);
          else rangeEnd = Math.min(N - 1, rangeEnd + 1);
        } else if (e.key === 'Home') {
          if (mode === 'left') rangeStart = 0;
          else rangeEnd = rangeStart;
        } else if (e.key === 'End') {
          if (mode === 'left') rangeStart = rangeEnd;
          else rangeEnd = N - 1;
        } else {
          handled = false;
        }
        if (handled) {
          e.preventDefault();
          syncAll();
        }
      });
    }

    attachDrag(handleLeft, 'left');
    attachDrag(handleRight, 'right');
    attachDrag(brushSel, 'window');
    attachKeys(handleLeft, 'left');
    attachKeys(handleRight, 'right');

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        rangeStart = 0;
        rangeEnd = N - 1;
        syncAll();
      });
    }

    buildScrubChart();
    buildIsoCalendar();
    syncAll();
  })();

  /* --- Tokens histogram --- */
  (function () {
    const svg = document.querySelector('svg.tokens');
    if (!svg) return;

    const data = tokenData
      ? tokenData.map(d => (d.output_tokens || 0) + (d.input_tokens || 0))
      : Array.from({ length: 84 }, (_, i) => i < 50 ? 0 : Math.random() * 0.7 + 0.3);
    const days = data.length;
    const max = Math.max(...data, 1);
    const W = 1200, H = 200;
    const barW = W / days - 2;

    let html = '';
    for (let i = 0; i < days; i++) {
      const v = data[i] / max;
      const h = Math.max(1, v * (H - 20));
      const y = H - h;
      const x = i * (W / days) + 1;
      html += `<rect x="${x}" y="${y}" width="${barW}" height="${h}" fill="var(--accent)" opacity="${0.3 + 0.7 * v}"/>`;
    }
    html += `<line x1="0" y1="${H - 1}" x2="${W}" y2="${H - 1}" stroke="var(--hairline)"/>`;
    svg.innerHTML = html;
    animateBarsOnScroll(svg, H - 1, 4);

    if (tokenData) {
      const peakIdx = data.indexOf(Math.max(...data));
      const peakDate = new Date(tokenData[peakIdx].date);
      const peakLabel = peakDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const peakVal = Math.round(max / 1000);
      const peakEl = document.getElementById('tokensPeak');
      if (peakEl) peakEl.textContent = `${peakLabel} · ${peakVal}K`;
    }

    const axis = document.getElementById('tokensAxis');
    if (axis && tokenData) {
      const step = Math.floor(days / 6);
      axis.innerHTML = tokenData.map((d, i) => {
        if (i % step !== 0) return '<span></span>';
        return `<span>${new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>`;
      }).join('');
    }

    if (tokenData) {
      addSvgTooltip(svg, W, days, (i) => {
        const d = tokenData[i];
        const total = Math.round(((d.output_tokens || 0) + (d.input_tokens || 0)) / 1000);
        const dateLabel = new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return `<span style="opacity:.6">${dateLabel}</span> · <b>${total}K</b> tokens`;
      });
    }
  })();

  /* --- Token output vs. input line chart --- */
  (function () {
    const svg = document.querySelector('svg.tokens-line');
    if (!svg || !tokenData) return;

    const n = tokenData.length;
    const W = 1200, H = 180;
    const pad = { t: 8, r: 4, b: 4, l: 4 };
    const maxOut = Math.max(...tokenData.map(d => d.output_tokens || 0), 1);
    const maxInp = Math.max(...tokenData.map(d => d.input_tokens || 0), 1);

    const xOf  = i => pad.l + (i / (n - 1)) * (W - pad.l - pad.r);
    const yOut = v => pad.t + (1 - v / maxOut) * (H - pad.t - pad.b);
    const yInp = v => pad.t + (1 - v / maxInp) * (H - pad.t - pad.b);

    const mkD = pts => 'M ' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L ');
    const outPts = tokenData.map((d, i) => [xOf(i), yOut(d.output_tokens || 0)]);
    const inpPts = tokenData.map((d, i) => [xOf(i), yInp(d.input_tokens || 0)]);

    // Invisible hit-area rects for per-day tooltip targeting
    let hitAreas = '';
    const colW = (W - pad.l - pad.r) / n;
    for (let i = 0; i < n; i++) {
      hitAreas += `<rect class="hit" x="${(pad.l + i * colW).toFixed(1)}" y="0" width="${colW.toFixed(1)}" height="${H}" fill="transparent" data-i="${i}"/>`;
    }

    svg.innerHTML = `
      <line x1="0" y1="${H - 1}" x2="${W}" y2="${H - 1}" stroke="var(--hairline)"/>
      <path d="${mkD(outPts)}" fill="none" stroke="var(--accent)" stroke-opacity="0.7" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="${mkD(inpPts)}" fill="none" stroke="var(--ink-3)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${hitAreas}
    `;
    animateLineOnScroll(svg);

    svg.querySelectorAll('rect.hit').forEach(rect => {
      rect.addEventListener('mouseenter', (e) => {
        const i = parseInt(rect.dataset.i);
        const d = tokenData[i];
        const outK = Math.round((d.output_tokens || 0) / 1000);
        const inpK = Math.round((d.input_tokens || 0) / 1000);
        const dateLabel = new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        tip.show(e.clientX, e.clientY,
          `<span style="opacity:.6">${dateLabel}</span> · out <b>${outK}K</b> · in <b>${inpK}K</b>`);
      });
      rect.addEventListener('mousemove', (e) => {
        const i = parseInt(rect.dataset.i);
        const d = tokenData[i];
        const outK = Math.round((d.output_tokens || 0) / 1000);
        const inpK = Math.round((d.input_tokens || 0) / 1000);
        const dateLabel = new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        tip.show(e.clientX, e.clientY,
          `<span style="opacity:.6">${dateLabel}</span> · out <b>${outK}K</b> · in <b>${inpK}K</b>`);
      });
      rect.addEventListener('mouseleave', () => tip.hide());
    });

    const lineAxis = document.getElementById('tokensLineAxis');
    if (lineAxis) {
      const step = Math.floor(n / 6);
      lineAxis.innerHTML = tokenData.map((d, i) => {
        if (i % step !== 0) return '<span></span>';
        return `<span>${new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>`;
      }).join('');
    }
  })();
})();


/* ---------- Recipe charts (jtmeals live data) ---------- */
(async function () {
  const [cookData, bubbleData] = await Promise.all([
    fetch('./recipe-cook-dist.json').then(r => r.json()).catch(() => null),
    fetch('./recipe-scatter.json').then(r => r.json()).catch(() => null),
  ]);

  /* --- Cook time histogram --- */
  (function () {
    const svg = document.querySelector('svg.cooktime');
    if (!svg || !cookData) return;

    const bins = cookData.bins;
    const smoothed = cookData.smoothed;
    const W = 900, H = 280, marginX = 48, marginY = 30;
    const innerW = W - marginX * 2, innerH = H - marginY * 2;
    const maxCount = Math.max(...bins.map(b => b.count), 1);
    const step = innerW / bins.length;
    const barW = step * 0.72;

    let html = '';
    [Math.ceil(maxCount / 2), maxCount].forEach(v => {
      const y = marginY + (1 - v / maxCount) * innerH;
      html += `<line x1="${marginX}" y1="${y}" x2="${W - marginX}" y2="${y}" stroke="var(--hairline)" stroke-dasharray="2 3"/>`;
      html += `<text x="${marginX - 8}" y="${y + 4}" text-anchor="end" fill="var(--ink-4)" font-family="JetBrains Mono" font-size="10">${v}</text>`;
    });

    if (smoothed && smoothed.length === bins.length) {
      const smoothMax = Math.max(...smoothed, 1);
      const trendPts = smoothed.map((v, i) => [
        marginX + step * i + step / 2,
        marginY + (1 - v / smoothMax) * innerH,
      ]);
      html += `<path d="M ${trendPts.map(p => p.join(',')).join(' L ')}" fill="none" stroke="var(--ink-3)" stroke-width="1.5"/>`;
    }

    bins.forEach((b, i) => {
      const x = marginX + step * i + (step - barW) / 2;
      const h = (b.count / maxCount) * innerH;
      const y = marginY + innerH - h;
      html += `<rect x="${x}" y="${y}" width="${barW}" height="${h}" fill="var(--accent)" opacity="${b.label === cookData.peak_label ? 1 : 0.55}"/>`;
      html += `<text x="${x + barW / 2}" y="${H - 8}" text-anchor="middle" fill="var(--ink-3)" font-family="JetBrains Mono" font-size="11">${b.label}</text>`;
    });
    svg.innerHTML = html;
    animateBarsOnScroll(svg, marginY + innerH, 30);

    const peakEl = svg.closest('.demo')?.querySelector('.peak');
    if (peakEl && cookData.peak_label) peakEl.textContent = `peak: ${cookData.peak_label} min`;

    addSvgTooltip(svg, W, bins.length, (i) => {
      const b = bins[i];
      return `<span style="opacity:.6">${b.label} min</span> · <b>${b.count}</b> recipe${b.count !== 1 ? 's' : ''}`;
    });
  })();

  /* --- Bubble chart --- */
  (function () {
    const svg = document.querySelector('svg.bubbles');
    if (!svg || !bubbleData) return;

    const cats = bubbleData.bubbles;
    const W = 900, H = 360, mx = 58, my = 40;
    const maxPrep = Math.max(...cats.map(c => c.avg_prep), 1) * 1.15;
    const maxCook = Math.max(...cats.map(c => c.avg_cook), 1) * 1.15;

    let html = '';
    html += `<line x1="${mx}" y1="${H - my}" x2="${W - 20}" y2="${H - my}" stroke="var(--hairline)"/>`;
    html += `<line x1="${mx}" y1="${my}" x2="${mx}" y2="${H - my}" stroke="var(--hairline)"/>`;

    for (let i = 1; i <= 4; i++) {
      const v = Math.round(maxCook * i / 4);
      const y = H - my - (v / maxCook) * (H - my * 2);
      html += `<line x1="${mx}" y1="${y}" x2="${W - 20}" y2="${y}" stroke="var(--hairline)" stroke-dasharray="2 4"/>`;
      html += `<text x="${mx - 6}" y="${y + 4}" text-anchor="end" fill="var(--ink-4)" font-family="JetBrains Mono" font-size="10">${v}m</text>`;
    }
    for (let i = 1; i <= 4; i++) {
      const v = Math.round(maxPrep * i / 4);
      const x = mx + (v / maxPrep) * (W - mx - 20);
      html += `<text x="${x}" y="${H - 18}" text-anchor="middle" fill="var(--ink-4)" font-family="JetBrains Mono" font-size="10">${v}m</text>`;
    }
    html += `<text x="${W / 2}" y="${H - 4}" text-anchor="middle" fill="var(--ink-3)" font-family="JetBrains Mono" font-size="10">avg prep time</text>`;
    html += `<text x="16" y="${H / 2}" text-anchor="middle" transform="rotate(-90 16 ${H / 2})" fill="var(--ink-3)" font-family="JetBrains Mono" font-size="10">avg cook time</text>`;

    cats.forEach(c => {
      const x = mx + (c.avg_prep / maxPrep) * (W - mx - 20);
      const y = H - my - (c.avg_cook / maxCook) * (H - my * 2);
      const r = 8 + Math.sqrt(c.count) * 7;
      html += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.color}" opacity="0.85" data-cat="${c.category}" data-count="${c.count}" data-prep="${c.avg_prep}" data-cook="${c.avg_cook}"/>`;
      html += `<text x="${x}" y="${y - r - 6}" text-anchor="middle" fill="var(--ink-1)" font-family="Inter Tight" font-size="12" font-weight="500">${c.category}</text>`;
      html += `<text x="${x}" y="${y + 4}" text-anchor="middle" fill="#fff" font-family="Inter Tight" font-size="${Math.min(16, 10 + r / 4)}" font-weight="600">${c.count}</text>`;
    });
    svg.innerHTML = html;
    animateCirclesOnScroll(svg, 80);

    svg.querySelectorAll('circle').forEach(circle => {
      circle.style.cursor = 'default';
      circle.addEventListener('mouseenter', (e) => {
        const cat = circle.dataset.cat;
        const count = circle.dataset.count;
        const prep = Math.round(circle.dataset.prep);
        const cook = Math.round(circle.dataset.cook);
        tip.show(e.clientX, e.clientY,
          `<b>${cat}</b> · ${count} recipes · prep ${prep}m · cook ${cook}m`);
      });
      circle.addEventListener('mousemove', (e) => {
        const cat = circle.dataset.cat;
        const count = circle.dataset.count;
        const prep = Math.round(circle.dataset.prep);
        const cook = Math.round(circle.dataset.cook);
        tip.show(e.clientX, e.clientY,
          `<b>${cat}</b> · ${count} recipes · prep ${prep}m · cook ${cook}m`);
      });
      circle.addEventListener('mouseleave', () => tip.hide());
    });
  })();
})();
