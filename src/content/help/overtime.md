---
title: Overtime
description: Review and approve overtime that crew clock in the crew app, add overtime by hand, and set the hourly overtime rate per group of crew.
---
# Overtime

## What Overtime is

Overtime is work done outside a crew member's scheduled shift. Crew clock overtime in and out from the crew app and give a reason. Each overtime session arrives in the back office as a request that you approve or reject. Overtime settings decide how much each overtime hour is paid and for whom.

### What you can do with it

- See all overtime requests and filter them by status or crew.
- Approve or reject a request, or reset it to pending.
- Add or correct overtime by hand.
- Set an hourly overtime rate per department, job position, job level or employment type.
- Change a rate from a chosen effective date and keep its history.

## How crew record overtime

Crew record overtime themselves in the crew app:

1. On the **Attendance** tab of the crew app, they choose **Overtime**, type a reason and select **Clock in overtime**.
2. When they finish, they type a reason again and select **Clock out overtime**.

The session appears in **HR**, **Overtime** with the status **Pending**. Crew cannot start overtime during their scheduled shift hours unless they clock out of the shift first.

> **Important:** The overtime choice appears in the crew app only for crew whose job level has an overtime setting. Create the settings first, see "Create an overtime setting" below.

See [The crew app](/help-center/crew-app) for the crew's side.

## Review overtime requests

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Overtime**.
3. Use the **Status** filter (**Pending**, **Approved**, **Rejected**), the **Crew** filter or **Search overtime** to narrow the list.
4. Read the row: **Date**, **Clock in**, **Clock out**, **Break**, **Duration** and **Reason**. The reason shows what the crew typed at clock in ("In:") and at clock out ("Out:").
5. On a pending row, select **Approve** or **Reject**.

![The Overtime list with a pending request showing the Approve and Reject buttons](/help-media/overtime-01-requests.png)

A decision is final. Only a pending request can be edited or deleted. If approved overtime is called off, open the actions menu at the end of the row and select **Cancel overtime**: the hours are no longer paid and the request stays as Cancelled. A rejected or cancelled request can't be changed; the crew sends a new request instead.

Only approved overtime is counted as overtime hours in the [attendance report](/help-center/attendance).

## Add overtime by hand

1. Go to **HR**, **Overtime**.
2. Select **New overtime**.
3. Pick the **Crew** and the **Date**. Both are required.
4. Choose the **Status**: **Pending**, **Approved** or **Rejected**.
5. Fill in **Clock in**, **Clock out** and **Break (min)**.
6. Fill in **Reason (clock in)** and **Reason (clock out)**.
7. Select **Save**.

![The New overtime dialog with Crew, Date, Status, Clock in, Clock out and reason fields](/help-media/overtime-02-new-overtime.png)

## Edit or delete an overtime request

1. Go to **HR**, **Overtime**.
2. Open the actions menu at the end of the row.
3. Select **Edit**, change the fields and select **Save changes**. Or select **Delete**, then **Delete overtime request**.

## Create an overtime setting

An overtime setting is an hourly rate plus the group of crew it applies to.

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Overtime**.
3. Select **New overtime**.
4. Fill in **Name**, for example "Barista overtime". This is required.
5. Under **Applies to**, choose who gets this rate. There are four lists: department, job position, job level and employment type. Leave a list on its "All" choice, such as **All departments**, to skip that criterion.
6. Fill in **Amount per hour**, for example Rp25.000.
7. Leave **Cap overtime hours counted** on to limit the hours paid per day, and fill in **Max overtime** in hours per day. The default is 4.5. Turn it off to count all overtime hours.
8. Pick the **Effective date**. This is required.
9. Select **Save**.

![The New overtime compensation panel with Name, Applies to, Amount per hour, Max overtime and Effective date](/help-media/overtime-03-new-setting.png)

Crew who match every criterion of a setting get its rate. When several settings match the same person, the one with the most criteria applies. A setting with all four lists on "All" applies to all crew.

> **Tip:** If some crew match no setting, the **Overtime settings** page shows a warning with their names. They get no overtime pay until you add a setting that covers them.

## Change a rate from a new date

1. Go to **HR**, **Settings**, **Overtime**. The table shows each setting's **Applies to**, the number of **Crew** it covers, the **Amount** and **Max overtime**.
2. Select the setting's row to open it.
3. Select **Actions**, then **Edit**.
4. Change **Amount per hour** or **Max overtime**, and pick a new **Effective date**.
5. Select **Save changes**.

A new effective date adds a new entry to the setting's history, so the old rate still applies to earlier dates. Open the **Changelog** tab of the setting to see every rate with its dates and which one is **Active**.

![An overtime setting with the Overtime compensation details and Changelog tabs](/help-media/overtime-04-setting-detail.png)

## Delete an overtime setting

1. Go to **HR**, **Settings**, **Overtime**.
2. Open the actions menu at the end of the row and select **Delete**.
3. Select **Delete overtime** to confirm.

This removes the setting and its history and cannot be undone. A setting that has been used in a payroll run cannot be deleted, so **Delete** is not offered for it.

## Who can do this

Access comes from the **Employees** permissions of your role, set in **HR**, **Settings**, **Roles & permissions**.

- **View** lets you see overtime requests and overtime settings.
- **Add** lets you add overtime by hand and create overtime settings.
- **Edit** lets you approve, reject, reset and edit requests, and edit overtime settings.
- **Delete** lets you delete requests and overtime settings.

For how overtime is paid out, see [Payroll](/help-center/payroll).
