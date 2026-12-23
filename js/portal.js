/* ==========================================================================
   Datahive ESH — Unified Portal Shell
   Fixed Left Main Sidebar (Departments) + Horizontal Top Sub-Menu Tabs
   + Circular User Avatar Dropdown (Admin, Day/Night Theme, Logout)
   ========================================================================== */

(function (global) {
  const COUNTRIES = [
    { code: 'us', name: 'US', flag: '🇺🇸', sym: '$', rate: 1 },
    { code: 'uk', name: 'UK', flag: '🇬🇧', sym: '£', rate: 0.79 },
    { code: 'de', name: 'Germany', flag: '🇩🇪', sym: '€', rate: 0.92 },
    { code: 'in', name: 'India', flag: '🇮🇳', sym: '₹', rate: 84 },
    { code: 'ae', name: 'UAE', flag: '🇦🇪', sym: 'AED ', rate: 3.67 },
    { code: 'ca', name: 'Canada', flag: '🇨🇦', sym: 'CA$', rate: 1.38 }
  ];

  // Auto-inject Google Material Symbols Outlined stylesheet once per page
  function ensureIconsFont() {
    if (!document.head || document.getElementById('dh-material-icons')) return;
    const l = document.createElement('link');
    l.id = 'dh-material-icons';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..24,400,0,0';
    document.head.appendChild(l);
  }
  ensureIconsFont();

  // Main Department Menu (fixed left sidebar — exact Google Material Symbols icons)
  const DEPT_NAV = [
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

  // Horizontal Top Sub-Menu Tabs per Department
  const DOCKS = {
    'business-update': [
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
    ],
    'competitor-analyzer': [
      { id: 'overview', label: 'Overview', file: 'pages/executive/overview.html' },
      { id: 'inventory', label: 'Inventory', file: 'pages/executive/inventory.html' },
      { id: 'issues', label: 'Issues (Cat 1–3)', file: 'pages/executive/issues.html' },
      { id: 'competitor', label: 'Competitor', file: 'pages/executive/competitor.html' },
      { id: 'sales-pp', label: 'Sales P&P', file: 'pages/executive/sales-pp.html' }
    ],
    ecommerce: [
      { id: 'instock', label: 'Instock', file: 'pages/ecommerce/instock.html' },
      { id: 'sales', label: 'Sales', file: 'pages/ecommerce/sales.html' },
      { id: 'pnl', label: 'PnL', file: 'pages/ecommerce/pnl.html' },
      { id: 'week-pnl', label: 'Week PnL', file: 'pages/ecommerce/week-pnl.html' },
      { id: 'returns', label: 'Returns', file: 'pages/ecommerce/returns.html' },
      { id: 'customer-analysis', label: 'Customer Analysis', file: 'pages/ecommerce/customer-analysis.html' },
      { id: 'ads', label: 'Ads', file: 'pages/ecommerce/ads.html' },
      { id: 'buybox', label: 'Buybox', file: 'pages/ecommerce/buybox.html' },
      { id: 'shipping-queue', label: 'Shipping Queue', file: 'pages/ecommerce/shipping-queue.html' }
    ],
    supplychain: [
      { id: 'overview', label: 'Overview', file: 'pages/supplychain/overview.html' },
      { id: 'quick-comm', label: 'Quick Commerce', file: 'pages/supplychain/quick-comm.html' },
      { id: 'container', label: 'Containers', file: 'pages/supplychain/container.html' }
    ],
    'quick-commerce': [
      { id: 'blinkit', label: 'Blinkit', file: 'pages/quick-commerce/channel.html?ch=blinkit' },
      { id: 'zepto', label: 'Zepto', file: 'pages/quick-commerce/channel.html?ch=zepto' },
      { id: 'bigbasket', label: 'Bigbasket', file: 'pages/quick-commerce/channel.html?ch=bigbasket' },
      { id: 'flipkart', label: 'Flipkart', file: 'pages/quick-commerce/channel.html?ch=flipkart' },
      { id: 'swiggy', label: 'Swiggy Instamart', file: 'pages/quick-commerce/channel.html?ch=swiggy' },
      { id: 'firstclub', label: 'First Club', file: 'pages/quick-commerce/channel.html?ch=firstclub' },
      { id: 'pnl', label: 'QuickComm PnL', file: 'pages/quick-commerce/pnl.html' }
    ],
    finance: [
      { id: 'taxinvoices', label: 'Tax Invoices', file: 'pages/finance/taxinvoices.html' },
      { id: 'creditnotes', label: 'Credit Notes', file: 'pages/finance/creditnotes.html' },
      { id: 'gstbook', label: 'GST Vs Book', file: 'pages/finance/gstbook.html' },
      { id: 'ar-working', label: 'AR Working', file: 'pages/finance/ar-working.html' }
    ]
  };

  // Apply persisted Day / Night theme immediately
  function getTheme() {
    try { return localStorage.getItem('dh_theme') || 'light'; } catch { return 'light'; }
  }
  function applyTheme(t) {
    if (document.documentElement) document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('dh_theme', t); } catch { }
    const lbl = document.getElementById && document.getElementById('themeToggleLabel');
    const ico = document.getElementById && document.getElementById('themeToggleIcon');
    if (lbl) lbl.textContent = t === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode';
    if (ico) ico.textContent = t === 'dark' ? '☀️' : '🌙';
  }
  function toggleTheme() {
    applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
  }
  applyTheme(getTheme());

  function getRoot() { return document.body.dataset.root || '.'; }

  function getSession() {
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
    window.location.href = `${getRoot()}/pages/auth.html`;
  }

  function getCountry(instockOnly = false) {
    const p = new URLSearchParams(window.location.search);
    const code = (p.get('country') || 'us').toLowerCase();
    const list = instockOnly ? COUNTRIES.filter(c => ['us', 'uk', 'de', 'ca'].includes(c.code)) : COUNTRIES;
    return list.find(c => c.code === code) || list[0];
  }

  function fmtCur(usdVal, countryObj, decimals = 0) {
    if (usdVal == null || !isFinite(usdVal)) return '—';
    const c = countryObj || COUNTRIES[0];
    const v = usdVal * c.rate;
    return `${c.sym}${v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  }

  function sidebarHtml(activeDept, root) {
    const links = DEPT_NAV.map(n => `
      <a class="nav-link ${n.id === activeDept ? 'active' : ''}" href="${root}/${n.file}">
        <span class="material-symbols-outlined" style="font-size:18px;width:20px;height:20px;line-height:20px;text-align:center;flex-shrink:0;">${n.icon}</span>
        <span>${n.label}</span>
      </a>
    `).join('');
    return `
      <div class="sidebar-overlay" id="dhSidebarOverlay"></div>
      <aside class="dh-main-sidebar" id="dhMainSidebar">
        <a class="sidebar-brand" href="${root}/pages/executive-summary.html">
          <img src="${root}/Datahive.png" alt="Datahive logo" style="height:38px;width:38px;border-radius:8px;object-fit:cover;display:block;flex-shrink:0;" />
          <div>
            <div class="brand-title">Datahive</div>
            <div class="brand-sub">Analytics Portal</div>
          </div>
        </a>
        <div class="nav-section">
          <div class="nav-section-label"><span>Departments</span></div>
          ${links}
        </div>
        <div class="sidebar-footer">
          <div><strong>Datahive Portal</strong></div>
          <div>Phase 1 · HTML Suite</div>
        </div>
      </aside>
    `;
  }

  function userMenuHtml(root) {
    const user = getSession();
    const t = getTheme();
    return `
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
          <a class="user-dd-item" href="${root}/pages/admin.html">
            <span>Admin Console</span><span>🛡️</span>
          </a>
          <button type="button" class="user-dd-item" id="themeToggleBtn">
            <span id="themeToggleLabel">${t === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}</span>
            <span id="themeToggleIcon">${t === 'dark' ? '☀️' : '🌙'}</span>
          </button>
          <div class="user-dd-sep"></div>
          <button type="button" class="user-dd-item danger" onclick="DH_PORTAL.logout()">
            <span>Logout</span><span>↪</span>
          </button>
        </div>
      </div>
    `;
  }

  function subTabsHtml(dept, activeSub, root, querySuffix = '') {
    const items = DOCKS[dept];
    if (!items || !items.length) return '';
    return `<nav class="subtab-bar" aria-label="Section tabs">
      ${items.map(it => {
      const sep = it.file.includes('?') ? '&' : '';
      const q = querySuffix && !it.file.includes('?') ? querySuffix : (querySuffix && it.file.includes('?') ? sep + querySuffix.slice(1) : '');
      return `<a class="subtab-link ${it.id === activeSub ? 'active' : ''}" href="${root}/${it.file}${q}">
          <span>${it.label}</span>
          ${it.badge ? `<span class="subtab-badge">${it.badge}</span>` : ''}
        </a>`;
    }).join('')}
    </nav>`;
  }

  function wireChromeEvents() {
    const sb = document.getElementById('dhMainSidebar');
    const ov = document.getElementById('dhSidebarOverlay');
    const mb = document.getElementById('mobileMenuBtn');
    if (mb && sb && ov) {
      mb.addEventListener('click', () => {
        sb.classList.toggle('open');
        ov.classList.toggle('open');
      });
      ov.addEventListener('click', () => {
        sb.classList.remove('open');
        ov.classList.remove('open');
      });
    }
    const ub = document.getElementById('userAvatarBtn');
    const um = document.getElementById('userDropdownMenu');
    if (ub && um) {
      ub.addEventListener('click', e => {
        e.stopPropagation();
        um.classList.toggle('open');
      });
      document.addEventListener('click', e => {
        if (!um.contains(e.target) && e.target !== ub) um.classList.remove('open');
      });
    }
    const tb = document.getElementById('themeToggleBtn');
    if (tb) tb.addEventListener('click', toggleTheme);
  }

  function initPortal({ dept, sub, title, subtitle, countryTabs = false, instockOnly = false, actionsHtml = '' }) {
    const root = getRoot();
    let cTabsHtml = '';
    if (countryTabs) {
      const list = instockOnly ? COUNTRIES.filter(c => ['us', 'uk', 'de', 'ca'].includes(c.code)) : COUNTRIES;
      const cur = getCountry(instockOnly);
      cTabsHtml = `<div class="country-tabs">
        ${list.map(c => `<button class="country-tab ${c.code === cur.code ? 'active' : ''}" data-country="${c.code}">${c.flag} ${c.name}</button>`).join('')}
      </div>`;
    }

    document.body.className = 'esh-body';
    document.body.innerHTML = `
      <div class="app-shell">
        ${sidebarHtml(dept, root)}
        <div class="dh-main-content">
          <header class="topbar">
            <div class="topbar-left">
              <button class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Toggle menu">☰</button>
              <div>
                <h1 class="page-title">${title || 'Datahive Home'}</h1>
                ${subtitle ? `<p class="page-subtitle">${subtitle}</p>` : ''}
              </div>
            </div>
            <div class="topbar-right">
              ${title ? '<span class="data-badge">● Illustrative data</span>' : ''}
              ${actionsHtml}
              ${title ? '<button class="btn btn-sm" onclick="window.print()">Print / PDF</button>' : ''}
              ${userMenuHtml(root)}
            </div>
          </header>
          ${subTabsHtml(dept, sub, root)}
          ${cTabsHtml}
          <main class="esh-content" id="portalContent"></main>
        </div>
      </div>
    `;

    wireChromeEvents();

    if (countryTabs) {
      document.querySelectorAll('.country-tab[data-country]').forEach(btn => {
        btn.addEventListener('click', () => {
          const p = new URLSearchParams(window.location.search);
          p.set('country', btn.dataset.country);
          window.history.replaceState({}, '', window.location.pathname + '?' + p.toString());
          document.querySelectorAll('.country-tab').forEach(b => b.classList.toggle('active', b === btn));
          if (typeof global.__DH_PORTAL_RENDER === 'function') global.__DH_PORTAL_RENDER();
        });
      });
    }

    return document.getElementById('portalContent');
  }

  global.DH_PORTAL = {
    COUNTRIES, DEPT_NAV, DOCKS, getTheme, applyTheme, toggleTheme,
    getSession, logout, getCountry, fmtCur, sidebarHtml, userMenuHtml,
    subTabsHtml, wireChromeEvents, initPortal
  };
})(typeof window !== 'undefined' ? window : globalThis);
