/* ==========================================================================
   Datahive CXO Portal — Metric Rules & Aggregation Engine
   Reconciled verbatim with source notebook / CXO_Dashboard_Build_Spec.md
   ========================================================================== */

(function (global) {
  const AGE = ['age_0_30','age_31_60','age_61_90','age_91_180','age_181_270','age_271_365','age_365_plus'];
  const AGE_LABELS = ['0–30d','31–60d','61–90d','91–180d','181–270d','271–365d','365+d'];
  const AGE_MIDPOINTS = [15, 45, 75, 135, 225, 318, 400];

  const sum = (a, k) => a.reduce((t, r) => t + (r[k] || 0), 0);
  const daysIn = m => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
  const median = v => {
    const s = [...v].sort((a, b) => a - b), n = s.length;
    if (!n) return 0;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  };
  const growth = v => v > 20 ? 'Fast Growing' : v < -20 ? 'Declining' : 'Stable';
  const first = rules => (rules.find(r => r[0]) || [])[1];
  const cl = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

  function compute(skus, monthly) {
    const info = Object.fromEntries(skus.map(s => [s.sku, s]));
    const rows = monthly.map(r => ({ ...r, ...info[r.sku] }))
      .sort((a, b) => a.sku.localeCompare(b.sku) || a.month.localeCompare(b.month));
    for (const r of rows) {
      r.organic_sales = r.total_sales - r.ad_sales;
      r.organic_pct = r.total_sales ? r.organic_sales / r.total_sales * 100 : 0;
      r.acos = r.ad_sales ? r.ad_spend / r.ad_sales * 100 : (r.ad_spend ? Infinity : 0);
      r.tacos = r.total_sales ? r.ad_spend / r.total_sales * 100 : (r.ad_spend ? Infinity : 0);
      r.roas = r.ad_spend > 0 ? r.ad_sales / r.ad_spend : null;
      r.sellable = r.fulfillable + r.fc_transfer;
      r.sellable_with_inbound = r.sellable + r.inbound;
      r.util = r.sellable ? r.units / r.sellable * 100 : null;
      r.aged = r.age_181_270 + r.age_271_365 + r.age_365_plus;
      r.fresh = r.age_0_30 + r.age_31_60 + r.age_61_90;
      r.aged_pct = r.sellable ? r.aged / r.sellable * 100 : null;
      r.age_risk = r.aged_pct > 30 ? 'High Risk' : r.aged_pct > 10 ? 'Medium Risk' : 'Healthy';
      r.returns = r.ret_damaged + r.ret_wrong_item + r.ret_changed_mind + r.ret_quality;
      r.return_rate = r.units ? r.returns / r.units * 100 : 0;
      r.dos = r.units ? r.sellable / (r.units / daysIn(r.month)) : null;
      r.sell_through = (r.units + r.sellable) ? r.units / (r.units + r.sellable) * 100 : 0;
      r.inventory_value = r.sellable * r.unit_cost;
      r.aged_270_plus = r.age_271_365 + r.age_365_plus;
      const wSum = AGE.reduce((t, k, idx) => t + r[k] * AGE_MIDPOINTS[idx], 0);
      r.weighted_age = r.sellable ? wSum / r.sellable : 0;
      r.storage_ratio = r.total_sales ? r.storage_cost / r.total_sales * 100 : 0;
    }
    const tot = {};
    for (const r of rows) {
      const t = tot[r.month] ||= { s: 0, o: 0 };
      t.s += r.total_sales;
      t.o += r.organic_sales;
    }
    const med = median(rows.map(r => r.ad_spend));
    const by = {};
    rows.forEach(r => (by[r.sku] ||= []).push(r));
    for (const L of Object.values(by)) L.forEach((r, k) => {
      const p = L[k - 1], y = L[k - 12];
      r.contrib = tot[r.month].s ? r.total_sales / tot[r.month].s * 100 : 0;
      r.org_share = tot[r.month].o ? r.organic_sales / tot[r.month].o * 100 : 0;
      const c = r.contrib, o = r.org_share, s = r.ad_spend;
      r.sku_type = c >= 5 ? 'Critical' : c >= 2 ? 'Non-Critical' : 'Review';
      r.sales_alert = p && c < p.contrib && c >= 2 ? 'Sales Contribution Down' : 'Stable Sales';
      r.organic_alert = p && o < p.org_share ? 'Organic Contribution Down' : 'Stable Organic';
      const mom = p && p.total_sales ? (r.total_sales - p.total_sales) / p.total_sales * 100 : null;
      r.prev_sales = p ? p.total_sales : null;
      r.prev_storage = p ? p.storage_cost : null;
      r.prev_organic = p ? p.organic_sales : null;
      r.org_mom = p && p.organic_sales ? (r.organic_sales - p.organic_sales) / p.organic_sales * 100 : null;
      r.org_momentum = 0.5 * r.organic_pct + 0.5 * cl(50 + 2 * (r.org_mom || 0));
      r.mom = mom;
      r.yoy = y && y.total_sales ? (r.total_sales - y.total_sales) / y.total_sales * 100 : null;
      r.status_mom = growth(mom);
      r.status_yoy = growth(r.yoy);
      const d = r.total_sales ? r.ad_sales / r.total_sales * 100 : 0;
      const has = mom !== null;
      r.ad_dep = d;
      r.ad_dep_type = d > 70 ? 'Highly Ad Dependent' : d >= 40 ? 'Moderate' : 'Strong Organic SKU';
      r.growth_ad_alert = (has && first([
        [d > 50 && mom > 0 && mom <= 50, 'Ad Driven Growth'],
        [d > 50 && mom > 50, 'High Growth via Ads'],
        [d > 50 && mom < 0, 'Wasted Ad Spend'],
        [d < 50 && mom > 0 && mom <= 50, 'Healthy Organic Growth'],
        [d < 50 && mom > 50, 'Organic Star SKU'],
        [d < 0 && mom < 0, 'Organic Decline']
      ])) || 'Stable';
      r.spend_alert = (has && first([
        [s > med && mom < 0 && o < 0, 'Severe Wasted Spend'],
        [s > med && mom >= 0 && mom < 10 && o < 0, 'Inefficient Ad Spend'],
        [s > med && mom > 20 && o > 10, 'Efficient Ad Scaling'],
        [s < med && mom > 30 && o > 20, 'Organic Strong Growth'],
        [s < med && mom > 0 && o < 0, 'Weak Organic Momentum']
      ])) || 'Healthy';
      r.overspend = r.tacos > 20 && c < 2 ? 'Overspending on Low Contributor' : 'Normal';
      r.ad_spend_growth = p && p.ad_spend ? (s - p.ad_spend) / p.ad_spend * 100 : null;
      r.cannibal = 'Healthy';
      if (p && o < p.org_share && has) {
        const g = r.ad_spend_growth;
        if (g > 40 && mom < 5 && r.tacos > p.tacos && r.roas < p.roas) r.cannibal = 'Critical Cannibalization';
        else if (g > 20 && mom < 10) r.cannibal = 'Moderate Cannibalization';
      }
      r.inv_status = r.dos < 30 ? 'Understock' : r.dos > 120 ? 'Overstock' : r.sku_type === 'Review' ? 'Review' : 'Healthy';
    });
    return { rows, median: med };
  }

  /** Aggregate one month of already-filtered rows. Ratios are ratios of sums, never averages. */
  function aggregate(rows, month) {
    const R = rows.filter(r => r.month === month);
    const keys = [
      'total_sales','units','gross_sales','organic_sales','ad_sales','ad_spend',
      'returns','sellable','storage_cost','aged','fresh','inbound','reserved',
      'processing','warehouse','fc_transfer','sessions','prev_storage',
      'ret_damaged','ret_wrong_item','ret_changed_mind','ret_quality'
    ];
    const a = Object.fromEntries(keys.map(k => [k, sum(R, k)]));
    const div = (x, y, m = 1) => y ? x / y * m : null;
    return {
      ...a,
      n: R.length,
      inventory_value: R.reduce((t, r) => t + r.sellable * r.unit_cost, 0),
      roas: div(a.ad_sales, a.ad_spend),
      acos: div(a.ad_spend, a.ad_sales, 100),
      tacos: div(a.ad_spend, a.total_sales, 100),
      ad_dep: div(a.ad_sales, a.total_sales, 100),
      organic_pct: div(a.organic_sales, a.total_sales, 100),
      dos: div(a.sellable, a.units / daysIn(month)),
      sell_through: div(a.units, a.units + a.sellable, 100),
      return_rate: div(a.returns, a.units, 100),
      instock: R.length ? div(sum(R, 'days_in_stock'), daysIn(month) * R.length, 100) : null,
      storage_pct: div(a.storage_cost, a.total_sales, 100)
    };
  }

  function health(rows, month, months) {
    const k = months.indexOf(month);
    const a = aggregate(rows, month);
    const R = rows.filter(r => r.month === month);
    if (!R.length) return { revenue: 0, growth: 0, inventory: 0, ads: 0, returns: 0, storage: 0, total: 0 };
    const rev = j => j >= 0 ? aggregate(rows, months[j]).total_sales : null;
    const g = lag => rev(k - lag) ? (a.total_sales / rev(k - lag) - 1) * 100 : 0;
    const h = {
      revenue: cl(70 + 2 * g(1)),
      growth: cl(50 + 1.5 * g(12)),
      inventory: 100 * (1 - R.filter(r => r.inv_status === 'Overstock' || r.inv_status === 'Understock').length / R.length),
      ads: cl(100 - 3 * Math.max(0, (a.tacos || 0) - 8)),
      returns: cl(100 - 10 * (a.return_rate || 0)),
      storage: cl(100 - 20 * (a.storage_cost / (a.total_sales || 1)) * 100)
    };
    h.total = 0.25 * h.revenue + 0.2 * h.growth + 0.2 * h.inventory + 0.15 * h.ads + 0.1 * h.returns + 0.1 * h.storage;
    return h;
  }

  function scoreBand(val) {
    if (val >= 80) return { label: 'Excellent', cls: 'badge-green', dot: '🟢' };
    if (val >= 60) return { label: 'Healthy', cls: 'badge-green', dot: '🟢' };
    if (val >= 40) return { label: 'Needs Attention', cls: 'badge-amber', dot: '🟠' };
    return { label: 'Critical', cls: 'badge-red', dot: '🔴' };
  }

  function detectAnomalies(rows, month, months) {
    const idx = months.indexOf(month);
    if (idx < 3) return [];
    const cur = aggregate(rows, month);
    const prev3 = [months[idx - 1], months[idx - 2], months[idx - 3]].map(m => aggregate(rows, m));
    const checks = [
      { key: 'total_sales', label: 'Revenue' },
      { key: 'ad_spend', label: 'Ad Spend' },
      { key: 'returns', label: 'Returns' },
      { key: 'storage_cost', label: 'Storage Cost' }
    ];
    const out = [];
    for (const c of checks) {
      const mean = prev3.reduce((t, x) => t + (x[c.key] || 0), 0) / 3;
      if (!mean) continue;
      const pct = (cur[c.key] - mean) / mean * 100;
      if (Math.abs(pct) >= 15) {
        out.push({ key: c.key, label: c.label, pct, cur: cur[c.key], mean });
      }
    }
    return out;
  }

  function getBenchmarkTarget(rows, month, months) {
    const idx = months.indexOf(month);
    const cur = aggregate(rows, month);
    if (idx >= 12) {
      const ly = aggregate(rows, months[idx - 12]).total_sales;
      if (ly) return { value: ly * 1.15, basis: 'Prior year × 1.15' };
    }
    if (idx >= 1) {
      const pm = aggregate(rows, months[idx - 1]).total_sales;
      if (pm) return { value: pm * 1.02, basis: 'Prior month × 1.02' };
    }
    return { value: cur.total_sales * 1.02, basis: 'Baseline' };
  }

  function forecastRevenue(rows, monthsUpTo) {
    const tail = monthsUpTo.slice(-6);
    const pts = tail.map((m, i) => ({ x: i, y: aggregate(rows, m).total_sales, m }));
    const n = pts.length;
    if (n < 2) return [];
    const mx = pts.reduce((t, p) => t + p.x, 0) / n;
    const my = pts.reduce((t, p) => t + p.y, 0) / n;
    const num = pts.reduce((t, p) => t + (p.x - mx) * (p.y - my), 0);
    const den = pts.reduce((t, p) => t + (p.x - mx) ** 2, 0) || 1;
    const slope = num / den;
    const intercept = my - slope * mx;
    const resVar = pts.reduce((t, p) => t + (p.y - (intercept + slope * p.x)) ** 2, 0) / Math.max(1, n - 2);
    const rsd = Math.sqrt(resVar);
    const lastM = tail[n - 1];
    const [yr, mo] = lastM.split('-').map(Number);
    const out = [];
    for (let k = 1; k <= 3; k++) {
      const d = new Date(yr, mo - 1 + k, 1);
      const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const mid = intercept + slope * (n - 1 + k);
      out.push({ month: mStr, mid: Math.max(0, mid), lo: Math.max(0, mid - 1.96 * rsd), hi: Math.max(0, mid + 1.96 * rsd) });
    }
    return out;
  }

  function getDailySales(skuRows) {
    const out = [];
    for (const r of skuRows) {
      const days = daysIn(r.month);
      const base = Math.floor(r.units / days);
      const rem = r.units % days;
      for (let d = 1; d <= days; d++) {
        const u = base + (d <= rem ? 1 : 0);
        const dateStr = `${r.month}-${String(d).padStart(2, '0')}`;
        out.push([dateStr, +(u * r.price).toFixed(2), u]);
      }
    }
    return out;
  }

  /* Formatters */
  const fmt = {
    cur: (v, d = 0) => v == null || !isFinite(v) ? '—' : '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }),
    curFull: v => v == null || !isFinite(v) ? '—' : '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    num: (v, d = 0) => v == null || !isFinite(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }),
    pct: (v, d = 1) => v == null || !isFinite(v) ? '—' : v.toFixed(d) + '%',
    pctSign: (v, d = 1) => v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + v.toFixed(d) + '%',
    x: (v, d = 2) => v == null || !isFinite(v) ? '—' : v.toFixed(d) + 'x',
    shortMonth: m => {
      const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      return `${names[+m.slice(5) - 1]} ${m.slice(2, 4)}`;
    },
    deltaHtml: (v, suffix = '%', invert = false) => {
      if (v == null || !isFinite(v)) return `<span class="kpi-delta delta-flat">— vs prior mo</span>`;
      const good = invert ? v < 0 : v > 0;
      const cls = Math.abs(v) < 0.05 ? 'delta-flat' : (good ? 'delta-up' : 'delta-down');
      const arrow = Math.abs(v) < 0.05 ? '→' : (v > 0 ? '▲' : '▼');
      return `<span class="kpi-delta ${cls}">${arrow} ${v > 0 ? '+' : ''}${v.toFixed(1)}${suffix} MoM</span>`;
    }
  };

  /* Initialize dataset once on full data */
  let DATASET = null;
  function getDataset() {
    if (DATASET) return DATASET;
    const raw = global.DH_RAW;
    const { rows, median: med } = compute(raw.skus, raw.monthly);
    const months = [...new Set(rows.map(r => r.month))].sort();
    DATASET = { rows, skus: raw.skus, months, median: med, dataAsOf: raw.dataAsOf || raw.DATA_AS_OF, loadedAt: raw.LOADED_AT };
    return DATASET;
  }

  global.DH_METRICS = {
    AGE, AGE_LABELS, AGE_MIDPOINTS, sum, daysIn, median, cl,
    compute, aggregate, health, scoreBand, detectAnomalies,
    getBenchmarkTarget, forecastRevenue, getDailySales, fmt, getDataset
  };
})(typeof window !== 'undefined' ? window : globalThis);
