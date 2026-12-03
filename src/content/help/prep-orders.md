---
title: Prep orders
description: Plan and record in-house production. Turn ingredients into prep items and keep stock correct on both sides.
---
# Prep orders

## What a prep order is

A prep order is a record of your crew making a prep item from ingredients, following a recipe. For example, the Bar makes Cold brew concentrate from Espresso beans. When the order is completed, Superp takes the ingredients out of stock and adds the finished prep item to stock, so both stay correct without manual adjustments.

Prep orders live in the **Store** app (the rail on the far left switches between **Store** and **HR**), under **Prep orders** in the left menu.

### What you can do with it

- Plan a prep for a date and see whether you have enough ingredients.
- Work out how many preps you can make from the ingredient you have.
- Record the actual yield and explain a difference from the target.
- Cancel a prep that will not be made.

### Before you start

A prep order needs a recipe whose output is a prep item, with at least one ingredient. Create the prep item in [Inventory items](/help-center/inventory-items) and its recipe in [Recipes](/help-center/recipes) first. If your role is limited to certain stations, you only see recipes and prep orders of those stations.

## Create a prep order

1. In the left menu, select **Prep orders**.
2. Select **New prep order**.
3. Set the **Date**. This field is required.
4. Choose the **Recipe**. This field is required. The **Ingredients** table appears as soon as you pick one.
5. Under **Prep by**, keep **Set prep count** and fill in **Preps**: how many times you make the recipe. The text under the field shows the target, for example Target 2.000 ml.
6. Add **Notes** if the crew needs instructions.
7. Select **Save**.

![The New prep order form with a recipe chosen, the prep count and the Ingredients table with stock status](/help-media/prep-orders-01-new-prep-order.png)

The order is saved with the status **Pending** and opens on its detail page.

## Check ingredient availability

The **Ingredients** table on the form shows, for each ingredient:

- **Per prep**: the quantity one prep needs.
- **Needed**: the quantity for the number of preps you entered.
- **Available**: what you have in stock now.
- **Stock**: **Sufficient** or **Insufficient**.

Under the table, Superp tells you whether all ingredients are available or how many are insufficient. Use the row's menu to view the numbers in another unit.

> **Tip:** You can still save a prep order with insufficient ingredients. Superp warns you after saving, so you can buy or adjust stock before the prep is made.

## Plan from the ingredient you have

Use this when the question is "how much can I make with what I have?"

1. On the **New prep order** form, choose the **Recipe**.
2. Under **Prep by**, select **From ingredient**.
3. Choose the **Ingredient** and fill in the **Qty** you want to use, with its unit. For example 1 kg of Espresso beans.
4. Read the result box. It shows how much that quantity makes, what you need of the other ingredients, and whether another ingredient limits the result.
5. Select **Save**. The prep count follows the calculation.

![The From ingredient mode showing how much one ingredient quantity produces and what else is needed](/help-media/prep-orders-02-from-ingredient.png)

## Complete a prep order

Complete the order when the prep has really been made.

1. In the **Prep orders** list, select the order's number.
2. Select **Complete**.
3. In the **Complete prep order** dialog, fill in **Actual yield**. This field is required. The dialog shows the target above the field.
4. Check the message under the field:
   - **On target**: the yield matches the target.
   - **Waste**: the yield is below the target.
   - **Non-standard**: the yield is above the target.
5. When the yield differs from the target, fill in **Reason**. This field is required in that case.
6. Select **Complete**.

![The Complete prep order dialog with the actual yield, a waste message and the reason field](/help-media/prep-orders-03-complete-dialog.png)

The status changes to **Completed**. The detail page now shows **Actual yield**, the **Variance** and the **Reason**, and the ingredient column is titled **Used** instead of **Planned**.

## How a prep order changes stock

- **Creating** an order changes nothing. It is a plan.
- **Completing** an order subtracts every ingredient's planned quantity from its on hand, and adds the actual yield to the prep item's on hand.
- **Cancelling** an order changes nothing.

Each movement appears on the item's **Stock movements** tab: **Prep consumption** on the ingredients and **Prep output** on the prep item, both linked to the prep order. The prep item's own page also lists its orders on the **Prep orders** tab.

> **Important:** Ingredients are deducted as planned, even when the actual yield is lower or higher. Record the real difference in the **Reason** so you can follow up on waste.

If the recipe yields in a unit that cannot be converted to the prep item's stock unit, for example grams to pcs, Superp asks you to set "Weight per pcs" on the recipe before the order can be completed.

## Cancel a prep order

1. Open a prep order with the status **Pending**.
2. Select **Cancel prep order**.
3. In the confirmation, select **Cancel prep order** again, or **Keep prep order** to go back.

The status changes to **Cancelled** and no stock changes are made. Only pending orders can be completed or cancelled. A completed or cancelled order cannot be edited or reopened.

## Find a prep order

The **Prep orders** list shows **Number**, **Product**, **Status**, **Qty**, **Date** and **Created by**. Use the search field to search by product. For a pending order the **Qty** column shows the target, and for a completed order it shows the actual yield. Each order has a short running number, such as #10090.

## Who can do this

Permissions are set per role in **HR**, under **Settings**, then **Roles & permissions**, in the **Prep orders** row:

- View lets a role open the list and the orders.
- Add lets a role create prep orders.
- **Cancel** lets a role cancel pending orders.
- **Complete (triggers stock)** lets a role complete orders, which is the step that changes stock.

Roles limited to a station can only create prep orders for recipes of that station. See [Users and roles](/help-center/users-and-roles).
