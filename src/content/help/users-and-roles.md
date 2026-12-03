---
title: Users and roles
description: Create roles, choose what each role can view, add, edit and delete, add users, reset passwords and revoke access.
---
# Users and roles

## What users and roles are

A user is anyone who can sign in to Superp. A role decides what a user can open and do. You give each user one role, and you tick the permissions of that role module by module. Every crew is a user too, but a user does not have to be crew: an accountant or a business partner can have a login without appearing in schedules or payroll.

### What you can do with it

- Create roles such as "Manager" and "Cashier" and set their permissions.
- Decide which roles can sign in to the back office.
- Add a user who is not crew.
- Change a user's role, reset their password or revoke their access.
- Preview the app as another role.

## The account owner and the default roles

The person who created the account is the **Account owner**, shown with a badge in the user list. The owner's role cannot be changed, and their access cannot be revoked.

Two roles are marked **Default**. They cannot be renamed or deleted:

- **Super admin** always has every permission, and its permissions cannot be changed. Only Super admin can see cost information such as ingredient costs and recipe COGS.
- **Crew** is the role every new crew login starts with.

## Create a role

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Roles & permissions**.
3. Select **New role**.
4. Fill in **Role name** (required), for example "Manager". The name can have up to 40 characters.
5. Select **Save**. The new role's page opens.

![The Roles & permissions page listing roles with back office access, users and permission counts](/help-media/users-and-roles-01-roles-list.png)

## Set back-office access and permissions

On a role's page, every change saves as soon as you make it. There is no save button.

1. Turn **Back office** on if users with this role should sign in to the back office. Leave it off for roles that only use the crew app. Every crew can always use the crew app.
2. Under **Permissions**, find the module. Modules are grouped under **Orders**, **Store** and **HR**.
3. Tick what the role may do: **View**, **Add**, **Edit** or **Delete**.
4. Tick any extra permission in the **Other** column, for example **Approve / reject** for Purchasing or **View compensation (salary)** for Employees.

![A role page with the Back office toggle and the permission grid with View, Add, Edit, Delete and Other columns](/help-media/users-and-roles-02-permission-grid.png)

How the grid behaves:

- Ticking **Edit** or **Delete** also ticks **View**, and **View** stays locked while they are on. The same goes for extras that act on existing records, such as **Cancel**, **Approve / reject** and **Grant / revoke login**.
- **Add** does not include **View**. A role with only **Add** can record new entries but sees "You don't have permission to view the data" instead of the list.
- The **Permissions** section only shows while **Back office** is on. The ticks are kept if you turn it off and on again.

Menu items a role has no permission for are hidden from its users.

To rename a role, change **Role name** on its page and press Enter or click outside the field.

## Limit a role to recipe stations

In the **Recipes** row, the **Other** column has one tick box per station, for example "Limit to Bar recipes". These are filters:

- With no limit ticked, the role sees all recipes.
- With one or more ticked, the role only sees recipes of those stations, plus recipes that have no station.

Stations are set up in the Store app. See [Categories, units and stations](/help-center/categories-units-stations).

## Add a user who is not crew

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Users**.
3. Select **New user**.
4. Fill in **Name** (required) and **Email** (required), for example Ayu Lestari's accountant.
5. Choose a **Role** (required). Only roles with back-office access are listed.
6. Select **Save**.

The dialog shows the first password under the **Email** field. Pass it on to the user. They are asked to set their own password the first time they sign in.

> **Tip:** Do not add crew here. Crew get their login when you add them under [Crew](/help-center/crew).

## Change a user's role

1. On the **Users** page, find the user. Use the **Role** and **Crew** filters or the search field if the list is long.
2. In the **Role** column, choose the new role.

The change saves straight away.

![The Users page with the role select and the actions menu on a user row](/help-media/users-and-roles-03-users.png)

## Reset a password

1. On the **Users** page, open the actions menu on the user's row and select **Reset password**.
2. Leave **Require password change on login** on so the user must set their own password next time. Turn it off to let them keep the reset password.
3. Select **Reset password**.
4. Note the password shown, share it with the user, then select **Done**.

The account owner's password cannot be reset from this page.

## Revoke access

1. On the **Users** page, open the actions menu on the user's row and select **Revoke access**.
2. Select **Revoke access** again to confirm.

The user can no longer sign in to the back office or the crew app. Their name stays on the records they worked on, and a crew record is kept. You cannot revoke your own access. To give access back to a user who is not crew, add them again with the same email.

## Preview the app as another role

A Super admin can check what a role sees without signing out.

1. Select your name in the header to open the account menu.
2. Select **View as**, then the role, for example "Cashier".
3. Browse the app. A banner reads "Previewing as Cashier".
4. Select **Exit preview** in the banner to return to your own view.

## Delete a role

1. On the **Roles & permissions** page, open the actions menu on the role's row.
2. Select **Delete**, then confirm.

**Delete** only appears for roles you created that no user holds. Move the users to another role first.

## Who can do this

The **Users** and **Roles & permissions** pages need the **Manage roles** permission, found in the **Settings** row of the **HR** group. Without it, both pages show "No access". You cannot turn off back-office access for your own role. **View as** is only available to Super admin.
