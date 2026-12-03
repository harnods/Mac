---
title: Stock adjustments
description: Record stock in and stock out by hand, for one item or many at once, and see how it changes the on-hand quantity.
---
# Stock adjustments

## What a stock adjustment is

A stock adjustment is a manual change to the on-hand quantity of an ingredient or asset. You use it when stock moved for a reason Superp did not record by itself, such as spoiled milk, an expired syrup or the first stock you enter for a new item. Every adjustment has a direction, **Stock in** or **Stock out**, and a reason.

Stock adjustments live in the **Store** app (the rail on the far left switches between **Store** and **HR**), under **Inventory** in the left menu.

### What you can do with it

- Add or remove stock for many items in one adjustment.
- Adjust a single item quickly from its own page or from the Ingredients list.
- Look back at who adjusted what, when and why.
- Discuss an adjustment in its comments.

### When to use something else

- Stock you bought from a supplier is recorded in [Purchases](/help-center/purchases).
- To correct stock after physically counting it, use a [stock count](/help-center/stock-count) or a [daily stock count](/help-center/daily-stock-count).
- Prep items are not adjusted here. Their stock changes through [prep orders](/help-center/prep-orders) and counts.

## Create a stock adjustment

1. In the left menu, select **Inventory**, then **Stock adjustments**.
2. Select **New stock adjustment**.
3. Set the **Date**. It starts on today and can be an earlier day. This field is required.
4. Under **Direction**, choose **Stock in** or **Stock out**.
5. Choose a **Reason**. This field is required. The list depends on the direction:
   - Stock in: **Initial stock**, **Restock**, **Correction**, **Other**.
   - Stock out: **Wastage / spoilage**, **Expired**, **Sample / testing**, **Correction**, **Other**.
6. Under **Items**, select the **Select item** field and tick one or more items, then select **Select items**. Each item gets its own row, and an item can appear only once.
7. For each row, fill in **Qty** and pick the unit. The **On hand** column shows the current stock and **New on hand** shows what it becomes.
8. Select **Save**.

![The New stock adjustment form with direction, reason and two item rows showing On hand and New on hand](/help-media/stock-adjustments-01-new-adjustment.png)

To remove a row, select the **Remove** icon at its right. To change the order, drag a row by the handle at its left.

> **Tip:** Use **Initial stock** only for items that have no existing stock.

> **Important:** A stock out cannot be larger than the on-hand quantity, and an item that is in a stock count with status Counting cannot be adjusted until that count is finished.

## Adjust one item quickly

When only one item is involved you do not need the full form.

1. In the left menu, select **Inventory**, then **Ingredients** or **Assets**, and open the item.
2. On the **Stock movements** tab, select **Manual stock in/out**.
3. In the **Adjust stock** dialog, choose **Stock in** or **Stock out**.
4. Fill in **Quantity** and, when the item has more than one unit, the **Unit**. The dialog shows the **New on hand** before you save.
5. Choose a **Reason**, and add a **Note** if you want to explain more.
6. Select **Save**.

![The Adjust stock dialog for one ingredient with direction, quantity, reason and note](/help-media/stock-adjustments-02-adjust-stock-dialog.png)

In the **Ingredients** list you can open the same dialog by selecting the number in the **On hand** column.

A quick adjustment is saved as a normal stock adjustment dated today, so it also appears in the **Stock adjustments** list.

## How an adjustment changes stock

Saving an adjustment updates stock right away:

- **Stock in** adds the quantity to the item's on hand. **Stock out** subtracts it.
- When you enter the quantity in another unit, such as kg for an item tracked in g, Superp converts it to the item's own unit.
- Each item gets a line on its **Stock movements** tab, labelled **Stock in** or **Stock out**, with the reason as the note.

An adjustment cannot be edited or deleted after saving. If you made a mistake, record a new adjustment in the opposite direction with the reason **Correction**.

## Find and review adjustments

The **Stock adjustments** list shows one row per adjustment, with these columns: **Number**, **Adjustment date**, **Items**, **Direction**, **Reason** and **Created**.

1. Use the **Direction** filter to show only **Stock in** or **Stock out**.
2. Use the search field to search by item or reason.
3. Select the number of an adjustment to open it.

![The Stock adjustments list filtered by direction, showing number, date, items, direction and reason](/help-media/stock-adjustments-03-list.png)

The detail page shows the **Direction**, the **Adjustment date**, who **Created** it and when, and the **Reason**. The **Items** tab lists each item with its **Qty in** or **Qty out** and **Unit**. The **Comments** tab is where your team can leave remarks about the adjustment.

## How adjustments are numbered

Each adjustment gets a short running number, shown with a hash sign, for example #10090. All items saved together share that one number, so a batch of ten items is one adjustment. The number is the first column in the list and the title of the detail page, as in **Stock adjustment #10090**.

## Who can do this

Permissions are set per role in **HR**, under **Settings**, then **Roles & permissions**, in the **Stock adjustments** row:

- View lets a role open the list and the detail pages.
- Add lets a role create adjustments. A role with Add but without View sees only the **New stock adjustment** button.

The **Manual stock in/out** button and the clickable **On hand** number appear for roles that can edit that item type (Edit on **Ingredients** or **Assets**), and saving from them also needs Add on **Stock adjustments**. See [Users and roles](/help-center/users-and-roles).
