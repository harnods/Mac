---
title: Recipes
description: Link a product or prep item to its ingredients, set yield and substitutes, and learn who can see recipe cost and which stations a role can open.
---
# Recipes

## What a recipe is

A recipe links one item you make to the ingredients it uses and how much of each. The item can be a product you sell, such as Kopi Susu Aren, or a prep item your team prepares in advance, such as Palm sugar syrup. Each item can have only one recipe, and the recipe takes the name of that item. The **Recipes** page is in the **Store** app. The rail on the far left switches between **Store** and **HR**.

### What you can do with it

- List the ingredients, quantities and units for each product or prep item.
- Record substitutes for an ingredient.
- Assign each recipe to a station, such as Bar or Kitchen.
- See the cost of a recipe, if you are a Super admin.

## Find a recipe

1. In the left menu, select **Recipes**.
2. Use the **Type** filter (**For prep item** or **Product**) or the **Station** filter, or type in **Search recipes**. The **Station** filter shows when you have more than one station.
3. Select **Column settings** to show or hide **Type**, **Station**, **Ingredients** and **Last updated**.
4. Select a row to open the recipe.

![The Recipes list with the Type and Station filters, the search field and the recipe table](/help-media/recipes-01-list.png)

## Create a recipe

1. In the left menu, select **Recipes**.
2. Select **New recipe**.
3. Under **Recipe type**, choose **For prep item** or **Product**.
4. Choose a **Station**. To add a new station, type its name and select the choice that offers to add it.
5. Under **What are you making this recipe for?**, select **Select item** and pick the product or prep item. This field is required. Items that already have a recipe are not listed. If the item does not exist yet, type its name and select the **Create** choice that shows that name.
6. Fill in **Yield per prep**, the amount one batch makes. This field is required. For a prep item, also choose the **Yield unit**.
7. Fill in **Weight per pcs** and **Weight unit** if you want the app to work out how many pieces one batch gives.
8. Under **Ingredients**, select **Select item**, tick one or more items, and select the add button, for example **Add 2 items**.
9. For each ingredient, fill in the quantity and choose the unit.
10. Select **Save**.

![The New recipe form with Recipe type, Station, the output item, Yield per prep and the Ingredients section](/help-media/recipes-02-new-recipe.png)

For example, the recipe for Kopi Susu Aren could list Espresso beans 18 g, Fresh milk 150 ml and Palm sugar syrup 30 ml.

A recipe of the type **For prep item** can use ingredients and other prep items. A recipe of the type **Product** can also use prep items, so a drink can use a syrup that has its own recipe.

> **Tip:** You can also start from the product. Open the product, select the **Recipe** tab, then **Create recipe**. The product is filled in for you. See [Products](/help-center/products).

### Add an ingredient that does not exist yet

1. In an ingredient row, select **Select item** and type the new name.
2. Select the **Create** choice that shows that name.
3. In **New item**, check the **Name**, choose the **Type** and the **Unit**, then select **Save**.

Category and other details can be set later from the inventory page. See [Inventory items](/help-center/inventory-items).

### Reorder or remove ingredients

- Drag the handle at the start of a row to reorder it (**Drag to reorder**).
- Select the bin icon at the end of a row to remove it (**Remove ingredient**).

## Add substitutes

A substitute is another item you record as a replacement for an ingredient, with its own quantity and unit.

1. Open the recipe form. Under the ingredient, find **Substitutes**.
2. Select **Add substitute** and pick an item.
3. Fill in the quantity and choose the unit for the substitute.
4. To remove one, select the X next to it (**Remove substitute**).
5. Select **Save** or **Save changes**.

![An ingredient row in the recipe form with two selected ingredients and a substitute added below one of them](/help-media/recipes-03-add-ingredients.gif)

## View a recipe

Open a recipe to see three sections.

- **Recipe info** shows **Recipe type**, **Output**, **Station**, **Yield** and **Last updated**.
- **Ingredients** shows each ingredient with its **Qty** and **Unit**. Select an ingredient name to see its details.
- **Cost** shows **Total COGS**, the cost per unit, **Sell price** and **COGS %**.

![A recipe page with the Recipe info, Ingredients and Cost sections](/help-media/recipes-04-detail-cost.png)

> **Important:** Cost is confidential. The **Cost** column and the **Cost** section are shown only to the Super admin role. This cannot be granted to other roles.

Cost uses the average purchase cost of each ingredient. When a line uses something else, a note under the amount says so: **Last purchase cost**, **Est.** (the default cost set on the ingredient, used before the first purchase) or **From its own recipe** (a prep item). If some ingredients have no cost data, the total is marked as incomplete.

## Edit or delete a recipe

1. Open the recipe.
2. Select **Actions**, then **Edit**.
3. Change the fields and select **Save changes**.

To delete, select **Actions**, then **Delete**, then **Delete recipe**. Deleted recipes cannot be restored.

### Change several recipes at once

1. In the list, tick the checkbox of each recipe.
2. Select **Bulk actions**.
3. Select **Move to** followed by a station name, for example **Move to Bar**, or select **Delete**.

## How stations limit what a role sees

Every recipe can belong to one station. A role can be limited to certain stations with the permissions **Limit to Bar recipes**, **Limit to Kitchen recipes** and so on, one per station.

- A role with no station limit sees all recipes.
- A role limited to Bar sees Bar recipes and recipes with no station.
- Products whose recipe belongs to a station the role cannot open are also hidden from the **Products** list.
- The owner and the Super admin role always see everything.

Stations are managed in **Settings**, then **Stations**. See [Categories, units and stations](/help-center/categories-units-stations).

## Who can do this

Access follows the **Recipes** permissions of your role. **View** shows the list and recipe pages. **Add** shows **New recipe**. **Edit** allows editing and moving recipes to another station. **Delete** allows deleting. Recipe cost is visible to the Super admin role only. See [Users and roles](/help-center/users-and-roles).
