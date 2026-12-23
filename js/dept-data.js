/* ==========================================================================
   Datahive ESH — Multi-Department Illustrative Dataset
   Provides realistic data for E-Commerce (6 countries), Supply Chain,
   Containers, Quick Commerce (6 channels), Finance, Executive, Product Info,
   Digital Marketing & Admin RBAC console.
   ========================================================================== */

(function (global) {
  const M = global.DH_METRICS;
  const ds = M.getDataset();
  const baseSkus = ds.skus;

  // deterministic pseudo-random helper
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return ((h >>> 0) % 1000) / 1000;
  }

  // Country multiplier so every E-Commerce country tab shows unique realistic metrics
  const C_MULT = { us: 1.0, uk: 0.42, de: 0.36, in: 0.65, ae: 0.19, ca: 0.28 };

  function getEcommerceRows(countryCode) {
    const mult = C_MULT[countryCode] || 1;
    return ds.rows.filter(r => r.month === '2026-11').map(r => {
      const jit = 0.85 + hash(countryCode + r.sku) * 0.3;
      const units = Math.max(10, Math.round(r.units * mult * jit));
      const total_sales = +(units * r.price).toFixed(2);
      const ad_spend = +(r.ad_spend * mult * jit).toFixed(2);
      const ad_sales = +(r.ad_sales * mult * jit).toFixed(2);
      const organic_sales = +(total_sales - ad_sales).toFixed(2);
      const fulfillable = Math.round(r.fulfillable * mult * jit);
      const inbound = Math.round(r.inbound * mult * jit);
      const awd = Math.round(fulfillable * 0.45);
      const fbaFees = +(total_sales * 0.24).toFixed(2);
      const cogs = +(units * r.unit_cost).toFixed(2);
      const storage = +(r.storage_cost * mult).toFixed(2);
      const cm1 = +(total_sales - cogs).toFixed(2);
      const cm2 = +(cm1 - fbaFees - storage).toFixed(2);
      const cm3 = +(cm2 - ad_spend).toFixed(2);
      const dos = units ? +(fulfillable / (units / 30)).toFixed(1) : 0;
      const returns = Math.round(r.returns * mult * jit);
      return {
        ...r,
        countryCode,
        units, total_sales, ad_spend, ad_sales, organic_sales,
        fulfillable, inbound, awd, fbaFees, cogs, storage,
        cm1, cm2, cm3, dos, returns,
        return_rate: units ? +(returns / units * 100).toFixed(2) : 0,
        roas: ad_spend ? +(ad_sales / ad_spend).toFixed(2) : 0,
        acos: ad_sales ? +(ad_spend / ad_sales * 100).toFixed(1) : 0,
        tacos: total_sales ? +(ad_spend / total_sales * 100).toFixed(1) : 0,
        cpc: +(0.65 + hash('cpc' + r.sku) * 0.9).toFixed(2),
        ctr: +(0.35 + hash('ctr' + r.sku) * 0.8).toFixed(2),
        cvr: +(8 + hash('cvr' + r.sku) * 14).toFixed(1),
        impressions: Math.round(units * (65 + hash('imp' + r.sku) * 60)),
        ad_orders: Math.round(units * (r.ad_sales / r.total_sales))
      };
    });
  }

  // Supply Chain Overview wide SKU × Channel stock
  const SUPPLY_CHAIN_ROWS = baseSkus.map(s => {
    const r = ds.rows.find(x => x.sku === s.sku && x.month === '2026-11');
    const q = (f) => Math.round(r.fulfillable * f * (0.7 + hash(s.sku + f) * 0.6));
    return {
      sku: s.sku, name: s.name, material: s.category === 'Tableware' ? 'Bamboo / Palm' : 'Organic Pulp',
      boxCase: 24,
      amz_us: r.fulfillable, amz_us_inb: r.inbound, amz_us_rsvd: r.reserved,
      amz_uk: q(0.35), amz_de: q(0.28), amz_in: q(0.55), amz_ae: q(0.14), amz_ca: q(0.22),
      awd: q(0.45), shipcube_e: q(0.18), shipcube_w: q(0.16),
      easy_ecom: q(0.25), flipkart: q(0.15), walmart: q(0.22), updike: q(0.1), g3: q(0.08)
    };
  });

  // Containers (hardcoded active shipments array as documented)
  const CONTAINERS = [
    { id: 'MSCU-884120', type: '40ft HC', status: 'In-Transit', origin: 'Nhava Sheva, IN', oCoord: [18.95, 72.95], dest: 'Los Angeles, US', dCoord: [33.74, -118.27], depart: '2026-11-22', eta: '2026-12-29', progress: 74, units: 18400 },
    { id: 'MAEU-492015', type: '40ft HC', status: 'Arriving', origin: 'Shanghai, CN', oCoord: [31.23, 121.47], dest: 'Felixstowe, UK', dCoord: [51.96, 1.35], depart: '2026-11-10', eta: '2026-12-26', progress: 91, units: 12200 },
    { id: 'COSU-771304', type: '20ft GP', status: 'Delayed', origin: 'Mundra, IN', oCoord: [22.84, 69.72], dest: 'Hamburg, DE', dCoord: [53.55, 9.99], depart: '2026-11-05', eta: '2027-01-04', progress: 58, units: 9600 },
    { id: 'HLXU-310982', type: '40ft HC', status: 'In-Transit', origin: 'Yantian, CN', oCoord: [22.57, 114.27], dest: 'Vancouver, CA', dCoord: [49.28, -123.12], depart: '2026-12-01', eta: '2027-01-08', progress: 44, units: 15100 },
    { id: 'CMAU-665412', type: '20ft GP', status: 'Delivered', origin: 'Nhava Sheva, IN', oCoord: [18.95, 72.95], dest: 'Jebel Ali, AE', dCoord: [25.0, 55.06], depart: '2026-11-12', eta: '2026-12-02', progress: 100, units: 6800 }
  ];

  // Quick Commerce channels
  const QC_CHANNELS = [
    { id: 'blinkit', name: 'Blinkit', color: '#f59e0b' },
    { id: 'zepto', name: 'Zepto', color: '#7c3aed' },
    { id: 'bigbasket', name: 'Bigbasket', color: '#10b981' },
    { id: 'flipkart', name: 'Flipkart', color: '#2563eb' },
    { id: 'swiggy', name: 'Swiggy Instamart', color: '#f97316' },
    { id: 'firstclub', name: 'First Club', color: '#0ea5e9' }
  ];

  function getQcPos(channelId) {
    return baseSkus.slice(0, 10).map((s, i) => {
      const poQty = 120 + Math.round(hash(channelId + s.sku) * 480);
      const invRatio = i % 5 === 0 ? 0 : (0.85 + hash('inv' + s.sku) * 0.15);
      const invQty = Math.round(poQty * invRatio);
      const unitAmt = Math.round(s.price * 22);
      const poAmt = poQty * unitAmt;
      const invAmt = invQty * unitAmt;
      return {
        poNo: `PO-${channelId.slice(0, 2).toUpperCase()}-26${String(101 + i)}`,
        poDate: `2026-11-${String(2 + i * 2).padStart(2, '0')}`,
        expiry: `2026-12-${String(12 + i).padStart(2, '0')}`,
        invNo: invQty ? `INV-${1040 + i}` : 'Invoice not generated',
        invDate: invQty ? `2026-11-${String(6 + i * 2).padStart(2, '0')}` : '—',
        sku: s.sku, name: s.name, category: s.category,
        poQty, poAmt, invQty, invAmt,
        diffQty: poQty - invQty, diffAmt: poAmt - invAmt,
        status: invQty === 0 ? 'Pending Invoice' : (invQty < poQty ? 'Short Delivered' : 'Matched'),
        location: ['Mumbai Darkstore', 'Delhi NCR Hub', 'Bengaluru FC', 'Hyderabad WH'][i % 4]
      };
    });
  }

  // Finance — GST vs Book
  const GST_BOOKS = baseSkus.slice(0, 8).map((s, i) => {
    const taxable = Math.round(145000 + hash('gst' + s.sku) * 280000);
    const igst = Math.round(taxable * 0.18);
    const invVal = taxable + igst;
    const bookDiff = i === 2 ? -4200 : (i === 5 ? 1850 : 0);
    return {
      gstin: `27AABCE${1000 + i}F1Z5`,
      docNo: `DH-INV-26-${201 + i}`,
      month: '2026-11',
      taxable, cgst: 0, sgst: 0, igst, cess: 0,
      gstInvVal: invVal,
      bookItemTotal: taxable + bookDiff,
      bookInvVal: invVal + bookDiff,
      diff: bookDiff,
      match: bookDiff === 0 ? 'Matched' : 'Mismatch'
    };
  });

  // Finance — AR Working
  const AR_ROWS = [
    { invNo: 'AR-UK-9012', po: 'WAIT-4410', party: 'Waitrose UK Ltd', gross: 48200, allowances: 1450, paid: 32000, terms: 'Net 45', invDate: '2026-10-18', dueDate: '2026-12-02', daysGap: 21, factored: 'Yes', status: 'Overdue' },
    { invNo: 'AR-US-8841', po: 'WM-99021', party: 'Walmart Retail Inc', gross: 92400, allowances: 2100, paid: 90300, terms: 'Net 30', invDate: '2026-11-01', dueDate: '2026-12-01', daysGap: 0, factored: 'No', status: 'Settled' },
    { invNo: 'AR-US-8855', po: 'AMZ-VC-77', party: 'Amazon Vendor Central', gross: 118500, allowances: 3400, paid: 0, terms: 'Net 60', invDate: '2026-11-12', dueDate: '2027-01-11', daysGap: -19, factored: 'No', status: 'Open' },
    { invNo: 'AR-IN-3302', po: 'BL-7821', party: 'Blinkit Commerce Pvt', gross: 31600, allowances: 800, paid: 18000, terms: 'Net 30', invDate: '2026-11-15', dueDate: '2026-12-15', daysGap: 8, factored: 'No', status: 'Partial' },
    { invNo: 'AR-DE-5120', po: 'REWE-102', party: 'REWE Markt GmbH', gross: 27800, allowances: 620, paid: 0, terms: 'Net 45', invDate: '2026-11-20', dueDate: '2027-01-04', daysGap: -12, factored: 'Yes', status: 'Open' }
  ];

  // Executive Competitor table — 20-column schema matching user specification
  // (6 SKUs × 5 listings = 30 rows: 1 "Our Product" + 4 competitors per SKU)
  const RAW_COMP_ROWS = [
    { sku: 'sku-1', brand_name: 'Our Product', number_of_pieces: 100, competitor_price_actual: 24.99, eco_pieces: 100, competitive_type: '-',   competitive_variance: '-',            bsr: '#28 in Disposable Plates',  review_count: 3064,  customer_reviews: 4.5, discount: 0,  bought_recently: 7306,  best_sellers_rank: 7306,  gm_current_month: 86.38, gm_previous_month: 85.29 },
    { sku: 'sku-1', brand_name: 'GreenWorks',  number_of_pieces: 100, competitor_price_actual: 23.99, eco_pieces: 100, competitive_type: 'Yes', competitive_variance: 'Low Variance', bsr: '#25 in Disposable Plates',  review_count: 1410,  customer_reviews: 4.7, discount: 5,  bought_recently: 6512,  best_sellers_rank: 6512,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-1', brand_name: 'W&Y',         number_of_pieces: 100, competitor_price_actual: 21.49, eco_pieces: 100, competitive_type: 'No',  competitive_variance: 'Low Variance', bsr: '#132 in Disposable Plates', review_count: 276,   customer_reviews: 4.6, discount: 0,  bought_recently: 17191, best_sellers_rank: 17191, gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-1', brand_name: 'RACETOP',     number_of_pieces: 100, competitor_price_actual: 22.99, eco_pieces: 100, competitive_type: 'No',  competitive_variance: 'Low Variance', bsr: '#9 in Disposable Plates',   review_count: 1180,  customer_reviews: 4.8, discount: 10, bought_recently: 3445,  best_sellers_rank: 3445,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-1', brand_name: 'FYQFBJ',      number_of_pieces: 100, competitor_price_actual: 19.99, eco_pieces: 100, competitive_type: 'No',  competitive_variance: 'Low Variance', bsr: '#216 in Disposable Plates', review_count: 313,   customer_reviews: 4.6, discount: 0,  bought_recently: 23614, best_sellers_rank: 23614, gm_current_month: 0,     gm_previous_month: 0 },

    { sku: 'sku-2', brand_name: 'Our Product', number_of_pieces: 100, competitor_price_actual: 26.99, eco_pieces: 100, competitive_type: '-',   competitive_variance: '-',            bsr: '#28 in Disposable Plates',  review_count: 3064,  customer_reviews: 4.5, discount: 0,  bought_recently: 7306,  best_sellers_rank: 7306,  gm_current_month: 83.61, gm_previous_month: 82.05 },
    { sku: 'sku-2', brand_name: 'Vplus',       number_of_pieces: 150, competitor_price_actual: 34.99, eco_pieces: 100, competitive_type: 'No',  competitive_variance: 'Low Variance', bsr: '#32 in Disposable Plates',  review_count: 1567,  customer_reviews: 4.7, discount: 8,  bought_recently: 7624,  best_sellers_rank: 7624,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-2', brand_name: 'Stack Man',   number_of_pieces: 125, competitor_price_actual: 29.49, eco_pieces: 100, competitive_type: 'No',  competitive_variance: 'Low Variance', bsr: '#7 in Disposable Plates',   review_count: 21854, customer_reviews: 4.7, discount: 5,  bought_recently: 1813,  best_sellers_rank: 1813,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-2', brand_name: 'GreenWorks',  number_of_pieces: 100, competitor_price_actual: 25.49, eco_pieces: 100, competitive_type: 'No',  competitive_variance: 'Low Variance', bsr: '#25 in Disposable Plates',  review_count: 1410,  customer_reviews: 4.7, discount: 0,  bought_recently: 6512,  best_sellers_rank: 6512,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-2', brand_name: 'TaidMiao',    number_of_pieces: 100, competitor_price_actual: 23.99, eco_pieces: 100, competitive_type: 'No',  competitive_variance: 'Low Variance', bsr: '#88 in Disposable Plates',  review_count: 1892,  customer_reviews: 4.6, discount: 0,  bought_recently: 13534, best_sellers_rank: 13534, gm_current_month: 0,     gm_previous_month: 0 },

    { sku: 'sku-3', brand_name: 'Our Product', number_of_pieces: 50,  competitor_price_actual: 15.99, eco_pieces: 50,  competitive_type: '-',   competitive_variance: '-',               bsr: '#41 in Disposable Cups',   review_count: 2140,  customer_reviews: 4.6, discount: 0,  bought_recently: 4820,  best_sellers_rank: 8920,  gm_current_month: 79.42, gm_previous_month: 78.10 },
    { sku: 'sku-3', brand_name: 'PureWare',    number_of_pieces: 50,  competitor_price_actual: 14.49, eco_pieces: 50,  competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#38 in Disposable Cups',   review_count: 980,   customer_reviews: 4.5, discount: 5,  bought_recently: 4100,  best_sellers_rank: 8140,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-3', brand_name: 'NatureBox',   number_of_pieces: 100, competitor_price_actual: 27.99, eco_pieces: 50,  competitive_type: 'No',  competitive_variance: 'Medium Variance', bsr: '#19 in Disposable Cups',   review_count: 3420,  customer_reviews: 4.7, discount: 10, bought_recently: 6200,  best_sellers_rank: 5310,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-3', brand_name: 'LeafCraft',   number_of_pieces: 60,  competitor_price_actual: 19.20, eco_pieces: 50,  competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#74 in Disposable Cups',   review_count: 615,   customer_reviews: 4.4, discount: 0,  bought_recently: 2350,  best_sellers_rank: 12400, gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-3', brand_name: 'GreenSip',    number_of_pieces: 50,  competitor_price_actual: 16.99, eco_pieces: 50,  competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#112 in Disposable Cups',  review_count: 490,   customer_reviews: 4.3, discount: 0,  bought_recently: 1910,  best_sellers_rank: 15820, gm_current_month: 0,     gm_previous_month: 0 },

    { sku: 'sku-4', brand_name: 'Our Product', number_of_pieces: 150, competitor_price_actual: 12.99, eco_pieces: 150, competitive_type: '-',   competitive_variance: '-',               bsr: '#17 in Compostable Cutlery', review_count: 4120, customer_reviews: 4.7, discount: 0,  bought_recently: 9120,  best_sellers_rank: 4210,  gm_current_month: 84.15, gm_previous_month: 83.40 },
    { sku: 'sku-4', brand_name: 'BambooCo',    number_of_pieces: 150, competitor_price_actual: 13.49, eco_pieces: 150, competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#22 in Compostable Cutlery', review_count: 2890, customer_reviews: 4.6, discount: 5,  bought_recently: 6840,  best_sellers_rank: 5190,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-4', brand_name: 'EarthTable',  number_of_pieces: 300, competitor_price_actual: 22.99, eco_pieces: 150, competitive_type: 'No',  competitive_variance: 'Medium Variance', bsr: '#11 in Compostable Cutlery', review_count: 5410, customer_reviews: 4.8, discount: 12, bought_recently: 11200, best_sellers_rank: 2980,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-4', brand_name: 'Verda',       number_of_pieces: 100, competitor_price_actual: 9.99,  eco_pieces: 150, competitive_type: 'No',  competitive_variance: 'High Variance',   bsr: '#65 in Compostable Cutlery', review_count: 740,  customer_reviews: 4.4, discount: 0,  bought_recently: 3180,  best_sellers_rank: 11050, gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-4', brand_name: 'BioFork',     number_of_pieces: 150, competitor_price_actual: 11.99, eco_pieces: 150, competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#49 in Compostable Cutlery', review_count: 1320, customer_reviews: 4.5, discount: 0,  bought_recently: 4410,  best_sellers_rank: 9630,  gm_current_month: 0,     gm_previous_month: 0 },

    { sku: 'sku-5', brand_name: 'Our Product', number_of_pieces: 200, competitor_price_actual: 9.99,  eco_pieces: 200, competitive_type: '-',   competitive_variance: '-',               bsr: '#54 in Paper Straws',      review_count: 1850,  customer_reviews: 4.4, discount: 0,  bought_recently: 3920,  best_sellers_rank: 11420, gm_current_month: 81.20, gm_previous_month: 80.55 },
    { sku: 'sku-5', brand_name: 'SipPure',     number_of_pieces: 200, competitor_price_actual: 8.99,  eco_pieces: 200, competitive_type: 'No',  competitive_variance: 'Medium Variance', bsr: '#31 in Paper Straws',      review_count: 2640,  customer_reviews: 4.6, discount: 5,  bought_recently: 5110,  best_sellers_rank: 7840,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-5', brand_name: 'KraftLine',   number_of_pieces: 250, competitor_price_actual: 11.99, eco_pieces: 200, competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#62 in Paper Straws',      review_count: 1120,  customer_reviews: 4.5, discount: 0,  bought_recently: 2890,  best_sellers_rank: 12910, gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-5', brand_name: 'ClearSip',    number_of_pieces: 200, competitor_price_actual: 10.49, eco_pieces: 200, competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#89 in Paper Straws',      review_count: 540,   customer_reviews: 4.3, discount: 0,  bought_recently: 1640,  best_sellers_rank: 16450, gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-5', brand_name: 'StrawHub',    number_of_pieces: 400, competitor_price_actual: 17.49, eco_pieces: 200, competitive_type: 'No',  competitive_variance: 'Medium Variance', bsr: '#18 in Paper Straws',      review_count: 4210,  customer_reviews: 4.7, discount: 10, bought_recently: 7820,  best_sellers_rank: 4920,  gm_current_month: 0,     gm_previous_month: 0 },

    { sku: 'sku-6', brand_name: 'Our Product', number_of_pieces: 12,  competitor_price_actual: 29.99, eco_pieces: 12,  competitive_type: '-',   competitive_variance: '-',               bsr: '#14 in Baby Wipes',        review_count: 5620,  customer_reviews: 4.7, discount: 0,  bought_recently: 11840, best_sellers_rank: 3120,  gm_current_month: 76.84, gm_previous_month: 75.42 },
    { sku: 'sku-6', brand_name: 'SoftCare',    number_of_pieces: 12,  competitor_price_actual: 28.49, eco_pieces: 12,  competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#19 in Baby Wipes',        review_count: 4310,  customer_reviews: 4.6, discount: 5,  bought_recently: 9320,  best_sellers_rank: 4180,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-6', brand_name: 'PureTouch',   number_of_pieces: 16,  competitor_price_actual: 36.99, eco_pieces: 12,  competitive_type: 'No',  competitive_variance: 'Low Variance',    bsr: '#11 in Baby Wipes',        review_count: 7890,  customer_reviews: 4.8, discount: 8,  bought_recently: 14200, best_sellers_rank: 2490,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-6', brand_name: 'MildBaby',    number_of_pieces: 12,  competitor_price_actual: 31.99, eco_pieces: 12,  competitive_type: 'Yes', competitive_variance: 'Low Variance',    bsr: '#37 in Baby Wipes',        review_count: 1940,  customer_reviews: 4.5, discount: 0,  bought_recently: 5410,  best_sellers_rank: 7920,  gm_current_month: 0,     gm_previous_month: 0 },
    { sku: 'sku-6', brand_name: 'GentleClean', number_of_pieces: 10,  competitor_price_actual: 22.99, eco_pieces: 12,  competitive_type: 'No',  competitive_variance: 'Medium Variance', bsr: '#58 in Baby Wipes',        review_count: 890,   customer_reviews: 4.4, discount: 0,  bought_recently: 2780,  best_sellers_rank: 12300, gm_current_month: 0,     gm_previous_month: 0 }
  ];

  const ourPriceBySku = Object.fromEntries(
    RAW_COMP_ROWS.filter(r => r.brand_name === 'Our Product').map(r => [r.sku, r.competitor_price_actual])
  );
  const OUR_PRODUCT_META = {
    'sku-1': { status: 'Active',  sku_type: 'Critical',     parent_category: 'Dining',        category: 'Tableware',     sub_category: 'Disposable Plates',   type_feature: 'Heavy Duty / 9in',      material: 'Bagasse / Sugarcane' },
    'sku-2': { status: 'Active',  sku_type: 'Critical',     parent_category: 'Dining',        category: 'Tableware',     sub_category: 'Disposable Plates',   type_feature: 'Compostable / 10in',    material: 'Bagasse / Sugarcane' },
    'sku-3': { status: 'Active',  sku_type: 'Non-Critical', parent_category: 'Dining',        category: 'Drinkware',     sub_category: 'Disposable Cups',     type_feature: 'Hot & Cold / 12oz',     material: 'PLA Lined Paper' },
    'sku-4': { status: 'Monitor', sku_type: 'Critical',     parent_category: 'Dining',        category: 'Cutlery',       sub_category: 'Compostable Cutlery', type_feature: 'Fork-Spoon-Knife Set',  material: 'Birchwood / Bamboo' },
    'sku-5': { status: 'Push',    sku_type: 'Review',       parent_category: 'Dining',        category: 'Drinkware',     sub_category: 'Paper Straws',        type_feature: 'Soggy-Free / 3-Ply',    material: 'Kraft Paper' },
    'sku-6': { status: 'Active',  sku_type: 'Critical',     parent_category: 'Personal Care', category: 'Baby Care',     sub_category: 'Baby Wipes',          type_feature: 'Unscented / Hypoall.',  material: 'Bamboo Viscose' }
  };

  const COMPETITORS = RAW_COMP_ROWS.map(r => {
    const isOurs = r.brand_name === 'Our Product';
    const price_per_piece = r.number_of_pieces ? +(r.competitor_price_actual / r.number_of_pieces).toFixed(4) : 0;
    const price_as_per_our_product_piece = +(price_per_piece * r.eco_pieces).toFixed(2);
    const ourPrice = ourPriceBySku[r.sku] || r.competitor_price_actual;
    const competitive_price = isOurs ? 0 : +(price_as_per_our_product_piece - ourPrice).toFixed(2);
    const price_variation = isOurs ? 0 : (ourPrice ? +((price_as_per_our_product_piece - ourPrice) / ourPrice * 100).toFixed(2) : 0);
    const meta = OUR_PRODUCT_META[r.sku] || {};
    return {
      ...r,
      ...meta,
      price_per_piece,
      price_as_per_our_product_piece,
      competitive_price,
      price_variation
    };
  });

  // Product Info full catalogue
  const PRODUCTS = baseSkus.map((s, i) => ({
    ...s,
    gtin: `085001234${String(100 + i)}`,
    casePack: [24, 36, 48, 12][i % 4],
    unitsPerSet: [50, 100, 25, 12][i % 4],
    shape: ['Round', 'Square', 'Rect', 'Roll'][i % 4],
    size: ['9 inch', '12 oz', '13 gal', 'XL'][i % 4],
    color: 'Natural',
    gsm: 280 + (i % 4) * 40,
    mainWac: +(s.unit_cost * 1.04).toFixed(2),
    containerWac: +(s.unit_cost * 0.96).toFixed(2)
  }));

  // Admin default seed (persisted in localStorage)
  function getAdminState() {
    try {
      const saved = localStorage.getItem('dh_admin_state');
      if (saved) return JSON.parse(saved);
    } catch { }
    return {
      departments: [
        { id: 'd1', name: 'Executive', desc: 'Business Update (MBR), Issues, Competitor, Sales P&P' },
        { id: 'd2', name: 'E-Commerce', desc: 'Instock, Sales, PnL, Returns, Ads, Buybox, Shipping Queue' },
        { id: 'd3', name: 'Supply Chain', desc: 'Channel Stock Overview, Quick Commerce, Live Containers' },
        { id: 'd4', name: 'Quick Commerce', desc: 'Blinkit, Zepto, Bigbasket, Flipkart, Swiggy, First Club' },
        { id: 'd5', name: 'Finance', desc: 'Tax Invoices, Credit Notes, GST vs Book, AR Working' }
      ],
      resources: [
        { id: 'r1', name: 'instock', dept: 'E-Commerce' },
        { id: 'r2', name: 'sales', dept: 'E-Commerce' },
        { id: 'r3', name: 'pnl', dept: 'E-Commerce' },
        { id: 'r4', name: 'ads', dept: 'E-Commerce' },
        { id: 'r5', name: 'container', dept: 'Supply Chain' },
        { id: 'r6', name: 'gstbook', dept: 'Finance' },
        { id: 'r7', name: 'ar-working', dept: 'Finance' },
        { id: 'r8', name: 'blinkit', dept: 'Quick Commerce' }
      ],
      users: [
        { id: 'u1', name: 'Shivank Rajput', email: 'shivank@gmail.com', dept: 'Executive', access: ['E-Commerce / instock', 'E-Commerce / sales', 'E-Commerce / pnl', 'Finance / gstbook', 'Supply Chain / container'] },
        { id: 'u2', name: 'User 1', email: 'user@yahoo.com', dept: 'E-Commerce', access: ['E-Commerce / instock', 'E-Commerce / ads'] },
        { id: 'u3', name: 'User 2', email: 'user_2@gmail.com', dept: 'Finance', access: ['Finance / gstbook', 'Finance / ar-working'] }
      ]
    };
  }

  function saveAdminState(st) {
    try { localStorage.setItem('dh_admin_state', JSON.stringify(st)); } catch { }
  }

  global.DH_DEPT_DATA = {
    getEcommerceRows, SUPPLY_CHAIN_ROWS, CONTAINERS, QC_CHANNELS, getQcPos,
    GST_BOOKS, AR_ROWS, COMPETITORS, PRODUCTS, getAdminState, saveAdminState
  };
})(typeof window !== 'undefined' ? window : globalThis);
