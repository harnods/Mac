---
title: Sales
description: Record what you sold, split the payment across methods, and see how sales reduce stock through your recipes.
---
# Sales

## What a sales entry is

A sales entry is a record of the products you sold, for example everything Central Perk sold in one day or one shift. You enter the products and quantities, and Superp works out the gross sales, service charge, tax and net sales for you. Saving the entry also reduces stock: the ingredients in each product's recipe are deducted automatically.

Sales is in the **Store** app. The rail on the far left switches between **Store** and **HR**.

### What you can do with it

- Record the products and quantities sold on a date
- Add a discount and see the net sales update as you type
- Split the payment across several payment methods
- Correct the date, shift, notes, discount and payments of an entry
- Delete an entry and have its stock restored

## Record a sales entry

1. In the left menu, select **Sales**.
2. Select **New sales entry**.

![The Sales list with the New sales entry button](/help-media/sales-01-list.png)

3. Under **Details**, check the **Date**. It starts on today's date. Fill in **Shift**, for example "Morning", and **Notes** if you want to describe the entry.
4. Under **Products sold**, open the **Product** field. Type to search and tick every product you sold. Each ticked product gets its own row. Archived products are not listed.
5. For each row, fill in **Qty sold** and check the **Unit**.
6. To add an empty row, select **Add product**. To take a row out, select the bin icon (**Remove product**) at the end of the row.
7. Under **Sales summary**, fill in **Total discount** if you gave any.
8. Under **Payment**, record how the money was collected. See the next section.
9. Select **Save**. The entry opens and stock is updated.

![The New sales entry form with two products, the Sales summary and the Payment section](/help-media/sales-02-form.png)

A product can only appear once in an entry. Add up the quantity instead of adding it twice.

### How the totals are calculated

- **Gross sales**: quantity times the selling price set on each product.
- **Total discount**: the amount you type. It cannot be more than gross sales.
- **Service charge (5%)**: 5% of gross sales, before the discount.
- **Tax (PB1 10%)**: 10% of gross sales minus the discount plus the service charge.
- **Net sales**: gross sales minus the discount, plus the service charge and tax.

Example: 10 Kopi Susu Aren at Rp28.000 gives gross sales of Rp280.000. With no discount, the service charge is Rp14.000, tax is Rp29.400, and net sales is Rp323.400.

The amounts are saved with the entry, so an entry keeps its totals even if you change a product's price later.

## Split the payment across methods

1. In the **Payment** section, choose a payment method in the first row, for example Cash, and fill in the amount.
2. Select **Add payment method** to add another row, for example QRIS, with its amount.
3. Make sure the amounts add up to **Net sales**. In the example above, that could be Cash Rp100.000 and QRIS Rp223.400.

![The Payment section with two payment methods that add up to net sales](/help-media/sales-03-payment-split.png)

If the amounts do not match, the form shows "Payment total must equal net sales" when you save. You can also leave the payment rows empty and save the entry without a payment split.

> **Tip:** If a payment method is not in the list yet, type its name in the field and select the option to add it as a new payment method. It is saved for next time. The full list is under **Settings**, then **Payment methods**.

## How sales reduce stock

When you save an entry, Superp looks up the recipe of every product sold and deducts what was used.

- For a normal product, the ingredients and prep items in its recipe are deducted, in proportion to the quantity sold. Selling 10 Kopi Susu Aren deducts ten times the Espresso beans, Fresh milk and Palm sugar syrup of one serving.
- If the product you sell is itself a prep item made in advance, its own prepared stock is deducted instead.
- A product without a recipe does not change any stock.

For this to be accurate, keep your recipes up to date. See [Recipes](/help-center/recipes) and [Inventory items](/help-center/inventory-items).

## View a sales entry

In the **Sales** list, select a row, or select the **Actions** menu at the end of the row and then **View details**.

The entry shows the **Date**, **Shift**, who created it and the **Net sales**, followed by **Products sold**, **Payment methods**, **Notes** and the **Sales summary**.

In the list, use the search field to find entries by their notes, and select **Column settings** to show or hide the **Date**, **Products sold**, **Qty sold**, **Net sales** and **Recorded by** columns.

## Edit a sales entry

1. Open the sales entry.
2. Select **Actions**, then **Edit**.
3. Change the **Date**, **Shift**, **Notes**, **Total discount** or the payment methods. The totals are recalculated.
4. Select **Save changes**.

> **Important:** The products sold cannot be changed on an existing entry. To correct a product or quantity, delete the entry and record a new one.

## Delete a sales entry

1. In the **Sales** list, select the **Actions** menu at the end of the row, then **Delete**. You can also open the entry and select **Actions**, then **Delete**.
2. Confirm with **Delete sales entry**.

A deleted sales entry cannot be restored. The stock it consumed is added back.

## Numbering

Every sales entry gets its own running number when it is saved, shown with a hash in the **Number** column and in the page title, for example Sales entry #10090.

## Who can do this

Access is set per role in **HR**, under **Settings**, then **Roles & permissions**, in the **Sales** row.

- **View**: see the list and open entries.
- **Add**: record a new sales entry. A role with **Add** but not **View** can record entries but cannot browse them.
- **Edit**: change an entry's details, discount and payments.
- **Delete**: delete an entry.

See [Users and roles](/help-center/users-and-roles) to change what a role can do. To analyse what you recorded, see [Store reports](/help-center/store-reports).
