---
title: Categories, units and stations
description: Set up the master data your items share: ingredient, asset and product categories, units and unit conversions, and stations such as Bar and Kitchen.
---
# Categories, units and stations

## What master data is

Master data is the short lists that your items share. Categories group items, units say how items are counted or measured, and stations are the places in your cafe where things are made or kept, such as Bar and Kitchen. You set them up once and then pick them when you add products, ingredients, assets and recipes.

All of these pages are in the **Store** app, under **Settings** in the left menu. The rail on the far left switches between **Store** and **HR**.

### What you can do with it

- Keep separate category lists for ingredients, assets and products.
- Add your own units, such as bag or bottle.
- Tell the app how a purchase unit converts to the unit you count in.
- Add stations and see how many items use each one.

## Manage categories

There are three category pages: **Ingredients categories**, **Asset categories** and **Product categories**. They work the same way, and each list is separate.

### Add a category

1. In the left menu, select **Settings**, then **Product categories** (or one of the other two).
2. Select **New category**.
3. Fill in **Name**. This field is required.
4. Select **Save**.

![The New category dialog with the Name field and the Cancel and Save buttons](/help-media/categories-units-stations-02-new-category.png)

The **Items** column shows how many items use each category. Type in **Search categories** to find one, and select **Column settings** to show **Last updated**.

![The Product categories page with the Name and Items columns and the New category button](/help-media/categories-units-stations-01-product-categories.png)

> **Tip:** You can also add a category while filling in a product, ingredient or asset. Type the new name in the **Category** field and select the choice that offers to add it as a new category.

### Rename or delete a category

1. On the row, open the **Actions** menu (three dots).
2. Select **Edit**, change the **Name** and select **Save changes**. Or select **Delete**, then **Delete** again to confirm.

When you delete a category, the items in it are not deleted. They become uncategorized.

### The default Uncategorized category

Each list has one default category, Uncategorized. It has no **Actions** menu, so it cannot be renamed or deleted.

## Manage units

### Add a unit

1. In the left menu, select **Settings**, then **Units**.
2. Select **New unit**.
3. Fill in **Code**, for example bag. This field is required and holds up to 20 characters.
4. Select **Save**.

![The Units page with the Code, Type and Conversion columns](/help-media/categories-units-stations-03-units.png)

The **Type** column shows **System** for built-in units and **Custom** for units you added. The **Conversion** column shows the conversions the app already knows: g to kg and ml to l, in both directions.

> **Tip:** You can also add a unit from a **Unit** field in a form. Type the new code and select the choice to create it.

### Rename a unit

1. On a **Custom** unit, open the **Actions** menu (three dots) and select **Edit**.
2. Change the **Code** and select **Save changes**.

> **Important:** A unit that is already used by an item, a recipe or a purchase cannot be renamed. System units cannot be changed, and the Units page has no delete action.

## Add a unit conversion to an ingredient

A unit conversion tells the app how a unit relates to the base unit of one ingredient. For example, CV Sumber Kopi sells Espresso beans by the bag, but you count them in grams, so you add 1 bag = 1.000 g. Conversions are set per ingredient, on the ingredient page.

1. In the left menu, select **Inventory**, then **Ingredients**.
2. Open the ingredient, for example Espresso beans.
3. Select the **Unit conversions** tab.
4. Select **Add unit conversion**.
5. Choose the **Conversion unit**, for example bag. This field is required.
6. Fill in **Quantity** and choose the **Unit** it converts to, for example 1.000 and g. **Quantity** is required. The line below the fields shows the result, such as "1 bag = 1.000 g".
7. Select **Save**.

![The Add unit conversion dialog on an ingredient page, with Conversion unit, Quantity and Unit](/help-media/categories-units-stations-04-unit-conversion.png)

The conversion unit must be different from the base unit of the ingredient, and it must lead back to that base unit. One ingredient can have one conversion per unit.

To remove a conversion, open the **Actions** menu on its row, select **Delete**, then confirm. See [Inventory items](/help-center/inventory-items) for more about ingredients.

## Manage stations

A station is used in several places:

- On a product, the order docket prints at the printer of its station.
- On a recipe, the station decides which roles can open it. See [Recipes](/help-center/recipes).
- On an asset, the station is where the asset is kept.

### Add a station

1. In the left menu, select **Settings**, then **Stations**.
2. Select **New station**.
3. Fill in **Name**, for example Bar. This field is required.
4. Select **Save**.

![The Stations page with Bar and Kitchen, the Items column and the New station button](/help-media/categories-units-stations-05-stations.png)

The **Items** column shows how many items are placed at or made at each station. Type in **Search stations** to find one.

> **Tip:** You can also add a station from a **Station** field on a product or recipe. Type the new name and select the choice that offers to add it as a new station.

### Rename or delete a station

1. On the row, open the **Actions** menu (three dots).
2. Select **Edit**, change the **Name** and select **Save changes**. Or select **Delete**, then **Delete** again to confirm.

A station that is still used by an item or a recipe cannot be deleted. Move those items and recipes to another station first.

## Who can do this

Each list has its own permissions on your role, with **View**, **Add**, **Edit** and **Delete**:

- **Categories** covers all three category pages.
- **Units** covers the Units page. Units have **Add** and **Edit** actions on the page.
- **Stations** covers the Stations page.

Unit conversions belong to the ingredient, so they need the **Edit** permission for **Ingredients**. Roles are set up in the **HR** app. See [Users and roles](/help-center/users-and-roles).
