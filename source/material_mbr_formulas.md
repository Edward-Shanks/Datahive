# 📊 MBR Executive Page — Material-Level Calculated Columns Reference

> **Primary dataframe:** `df_material` (orders + inventory + storage + ads pivoted by Material)
> **Grain:** One row per `Material` × `year_month`
> **Dimensions available:** `Material`, `Product_Sub_Category`, `Product_Type`

---

## **1. Data Preparation (Pre-Calculated Inputs)**

| Step | Output | Logic |
|------|--------|-------|
| Material pivot | `quantity`, `total_sales`, `ad_spend`, `ad_sales`, etc. | `pivot_table` on `year_month`, `Material`, `Product_Sub_Category`, `Product_Type` — sum of all value cols |
| Date parsing | `year_month` (datetime) | `pd.to_datetime(df_material['year_month'], format='%Y-%m')` |
| Sort | Sorted df | `df_material.sort_values(['Material', 'year_month'], inplace=True)` |

---

## **2. Advertising & Organic Sales Metrics**

| Column | Formula | Notes |
|--------|---------|-------|
| `organic_sales` | `total_sales − ad_sales` | Non-ad attributed sales |
| `organics_sales_pct` | `(organic_sales / total_sales) × 100` | Material-level organic % of its own sales |
| `acos` | `(ad_spend / ad_sales) × 100` | Advertising Cost of Sales |
| `tacos` | `(ad_spend / total_sales) × 100` | Total Advertising Cost of Sales |

```python
df_material["organic_sales"] = df_material["total_sales"] - df_material["ad_sales"]
df_material["organics_sales_pct"] = (df_material["organic_sales"] / df_material["total_sales"]) * 100
df_material["acos"] = (df_material["ad_spend"] / df_material["ad_sales"]) * 100
df_material["tacos"] = (df_material["ad_spend"] / df_material["total_sales"]) * 100
```

---

## **3. Portfolio Share — Organic % (Month vs Previous)**

| Column | Formula | Notes |
|--------|---------|-------|
| `pct_organic_current_month` | `(organic_sales / monthly_total_organic) × 100` | Material's share of total organic sales in that month |
| `pct_organic_previous_month` | `groupby('Material')['pct_organic_current_month'].shift(1)` | Prior month's organic share for same Material |

```python
monthly_total_organic = df_material.groupby('year_month')['organic_sales'].transform('sum')
df_material['pct_organic_current_month'] = (df_material['organic_sales'] / monthly_total_organic) * 100

df_material.sort_values(['Material', 'year_month'], inplace=True)
df_material['pct_organic_previous_month'] = df_material.groupby('Material')['pct_organic_current_month'].shift(1)
```

---

## **4. Portfolio Share — Sales Contribution % (Month vs Previous)**

| Column | Formula | Notes |
|--------|---------|-------|
| `pct_contribution_current_month` | `(total_sales / monthly_total) × 100` | Material's % of total monthly revenue |
| `pct_contribution_previous_month` | `groupby('Material')['pct_contribution_current_month'].shift(1)` | Prior month's contribution for same Material |

```python
monthly_total = df_material.groupby('year_month')['total_sales'].transform('sum')
df_material['pct_contribution_current_month'] = (df_material['total_sales'] / monthly_total) * 100
df_material['pct_contribution_previous_month'] = df_material.groupby('Material')['pct_contribution_current_month'].shift(1)
```

---

## **5. Material Classification**

| Column | Rule | Category |
|--------|------|----------|
| `material_type` | `pct_contribution_current_month ≥ 5` | **Critical** |
| | `2 ≤ pct_contribution_current_month < 5` | **Non-Critical** |
| | Otherwise | **Review** |

```python
df_material['material_type'] = np.where(
    df_material['pct_contribution_current_month'] >= 5, "Critical",
    np.where(
        (df_material['pct_contribution_current_month'] >= 2) &
        (df_material['pct_contribution_current_month'] < 5),
        "Non-Critical", "Review"
    )
)
```

---

## **6. Performance Alerts (Contribution & Organic)**

| Column | Alert Condition | Default |
|--------|-----------------|---------|
| `sales_alert` | `pct_contribution_current_month < pct_contribution_previous_month` **AND** `pct_contribution_current_month ≥ 2` | **No Alert** |
| `organic_alert` | `pct_organic_current_month < pct_organic_previous_month` | **No Alert** |

```python
df_material['sales_alert'] = np.where(
    (df_material['pct_contribution_current_month'] < df_material['pct_contribution_previous_month']) &
    (df_material['pct_contribution_current_month'] >= 2),
    "Alert", "No Alert"
)

df_material['organic_alert'] = np.where(
    df_material['pct_organic_current_month'] < df_material['pct_organic_previous_month'],
    "Alert", "No Alert"
)
```

---

## **7. Inventory Metrics**

| Column | Formula | Notes |
|--------|---------|-------|
| `sellable` | `afn_fulfillable_quantity + fc_transfer` | Units available to sell |
| `sellable_with_inbound` | `sellable + afn_inbound_receiving_quantity` | Includes inbound receiving |
| `inventory_utilization_pct` | `(quantity / sellable) × 100` | Order qty vs sellable stock |
| `reserved_units` | `amazon_reserved + customer_reserved` | Total reserved units (new) |
| `reserved_pct` | `(reserved_units / sellable) × 100` | % of sellable stock currently reserved (new) |

```python
df_material["sellable"] = df_material["afn_fulfillable_quantity"] + df_material["fc_transfer"]
df_material["sellable_with_inbound"] = df_material["sellable"] + df_material["afn_inbound_receiving_quantity"]
df_material["inventory_utilization_pct"] = (df_material["quantity"] / df_material["sellable"]) * 100
df_material["reserved_units"] = df_material["amazon_reserved"] + df_material["customer_reserved"]
df_material["reserved_pct"] = (df_material["reserved_units"] / df_material["sellable"]) * 100
```

---

## **8. Inventory Age & Health Metrics** *(New — enabled by inventory age columns)*

| Column | Formula | Notes |
|--------|---------|-------|
| `aged_inventory_units` | `inv_age_181_to_270_days + inv_age_271_to_365_days + inv_age_365_plus_days` | Units at risk of long-term storage fees |
| `aged_inventory_pct` | `(aged_inventory_units / sellable) × 100` | % of stock that is aged (>180 days) |
| `fresh_inventory_pct` | `(inv_age_0_to_30_days / sellable) × 100` | % of stock that is fresh (<30 days) |
| `inventory_age_risk` | See rule below | Age risk classification |

### `inventory_age_risk` classification

| Condition | Label |
|-----------|-------|
| `aged_inventory_pct > 30` | **High Risk** |
| `aged_inventory_pct > 10` | **Medium Risk** |
| Otherwise | **Healthy** |

```python
df_material["aged_inventory_units"] = (
    df_material["inv_age_181_to_270_days"] +
    df_material["inv_age_271_to_365_days"] +
    df_material["inv_age_365_plus_days"]
)
df_material["aged_inventory_pct"] = (df_material["aged_inventory_units"] / df_material["sellable"]) * 100
df_material["fresh_inventory_pct"] = (df_material["inv_age_0_to_30_days"] / df_material["sellable"]) * 100

df_material["inventory_age_risk"] = np.where(
    df_material["aged_inventory_pct"] > 30, "High Risk",
    np.where(df_material["aged_inventory_pct"] > 10, "Medium Risk", "Healthy")
)
```

---

## **9. Lost Sales & Recovery Metrics** *(New — enabled by `sale_lost` and `previous_sale_lost`)*

| Column | Formula | Notes |
|--------|---------|-------|
| `sale_lost_change` | `sale_lost − previous_sale_lost` | MoM change in lost sales (negative = improvement) |
| `sale_lost_change_pct` | `(sale_lost_change / previous_sale_lost) × 100` | % change in lost sales |
| `lost_sales_alert` | See rule below | Flag worsening lost sales |
| `total_addressable_sales` | `total_sales + sale_lost` | What sales could have been if stock was available |
| `lost_sales_rate` | `(sale_lost / total_addressable_sales) × 100` | % of potential sales lost to OOS |

### `lost_sales_alert` rule

| Condition | Label |
|-----------|-------|
| `sale_lost > previous_sale_lost` AND `sale_lost_change_pct > 20` | **Worsening** |
| `sale_lost < previous_sale_lost` | **Improving** |
| Otherwise | **Stable** |

```python
df_material["sale_lost_change"] = df_material["sale_lost"] - df_material["previous_sale_lost"]
df_material["sale_lost_change_pct"] = (df_material["sale_lost_change"] / df_material["previous_sale_lost"]) * 100
df_material["total_addressable_sales"] = df_material["total_sales"] + df_material["sale_lost"]
df_material["lost_sales_rate"] = (df_material["sale_lost"] / df_material["total_addressable_sales"]) * 100

conditions = [
    (df_material["sale_lost"] > df_material["previous_sale_lost"]) & (df_material["sale_lost_change_pct"] > 20),
    df_material["sale_lost"] < df_material["previous_sale_lost"]
]
choices = ["Worsening", "Improving"]
df_material["lost_sales_alert"] = np.select(conditions, choices, default="Stable")
```

---

## **10. Return Metrics** *(New — enabled by `return_quantity`)*

| Column | Formula | Notes |
|--------|---------|-------|
| `return_rate` | `(return_quantity / quantity) × 100` | % of orders returned |
| `return_alert` | See rule below | Flag high return rates |

### `return_alert` rule

| Condition | Label |
|-----------|-------|
| `return_rate > 10` | **High Returns** |
| `return_rate > 5` | **Elevated Returns** |
| Otherwise | **Normal** |

```python
df_material["return_rate"] = (df_material["return_quantity"] / df_material["quantity"]) * 100

df_material["return_alert"] = np.where(
    df_material["return_rate"] > 10, "High Returns",
    np.where(df_material["return_rate"] > 5, "Elevated Returns", "Normal")
)
```

---

## **11. Storage Cost Efficiency** *(New — enabled by `storage_fee` and `estimated_storage_cost_next_month`)*

| Column | Formula | Notes |
|--------|---------|-------|
| `storage_cost_per_unit` | `storage_fee / sellable` | Storage cost per unit held |
| `storage_to_sales_ratio` | `(storage_fee / total_sales) × 100` | Storage cost as % of sales |
| `storage_cost_alert` | See rule below | Flag unsustainable storage spend |

### `storage_cost_alert` rule

| Condition | Label |
|-----------|-------|
| `storage_to_sales_ratio > 5` AND `aged_inventory_pct > 20` | **Critical — Clear Aged Stock** |
| `storage_to_sales_ratio > 5` | **High Storage Cost** |
| `estimated_storage_cost_next_month > storage_fee × 1.2` | **Storage Cost Rising** |
| Otherwise | **Normal** |

```python
df_material["storage_cost_per_unit"] = df_material["storage_fee"] / df_material["sellable"]
df_material["storage_to_sales_ratio"] = (df_material["storage_fee"] / df_material["total_sales"]) * 100

conditions = [
    (df_material["storage_to_sales_ratio"] > 5) & (df_material["aged_inventory_pct"] > 20),
    df_material["storage_to_sales_ratio"] > 5,
    df_material["estimated_storage_cost_next_month"] > df_material["storage_fee"] * 1.2
]
choices = ["Critical — Clear Aged Stock", "High Storage Cost", "Storage Cost Rising"]
df_material["storage_cost_alert"] = np.select(conditions, choices, default="Normal")
```

---

## **12. Velocity Metrics** *(New — enabled by `units_shipped_t7/t30/t60/t90`)*

| Column | Formula | Notes |
|--------|---------|-------|
| `daily_velocity_t7` | `units_shipped_t7 / 7` | Avg daily units shipped over last 7 days |
| `daily_velocity_t30` | `units_shipped_t30 / 30` | Avg daily units shipped over last 30 days |
| `days_of_cover` | `sellable / daily_velocity_t30` | Days of stock remaining at current velocity |
| `velocity_trend` | See rule below | Is velocity accelerating or decelerating? |

### `velocity_trend` rule

| Condition | Label |
|-----------|-------|
| `daily_velocity_t7 > daily_velocity_t30 × 1.2` | **Accelerating** |
| `daily_velocity_t7 < daily_velocity_t30 × 0.8` | **Decelerating** |
| Otherwise | **Stable** |

### `stock_risk` rule (uses `days_of_cover`)

| Condition | Label |
|-----------|-------|
| `days_of_cover < 14` | **Critical — Risk of OOS** |
| `days_of_cover < 30` | **Low Stock** |
| `days_of_cover > 180` | **Overstocked** |
| Otherwise | **Healthy** |

```python
df_material["daily_velocity_t7"] = df_material["units_shipped_t7"] / 7
df_material["daily_velocity_t30"] = df_material["units_shipped_t30"] / 30
df_material["days_of_cover"] = df_material["sellable"] / df_material["daily_velocity_t30"]

df_material["velocity_trend"] = np.where(
    df_material["daily_velocity_t7"] > df_material["daily_velocity_t30"] * 1.2, "Accelerating",
    np.where(df_material["daily_velocity_t7"] < df_material["daily_velocity_t30"] * 0.8, "Decelerating", "Stable")
)

conditions = [
    df_material["days_of_cover"] < 14,
    df_material["days_of_cover"] < 30,
    df_material["days_of_cover"] > 180
]
choices = ["Critical — Risk of OOS", "Low Stock", "Overstocked"]
df_material["stock_risk"] = np.select(conditions, choices, default="Healthy")
```

---

## **13. Month-over-Month (MoM) Growth**

Applied on `df_material` sorted by `Material`, `year_month`.

| Column | Formula | Notes |
|--------|---------|-------|
| `prev_sales` | `groupby('Material')['total_sales'].shift(1)` | Previous month sales |
| `mom_growth_pct` | `((total_sales − prev_sales) / prev_sales) × 100` | MoM % change |
| `growth_status_mom` | See thresholds below | Growth bucket |

### `growth_status_mom` thresholds

| Condition | Label |
|-----------|-------|
| `mom_growth_pct > 20` | **Fast Growing** |
| `mom_growth_pct < −20` | **Declining** |
| Otherwise | **Stable** |

```python
df_material['prev_sales'] = df_material.groupby('Material')['total_sales'].shift(1)
df_material['mom_growth_pct'] = ((df_material['total_sales'] - df_material['prev_sales']) / df_material['prev_sales']) * 100

df_material['growth_status_mom'] = np.where(
    df_material['mom_growth_pct'] > 20, "Fast Growing",
    np.where(df_material['mom_growth_pct'] < -20, "Declining", "Stable")
)
```

---

## **14. Year-over-Year (YoY) Growth**

| Column | Formula | Notes |
|--------|---------|-------|
| `prev_year_sales` | `groupby('Material')['total_sales'].shift(12)` | Same month, prior year |
| `yoy_growth_pct` | `((total_sales − prev_year_sales) / prev_year_sales) × 100` | YoY % change |
| `growth_status_yoy` | Same thresholds as MoM (±20%) | Uses `yoy_growth_pct` |

```python
df_material['prev_year_sales'] = df_material.groupby('Material')['total_sales'].shift(12)
df_material['yoy_growth_pct'] = ((df_material['total_sales'] - df_material['prev_year_sales']) / df_material['prev_year_sales']) * 100

df_material['growth_status_yoy'] = np.where(
    df_material['yoy_growth_pct'] > 20, "Fast Growing",
    np.where(df_material['yoy_growth_pct'] < -20, "Declining", "Stable")
)
```

---

## **15. Ad Dependency Score**

| Column | Formula / Rule | Label |
|--------|----------------|-------|
| `ad_dependency_pct` | `(ad_sales / total_sales) × 100` | % of sales from ads |
| `ad_dependency_type` | `> 70%` | **Highly Ad Dependent** |
| | `40% – 70%` | **Moderate** |
| | `< 40%` | **Strong Organic Material** |

```python
df_material['ad_dependency_pct'] = (df_material['ad_sales'] / df_material['total_sales']) * 100

df_material['ad_dependency_type'] = np.where(
    df_material['ad_dependency_pct'] > 70, "Highly Ad Dependent",
    np.where(df_material['ad_dependency_pct'] >= 40, "Moderate", "Strong Organic Material")
)
```

---

## **16. Growth × Ad Dependency Alert (`growth_ad_alert`)**

Uses `np.select` — first matching condition wins; default = **Stable**.

| # | Conditions | Output |
|---|------------|--------|
| 1 | `ad_dependency_pct > 50` AND `0 < mom_growth_pct ≤ 50` | **Ad Driven Growth** |
| 2 | `ad_dependency_pct > 50` AND `mom_growth_pct > 50` | **High Growth via Ads** |
| 3 | `ad_dependency_pct > 50` AND `mom_growth_pct < 0` | **Wasted Ad Spend** |
| 4 | `ad_dependency_pct < 50` AND `0 < mom_growth_pct ≤ 50` | **Healthy Organic Growth** |
| 5 | `ad_dependency_pct < 50` AND `mom_growth_pct > 50` | **Organic Star Material** |
| 6 | `ad_dependency_pct < 50` AND `mom_growth_pct < 0` | **Organic Decline** |
| — | No match | **Stable** |

```python
conditions = [
    (df_material['ad_dependency_pct'] > 50) & (df_material['mom_growth_pct'] > 0) & (df_material['mom_growth_pct'] <= 50),
    (df_material['ad_dependency_pct'] > 50) & (df_material['mom_growth_pct'] > 50),
    (df_material['ad_dependency_pct'] > 50) & (df_material['mom_growth_pct'] < 0),
    (df_material['ad_dependency_pct'] < 50) & (df_material['mom_growth_pct'] > 0) & (df_material['mom_growth_pct'] <= 50),
    (df_material['ad_dependency_pct'] < 50) & (df_material['mom_growth_pct'] > 50),
    (df_material['ad_dependency_pct'] < 50) & (df_material['mom_growth_pct'] < 0),
]
choices = [
    "Ad Driven Growth", "High Growth via Ads", "Wasted Ad Spend",
    "Healthy Organic Growth", "Organic Star Material", "Organic Decline"
]
df_material['growth_ad_alert'] = np.select(conditions, choices, default="Stable")
```

> ⚠️ Condition 6 is corrected here to `ad_dependency_pct < 50` (the original notebook had `< 0` which was likely a typo).

---

## **17. Spend Performance Alert (`spend_performance_alert`)**

Compared against **dataset-wide median** of `ad_spend`. Default = **Healthy**.

| Conditions | Output |
|------------|--------|
| `ad_spend > median` AND `mom_growth_pct < 0` | **Wasted Ad Spend** |
| `ad_spend > median` AND `0 ≤ mom_growth_pct < 10` | **High Spend Low Growth** |
| `ad_spend < median` AND `mom_growth_pct > 30` | **Organic Strong Growth** |
| No match | **Healthy** |

```python
median_ad_spend = df_material['ad_spend'].median()

conditions = [
    (df_material['ad_spend'] > median_ad_spend) & (df_material['mom_growth_pct'] < 0),
    (df_material['ad_spend'] > median_ad_spend) & (df_material['mom_growth_pct'] >= 0) & (df_material['mom_growth_pct'] < 10),
    (df_material['ad_spend'] < median_ad_spend) & (df_material['mom_growth_pct'] > 30),
]
choices = ["Wasted Ad Spend", "High Spend Low Growth", "Organic Strong Growth"]
df_material['spend_performance_alert'] = np.select(conditions, choices, default="Healthy")
```

---

## **18. Overspending Alert (`overspending_alert`)**

| Condition | Output |
|-----------|--------|
| `tacos > 20` AND `pct_contribution_current_month < 2` | **Overspending on Low Contributor** |
| Otherwise | **Normal** |

```python
df_material['overspending_alert'] = np.where(
    (df_material['tacos'] > 20) & (df_material['pct_contribution_current_month'] < 2),
    "Overspending on Low Contributor", "Normal"
)
```

---

## **19. Ad Spend MoM Change**

| Column | Formula | Notes |
|--------|---------|-------|
| `prev_ad_spend` | `groupby('Material')['ad_spend'].shift(1)` | Prior month ad spend |
| `ad_spend_growth_pct` | `((ad_spend − prev_ad_spend) / prev_ad_spend) × 100` | MoM ad spend change |

```python
df_material['prev_ad_spend'] = df_material.groupby('Material')['ad_spend'].shift(1)
df_material['ad_spend_growth_pct'] = ((df_material['ad_spend'] - df_material['prev_ad_spend']) / df_material['prev_ad_spend']) * 100
```

---

## **20. Organic Cannibalization Alert**

| Condition | Output |
|-----------|--------|
| `ad_spend_growth_pct > 20` AND `pct_organic_current_month < pct_organic_previous_month` | **Organic Cannibalization** |
| Otherwise | **Healthy** |

```python
df_material['organic_cannibalization_alert'] = np.where(
    (df_material['ad_spend_growth_pct'] > 20) &
    (df_material['pct_organic_current_month'] < df_material['pct_organic_previous_month']),
    "Organic Cannibalization", "Healthy"
)
```

---

## **Quick Reference — All Calculated Columns**

| # | Column | Category | New vs SKU? |
|---|--------|----------|-------------|
| 1 | `organic_sales` | Ad / Organic | Same |
| 2 | `organics_sales_pct` | Ad / Organic | Same |
| 3 | `acos` | Ad / Organic | Same |
| 4 | `tacos` | Ad / Organic | Same |
| 5 | `pct_organic_current_month` | Portfolio share | Same |
| 6 | `pct_organic_previous_month` | Portfolio share | Same |
| 7 | `pct_contribution_current_month` | Portfolio share | Same |
| 8 | `pct_contribution_previous_month` | Portfolio share | Same |
| 9 | `material_type` | Classification | Same logic |
| 10 | `sales_alert` | Alert | Same |
| 11 | `organic_alert` | Alert | Same |
| 12 | `sellable` | Inventory | Same |
| 13 | `sellable_with_inbound` | Inventory | Same |
| 14 | `inventory_utilization_pct` | Inventory | Same |
| 15 | `reserved_units` | Inventory | **New** |
| 16 | `reserved_pct` | Inventory | **New** |
| 17 | `aged_inventory_units` | Inventory Age | **New** |
| 18 | `aged_inventory_pct` | Inventory Age | **New** |
| 19 | `fresh_inventory_pct` | Inventory Age | **New** |
| 20 | `inventory_age_risk` | Inventory Age | **New** |
| 21 | `sale_lost_change` | Lost Sales | **New** |
| 22 | `sale_lost_change_pct` | Lost Sales | **New** |
| 23 | `total_addressable_sales` | Lost Sales | **New** |
| 24 | `lost_sales_rate` | Lost Sales | **New** |
| 25 | `lost_sales_alert` | Lost Sales | **New** |
| 26 | `return_rate` | Returns | **New** |
| 27 | `return_alert` | Returns | **New** |
| 28 | `storage_cost_per_unit` | Storage | **New** |
| 29 | `storage_to_sales_ratio` | Storage | **New** |
| 30 | `storage_cost_alert` | Storage | **New** |
| 31 | `daily_velocity_t7` | Velocity | **New** |
| 32 | `daily_velocity_t30` | Velocity | **New** |
| 33 | `days_of_cover` | Velocity | **New** |
| 34 | `velocity_trend` | Velocity | **New** |
| 35 | `stock_risk` | Velocity | **New** |
| 36 | `prev_sales` | MoM growth | Same |
| 37 | `mom_growth_pct` | MoM growth | Same |
| 38 | `growth_status_mom` | MoM growth | Same |
| 39 | `prev_year_sales` | YoY growth | Same |
| 40 | `yoy_growth_pct` | YoY growth | Same |
| 41 | `growth_status_yoy` | YoY growth | Same |
| 42 | `ad_dependency_pct` | Ad dependency | Same |
| 43 | `ad_dependency_type` | Ad dependency | Same |
| 44 | `growth_ad_alert` | Combined alert | Same |
| 45 | `spend_performance_alert` | Combined alert | Same |
| 46 | `overspending_alert` | Combined alert | Same |
| 47 | `prev_ad_spend` | Ad spend MoM | Same |
| 48 | `ad_spend_growth_pct` | Ad spend MoM | Same |
| 49 | `organic_cannibalization_alert` | Combined alert | Same |

---

## **Key Thresholds Summary**

| Metric | Threshold | Meaning |
|--------|-----------|---------|
| Material Criticality | ≥ 5% contribution | Critical Material |
| Material Criticality | 2% – 5% | Non-Critical |
| Material Criticality | < 2% | Review |
| Sales alert | contribution ≥ 2% | Only flag meaningful materials |
| MoM / YoY growth | ± 20% | Fast Growing / Declining |
| Ad dependency | > 70% / 40–70% / < 40% | Highly dependent / Moderate / Strong organic |
| TACOS overspend | > 20% | High ad cost ratio |
| Organic cannibalization | ad spend growth > 20% | Rising spend while organic share drops |
| Aged inventory | > 30% aged | High Risk; > 10% Medium Risk |
| Days of cover | < 14 days | Critical OOS risk; < 30 Low Stock; > 180 Overstocked |
| Return rate | > 10% | High Returns; > 5% Elevated |
| Storage-to-sales | > 5% | High Storage Cost |
| Lost sales change | > 20% increase | Worsening alert |

---

*Adapted from `executive_page.ipynb` SKU-level pipeline → Material-level grain.*
*New sections (7–12, 15–16 in inventory) leverage additional columns available in `df_material` that were not present at SKU level.*
