/* ==========================================================================
   Datahive CXO Portal — Risk Alerts, Owners, Recommendations & Benchmarks
   ========================================================================== */

(function (global) {
  const BENCHMARKS = {
    roas: 3.0,
    tacos: 15.0,
    sellThrough: 35.0,
    instock: 95.0,
    yoyFactor: 1.15,
    momFactor: 1.02
  };

  const RISK_ALERTS = [
    { key: 'high_tacos', label: 'High TACOS (>20%)', severity: 'High', owner: 'Ads Mgr', rec: 'Cut bids, review high-ACOS keywords & pause unprofitable campaigns', test: r => r.tacos > 20 },
    { key: 'neg_growth', label: 'Negative Growth (MoM<0)', severity: 'High', owner: 'Brand Mgr', rec: 'Review pricing, Buy Box & listing conversion drivers', test: r => r.mom !== null && r.mom < 0 },
    { key: 'declining_yoy', label: 'Declining YoY', severity: 'Medium', owner: 'Brand Mgr', rec: 'Audit competitive positioning & refresh hero creative', test: r => r.yoy !== null && r.yoy < 0 },
    { key: 'understock', label: 'Understock (<30d DOS)', severity: 'Medium', owner: 'Category Mgr', rec: 'Expedite PO / increase replenishment shipment immediately', test: r => r.inv_status === 'Understock' },
    { key: 'overstock', label: 'Overstock (>120d DOS)', severity: 'High', owner: 'Category Mgr', rec: 'Reduce replenishment & run promotional velocity push', test: r => r.inv_status === 'Overstock' },
    { key: 'storage_cost', label: 'Storage Cost (>5% rev)', severity: 'High', owner: 'Ops Mgr', rec: 'Liquidate or remove excess slow-moving inventory units', test: r => r.total_sales > 0 && (r.storage_cost / r.total_sales * 100) > 5 },
    { key: 'high_returns', label: 'High Returns (>5%)', severity: 'Medium', owner: 'Quality Lead', rec: 'Audit return reasons, packaging & listing accuracy', test: r => r.return_rate > 5 },
    { key: 'low_roas', label: 'Low ROAS (<2.5x)', severity: 'High', owner: 'Ads Mgr', rec: 'Cut bids, tighten match types & isolate weak targets', test: r => r.roas !== null && r.roas < 2.5 },
    { key: 'inv_age', label: 'Inventory Age Risk', severity: 'Medium', owner: 'Ops Mgr', rec: 'Liquidate or remove aged stock (>180 days) before surcharges', test: r => r.age_risk !== 'Healthy' },
    { key: 'neg_organic', label: 'Negative Organic (MoM)', severity: 'Medium', owner: 'Brand Mgr', rec: 'Improve SEO keywords, reviews & reduce ad cannibalization', test: r => r.prev_organic != null && r.organic_sales < r.prev_organic }
  ];

  function getSkuAlerts(row) {
    return RISK_ALERTS.filter(a => a.test(row)).map(a => ({
      key: a.key,
      label: a.label,
      severity: a.severity,
      owner: a.owner,
      rec: a.rec
    }));
  }

  function getFlagPredicate(flag) {
    const map = {
      all: () => true,
      overstock: r => r.inv_status === 'Overstock',
      understock: r => r.inv_status === 'Understock',
      healthy_inv: r => r.inv_status === 'Healthy',
      review_inv: r => r.inv_status === 'Review',
      high_age: r => r.age_risk === 'High Risk',
      medium_age: r => r.age_risk === 'Medium Risk',
      declining_yoy: r => r.yoy !== null && r.yoy < 0,
      fast_growing: r => r.status_mom === 'Fast Growing',
      neg_mom: r => r.mom !== null && r.mom < 0,
      high_tacos: r => r.tacos > 20,
      high_acos: r => r.acos > 40,
      low_roas: r => r.roas !== null && r.roas < 2.5,
      organic_up: r => r.prev_organic != null && r.organic_sales > r.prev_organic,
      organic_down: r => r.prev_organic != null && r.organic_sales < r.prev_organic,
      strong_organic: r => r.ad_dep_type === 'Strong Organic SKU',
      storage_up: r => r.prev_storage != null && r.storage_cost > r.prev_storage,
      storage_down: r => r.prev_storage != null && r.storage_cost < r.prev_storage,
      high_storage: r => r.total_sales > 0 && (r.storage_cost / r.total_sales * 100) > 5,
      high_returns: r => r.return_rate > 5,
      overspend: r => r.overspend !== 'Normal'
    };
    return map[flag] || map.all;
  }

  function getFlagLabel(flag) {
    const labels = {
      all: 'All SKUs',
      overstock: 'Overstock SKUs (>120d DOS)',
      understock: 'Understock SKUs (<30d DOS)',
      healthy_inv: 'Healthy Inventory SKUs',
      review_inv: 'Review Inventory SKUs',
      high_age: 'High Age Risk SKUs (>30% aged)',
      medium_age: 'Medium Age Risk SKUs (>10% aged)',
      declining_yoy: 'Declining YoY SKUs',
      fast_growing: 'Fast Growing SKUs (MoM > +20%)',
      neg_mom: 'Negative MoM Growth SKUs',
      high_tacos: 'High TACOS SKUs (>20%)',
      high_acos: 'High ACOS SKUs (>40%)',
      low_roas: 'Low ROAS SKUs (<2.5x)',
      organic_up: 'Organic Sales Improving (MoM)',
      organic_down: 'Organic Sales Declining (MoM)',
      strong_organic: 'Strong Organic SKUs (<40% ad dep)',
      storage_up: 'Storage Cost Increased (MoM)',
      storage_down: 'Storage Cost Decreased (MoM)',
      high_storage: 'High Storage Cost SKUs (>5% rev)',
      high_returns: 'Elevated Returns SKUs (>5%)',
      overspend: 'Overspending on Low Contributor'
    };
    return labels[flag] || 'Filtered SKUs';
  }

  function buildRecommendations(rows) {
    const list = [];
    for (const r of rows) {
      const alerts = getSkuAlerts(r);
      for (const a of alerts) {
        list.push({
          sku: r.sku,
          name: r.name,
          revenue: r.total_sales,
          problem: a.label,
          rec: a.rec,
          owner: a.owner,
          priority: a.severity,
          key: a.key
        });
      }
    }
    list.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority === 'High' ? -1 : 1;
      return b.revenue - a.revenue;
    });
    return list;
  }

  global.DH_RULES = {
    BENCHMARKS, RISK_ALERTS, getSkuAlerts, getFlagPredicate, getFlagLabel, buildRecommendations
  };
})(typeof window !== 'undefined' ? window : globalThis);
