---
title: HR settings
description: Set up the lists your crew profiles use, such as job positions, job levels, employment types and departments.
---
# HR settings

## What HR settings are

HR settings hold the lists you pick from when you add a crew: job positions, job levels, employment types and departments. Set them up once and every crew profile, report and filter uses the same names. Each list works the same way: add a record, rename it, or delete it.

This article covers those four lists. The other items under HR **Settings** have their own articles:

- Users and Roles & permissions: [Users and roles](/help-center/users-and-roles)
- Shifts and Schedule patterns: [Schedule](/help-center/schedule)
- Attendance: [Attendance](/help-center/attendance)
- Overtime: [Overtime](/help-center/overtime)
- Payroll and Payroll components: [Payroll](/help-center/payroll)

### What you can do with it

- Add, rename and delete departments, such as "Bar" and "Kitchen".
- Add job positions, such as "Barista" and "Cook", each inside a department.
- Add job levels, such as "Junior" and "Senior".
- Add employment types on top of the built-in ones.
- See how many crew use each record.

## Add a department

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Departments**.
3. Select **New department**.
4. Fill in **Name** (required), for example "Bar".
5. Select **Save**.

![The Departments page with the list of departments and the New department button](/help-media/hr-settings-01-departments.png)

## Add a job position

Every job position belongs to a department.

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Job positions**.
3. Select **New job position**.
4. Fill in **Name** (required), for example "Barista".
5. Choose a **Department** (required). Type in the field to search. If the department does not exist yet, type its name and select the row that starts with "Add" to create it on the spot.
6. Select **Save**.

![The New job position dialog with the Name field and the Department picker](/help-media/hr-settings-02-new-job-position.png)

The list shows each position with its **Department** and the number of **Crew** who hold it.

> **Tip:** When the Recruitment module is on, the same job positions are the positions candidates can apply for. See [Recruitment](/help-center/recruitment).

## Add a job level

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Job levels**.
3. Select **New job level**.
4. Fill in **Name** (required), for example "Senior".
5. Select **Save**.

Job levels are also used in overtime settings, where an overtime rate can apply to one job level. See [Overtime](/help-center/overtime).

## Add an employment type

Superp comes with three employment types marked **Default**: **Permanent**, **Contract** and **Part-time**. They cannot be renamed or deleted.

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Employment type**.
3. Select **New employment type**.
4. Fill in **Name** (required), for example "Internship".
5. Select **Save**.

![The Employment type page with the three default types and one added type](/help-media/hr-settings-03-employment-type.png)

Part-time crew are treated differently in payroll: their basic salary can be per day, and they only appear in a payroll period if they attended. See [Payroll](/help-center/payroll).

## Rename a record

The steps are the same in all four lists.

1. Open the list, for example **Departments**.
2. On the row, open the actions menu and select **Edit**.
3. Change the **Name**. For a job position you can also change the **Department**.
4. Select **Save changes**.

The new name shows on every crew profile that uses the record.

## Delete a record

1. Open the list, for example **Job positions**.
2. On the row, open the actions menu and select **Delete**.
3. Read the confirmation, then select the delete button, for example **Delete job position**.

> **Important:** A deleted record cannot be restored. Any crew assigned to it are moved to **Uncategorized**, so no crew is left without a department, job position, job level or employment type.

When you delete a department, its job positions move to the **Uncategorized** department as well.

## The Uncategorized record

**Uncategorized** is the fallback in each list. If it does not exist yet, it is created automatically when you delete a record. Its row has no actions menu: it cannot be renamed or deleted.

To empty it, open each crew listed under it and choose a proper department, position, level or type. See [Crew](/help-center/crew).

## Search and show more columns

1. Type in the search field at the top right of a list to find a record by name.
2. Select the **Column settings** icon next to the search to show the **Last updated** column, which tells you when a record last changed and who changed it.

If a search finds nothing, select **Clear all filters** to see the full list again.

## Who can do this

These lists use the **Employees** permissions of a role:

- **View**: see the lists.
- **Add**: create a record.
- **Edit**: rename a record.
- **Delete**: delete a record.

A role with **Add** but without **View** can still create records, but sees "You don't have permission to view the data" instead of the list. The account owner and the Super admin role can do everything. See [Users and roles](/help-center/users-and-roles).
