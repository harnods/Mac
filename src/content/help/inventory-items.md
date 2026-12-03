---
title: Inventory items
description: Set up ingredients, assets and prep items, with their units, suppliers and stock figures, and keep the list tidy.
---
# Inventory items

## What inventory items are

Inventory items are the things your cafe keeps in stock. Superp splits them into three lists so each one shows only what matters for it. You find all three in the **Store** app (the rail on the far left switches between **Store** and **HR**), under **Inventory** in the left menu.

- **Ingredients** are what recipes use up, such as Espresso beans, Fresh milk or Matcha powder.
- **Assets** are the non-recipe things you keep and count, such as Paper cup 12oz. An asset can have a brand, a station and a photo.
- **Prep items** are things your crew makes in-house from ingredients, such as Cold brew concentrate. Their stock goes up when a [prep order](/help-center/prep-orders) is completed.

### What you can do with it

- Add items one by one or import many from a spreadsheet.
- Set the unit an item is tracked in, and the unit you buy it in.
- See how much stock you have and every movement behind it.
- Link suppliers to an ingredient.
- Review who changed an item, and delete items you no longer use.

## Add an ingredient

1. In the left menu, select **Inventory**, then **Ingredients**.
2. Select **New ingredient**.
3. Fill in **Name**. This field is required.
4. Choose a **Category** and a **Unit**. You can type a new category or unit in the field to create it on the spot. The unit is the one stock is tracked in, for example g for Espresso beans.
5. Select **Save**.

![The New ingredient form with Name, Category and Unit filled in](/help-media/inventory-items-01-new-ingredient.png)

Assets and prep items work the same way: open **Assets** and select **New asset**, or open **Prep items** and select **New prep item**. The asset form also has **Brand**, **Station** and **Photo**. The prep item form has only **Name** and **Unit**.

> **Tip:** Categories, units and stations can also be managed under **Settings**. See [Categories, units and stations](/help-center/categories-units-stations).

## Set a purchase unit and default cost

These fields appear on the ingredient form only for the Super admin role, because cost is confidential.

1. Open the ingredient form (new, or **Actions** then **Edit**).
2. Tick **Use purchase unit** when you buy the ingredient in a different unit than you track it in.
3. Choose the **Purchase unit**. For a standard unit such as kg for an item tracked in g, Superp shows the conversion by itself. For a custom unit such as a pack, fill in **Quantity per** that unit. This field is required.
4. Fill in **Default purchase cost** and choose the unit it is **Per**, for example Rp185.000 per kg.
5. Select **Save** or **Save changes**.

## Import items from a spreadsheet

1. Open **Ingredients**, **Assets** or **Prep items** and select **Import**.
2. In the **Upload** step, choose **Upload file** (XLSX, XLS and CSV) or **Paste from spreadsheet**.
3. In the **Map** step, choose which column holds the **Name** and the **Unit**. Both are required. For ingredients and assets you can also map **Category**.
4. In the **Preview** step, check the rows, then select the **Import** button.
5. Select **Done**.

## Read the stock figures

Open an item by selecting its name in the list. The **Stock** section shows:

- **On hand**: the quantity physically in the cafe.
- **Reserved**: the quantity set aside.
- **Available**: on hand minus reserved.

Ingredients show all three. Assets show **Available** only, and prep items show their stock in the **Prep item info** section and the list. When an item has more than one unit, use the unit picker beside the **Stock** title to see the numbers in another unit. In a list, open the row's actions menu and select **View in** followed by the unit.

![An ingredient detail page showing the Ingredient info and Stock sections](/help-media/inventory-items-02-ingredient-detail.png)

The **Stock movements** tab lists every change: purchases, stock in and stock out, prep orders and stock counts, each with the on-hand quantity after it.

## Add unit conversions to an ingredient

Use a conversion when you count or use an ingredient in a unit that is not a standard one, such as a bottle.

1. Open the ingredient and select the **Unit conversions** tab.
2. Select **Add unit conversion**.
3. Choose the **Conversion unit**, then fill in the **Quantity** and **Unit** it equals.
4. Select **Save**.

## Link suppliers to an ingredient

1. Open the ingredient and select the **Suppliers** tab.
2. Select **Add supplier**.
3. Choose the **Supplier**, for example CV Sumber Kopi. When the ingredient already has a supplier, you can tick **Set as primary supplier**.
4. Select **Add supplier**. The primary supplier is marked with a **Primary** tag.

![The Suppliers tab of an ingredient with one supplier marked Primary](/help-media/inventory-items-03-suppliers-tab.png)

To change it later, open the row's actions menu and select **Set as primary** or **Remove**. From the **Ingredients** list you can also tick several rows, select **Bulk actions**, then **Add supplier**. Suppliers themselves are managed in [Suppliers](/help-center/suppliers).

## Edit an item

1. Open the item, select **Actions**, then **Edit**.
2. Change the fields and select **Save changes**.

Once an item has transactions, its **Unit** can only be changed to a compatible unit, for example g to kg.

To change the category or station of many items at once, tick the rows in the list, select **Bulk actions**, then **Edit**. Leave a field on **Keep unchanged** to skip it.

## Review the changelog

Open the item and select the **Changelog** tab to see what was changed, by whom and when. The line under the item info also shows who updated it last.

## Delete an item

1. Open the item, select **Actions**, then **Delete**.
2. Confirm with **Delete item**.

You can also delete from the list: use the row's actions menu, or tick several rows and select **Bulk actions**, then **Delete**.

> **Important:** Deleted items cannot be restored. They leave the lists, while recipes, purchases and stock history that used them keep their records. Archiving exists only for [products](/help-center/products), not for ingredients, assets or prep items.

## Who can do this

Each list has its own permissions in **HR**, under **Settings**, then **Roles & permissions**: **Ingredients**, **Assets** and **Prep items**, each with View, Add, Edit and Delete. Add shows the **New** and **Import** buttons, Edit allows editing and unit conversions, Delete allows deleting. Suppliers on an ingredient can be managed with Edit on **Ingredients** or with a Purchasing permission. Cost fields are visible to the Super admin role only. See [Users and roles](/help-center/users-and-roles).
