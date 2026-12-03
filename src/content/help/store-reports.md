---
title: Store reports
description: Read the Sales report and the Service charge report, choose a date range, and understand what each figure means.
---
# Store reports

## What store reports are

Store reports summarise the sales entries you recorded over a period you choose. There are two: the **Sales report**, which shows your sales totals, how the money was collected, your best products and the ingredients used, and the **Service charge report**, which shows the service charge collected day by day. Reports only read your data. Nothing you do on a report changes sales or stock.

Reports are in the **Store** app. The rail on the far left switches between **Store** and **HR**.

### What you can do with it

- See net sales, gross sales, discount, service charge and tax for any date range
- Check that the payments collected match net sales
- See which products sold the most
- See how much of each ingredient your sales used, based on recipes
- See the service charge collected per day

## Open a report

1. In the left menu, select **Reports**.
2. Select **Sales** or **Service charge**.

Both reports are built from sales entries, so they are only as complete as what you record. See [Sales](/help-center/sales).

## Choose a date range

Each report opens on the last 30 days, ending today.

1. At the top of the report, select the **From** date and choose the first day.
2. Select the **To** date and choose the last day.

The report recalculates as soon as you change a date. Both days are included. An entry counts on the **Date** you gave the sales entry, not on the day it was typed in. **From** cannot be later than **To**.

![The From and To dates at the top of the Sales report](/help-media/store-reports-01-date-range.png)

> **Tip:** For a single day, set **From** and **To** to the same date.

## Read the Sales report

### Headline figures

- **Net sales**: what customers paid in total, after discount and including service charge and tax.
- **Gross sales**: quantity times selling price, before discount, service charge and tax.
- **Discount**: the total of all discounts.
- **Service charge**: the total service charge.
- **Tax (PB1)**: the total tax.
- **Entries**: how many sales entries are in the range, and on how many days they fall.

![The Sales report with its headline figures and the Net sales by day chart](/help-media/store-reports-02-sales-report.png)

The Super admin role also sees three cost figures: **Est. COGS** (the estimated cost of the ingredients used), **Est. gross profit** (net sales minus that cost) and **Est. margin**. If some ingredients have no cost yet, **Est. COGS** is marked with an asterisk and a note that some ingredients are missing cost. Cost comes mainly from your purchases. See [Purchases](/help-center/purchases).

### Net sales by day

When the range has sales on more than one day, a line chart shows net sales for each day.

### Payment reconciliation

This table adds up the payments on your sales entries per **Payment method**, for example Cash and QRIS, with **Total collected** at the bottom.

If the total collected differs from net sales, a warning shows the difference as unreconciled. The usual cause is a sales entry saved without a payment split. Open the entry and add its payment methods.

### Ingredient usage (from recipes)

Select **Ingredient usage (from recipes)** to open this section. It lists every ingredient and prep item your sales used in the range, with the **Qty used**. The quantity is worked out from each product's recipe and the quantity sold, the same way stock is deducted when you save a sales entry. Products without a recipe add nothing here. The Super admin role also sees an **Est. cost** per row.

### Top products

This table lists every product sold in the range with its **Qty sold** and **Revenue**, with the highest revenue first. Revenue here is the quantity sold times the product's current selling price, so it does not include discounts, service charge or tax.

![The Payment reconciliation and Top products tables on the Sales report](/help-media/store-reports-03-payment-and-products.png)

## Read the Service charge report

Use this report when you need the service charge on its own.

- **Total service charge**: the service charge of all sales entries in the range.
- **Days with sales**: how many days have at least one sales entry.
- **Entries**: how many sales entries are in the range.

When the range has more than one day with sales, the chart **Service charge by day** shows the amount per day. Below it, the **By day** table lists each **Date** with its number of **Entries** and **Service charge**, newest day first.

![The Service charge report with its totals and the By day table](/help-media/store-reports-04-service-charge.png)

The service charge is 5% of gross sales, calculated when each sales entry is saved.

## If a report is empty

If the range has no sales entries, the figures show zero and the tables show a short message such as "No sales in this range". Widen the date range, or check that the sales for those days were recorded under **Sales**.

## Who can do this

Both reports need the **View** permission in the **Sales** row. Access is set per role in **HR**, under **Settings**, then **Roles & permissions**. Without it, the reports do not appear in the menu.

The cost figures (**Est. COGS**, **Est. gross profit**, **Est. margin** and **Est. cost**) are shown to the Super admin role only.

See [Users and roles](/help-center/users-and-roles) to change what a role can do.
