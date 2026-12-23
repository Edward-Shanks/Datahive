# 📊 MBR Executive Page — Calculated Columns Reference

> **Source notebook:** `executive_page.ipynb`  
> **Primary dataframe:** `df_merged` (orders + inventory + storage + ads), then copied to `df` for growth & alert metrics  
> **Grain:** One row per `sku` × `year_month`

---

## <span style="color:#1a73e8">**1. Data Preparation (Pre-Calculated Inputs)**</span>

These steps shape the base dataset before metrics are applied.

| Step | Output | Logic |
|------|--------|-------|
| Orders pivot | `quantity`, `total_sales` | `pivot_table` on `year_month`, `SKU`, `ASIN` — sum of quantity & total_sales |
| Merges | Full `df_merged` | Orders ⟵ inventory ⟵ storage ⟵ ads on `year_month` + `sku` |
| Date parsing | `year_month` (datetime) | `pd.to_datetime(year_month, format='%Y-%m')` |

---

## <span style="color:#0d9488">**2. Advertising & Organic Sales Metrics**</span>

| Column | Formula | Notes |
|--------|---------|-------|
| **`organic_sales`** | `total_sales − ad_sales` | Non-ad attributed sales |
| **`organics_sales_pct`** | `(organic_sales / total_sales) × 100` | SKU-level organic % of its own sales |
| **`acos`** | `(ad_spend / ad_sales) × 100` | Advertising Cost of Sales |
| **`tacos`** | `(ad_spend / total_sales) × 100` | Total Advertising Cost of Sales |

```python
df_merged["organic_sales"] = df_merged["total_sales"] - df_merged["ad_sales"]
df_merged['organics_sales_pct'] = (df_merged['organic_sales'] / df_merged['total_sales']) * 100
df_merged["acos"] = (df_merged["ad_spend"] / df_merged["ad_sales"]) * 100
df_merged['tacos'] = (df_merged['ad_spend'] / df_merged['total_sales']) * 100
```

---

## <span style="color:#7c3aed">**3. Portfolio Share — Organic % (Month vs Previous)**</span>

| Column | Formula | Notes |
|--------|---------|-------|
| **`pct_organic_current_month`** | `(organic_sales / monthly_total_organic) × 100` | SKU’s share of total organic sales in that month |
| **`pct_organic_previous_month`** | `groupby('sku')['pct_organic_current_month'].shift(1)` | Prior month’s organic share for same SKU |

**Intermediate:**
```python
monthly_total_organic = df_merged.groupby('year_month')['organic_sales'].transform('sum')
```

**Sort before shift:** `df_merged.sort_values(['sku', 'year_month'])`

---

## <span style="color:#7c3aed">**4. Portfolio Share — Sales Contribution % (Month vs Previous)**</span>

| Column | Formula | Notes |
|--------|---------|-------|
| **`pct_contribution_current_month`** | `(total_sales / monthly_total) × 100` | SKU’s % of total monthly revenue |
| **`pct_contribution_previous_month`** | `groupby('sku')['pct_contribution_current_month'].shift(1)` | Prior month’s contribution for same SKU |

**Intermediate:**
```python
monthly_total = df_merged.groupby('year_month')['total_sales'].transform('sum')
```

---

## <span style="color:#ea580c">**5. SKU Classification**</span>

| Column | Rule | Category |
|--------|------|------------|
| **`sku_type`** | `pct_contribution_current_month ≥ 5` | **Critical** |
| | `2 ≤ pct_contribution_current_month < 5` | **Non-Critical** |
| | Otherwise | **Review** |

```python
df_merged['sku_type'] = np.where(
    df_merged['pct_contribution_current_month'] >= 5, "Critical",
    np.where(
        (df_merged['pct_contribution_current_month'] >= 2) &
        (df_merged['pct_contribution_current_month'] < 5),
        "Non-Critical", "Review"
    )
)
```

---

## <span style="color:#dc2626">**6. Performance Alerts (Contribution & Organic)**</span>

| Column | Alert Condition | Default |
|--------|-----------------|---------|
| **`sales_alert`** | `pct_contribution_current_month < pct_contribution_previous_month` **AND** `pct_contribution_current_month ≥ 2` | **No Alert** |
| **`organic_alert`** | `pct_organic_current_month < pct_organic_previous_month` | **No Alert** |

---

## <span style="color:#0891b2">**7. Inventory Metrics**</span>

| Column | Formula | Notes |
|--------|---------|-------|
| **`sellable`** | `afn_fulfillable_quantity + fc_transfer` | Units available to sell |
| **`sellable_with_inbound`** | `sellable + afn_inbound_receiving_quantity` | Includes inbound receiving |
| **`inventory_utilization_pct`** | `(quantity / sellable) × 100` | Order qty vs sellable stock |

---

## <span style="color:#16a34a">**8. Month-over-Month (MoM) Growth**</span>

Applied on `df = df_merged.copy()` sorted by `sku`, `year_month`.

| Column | Formula | Notes |
|--------|---------|-------|
| **`prev_sales`** | `groupby('sku')['total_sales'].shift(1)` | Previous month sales |
| **`mom_growth_pct`** | `((total_sales − prev_sales) / prev_sales) × 100` | MoM % change |
| **`growth_status_mom`** | See thresholds below | Growth bucket |

### `growth_status_mom` thresholds

| Condition | Label |
|-----------|-------|
| `mom_growth_pct > 20` | **Fast Growing** |
| `mom_growth_pct < −20` | **Declining** |
| Otherwise | **Stable** |

---

## <span style="color:#16a34a">**9. Year-over-Year (YoY) Growth**</span>

| Column | Formula | Notes |
|--------|---------|-------|
| **`prev_year_sales`** | `groupby('sku')['total_sales'].shift(12)` | Same month, prior year |
| **`yoy_growth_pct`** | `((total_sales − prev_year_sales) / prev_year_sales) × 100` | YoY % change |
| **`growth_status_yoy`** | Same thresholds as MoM (±20%) | Uses `yoy_growth_pct` |

---

## <span style="color:#9333ea">**10. Ad Dependency Score**</span>

| Column | Formula / Rule | Label |
|--------|----------------|-------|
| **`ad_dependency_pct`** | `(ad_sales / total_sales) × 100` | % of sales from ads |
| **`ad_dependency_type`** | `> 70%` | **Highly Ad Dependent** |
| | `40% – 70%` | **Moderate** |
| | `< 40%` | **Strong Organic SKU** |

---

## <span style="color:#b45309">**11. Growth × Ad Dependency Alert (`growth_ad_alert`)**</span>

Uses `np.select` — first matching condition wins; default = **Stable**.

| # | Conditions | Output |
|---|------------|--------|
| 1 | `ad_dependency_pct > 50` AND `0 < mom_growth_pct ≤ 50` | **Ad Driven Growth** |
| 2 | `ad_dependency_pct > 50` AND `mom_growth_pct > 50` | **High Growth via Ads** |
| 3 | `ad_dependency_pct > 50` AND `mom_growth_pct < 0` | **Wasted Ad Spend** |
| 4 | `ad_dependency_pct < 50` AND `0 < mom_growth_pct ≤ 50` | **Healthy Organic Growth** |
| 5 | `ad_dependency_pct < 50` AND `mom_growth_pct > 50` | **Organic Star SKU** |
| 6 | `ad_dependency_pct < 0` AND `mom_growth_pct < 0` | **Organic Decline** |
| — | No match | **Stable** |

> ⚠️ Condition 6 uses `ad_dependency_pct < 0` as written in the notebook (likely intended as `< 50`).

---

## <span style="color:#b45309">**12. Spend Performance Alert (`spend_performance_alert`)**</span>

Compared against **dataset-wide median** of `ad_spend`. Default = **Healthy**.

| Conditions | Output |
|------------|--------|
| `ad_spend > median` AND `mom_growth_pct < 0` | **Wasted Ad Spend** |
| `ad_spend > median` AND `0 ≤ mom_growth_pct < 10` | **High Spend Low Growth** |
| `ad_spend < median` AND `mom_growth_pct > 30` | **Organic Strong Growth** |
| No match | **Healthy** |

---

## <span style="color:#b45309">**13. Overspending Alert (`overspending_alert`)**</span>

| Condition | Output |
|-----------|--------|
| `tacos > 20` AND `pct_contribution_current_month < 2` | **Overspending on Low Contributor** |
| Otherwise | **Normal** |

---

## <span style="color:#0369a1">**14. Ad Spend MoM Change**</span>

| Column | Formula | Notes |
|--------|---------|-------|
| **`prev_ad_spend`** | `groupby('sku')['ad_spend'].shift(1)` | Prior month ad spend |
| **`ad_spend_growth_pct`** | `((ad_spend − prev_ad_spend) / prev_ad_spend) × 100` | MoM ad spend change |

---

## <span style="color:#be123c">**15. Organic Cannibalization Alert**</span>

| Condition | Output |
|-----------|--------|
| `ad_spend_growth_pct > 20` AND `pct_organic_current_month < 0` | **Organic Cannibalization** |
| Otherwise | **Healthy** |

---

## <span style="color:#374151">**Quick Reference — All Calculated Columns**</span>

| # | Column | Category |
|---|--------|----------|
| 1 | `organic_sales` | Ad / Organic |
| 2 | `organics_sales_pct` | Ad / Organic |
| 3 | `acos` | Ad / Organic |
| 4 | `tacos` | Ad / Organic |
| 5 | `pct_organic_current_month` | Portfolio share |
| 6 | `pct_organic_previous_month` | Portfolio share |
| 7 | `pct_contribution_current_month` | Portfolio share |
| 8 | `pct_contribution_previous_month` | Portfolio share |
| 9 | `sku_type` | Classification |
| 10 | `sales_alert` | Alert |
| 11 | `organic_alert` | Alert |
| 12 | `sellable` | Inventory |
| 13 | `sellable_with_inbound` | Inventory |
| 14 | `inventory_utilization_pct` | Inventory |
| 15 | `prev_sales` | MoM growth |
| 16 | `mom_growth_pct` | MoM growth |
| 17 | `growth_status_mom` | MoM growth |
| 18 | `prev_year_sales` | YoY growth |
| 19 | `yoy_growth_pct` | YoY growth |
| 20 | `growth_status_yoy` | YoY growth |
| 21 | `ad_dependency_pct` | Ad dependency |
| 22 | `ad_dependency_type` | Ad dependency |
| 23 | `growth_ad_alert` | Combined alert |
| 24 | `spend_performance_alert` | Combined alert |
| 25 | `overspending_alert` | Combined alert |
| 26 | `prev_ad_spend` | Ad spend MoM |
| 27 | `ad_spend_growth_pct` | Ad spend MoM |
| 28 | `organic_cannibalization_alert` | Combined alert |

---

## <span style="color:#6b7280">**Key Thresholds Summary**</span>

| Metric | Threshold | Meaning |
|--------|-----------|---------|
| SKU Criticality | ≥ 5% contribution | Critical SKU |
| SKU Criticality | 2% – 5% | Non-Critical |
| SKU Criticality | < 2% | Review |
| Sales alert | contribution ≥ 2% | Only flag meaningful SKUs |
| MoM / YoY growth | ± 20% | Fast Growing / Declining |
| Ad dependency | > 70% / 40–70% / < 40% | Highly dependent / Moderate / Strong organic |
| TACOS overspend | > 20% | High ad cost ratio |
| Organic cannibalization | ad spend growth > 20% | Rising spend while organic share drops |

---

*Last updated from `executive_page.ipynb` — MVR Executive Page pipeline.*
