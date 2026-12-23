/* ==========================================================================
   Datahive — Business Update Shell, Filters, Navigation & Table Engine
   Uses the unified fixed left department sidebar, horizontal sub-menu tabs,
   circular user avatar dropdown (Admin, Day/Night Theme, Logout).
   ========================================================================== */

(function (global) {
  const M = global.DH_METRICS;

  const NAV_ITEMS = [
    { id: 'executive', label: 'Executive Summary', file: 'pages/executive-summary.html' },
    { id: 'revenue', label: 'Revenue', file: 'pages/revenue.html' },
    { id: 'growth', label: 'Growth', file: 'pages/growth.html' },
    { id: 'inventory-health', label: 'Inventory Health', file: 'pages/inventory-health.html' },
    { id: 'inventory-ageing', label: 'Inventory Ageing', file: 'pages/inventory-ageing.html' },
    { id: 'advertising', label: 'Advertising', file: 'pages/advertising.html' },
    { id: 'organic', label: 'Organic', file: 'pages/organic.html' },
    { id: 'operations', label: 'Operations', file: 'pages/operations.html' },
    { id: 'risk', label: 'Risk Dashboard', file: 'pages/risk.html', badge: 'Key' },
    { id: 'sku-deep-dive', label: 'SKU Deep Dive', file: 'pages/sku-deep-dive.html' }
  ];

  // Fallback theme & session helpers if portal.js is not loaded on a page
  function getTheme() {
    if (global.DH_PORTAL) return global.DH_PORTAL.getTheme();
    try { return localStorage.getItem('dh_theme') || 'light'; } catch { return 'light'; }
  }
  function applyTheme(t) {
    if (global.DH_PORTAL) return global.DH_PORTAL.applyTheme(t);
    if (document.documentElement) document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('dh_theme', t); } catch { }
    const lbl = document.getElementById && document.getElementById('themeToggleLabel');
    const ico = document.getElementById && document.getElementById('themeToggleIcon');
    if (lbl) lbl.textContent = t === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode';
    if (ico) ico.textContent = t === 'dark' ? '☀️' : '🌙';
  }
  applyTheme(getTheme());

  function getSession() {
    if (global.DH_PORTAL) return global.DH_PORTAL.getSession();
    try {
      const s = localStorage.getItem('dh_session');
      return s ? JSON.parse(s) : { name: 'Shivank Rajput', email: 'shivank@gmail.com', role: 'Admin' };
    } catch { return { name: 'Shivank Rajput', email: 'shivank@gmail.com', role: 'Admin' }; }
  }
  function getInitials(name) {
    return (name || 'U').split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase();
  }
  function logout() {
    try { localStorage.removeItem('dh_session'); } catch { }
    window.location.href = `${getBasePrefix()}/pages/auth.html`;
  }

  function getBasePrefix() {
    return document.body.dataset.root || '.';
  }

  function getFilters() {
    const p = new URLSearchParams(window.location.search);
    const ds = M.getDataset();
    return {
      month: ds.months.includes(p.get('month')) ? p.get('month') : '2026-11',
      country: p.get('country') || 'All',
      platform: p.get('platform') || 'All',
      client: p.get('client') || 'All',
      sku: p.get('sku') || '',
      flag: p.get('flag') || '',
      benchmarks: p.get('bench') !== '0'
    };
  }

  function buildFilterQuery(overrides = {}, includeExtra = false) {
    const cur = getFilters();
    const next = { ...cur, ...overrides };
    const p = new URLSearchParams();
    p.set('month', next.month);
    if (next.country && next.country !== 'All') p.set('country', next.country);
    if (next.platform && next.platform !== 'All') p.set('platform', next.platform);
    if (next.client && next.client !== 'All') p.set('client', next.client);
    if (next.benchmarks === false) p.set('bench', '0');
    if (includeExtra) {
      if (next.sku) p.set('sku', next.sku);
      if (next.flag) p.set('flag', next.flag);
    }
    return '?' + p.toString();
  }

  function pageUrl(relPath, extraParams = {}) {
    const base = getBasePrefix();
    const q = buildFilterQuery(extraParams, Object.keys(extraParams).length > 0);
    return `${base}/${relPath}${q}`;
  }

  function skuUrl(sku) {
    const base = getBasePrefix();
    const cur = getFilters();
    const p = new URLSearchParams();
    p.set('month', cur.month);
    if (cur.country !== 'All') p.set('country', cur.country);
    if (cur.platform !== 'All') p.set('platform', cur.platform);
    if (cur.client !== 'All') p.set('client', cur.client);
    if (sku) p.set('sku', sku);
    return `${base}/pages/sku-deep-dive.html?${p.toString()}`;
  }

  function flagUrl(flag) {
    const base = getBasePrefix();
    const cur = getFilters();
    const p = new URLSearchParams();
    p.set('month', cur.month);
    if (cur.country !== 'All') p.set('country', cur.country);
    if (cur.platform !== 'All') p.set('platform', cur.platform);
    if (cur.client !== 'All') p.set('client', cur.client);
    if (flag) p.set('flag', flag);
    return `${base}/pages/sku-deep-dive.html?${p.toString()}`;
  }

  function filterRows(rows, f) {
    return rows.filter(r =>
      (f.country === 'All' || r.country === f.country) &&
      (f.platform === 'All' || r.platform === f.platform) &&
      (f.client === 'All' || r.client === f.client)
    );
  }

  function applyFilterUpdate(overrides) {
    const cur = getFilters();
    const keepExtra = document.body.dataset.page === 'sku-deep-dive';
    const nextQ = buildFilterQuery({ ...cur, ...overrides }, keepExtra);
    window.history.replaceState({}, '', window.location.pathname + nextQ);
    if (typeof global.__DH_RENDER === 'function') global.__DH_RENDER();
  }

  function resetFilters() {
    const p = new URLSearchParams();
    p.set('month', '2026-11');
    window.history.replaceState({}, '', window.location.pathname + '?' + p.toString());
    syncFilterControls();
    if (typeof global.__DH_RENDER === 'function') global.__DH_RENDER();
  }

  function syncFilterControls() {
    const f = getFilters();
    ['month', 'country', 'platform', 'client'].forEach(k => {
      const el = document.getElementById(`flt-${k}`);
      if (el) el.value = f[k];
    });
    const bench = document.getElementById('flt-bench');
    if (bench) bench.checked = f.benchmarks;
    document.querySelectorAll('.subtab-link[data-file]').forEach(a => {
      a.href = pageUrl(a.dataset.file);
    });
  }

  function renderEmptyState(container) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No SKUs match these filters</h3>
        <p>Try broadening Country, Platform, or Client selections to view Datahive metrics.</p>
        <button class="btn btn-primary" onclick="DH_UI.resetFilters()">Reset All Filters</button>
      </div>`;
  }

  // Auto-inject Google Material Symbols Outlined stylesheet once per page
  if (document.head && !document.getElementById('dh-material-icons')) {
    const l = document.createElement('link');
    l.id = 'dh-material-icons';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..24,400,0,0';
    document.head.appendChild(l);
  }

  const DEPT_FALLBACK = [
    { id: 'business-update', label: 'Business Update', file: 'pages/executive-summary.html', icon: 'bar_chart' },
    { id: 'competitor-analyzer', label: 'Competitor Analyzer', file: 'pages/executive/overview.html', icon: 'track_changes' },
    { id: 'ecommerce', label: 'E-Commerce', file: 'pages/ecommerce/instock.html', icon: 'shopping_cart' },
    { id: 'supplychain', label: 'Supply Chain', file: 'pages/supplychain/overview.html', icon: 'local_shipping' },
    { id: 'quick-commerce', label: 'Quick Commerce', file: 'pages/quick-commerce/channel.html', icon: 'bolt' },
    { id: 'finance', label: 'Finance', file: 'pages/finance/gstbook.html', icon: 'account_balance' },
    { id: 'digital-marketing', label: 'Digital Marketing', file: 'pages/digital-marketing.html', icon: 'campaign' },
    { id: 'product-info', label: 'Product Info', file: 'pages/product-info.html', icon: 'inventory_2' },
    { id: 'reports', label: 'Reports Centre', file: 'pages/reports.html', icon: 'folder_open' }
  ];

  function initShell(pageId, title, subtitle) {
    const ds = M.getDataset();
    const base = getBasePrefix();
    const f = getFilters();
    const user = getSession();
    const t = getTheme();

    const countries = ['All', ...new Set(ds.skus.map(s => s.country))].sort();
    const platforms = ['All', ...new Set(ds.skus.map(s => s.platform))].sort();
    const clients = ['All', ...new Set(ds.skus.map(s => s.client))].sort();

    const ageHours = (Date.now() - new Date(ds.loadedAt).getTime()) / 3600000;
    const dotCls = ageHours < 24 ? '' : (ageHours < 72 ? 'amber' : 'red');

    const deptList = global.DH_PORTAL ? global.DH_PORTAL.DEPT_NAV : DEPT_FALLBACK;
    const sidebarNavHtml = deptList.map(n => `
      <a class="nav-link ${n.id === 'business-update' ? 'active' : ''}" href="${base}/${n.file}">
        <span class="material-symbols-outlined" style="font-size:18px;width:20px;height:20px;line-height:20px;text-align:center;flex-shrink:0;">${n.icon}</span>
        <span>${n.label}</span>
      </a>
    `).join('');

    const subTabsHtml = NAV_ITEMS.map(item => `
      <a class="subtab-link ${item.id === pageId ? 'active' : ''}" data-file="${item.file}" href="${pageUrl(item.file)}">
        <span>${item.label}</span>
        ${item.badge ? `<span class="subtab-badge">${item.badge}</span>` : ''}
      </a>
    `).join('');

    const shellHtml = `
      <div class="sidebar-overlay" id="dhSidebarOverlay"></div>
      <aside class="dh-main-sidebar" id="dhMainSidebar">
        <a class="sidebar-brand" href="${base}/pages/executive-summary.html">
          <img src="${base}/Datahive.png" alt="Datahive logo" style="height:38px;width:38px;border-radius:8px;object-fit:cover;display:block;flex-shrink:0;" />
          <div>
            <div class="brand-title">Datahive</div>
            <div class="brand-sub">Analytics Portal</div>
          </div>
        </a>
        <div class="nav-section">
          <div class="nav-section-label"><span>Departments</span></div>
          ${sidebarNavHtml}
        </div>
        <div class="sidebar-footer">
          <div><strong>Datahive Portal</strong></div>
          <div>Data as of <strong>${ds.dataAsOf}</strong></div>
        </div>
      </aside>
      <div class="dh-main-content">
        <header class="topbar">
          <div class="topbar-left">
            <button class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Toggle navigation">☰</button>
            <div>
              <h1 class="page-title">${title}</h1>
              <p class="page-subtitle">${subtitle}</p>
            </div>
          </div>
          <div class="topbar-right">
            <div class="freshness-pill" title="Data freshness indicator · Loaded ${new Date(ds.loadedAt).toLocaleString()}">
              <span class="freshness-dot ${dotCls}"></span>
              <span>As of <strong>${ds.dataAsOf}</strong></span>
            </div>
            <span class="data-badge" title="All values use illustrative sample data">● Illustrative data</span>
            <div class="btn-group">
              <button class="btn btn-sm" id="exportMenuBtn" aria-haspopup="true" aria-expanded="false">Export ▾</button>
              <div class="dropdown-menu" id="exportDropdown">
                <button class="dropdown-item" onclick="window.print()"><span>Print / Save as PDF</span><span style="color:#64748b;font-size:11px;">⌘P</span></button>
                <button class="dropdown-item" id="exportCurrentCsvBtn"><span>Export Snapshot CSV</span><span style="color:#64748b;font-size:11px;">.csv</span></button>
                <button class="dropdown-item" disabled title="Requires backend scheduler"><span>Schedule Weekly Email</span><span style="font-size:10px;color:#94a3b8;">Backend</span></button>
              </div>
            </div>
            <div class="user-menu-wrap" id="userMenuWrap">
              <button type="button" class="user-avatar-btn" id="userAvatarBtn" aria-haspopup="true" aria-expanded="false">
                <span class="user-avatar-circle">${getInitials(user.name)}</span>
                <span class="user-avatar-name">${user.name}</span>
                <span style="font-size:10px;opacity:.7;">▾</span>
              </button>
              <div class="user-dropdown-menu" id="userDropdownMenu">
                <div class="user-dd-head">
                  <div class="user-dd-name">${user.name}</div>
                  <div class="user-dd-email">${user.email}</div>
                </div>
                <a class="user-dd-item" href="${base}/pages/admin.html">
                  <span>Admin Console</span><span>🛡️</span>
                </a>
                <button type="button" class="user-dd-item" id="themeToggleBtn">
                  <span id="themeToggleLabel">${t === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}</span>
                  <span id="themeToggleIcon">${t === 'dark' ? '☀️' : '🌙'}</span>
                </button>
                <div class="user-dd-sep"></div>
                <button type="button" class="user-dd-item danger" id="logoutBtn">
                  <span>Logout</span><span>↪</span>
                </button>
              </div>
            </div>
          </div>
        </header>
        <nav class="subtab-bar" aria-label="Business Update sections">${subTabsHtml}</nav>
        <div class="filter-bar">
          <button class="btn btn-sm filter-toggle-mobile" id="filterToggleBtn">Filters ▾</button>
          <div class="filter-controls" id="filterControls">
            <div class="filter-item">
              <label for="flt-month">Month</label>
              <select class="filter-select" id="flt-month">
                ${ds.months.slice().reverse().map(m => `<option value="${m}" ${m === f.month ? 'selected' : ''}>${M.fmt.shortMonth(m)} (${m})</option>`).join('')}
              </select>
            </div>
            <div class="filter-item">
              <label for="flt-country">Country</label>
              <select class="filter-select" id="flt-country">
                ${countries.map(c => `<option value="${c}" ${c === f.country ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="filter-item">
              <label for="flt-platform">Platform</label>
              <select class="filter-select" id="flt-platform">
                ${platforms.map(c => `<option value="${c}" ${c === f.platform ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="filter-item">
              <label for="flt-client">Client</label>
              <select class="filter-select" id="flt-client">
                ${clients.map(c => `<option value="${c}" ${c === f.client ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <label class="benchmark-toggle" title="Show illustrative benchmark target lines on Revenue, ROAS & Sell-Through charts">
              <input type="checkbox" id="flt-bench" ${f.benchmarks ? 'checked' : ''} />
              <span>Benchmarks</span>
            </label>
            <button class="btn btn-sm" id="resetFiltersBtn">Reset</button>
          </div>
          <div class="filter-summary" id="filterSummary"></div>
        </div>
        <main class="page-body" id="pageBody"></main>
        <div style="padding:0 24px 20px;">
          <footer class="portal-footer">
            <span><strong>Datahive Portal</strong> · Business Update Suite (Illustrative Sample Data)</span>
            <span>Presentation-layer assumptions: DOS = sellable ÷ (units ÷ days in month) · Sell-through = units ÷ (units + sellable) · High ACOS &gt;40% · Low ROAS &lt;2.5x · Return rate &gt;5% elevated</span>
          </footer>
        </div>
      </div>
    `;

    document.body.innerHTML = `<div class="app-shell">${shellHtml}</div>`;

    // Events
    const sidebar = document.getElementById('dhMainSidebar');
    const overlay = document.getElementById('dhSidebarOverlay');
    const toggleDrawer = open => {
      sidebar.classList.toggle('open', open);
      overlay.classList.toggle('open', open);
    };
    document.getElementById('mobileMenuBtn').addEventListener('click', () => toggleDrawer(!sidebar.classList.contains('open')));
    overlay.addEventListener('click', () => toggleDrawer(false));

    document.getElementById('filterToggleBtn').addEventListener('click', () => {
      document.getElementById('filterControls').classList.toggle('open');
    });

    const expBtn = document.getElementById('exportMenuBtn');
    const expMenu = document.getElementById('exportDropdown');
    expBtn.addEventListener('click', e => {
      e.stopPropagation();
      expMenu.classList.toggle('open');
    });

    const uBtn = document.getElementById('userAvatarBtn');
    const uMenu = document.getElementById('userDropdownMenu');
    uBtn.addEventListener('click', e => {
      e.stopPropagation();
      uMenu.classList.toggle('open');
    });
    document.addEventListener('click', e => {
      if (!expMenu.contains(e.target) && e.target !== expBtn) expMenu.classList.remove('open');
      if (!uMenu.contains(e.target) && e.target !== uBtn) uMenu.classList.remove('open');
    });
    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
    });
    document.getElementById('logoutBtn').addEventListener('click', logout);

    document.getElementById('exportCurrentCsvBtn').addEventListener('click', () => {
      const curF = getFilters();
      const rows = filterRows(ds.rows, curF).filter(r => r.month === curF.month);
      exportCsv(`datahive_${pageId}_${curF.month}.csv`, rows, [
        { key: 'sku', label: 'SKU' }, { key: 'name', label: 'Name' },
        { key: 'country', label: 'Country' }, { key: 'platform', label: 'Platform' },
        { key: 'client', label: 'Client' }, { key: 'total_sales', label: 'Revenue' },
        { key: 'units', label: 'Units' }, { key: 'organic_sales', label: 'Organic Sales' },
        { key: 'ad_sales', label: 'Ad Sales' }, { key: 'ad_spend', label: 'Ad Spend' },
        { key: 'roas', label: 'ROAS' }, { key: 'tacos', label: 'TACOS %' },
        { key: 'dos', label: 'DOS' }, { key: 'inv_status', label: 'Inventory Status' },
        { key: 'age_risk', label: 'Age Risk' }
      ]);
    });

    ['month', 'country', 'platform', 'client'].forEach(k => {
      document.getElementById(`flt-${k}`).addEventListener('change', e => {
        applyFilterUpdate({ [k]: e.target.value });
        syncFilterControls();
      });
    });
    document.getElementById('flt-bench').addEventListener('change', e => {
      applyFilterUpdate({ benchmarks: e.target.checked });
      syncFilterControls();
    });
    document.getElementById('resetFiltersBtn').addEventListener('click', resetFilters);

    return document.getElementById('pageBody');
  }

  function updateSummary(count, month) {
    const el = document.getElementById('filterSummary');
    if (el) el.textContent = `${count} SKU${count === 1 ? '' : 's'} · ${M.fmt.shortMonth(month)}`;
  }

  function kpiCard({ label, value, deltaHtml, tip, href }) {
    const tag = href ? 'a' : 'div';
    const attr = href ? `href="${href}"` : '';
    const tipHtml = tip ? `<span class="info-tip" title="${tip}">i</span>` : '';
    return `<${tag} class="kpi-card" ${attr}>
      <div class="kpi-top"><span class="kpi-label">${label}</span>${tipHtml}</div>
      <div class="kpi-value">${value}</div>
      ${deltaHtml ? deltaHtml : ''}
    </${tag}>`;
  }

  function exportCsv(filename, rows, cols) {
    const esc = v => {
      const s = v == null ? '' : (typeof v === 'number' && !isFinite(v) ? '' : String(v));
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = cols.map(c => esc(c.label)).join(',');
    const body = rows.map(r => cols.map(c => esc(c.raw ? c.raw(r) : r[c.key])).join(',')).join('\n');
    const blob = new Blob([header + '\n' + body], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function renderTable(containerId, data, cols, opts = {}) {
    const container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
    if (!container) return;
    const state = {
      sortKey: opts.defaultSort || null,
      sortDir: opts.defaultDir || 'desc',
      search: ''
    };
    const uid = 'tbl_' + Math.random().toString(36).slice(2, 8);

    function draw() {
      let rows = data.slice();
      if (state.search) {
        const q = state.search.toLowerCase();
        rows = rows.filter(r => cols.some(c => String(r[c.key] ?? '').toLowerCase().includes(q)));
      }
      if (state.sortKey) {
        const col = cols.find(c => c.key === state.sortKey);
        rows.sort((a, b) => {
          const av = col && col.sortVal ? col.sortVal(a) : a[state.sortKey];
          const bv = col && col.sortVal ? col.sortVal(b) : b[state.sortKey];
          if (av == null && bv == null) return 0;
          if (av == null) return 1;
          if (bv == null) return -1;
          const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
          return state.sortDir === 'asc' ? cmp : -cmp;
        });
      }
      if (opts.limit) rows = rows.slice(0, opts.limit);

      const toolbar = opts.hideToolbar ? '' : `
        <div class="table-toolbar">
          <input type="search" class="search-input" id="${uid}_q" placeholder="Search table…" value="${state.search.replace(/"/g, '&quot;')}" style="min-width:190px;">
          <div style="display:flex;gap:8px;align-items:center;">
            <span style="font-size:11.5px;color:#64748b;">${rows.length} row${rows.length === 1 ? '' : 's'}</span>
            <button class="btn btn-sm" id="${uid}_csv">Export CSV</button>
          </div>
        </div>`;

      const head = cols.map(c => {
        const arrow = state.sortKey === c.key ? (state.sortDir === 'asc' ? ' ▲' : ' ▼') : '';
        return `<th class="${c.num ? 'num' : ''}" data-key="${c.key}">${c.label}${arrow}</th>`;
      }).join('');

      const body = rows.length ? rows.map((r, i) => {
        const clickCls = opts.onRowClick || r._href ? 'clickable' : '';
        const cells = cols.map(c => {
          const val = c.render ? c.render(r) : (r[c.key] ?? '—');
          return `<td class="${c.num ? 'num' : ''}">${val}</td>`;
        }).join('');
        return `<tr class="${clickCls}" data-idx="${i}">${cells}</tr>`;
      }).join('') : `<tr><td colspan="${cols.length}" style="text-align:center;color:#64748b;padding:24px;">No rows match current filters.</td></tr>`;

      container.innerHTML = `${toolbar}<div class="table-wrap"><table class="dh-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;

      const qEl = document.getElementById(`${uid}_q`);
      if (qEl) {
        qEl.addEventListener('input', e => {
          state.search = e.target.value;
          const pos = e.target.selectionStart;
          draw();
          const nf = document.getElementById(`${uid}_q`);
          if (nf) { nf.focus(); nf.setSelectionRange(pos, pos); }
        });
      }
      const csvEl = document.getElementById(`${uid}_csv`);
      if (csvEl) csvEl.addEventListener('click', () => exportCsv(opts.csvName || 'datahive_table.csv', rows, cols));

      container.querySelectorAll('th[data-key]').forEach(th => {
        th.addEventListener('click', () => {
          const k = th.dataset.key;
          if (state.sortKey === k) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
          else { state.sortKey = k; state.sortDir = 'desc'; }
          draw();
        });
      });

      if (opts.onRowClick) {
        container.querySelectorAll('tbody tr[data-idx]').forEach(tr => {
          tr.addEventListener('click', () => opts.onRowClick(rows[+tr.dataset.idx]));
        });
      }
    }
    draw();
  }

  function statusBadge(text) {
    const map = {
      'Healthy': 'badge-green', 'Stable': 'badge-slate', 'Normal': 'badge-slate', 'Low': 'badge-green',
      'Fast Growing': 'badge-green', 'Strong Organic SKU': 'badge-green', 'Critical': 'badge-indigo',
      'Non-Critical': 'badge-slate', 'Excellent': 'badge-green',
      'Medium': 'badge-amber', 'Medium Risk': 'badge-amber', 'Needs Attention': 'badge-amber',
      'Review': 'badge-amber', 'Understock': 'badge-amber', 'Moderate': 'badge-amber',
      'High': 'badge-red', 'High Risk': 'badge-red', 'Overstock': 'badge-red', 'Declining': 'badge-red',
      'Highly Ad Dependent': 'badge-red', 'Overspending on Low Contributor': 'badge-red'
    };
    const dot = map[text] === 'badge-green' ? '🟢 ' : (map[text] === 'badge-amber' ? '🟠 ' : (map[text] === 'badge-red' ? '🔴 ' : ''));
    return `<span class="badge ${map[text] || 'badge-slate'}">${dot}${text}</span>`;
  }

  global.DH_UI = {
    getFilters, filterRows, applyFilterUpdate, resetFilters, syncFilterControls,
    pageUrl, skuUrl, flagUrl, initShell, updateSummary, renderEmptyState,
    kpiCard, renderTable, exportCsv, statusBadge
  };
})(typeof window !== 'undefined' ? window : globalThis);
