/* Tiny SVG chart helpers — no chart library (Person 3)
   CCCharts.stackedBars(container, rows, segments)
   CCCharts.lineChart(container, { labels, series, yMax, format })
   CCCharts.columnChart(container, { labels, values, extra, color, yMax, format })
   Every chart gets a hover tooltip; values are written with textContent. */
const CCCharts = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  // one tooltip element shared by all charts
  let tip;
  function tooltip() {
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'chart-tooltip';
      tip.setAttribute('role', 'status');
      tip.hidden = true;
      document.body.append(tip);
    }
    return tip;
  }
  function showTip(event, lines) {
    const t = tooltip();
    t.replaceChildren(...lines.map((line, i) => {
      const row = document.createElement('div');
      if (i === 0) row.className = 'chart-tooltip-title';
      if (Array.isArray(line)) {
        const sw = document.createElement('span');
        sw.className = 'chart-swatch';
        sw.style.background = line[0];
        row.append(sw, document.createTextNode(line[1]));
      } else {
        row.textContent = line;
      }
      return row;
    }));
    t.hidden = false;
    const x = Math.min(event.clientX + 14, window.innerWidth - t.offsetWidth - 8);
    const y = Math.min(event.clientY + 14, window.innerHeight - t.offsetHeight - 8);
    t.style.left = x + 'px';
    t.style.top = y + 'px';
  }
  function hideTip() { if (tip) tip.hidden = true; }

  // ------------------------------------------------------------------
  // Horizontal stacked bars, one row per category, HTML (not SVG) so it
  // reflows on phones. segments: [{ key, label, color }]
  // ------------------------------------------------------------------
  function stackedBars(container, rows, segments) {
    container.replaceChildren();
    for (const row of rows) {
      const total = segments.reduce((s, seg) => s + row[seg.key], 0);
      const line = document.createElement('div');
      line.className = 'stack-row';
      const name = document.createElement('span');
      name.className = 'stack-name';
      name.textContent = row.name;
      const track = document.createElement('div');
      track.className = 'stack-track';
      for (const seg of segments) {
        const value = row[seg.key];
        if (!value) continue;
        const part = document.createElement('div');
        part.className = 'stack-part';
        part.style.width = (100 * value / Math.max(1, total)) + '%';
        part.style.background = seg.color;
        part.tabIndex = 0;
        part.setAttribute('aria-label', `${row.name}: ${value} ${seg.label.toLowerCase()}`);
        const lines = [row.name, [seg.color, `${seg.label}: ${value} of ${total}`]];
        part.addEventListener('mousemove', e => showTip(e, lines));
        part.addEventListener('mouseleave', hideTip);
        part.addEventListener('focus', () => {
          const r = part.getBoundingClientRect();
          showTip({ clientX: r.left, clientY: r.bottom }, lines);
        });
        part.addEventListener('blur', hideTip);
        track.append(part);
      }
      const totalLabel = document.createElement('strong');
      totalLabel.textContent = total;
      line.append(name, track, totalLabel);
      container.append(line);
    }
  }

  // ------------------------------------------------------------------
  // Line chart with crosshair tooltip and direct end labels.
  // series: [{ name, color, values: [number|null] }]
  // ------------------------------------------------------------------
  function lineChart(container, { labels, series, yMax = 1, format = v => v, height = 260 }) {
    container.replaceChildren();
    const width = Math.max(320, container.clientWidth || 600);
    const m = { top: 16, right: 110, bottom: 30, left: 44 };
    const w = width - m.left - m.right;
    const h = height - m.top - m.bottom;
    const x = i => m.left + (labels.length === 1 ? w / 2 : (i * w) / (labels.length - 1));
    const y = v => m.top + h - (v / yMax) * h;

    const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', height, role: 'img' });
    svg.setAttribute('aria-label', 'Line chart: ' + series.map(s => s.name).join(', '));

    // recessive grid + y axis labels
    for (let t = 0; t <= 4; t++) {
      const v = (yMax * t) / 4;
      svg.append(svgEl('line', { x1: m.left, x2: m.left + w, y1: y(v), y2: y(v), class: 'grid' }));
      const label = svgEl('text', { x: m.left - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' });
      label.textContent = format(v);
      svg.append(label);
    }
    const step = Math.ceil(labels.length / 8);
    labels.forEach((lab, i) => {
      if (i % step && i !== labels.length - 1) return;
      const t = svgEl('text', { x: x(i), y: height - 8, 'text-anchor': 'middle', class: 'axis' });
      t.textContent = lab;
      svg.append(t);
    });

    // lines, markers, direct labels (nudged apart so they don't collide)
    const ends = [];
    for (const s of series) {
      let d = '';
      s.values.forEach((v, i) => {
        if (v === null || v === undefined) return;
        d += (d && s.values[i - 1] !== null && s.values[i - 1] !== undefined ? 'L' : 'M') + x(i) + ' ' + y(v) + ' ';
      });
      svg.append(svgEl('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      s.values.forEach((v, i) => {
        if (v === null || v === undefined) return;
        svg.append(svgEl('circle', { cx: x(i), cy: y(v), r: 4, fill: s.color, stroke: 'var(--white,#fff)', 'stroke-width': 2 }));
      });
      const lastIndex = s.values.map((v, i) => (v === null || v === undefined ? -1 : i)).filter(i => i >= 0).pop();
      if (lastIndex !== undefined) ends.push({ s, y: y(s.values[lastIndex]), x: x(lastIndex) });
    }
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
    for (const e of ends) {
      const t = svgEl('text', { x: e.x + 10, y: e.y + 4, class: 'direct-label' });
      t.textContent = e.s.name;
      svg.append(t);
    }

    // crosshair + tooltip
    const cross = svgEl('line', { y1: m.top, y2: m.top + h, class: 'crosshair', visibility: 'hidden' });
    svg.append(cross);
    const hit = svgEl('rect', { x: m.left, y: m.top, width: w, height: h, fill: 'transparent' });
    hit.addEventListener('mousemove', e => {
      const box = svg.getBoundingClientRect();
      const px = ((e.clientX - box.left) / box.width) * width;
      const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - m.left) / w) * (labels.length - 1))));
      cross.setAttribute('x1', x(i));
      cross.setAttribute('x2', x(i));
      cross.setAttribute('visibility', 'visible');
      showTip(e, [labels[i], ...series.map(s => [s.color, `${s.name}: ${s.values[i] === null || s.values[i] === undefined ? 'no reports' : format(s.values[i])}`])]);
    });
    hit.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
    svg.append(hit);
    container.append(svg);
  }

  // ------------------------------------------------------------------
  // Column chart (single series). extra[i] adds a line to the tooltip.
  // ------------------------------------------------------------------
  function columnChart(container, { labels, values, extra = [], color, yMax = 1, format = v => v, height = 220 }) {
    container.replaceChildren();
    const width = Math.max(320, container.clientWidth || 600);
    const m = { top: 14, right: 12, bottom: 30, left: 44 };
    const w = width - m.left - m.right;
    const h = height - m.top - m.bottom;
    const band = w / labels.length;
    const barW = Math.max(4, Math.min(28, band - 4)); // ≥ 2px gap each side
    const y = v => m.top + h - (v / yMax) * h;

    const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', height, role: 'img' });
    svg.setAttribute('aria-label', 'Column chart');
    for (let t = 0; t <= 4; t++) {
      const v = (yMax * t) / 4;
      svg.append(svgEl('line', { x1: m.left, x2: m.left + w, y1: y(v), y2: y(v), class: 'grid' }));
      const label = svgEl('text', { x: m.left - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' });
      label.textContent = format(v);
      svg.append(label);
    }
    labels.forEach((lab, i) => {
      const cx = m.left + band * i + band / 2;
      const v = values[i];
      if (v !== null && v !== undefined) {
        const top = y(v);
        const bh = Math.max(1, m.top + h - top);
        const r = Math.min(4, bh / 2);
        // rounded data-end, square at the baseline
        const x0 = cx - barW / 2;
        const x1 = cx + barW / 2;
        const base = m.top + h;
        const d = `M${x0} ${base} L${x0} ${top + r} Q${x0} ${top} ${x0 + r} ${top} L${x1 - r} ${top} Q${x1} ${top} ${x1} ${top + r} L${x1} ${base} Z`;
        svg.append(svgEl('path', { d, fill: color }));
      }
      // hit target wider than the bar
      const hit = svgEl('rect', { x: m.left + band * i, y: m.top, width: band, height: h, fill: 'transparent' });
      hit.addEventListener('mousemove', e => showTip(e, [lab, [color, v === null || v === undefined ? 'No reports' : format(v)], extra[i]].filter(Boolean)));
      hit.addEventListener('mouseleave', hideTip);
      svg.append(hit);
      if (labels.length <= 12 || i % 2 === 0) {
        const t = svgEl('text', { x: cx, y: height - 8, 'text-anchor': 'middle', class: 'axis' });
        t.textContent = lab;
        svg.append(t);
      }
    });
    container.append(svg);
  }

  return { stackedBars, lineChart, columnChart, hideTip };
})();
