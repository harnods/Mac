---
title: Purchases
description: Record what you bought, from approved requests or directly, and see how a purchase updates stock and ingredient cost.
---
# Purchases

## What a purchase is

A purchase is the record of ingredients you actually bought: what, how much, and at what cost. Saving a purchase adds the quantities to your stock straight away and updates the cost of each ingredient. You can fill a purchase from approved purchase requests, or record it directly without any request.

Purchases are in the **Store** app. The rail on the far left switches between **Store** and **HR**.

### What you can do with it

- Record a purchase from one or more approved purchase requests
- Record a purchase directly, without a request
- Enter the cost per unit or the total cost of each line
- Buy a request in several purchases and see what is still left
- Open any past purchase to see what was bought

## Record a purchase from requests

1. In the left menu, select **Purchasing**, then **Purchases**.
2. Select **New purchase**.

![The Purchases list with the New purchase button](/help-media/purchases-01-list.png)

3. Under **Purchase details**, select the **From purchase request** field. The **Select purchase request** window opens.
4. Tick the requests you are buying. Each row shows the request **Number**, **Request date**, **Approved date**, its approved items, the **Requested** quantity and **Purchased / left**.
5. Select the confirm button, which shows how many requests you ticked, for example **Confirm (1 selected)**. The approved items of the ticked requests are added under **Items purchased**.

![The Select purchase request window with one request ticked](/help-media/purchases-02-select-request.png)

6. Check the **Transaction date**. It is required and starts on today's date.
7. Choose a **Supplier**. If the supplier is not in the list yet, type its name and select the option to add it as a new supplier.
8. For each line, fill in **Qty purchased** and check the **Unit**. The **Requested** column shows what was asked for, and **Prev. purchased** shows what earlier purchases already covered.
9. Fill in the **Cost** of each line and choose **Per unit** or **Total**. Every line with a quantity needs a cost.
10. Select **Save**. The purchase opens and stock is updated.

![The New purchase form with lines filled from a request, showing Qty purchased, Unit and Cost](/help-media/purchases-03-form.png)

Only approved items of a request are carried over. A request marked **Partial** in the window has already been bought in part, and items that are fully bought are struck through. To take a request out again, select the cross on its tag under the field, or select **Clear all**.

> **Tip:** If the quantity or unit you bought differs from what was requested, a **Note (qty differs)** field appears under the line. Use it to explain why, for example "Supplier only had 5 kg".

## Record a purchase without a request

1. In the left menu, select **Purchasing**, then **Purchases**.
2. Select **New purchase**.
3. Leave **From purchase request** empty. Check the **Transaction date** and choose a **Supplier**.
4. Under **Items purchased**, choose an **Ingredient**, then fill in **Qty purchased**, **Unit** and **Cost**.
5. Select **Add item** for each further ingredient. To take a line out, select the bin icon (**Remove item**) at the end of the line.
6. Select **Save**.

You can also mix both: fill lines from a request, then select **Add item** for anything extra you bought on the same trip.

## How a purchase updates stock and cost

When you select **Save**, three things happen for every line:

- **Stock goes up.** The quantity is added to the ingredient's stock on hand. If you bought in a different unit, such as a carton, it is converted to the ingredient's own unit first.
- **The last purchase cost is updated.** It becomes the cost of this line, worked out per the ingredient's own unit.
- **The average purchase cost is recalculated** from all purchases of that ingredient that have a cost.

Example: Espresso beans are kept in kg and you buy 5 kg for a **Total** of Rp1.250.000. Stock on hand rises by 5 kg and the last purchase cost becomes Rp250.000 per kg. These costs feed the cost of your recipes. See [Inventory items](/help-center/inventory-items) and [Recipes](/help-center/recipes).

> **Important:** A purchase has no draft or approval step. It takes effect as soon as you save it, and this page has no edit or delete for a saved purchase. Check the quantities and costs before you select **Save**. If stock ends up wrong, correct it with a [stock adjustment](/help-center/stock-adjustments).

## View a purchase

1. In the left menu, select **Purchasing**, then **Purchases**.
2. Select a row, or select the **Actions** menu at the end of the row and then **View details**.

The purchase shows the **Transaction date**, **Supplier**, the request it came from (**From request**) and who created it. Under **Purchased items** you see each item with its **Requested** and **Purchased** quantity, and any note written on the line. Use the search field above the table to find an item in a long purchase.

![A purchase detail page with the summary and the Purchased items table](/help-media/purchases-04-detail.png)

The **Cost** column and the **Total cost** are confidential. Only the Super admin role sees them after the purchase is saved.

In the list, select **Column settings** to show or hide the **From request**, **Items**, **Transaction date**, **Recorded** and **Note** columns. **Recorded** is hidden until you turn it on.

## Numbering

Every purchase gets its own running number when it is saved, shown with a hash in the **Number** column and in the page title, for example Purchase #10090. Purchases and purchase requests are numbered separately. The **From request** column shows the number of each request a purchase was filled from.

## Who can do this

Access is set per role in **HR**, under **Settings**, then **Roles & permissions**, in the **Purchasing** row.

- **Record purchases**: needed to see the **New purchase** button and save a purchase.
- **Approve / reject**: needed to approve request items so they can be picked in **From purchase request**. See [Purchase requests](/help-center/purchase-requests).
- Costs on a saved purchase are shown to the Super admin role only.

See [Users and roles](/help-center/users-and-roles) to change what a role can do.
