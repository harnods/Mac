---
title: Daily stock count
description: Check your key items against the day's sales every day, with item templates and a formula you set once.
---
# Daily stock count

## What a daily stock count is

A daily stock count is a short count of the items that matter most, done once a day after closing. Superp works out what should be left of each item from the opening stock and the day's sales, you enter what is really there, and the difference shows as a variance. Finishing the count sets the on-hand stock to what you counted.

It covers ingredients and prep items. To count everything, including assets, use a [stock count](/help-center/stock-count).

The daily stock count lives in the **Store** app (the rail on the far left switches between **Store** and **HR**), under **Inventory**, then **Daily stock count**. Its formula is under **Settings**, then **Daily stock count**.

### What you can do with it

- Save the items you count every day as a template.
- Define a formula with your own attributes, such as purchases or waste.
- Count in any unit the item has, such as a bottle or a pack.
- See the variance per item and record a reason for it.

## How the numbers work

For each item the count shows:

- **Opening**: the stock at the start of the day. Superp takes the item's on hand when the count is created and adds back the sales recorded for the count date.
- **Sold**: what the day's recorded [sales](/help-center/sales) used, based on your recipes.
- Your attributes: extra quantities you enter per item, each one added or subtracted.
- **Expected closing**: Opening minus Sold, plus or minus each attribute.
- **Counted qty**: what you physically counted.
- **Variance**: Counted qty minus Expected closing. A negative number means stock is missing, a positive number means you found more.

## Set up the formula

1. In the left menu, select **Settings**, then **Daily stock count**.
2. Select **Edit**.
3. Set the **Effective date**. Counts from this date use the new formula, and earlier counts keep theirs.
4. Under **Attributes**, select **Add attribute**, type its **Name** and choose its **Effect**: **Add** or **Subtract**. For example, add Purchase with the effect Add, and Waste with the effect Subtract. Use the remove icon to drop an attribute.
5. Check the formula preview at the bottom, then select **Save changes**.

![The Edit daily stock count formula drawer with an effective date, two attributes and the formula preview](/help-media/daily-stock-count-01-edit-formula.png)

The **Formula details** tab shows the formula in effect today. The **Changelog** tab lists every version with its period and a status: **Active**, **Scheduled** or **Inactive**. A version that no count uses can be removed from its actions menu with **Delete**, unless it is the only formula.

> **Important:** Once daily counts use the formula from a date, that version cannot be changed. Set a new effective date instead.

## Create the daily count

1. Record the day's sales first, so that **Sold** is complete.
2. In the left menu, select **Inventory**, then **Daily stock count**.
3. Select **New daily count**.
4. Set the **Count date**. This field is required and starts on today.
5. Under **Items to count**, tick the items, or load a template (see below).
6. Select **Save**.

![The New daily stock count form with the count date, the item template field and ticked items](/help-media/daily-stock-count-02-new-daily-count.png)

The count opens with the status **Draft**.

## Use item templates

A template is a saved set of items, so you do not pick them by hand every day.

- To save one, tick the items, select **Save as template**, fill in **Template name** (required) and select **Save template**. If the name already exists, the button reads **Replace template** and saving replaces its items.
- To use one, select the **Load template** field and choose a template. Its items are ticked for you.
- To delete one, open the **Load template** field and select the delete icon beside the template.

## Do the count

1. Open the count and select **Start counting**. The status changes to **Counting** and the fields unlock.
2. If more sales were recorded after you created the count, select **Refresh sold** to update **Sold** and **Opening**.
3. Fill in the attribute columns where they apply, for example 2.000 under Purchase for Fresh milk that arrived today.
4. In **Counted qty**, enter what you counted. You can type a sum such as 250+250+120, and it turns into the result when you press Enter or leave the field.
5. Pick the unit you counted in from the field beside it. When it differs from the item's stock unit, Superp shows the converted quantity under the field.
6. When **Variance** is not zero, fill in **Reason** for that item.
7. To include an item you forgot, select **Add items**.

![A daily count in progress with Opening, Sold, attribute columns, Expected closing, Counted qty, Variance and Reason](/help-media/daily-stock-count-03-counting.png)

Select **Save draft** at any time to keep your entries without changing stock. To come back later, open the row's actions menu in the list and select **Continue**.

## Finish the count and what happens next

Select **Finish counting**. Superp checks that every item has a counted qty and that every item with a variance has a reason.

After finishing:

- The status changes to **Completed** and the count can no longer be edited.
- Each item's **On hand** is set to the counted quantity.
- The difference is written to the item's **Stock movements** tab as a **Daily stock count** line, with your reason as the note.

To review an earlier count, select its number in the list, or select **View details** from the row's actions menu. Use the **Comments** tab for remarks.

## Delete a count

A count with the status **Draft** or **Counting** can be deleted from the row's actions menu with **Delete**. A completed count cannot be deleted, because it has already adjusted stock.

## Who can do this

Permissions are set per role in **HR**, under **Settings**, then **Roles & permissions**, in the **Daily stock count** row:

- View lets a role open the list, completed counts and the formula page.
- Add lets a role create a count. Add or Edit lets a role start, fill in, save and finish it.
- Edit is needed to change the formula and to save or delete templates.
- Delete lets a role delete counts that are not completed.

See [Users and roles](/help-center/users-and-roles).
