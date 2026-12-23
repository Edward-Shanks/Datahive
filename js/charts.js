/* ==========================================================================
   Datahive CXO Portal — ECharts Wrapper & Palette Helpers
   Automatic ResizeObserver, crisp tooltip defaults, offline fallback
   ========================================================================== */

(function (global) {
  const PALETTE = {
    primary: '#4f46e5',
    sky: '#0ea5e9',
    emerald: '#10b981',
    amber: '#f59e0b',
    red: '#ef4444',
    violet: '#7c3aed',
    slate: '#64748b',
    teal: '#0d9488',
    pink: '#ec4899',
    colors: ['#4f46e5','#0ea5e9','#10b981','#f59e0b','#ef4444','#7c3aed','#0d9488','#ec4899','#64748b']
  };

  const instances = new Map();
  let ro = null;

  function ensureObserver() {
    if (ro || typeof ResizeObserver === 'undefined') return;
    ro = new ResizeObserver(entries => {
      for (const e of entries) {
        const inst = instances.get(e.target);
        if (inst && !inst.isDisposed()) inst.resize();
      }
    });
  }

  function disposeAll() {
    instances.forEach((inst, el) => {
      if (ro) ro.unobserve(el);
      if (!inst.isDisposed()) inst.dispose();
    });
    instances.clear();
  }

  function mount(elOrId, option, onClick) {
    const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
    if (!el) return null;
    if (typeof echarts === 'undefined') {
      el.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#64748b;font-size:12.5px;border:1px dashed #cbd5e1;border-radius:8px;padding:12px;text-align:center;">Chart library (ECharts CDN) unavailable offline. All tables and KPIs remain active.</div>`;
      return null;
    }
    let inst = instances.get(el);
    if (inst && !inst.isDisposed()) {
      inst.clear();
    } else {
      inst = echarts.init(el);
      instances.set(el, inst);
      ensureObserver();
      if (ro) ro.observe(el);
    }
    const baseOpt = {
      color: PALETTE.colors,
      textStyle: { fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif', color: '#334155' },
      animationDuration: 350,
      ...option
    };
    inst.setOption(baseOpt, true);
    inst.off('click');
    if (typeof onClick === 'function') inst.on('click', onClick);
    return inst;
  }

  function gaugeOption(value, title, opts = {}) {
    const max = opts.max || 100;
    const unit = opts.unit !== undefined ? opts.unit : '';
    const v = value == null || !isFinite(value) ? 0 : +value.toFixed(1);
    const dark = !!opts.dark;
    const color = opts.color || (v >= 80 ? PALETTE.emerald : v >= 60 ? '#22c55e' : v >= 40 ? PALETTE.amber : PALETTE.red);
    return {
      series: [{
        type: 'gauge',
        startAngle: 205,
        endAngle: -25,
        min: 0,
        max,
        progress: { show: true, width: opts.width || 14, roundCap: true, itemStyle: { color } },
        axisLine: { roundCap: true, lineStyle: { width: opts.width || 14, color: [[1, dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0']] } },
        pointer: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '8%'],
          fontSize: opts.fontSize || 28,
          fontWeight: 700,
          color: dark ? '#ffffff' : '#0f172a',
          formatter: () => `${v}${unit}`
        },
        title: {
          offsetCenter: [0, '42%'],
          fontSize: 11.5,
          color: dark ? '#cbd5e1' : '#64748b'
        },
        data: [{ value: Math.min(max, Math.max(0, v)), name: title }]
      }]
    };
  }

  function bulletOption(label, actual, target, max, unit = '', invert = false) {
    const ratio = target ? actual / target : 0;
    const good = invert ? actual <= target : actual >= target;
    const barColor = good ? PALETTE.emerald : (ratio >= 0.8 && !invert ? PALETTE.amber : PALETTE.red);
    return {
      grid: { left: 10, right: 16, top: 8, bottom: 20, containLabel: true },
      tooltip: { trigger: 'axis', axisPointer: { type: 'none' } },
      xAxis: { type: 'value', max: Math.max(max, actual * 1.15, target * 1.15), splitLine: { show: false }, axisLabel: { fontSize: 10, color: '#64748b' } },
      yAxis: { type: 'category', data: [label], axisLine: { show: false }, axisTick: { show: false }, axisLabel: { fontSize: 12, fontWeight: 600, color: '#0f172a' } },
      series: [
        { type: 'bar', data: [Math.max(max, actual * 1.15, target * 1.15)], barWidth: 20, itemStyle: { color: '#f1f5f9', borderRadius: 4 }, silent: true, z: 1 },
        { type: 'bar', data: [+actual.toFixed(2)], barWidth: 11, barGap: '-77%', itemStyle: { color: barColor, borderRadius: 3 }, z: 2, label: { show: true, position: 'right', fontSize: 11, fontWeight: 700, color: '#0f172a', formatter: `${actual.toFixed(1)}${unit}` } },
        { type: 'scatter', data: [[+target.toFixed(2), label]], symbol: 'rect', symbolSize: [4, 26], itemStyle: { color: '#0f172a' }, z: 3, name: 'Target' }
      ]
    };
  }

  global.DH_CHARTS = { PALETTE, mount, disposeAll, gaugeOption, bulletOption };
})(typeof window !== 'undefined' ? window : globalThis);
