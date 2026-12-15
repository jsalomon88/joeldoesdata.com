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


/* ---------- Recipe Book Stats (JDD-aligned Linked Scrubber + Prep→Cook Waterfall) ---------- */
(async function () {
  const card = document.getElementById('jtmStatsCard');
  if (!card) return;

  const cookData = await fetch('./recipe-cook-dist.json').then(r => r.json()).catch(() => null);
  const items = cookData && Array.isArray(cookData.recipes) ? cookData.recipes : [];
  if (!items.length) return;

  const BINS = ['0–10m', '10–20m', '20–30m', '30–40m', '40–50m', '50–60m', '60+m'];
  const BIN_SHORT = ['0–10', '10–20', '20–30', '30–40', '40–50', '50–60', '60+'];
  const N_BINS = BINS.length;
  const MAX_MIN = 80;

  const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const binOf = cook => (cook === null || cook === undefined) ? -1 : Math.min(Math.floor(cook / 10), 6);

  const catMap = {};
  const globalBins = new Array(N_BINS).fill(0);
  items.forEach(r => {
    const cat = (r.category || 'other').toLowerCase();
    if (!catMap[cat]) catMap[cat] = [];
    catMap[cat].push(r);
    const bi = binOf(r.cook);
    if (bi >= 0) globalBins[bi]++;
  });

  const categories = Object.entries(catMap)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([cat, list]) => {
      const preps = list.map(x => x.prep).filter(v => v !== null && v !== undefined).map(v => Math.min(v, 120));
      const cooks = list.map(x => x.cook).filter(v => v !== null && v !== undefined).map(v => Math.min(v, 120));
      const bins = new Array(N_BINS).fill(0);
      list.forEach(x => { const bi = binOf(x.cook); if (bi >= 0) bins[bi]++; });
      return {
        cat,
        list,
        total: list.length,
        avgPrep: preps.length ? preps.reduce((a, b) => a + b, 0) / preps.length : 0,
        avgCook: cooks.length ? cooks.reduce((a, b) => a + b, 0) / cooks.length : 0,
        bins,
      };
    });

  const st = { s: 0, e: N_BINS - 1, hovBin: -1, pinnedCat: null, hovCat: null };
  const scrubSvg = document.getElementById('jtmScrubSvg');
  const scrubAxis = document.getElementById('jtmScrubAxis');
  const brushTrack = document.getElementById('jtmBrushTrack');
  const brushSel = document.getElementById('jtmBrushSel');
  const handleL = document.getElementById('jtmHandleL');
  const handleR = document.getElementById('jtmHandleR');
  const resetBtn = document.getElementById('jtmStatsReset');
  const windowBadge = document.getElementById('jtmWindowBadge');
  const wfAxis = document.getElementById('jtmWfAxis');
  const wfRows = document.getElementById('jtmWfRows');

  scrubAxis.innerHTML = BIN_SHORT.map((l, i) => `<span data-bi="${i}">${l}m</span>`).join('');
  wfAxis.innerHTML = [0, 20, 40, 60, 80].map(m =>
    `<span class="jtm-wf-tick" style="left:${(m / MAX_MIN) * 100}%">${m === 80 ? '80m+' : `${m}m`}</span>`
  ).join('');

  function buildCurve(pts) {
    let d = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = ((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1);
      const my = ((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1);
      d += ` Q ${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${mx},${my}`;
    }
    d += ` T ${pts[pts.length - 1][0].toFixed(1)},${pts[pts.length - 1][1].toFixed(1)}`;
    return d;
  }

  function renderScrub() {
    const activeCat = st.pinnedCat || st.hovCat;
    const catObj = activeCat ? categories.find(c => c.cat === activeCat) : null;
    const counts = catObj ? catObj.bins : globalBins;
    const ghost = catObj ? globalBins : null;

    const W = 840, H = 120;
    const slotW = W / N_BINS;
    const barW = slotW * 0.56;
    const maxV = Math.max(...(ghost || counts), 1);
    const smoothed = counts.map((v, i) => {
      const p = i > 0 ? counts[i - 1] : v;
      const n = i < counts.length - 1 ? counts[i + 1] : v;
      return (p + v + n) / 3;
    });
    const pts = smoothed.map((v, i) => [i * slotW + slotW / 2, H - 12 - (v / maxV) * (H - 26)]);

    let html = `<line x1="0" y1="${H - 10}" x2="${W}" y2="${H - 10}" stroke="var(--hairline-strong)"/>`;
    for (let i = 0; i < N_BINS; i++) {
      const x = i * slotW + (slotW - barW) / 2;
      if (ghost) {
        const gh = ghost[i] === 0 ? 3 : Math.max(5, (ghost[i] / maxV) * (H - 26));
        html += `<rect class="jtm-scrub-ghost" x="${x.toFixed(1)}" y="${(H - 10 - gh).toFixed(1)}" width="${barW.toFixed(1)}" height="${gh.toFixed(1)}" rx="4"/>`;
      }
      const c = counts[i];
      const h = c === 0 ? 3 : Math.max(6, (c / maxV) * (H - 26));
      const y = H - 10 - h;
      const inRange = i >= st.s && i <= st.e;
      const isHov = i === st.hovBin;
      const op = c === 0 ? 0.14 : (inRange ? 0.86 : 0.16);
      html += `<rect class="jtm-scrub-bar ${!inRange ? 'is-dim' : ''} ${isHov ? 'is-hover' : ''}" data-bi="${i}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="var(--accent)" opacity="${op}"/>`;
      if (c > 0 && inRange) {
        html += `<text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(12, y - 5).toFixed(1)}" text-anchor="middle" font-family="var(--font-mono)" font-size="10.5" fill="var(--ink-2)" pointer-events="none">${c}</text>`;
      }
      html += `<rect class="jtm-scrub-hit" data-bi="${i}" x="${(i * slotW).toFixed(1)}" y="0" width="${slotW.toFixed(1)}" height="${H}" fill="transparent" style="cursor:pointer"/>`;
    }
    html += `<path d="${buildCurve(pts)}" fill="none" stroke="var(--accent)" stroke-opacity="0.34" stroke-width="1.5" stroke-dasharray="3 3" pointer-events="none"/>`;
    scrubSvg.innerHTML = html;

    scrubSvg.querySelectorAll('.jtm-scrub-hit').forEach(hit => {
      const bi = +hit.dataset.bi;
      const show = e => {
        const lbl = activeCat ? `${esc(activeCat)} · ${BINS[bi]}` : BINS[bi];
        tip.show(e.clientX, e.clientY, `<span style="opacity:.68">${lbl}</span> · <b>${counts[bi]}</b> recipe${counts[bi] !== 1 ? 's' : ''}`);
      };
      hit.addEventListener('mouseenter', e => { st.hovBin = bi; syncAll(); show(e); });
      hit.addEventListener('mousemove', show);
      hit.addEventListener('mouseleave', () => { st.hovBin = -1; syncAll(); tip.hide(); });
      hit.addEventListener('click', () => {
        if (st.s === bi && st.e === bi) { st.s = 0; st.e = N_BINS - 1; }
        else { st.s = bi; st.e = bi; }
        syncAll();
      });
    });

    const isFull = st.s === 0 && st.e === N_BINS - 1;
    const rangeTxt = isFull ? 'All cook times' : (st.s === st.e ? BINS[st.s] : `${BIN_SHORT[st.s]} → ${BINS[st.e]}`);
    windowBadge.textContent = activeCat ? `${activeCat.toUpperCase()} · ${rangeTxt}` : rangeTxt;
  }

  function syncAll() {
    const isFull = st.s === 0 && st.e === N_BINS - 1;
    const lPct = (st.s / N_BINS) * 100;
    const rPct = ((st.e + 1) / N_BINS) * 100;
    brushSel.style.left = lPct + '%';
    brushSel.style.width = (rPct - lPct) + '%';
    handleL.style.left = lPct + '%';
    handleR.style.left = rPct + '%';
    handleL.setAttribute('aria-valuenow', String(st.s));
    handleR.setAttribute('aria-valuenow', String(st.e));
    handleL.setAttribute('aria-valuetext', BINS[st.s]);
    handleR.setAttribute('aria-valuetext', BINS[st.e]);

    scrubAxis.querySelectorAll('span').forEach(sp => {
      const bi = +sp.dataset.bi;
      sp.classList.toggle('in-range', bi >= st.s && bi <= st.e);
    });

    renderScrub();

    const subset = items.filter(r => {
      if (st.pinnedCat && (r.category || 'other').toLowerCase() !== st.pinnedCat) return false;
      if (isFull) return true;
      const bi = binOf(r.cook);
      return bi >= st.s && bi <= st.e;
    });
    const cooks = subset.map(r => r.cook).filter(v => v !== null && v !== undefined).sort((a, b) => a - b);
    const med = cooks.length ? cooks[Math.floor(cooks.length / 2)] : 0;
    const under30 = cooks.length ? Math.round((cooks.filter(v => v <= 30).length / cooks.length) * 100) : 0;

    const catCounts = {};
    subset.forEach(r => {
      const c = (r.category || 'other').toLowerCase();
      catCounts[c] = (catCounts[c] || 0) + 1;
    });
    const topEntry = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0];

    document.getElementById('jtmStatCount').textContent = String(subset.length);
    document.getElementById('jtmStatCountLbl').textContent = st.pinnedCat
      ? `${st.pinnedCat} recipes`
      : (isFull ? 'Total recipes' : 'Matching recipes');
    document.getElementById('jtmStatMedian').innerHTML = cooks.length ? `${med}<span>m</span>` : '—';
    document.getElementById('jtmStatQuick').innerHTML = cooks.length ? `${under30}<span>%</span>` : '—';
    document.getElementById('jtmStatTopCat').textContent = topEntry
      ? topEntry[0].charAt(0).toUpperCase() + topEntry[0].slice(1)
      : '—';
    document.getElementById('jtmStatTopCatLbl').textContent = topEntry ? `${topEntry[1]} in window` : 'Top category';

    resetBtn.classList.toggle('is-visible', !isFull || !!st.pinnedCat);

    wfRows.innerHTML = categories.map(c => {
      const inWin = isFull ? c.list : c.list.filter(r => {
        const bi = binOf(r.cook);
        return bi >= st.s && bi <= st.e;
      });
      const preps = inWin.map(r => r.prep).filter(v => v !== null && v !== undefined).map(v => Math.min(v, 120));
      const cks = inWin.map(r => r.cook).filter(v => v !== null && v !== undefined).map(v => Math.min(v, 120));
      const ap = preps.length ? preps.reduce((a, b) => a + b, 0) / preps.length : c.avgPrep;
      const ac = cks.length ? cks.reduce((a, b) => a + b, 0) / cks.length : c.avgCook;
      const tot = ap + ac;

      const prepPct = Math.min(100, (ap / MAX_MIN) * 100);
      const cookPct = Math.min(100 - prepPct, (ac / MAX_MIN) * 100);

      const isPinned = st.pinnedCat === c.cat;
      const isDim = (st.pinnedCat && !isPinned) || (st.hovBin >= 0 && c.bins[st.hovBin] === 0);
      const isZero = inWin.length === 0;
      const cntTxt = isFull ? `${c.total}` : `${inWin.length}/${c.total}`;

      const samples = inWin.slice(0, 6).map(r => {
        const t = r.cook !== null && r.cook !== undefined ? `${r.cook}m cook` : 'no cook time';
        return `<span class="jtm-wf-sample">${esc(r.name)} <span>${t}</span></span>`;
      }).join('');

      return `
        <div class="jtm-wf-row ${isPinned ? 'is-pinned' : ''} ${isDim ? 'is-dim' : ''} ${isZero ? 'is-zero' : ''}" data-cat="${esc(c.cat)}" tabindex="0" role="button" aria-expanded="${isPinned ? 'true' : 'false'}">
          <div class="jtm-wf-row__main">
            <div class="jtm-wf-cat">
              <span class="jtm-wf-cat__name">${esc(c.cat)}</span>
              <span class="jtm-wf-cat__cnt">${cntTxt}</span>
            </div>
            <div class="jtm-wf-track">
              <div class="jtm-wf-gridline" style="left:25%"></div>
              <div class="jtm-wf-gridline" style="left:50%"></div>
              <div class="jtm-wf-gridline" style="left:75%"></div>
              <div class="jtm-wf-seg-wrap">
                <div class="jtm-wf-seg--prep" style="width:${isZero ? 0 : Math.max(2, prepPct).toFixed(1)}%"></div>
                <div class="jtm-wf-seg--cook" style="width:${isZero ? 0 : Math.max(2, cookPct).toFixed(1)}%"></div>
              </div>
            </div>
            <div class="jtm-wf-time">${isZero ? '—' : `<b>${Math.round(tot)}m</b>`}</div>
          </div>
          <div class="jtm-wf-drawer">
            <div class="jtm-wf-drawer__meta">Avg prep ${Math.round(ap)}m · Avg cook ${Math.round(ac)}m · ${inWin.length} matching recipe${inWin.length !== 1 ? 's' : ''}</div>
            <div class="jtm-wf-samples">${samples || '<span class="jtm-wf-sample">No recipes in selected cook-time window</span>'}</div>
          </div>
        </div>
      `;
    }).join('');

    wfRows.querySelectorAll('.jtm-wf-row').forEach(row => {
      const cat = row.dataset.cat;
      const cObj = categories.find(x => x.cat === cat);
      const togglePin = () => {
        st.pinnedCat = st.pinnedCat === cat ? null : cat;
        st.hovCat = null;
        syncAll();
      };
      row.addEventListener('mouseenter', e => {
        if (!st.pinnedCat) { st.hovCat = cat; renderScrub(); }
        tip.show(e.clientX, e.clientY, `<b>${esc(cat)}</b> · ${cObj.total} recipes · prep ${Math.round(cObj.avgPrep)}m + cook ${Math.round(cObj.avgCook)}m`);
      });
      row.addEventListener('mousemove', e => {
        tip.show(e.clientX, e.clientY, `<b>${esc(cat)}</b> · ${cObj.total} recipes · prep ${Math.round(cObj.avgPrep)}m + cook ${Math.round(cObj.avgCook)}m`);
      });
      row.addEventListener('mouseleave', () => {
        if (!st.pinnedCat) { st.hovCat = null; renderScrub(); }
        tip.hide();
      });
      row.addEventListener('click', togglePin);
      row.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePin(); }
      });
    });
  }

  function attachDrag(el, mode) {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-dragging');
      const rect = brushTrack.getBoundingClientRect();
      if (!rect.width) return;
      const startX = e.clientX;
      const origS = st.s, origE = st.e;
      const span = origE - origS;
      function onMove(ev) {
        const frac = (ev.clientX - rect.left) / rect.width;
        if (mode === 'left') {
          const idx = Math.max(0, Math.min(st.e, Math.round(frac * N_BINS)));
          if (idx !== st.s) { st.s = idx; syncAll(); }
        } else if (mode === 'right') {
          const idx = Math.max(st.s, Math.min(N_BINS - 1, Math.round(frac * N_BINS) - 1));
          if (idx !== st.e) { st.e = idx; syncAll(); }
        } else {
          const delta = Math.round(((ev.clientX - startX) / rect.width) * N_BINS);
          const nextS = Math.max(0, Math.min(N_BINS - 1 - span, origS + delta));
          if (nextS !== st.s) { st.s = nextS; st.e = nextS + span; syncAll(); }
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
        if (mode === 'left') st.s = Math.max(0, st.s - 1);
        else st.e = Math.max(st.s, st.e - 1);
      } else if (e.key === 'ArrowRight') {
        if (mode === 'left') st.s = Math.min(st.e, st.s + 1);
        else st.e = Math.min(N_BINS - 1, st.e + 1);
      } else if (e.key === 'Home') {
        if (mode === 'left') st.s = 0;
        else st.e = st.s;
      } else if (e.key === 'End') {
        if (mode === 'left') st.s = st.e;
        else st.e = N_BINS - 1;
      } else {
        handled = false;
      }
      if (handled) { e.preventDefault(); syncAll(); }
    });
  }

  attachDrag(handleL, 'left');
  attachDrag(handleR, 'right');
  attachDrag(brushSel, 'window');
  attachKeys(handleL, 'left');
  attachKeys(handleR, 'right');
  resetBtn.addEventListener('click', () => {
    st.s = 0; st.e = N_BINS - 1; st.pinnedCat = null; st.hovCat = null;
    syncAll();
  });

  syncAll();
})();
