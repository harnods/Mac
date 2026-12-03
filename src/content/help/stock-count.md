---
title: Stock count
description: Run a full stock count. Pick the items, print the sheet, enter what you counted and let Superp update on-hand stock.
---
# Stock count

## What a stock count is

A stock count (stock opname) is when your crew physically counts what is on the shelves and compares it with what Superp has on record. When you finish the count, the counted quantity becomes the new on-hand stock, so the system matches reality again. In the app a count task is called a cycle count, and you choose which items it covers each time.

Stock counts live in the **Store** app (the rail on the far left switches between **Store** and **HR**), under **Inventory**, then **Stock count**.

### What you can do with it

- Count ingredients, assets and prep items in one task.
- Print a count sheet for the crew to fill in by hand.
- Save a draft and continue later.
- See the variance per item and keep a note about it.

For a quick end-of-day check of your fast-moving items against sales, use the [daily stock count](/help-center/daily-stock-count) instead.

## Start a count

1. In the left menu, select **Inventory**, then **Stock count**.
2. Select **New cycle count**.
3. Under **Items to count**, tick the items you want to count. Use the **Category** and **Type** filters or the search field to narrow the list, and the checkbox in the header to select all visible items. The **Last counted** column shows when each item was last counted.
4. Select **Save**.

![The New cycle count page with items ticked and the Category and Type filters above the table](/help-media/stock-count-01-new-cycle-count.png)

The count opens with the status **Draft**. An item can be in only one unfinished count at a time, so finish or delete the older count first if Superp tells you an item is already in one.

> **Tip:** If stock changed while the page was open, select **Refresh data** to reload the item list and its on-hand numbers.

## Print the sheet and start counting

1. On the draft count, select **Print stock cards** to print the **Stock count sheet**. It lists every item with its unit and system quantity, with blank columns for **Counted qty**, **In-use qty** and **Note**.
2. To add items you forgot, select **Add items**, tick them and select **Add items** again.
3. When the crew is ready, select **Start counting**.

The status changes to **Counting**, the start time is recorded, and the quantity fields unlock.

> **Important:** While a count is in status Counting, its items cannot receive a [stock adjustment](/help-center/stock-adjustments). Finish the count first.

## Enter counted quantities

For each item the table shows the **System qty**, which is the stock Superp has on record. Fill in what you found:

1. In **Counted qty**, enter the quantity of full, unopened stock and pick its unit, for example 3 kg of Espresso beans.
2. In **In-use qty**, enter what is left in opened packs and pick its unit, for example 400 g.
3. Superp adds the two together and shows the **Variance**: the counted total minus the system quantity. A negative variance means stock is missing, a positive one means you found more than expected.
4. Add a **Note** on the row when a variance needs explaining.

![A count in progress showing System qty, Counted qty, In-use qty, Variance and Note for each item](/help-media/stock-count-02-counting.png)

You can type a sum straight into a quantity field, such as 250+250+120 or 2x12. Press Enter or leave the field and it turns into the result.

The **Progress** field at the top shows how many items have a quantity, for example 12/20 items. Use the search field above the table to jump to an item.

## Save a draft or finish

- Select **Save draft** to keep what you entered so far without changing stock. You can leave the page and come back later: in the list, open the row's actions menu and select **Continue**.
- Select **Finish counting** when every item has a quantity. If one is missing, Superp marks it and asks you to enter the counted qty for every item before finishing.

When you finish, the status changes to **Completed** and the finish time and person are recorded.

## What happens to stock when you finish

- For every item, the counted total becomes the new **On hand**.
- The difference is written to the item's **Stock movements** tab as a **Stock count** line, linked back to the count.
- Items you did not include in the count are not touched.

## Review a completed count

1. In the **Stock counts** list, use the **Status** filter (**Draft**, **Counting**, **Completed**) or search by note.
2. Select the count's number, or open the row's actions menu and select **View details**.

![A completed stock count listing System qty, Counted qty and Variance per item](/help-media/stock-count-03-completed.png)

The page shows the **Status**, who **Created**, **Started** and **Finished** the count and when, and a table with **Item**, **Category**, **System qty**, **Counted qty**, **Variance**, **Unit** and **Note**. The **Comments** tab is for remarks from your team.

## Edit and delete rules

- **Draft**: you can add items, start counting or delete the count.
- **Counting**: you can enter quantities, add items, save a draft, finish or delete the count.
- **Completed**: the quantities are final and the count cannot be deleted, because it has already adjusted stock. You can still change an item's note with the **Edit note** icon.

To delete an unfinished count, open the row's actions menu in the list, select **Delete** and confirm. A deleted count cannot be restored.

If a completed count turns out to be wrong, fix the stock with a new count or a [stock adjustment](/help-center/stock-adjustments).

## Who can do this

Permissions are set per role in **HR**, under **Settings**, then **Roles & permissions**, in the **Stock counts** row:

- View lets a role open the list and completed counts.
- Add lets a role create a count. Add or Edit lets a role add items, start counting, enter quantities, save a draft and finish.
- Delete lets a role delete counts that are not completed.

A role with Add but without View can create and fill in a count, but cannot open it again once it is completed. See [Users and roles](/help-center/users-and-roles).
