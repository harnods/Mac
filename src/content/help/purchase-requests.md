---
title: Purchase requests
description: Ask for ingredients or assets to be bought, approve or reject each item, and follow a request until it becomes a purchase.
---
# Purchase requests

## What a purchase request is

A purchase request is a list of items your team asks to buy, for example when Espresso beans or Fresh milk are running low. Someone creates the request, an approver decides on each item, and the approved items can then be recorded as a purchase. A request does not change stock. Stock only changes when a purchase is saved.

Purchase requests are in the **Store** app. The rail on the far left switches between **Store** and **HR**.

### What you can do with it

- Request ingredients and assets, with a quantity and unit for each
- Save a request as a draft and submit it later
- Approve or reject each item, adjust its quantity, and assign a supplier
- Turn approved items into a purchase
- Filter and search the list of requests

## Create a purchase request

1. In the left menu, select **Purchasing**, then **Purchase requests**.
2. Select **New purchase request**.

![The Purchase requests list with the New purchase request button](/help-media/purchase-requests-01-list.png)

3. Under **Items to purchase**, open the **Item** field. Type to search, tick every item you need, then select **Add items**. Each ticked item gets its own row.
4. For each row, fill in the quantity and choose a **Unit**. The unit list includes the item's own packaging units, such as a box or a carton, when they are set up on the item.
5. Check the line under each row. It shows **On hand**, **Reserved** and **Available** stock so you can judge how much to ask for.
6. Add a **Note** if the approver needs more context.
7. Select **Submit request**. The request appears in the list with the status **Pending**.

![The New purchase request form with two item rows and the stock line under each](/help-media/purchase-requests-02-form.png)

To reorder rows, drag the handle at the start of a row. To take a row out, select the bin icon (**Remove item**) at the end of the row. An item can only appear once in a request.

> **Tip:** Not ready yet? Select **Save as draft**. A draft can be saved without quantities or units, but every item needs both before you can submit.

## Edit or submit a draft

Only drafts can be edited. Once a request is submitted, its items are changed by the approver in the list.

1. In the **Purchase requests** list, find the request with the status **Draft**.
2. Select the **Actions** menu at the end of the row.
3. Select **Edit draft** to change the items or the note, then select **Save as draft** or **Submit request**.
4. To send a draft as it is, select **Submit request** straight from the **Actions** menu.

You can edit and submit your own drafts. People who can approve can do this for any draft.

## Approve or reject items

Approval is done per item, not for the whole request. There is no separate detail page: everything happens in the list.

1. In the **Purchase requests** list, select a row to open its items.
2. For each item, review **Requested** and **Available at request**. The second column is the available stock at the moment the request was made, so it stays the same even if stock changes later.
3. If needed, change the requested quantity. It is saved when you leave the field.
4. Choose a **Supplier** for the item. If the supplier is not in the list yet, type its name and select the option to add it as a new supplier.
5. Select **Approve** or **Reject**.

![An opened request showing its items with the Supplier field and the Approve and Reject buttons](/help-media/purchase-requests-03-approve-items.png)

A decision can be changed afterwards: an approved item still shows **Reject**, and a rejected item still shows **Approve**.

## Understand the statuses

- **Draft**: Saved but not submitted. Only drafts can be edited.
- **Pending**: Submitted, and no item has been decided yet.
- **Partial**: Some items are decided, others are still waiting.
- **Approved**: Every item is decided and at least one is approved.
- **Rejected**: Every item is rejected.

When a request has more than one item, a small line under the status shows how many were approved, for example "2/3 approved".

## Turn requests into a purchase

Approved items are bought through a purchase.

1. In the left menu, select **Purchasing**, then **Purchases**.
2. Select **New purchase**.
3. In **From purchase request**, tick one or more requests. Their approved items are filled in for you.

Only approved items are carried over. A request can be bought in several purchases: the picker shows how much of each item has been purchased and how much is left. See [Purchases](/help-center/purchases) for the full steps.

## Find a request

- Use the **Status** filter to show only **Draft**, **Pending**, **Approved** or **Rejected** requests.
- Use the search field to find requests by their note.
- Select **Column settings** to show or hide the **Status**, **Requestor**, **Request date**, **Items** and **Note** columns.

## Delete a request

1. In the **Purchase requests** list, select the **Actions** menu at the end of the row.
2. Select **Delete**, then confirm with **Delete purchase request**.

> **Important:** A deleted purchase request cannot be restored.

You can delete your own request while it is **Draft** or **Pending**. People who can approve can delete any request.

## Numbering

Every request gets its own running number when it is created, shown with a hash in the **Number** column, for example #10090. The same number appears on a purchase in the **From request** column, so you can trace a purchase back to its request.

## Who can do this

Access is set per role in **HR**, under **Settings**, then **Roles & permissions**, in the **Purchasing** row.

- **Create requests**: create, save, edit and submit requests, and delete your own.
- **Approve / reject**: change quantities, assign suppliers, approve or reject items, and edit or delete any request.
- **Record purchases**: turn approved items into a purchase.

See [Users and roles](/help-center/users-and-roles) to change what a role can do.
