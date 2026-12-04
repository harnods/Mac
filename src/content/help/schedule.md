---
title: Schedule
description: Create shifts, build a weekly shift schedule that repeats from an effective date, and change single days when plans change.
---
# Schedule

## What Schedule is

Schedule shows who works which shift on each day. You do not fill it in day by day. You create your shifts once, build a weekly shift schedule (a pattern) for the crew, and Superp repeats that week from its effective date until the next pattern starts. When one day needs to be different, you change just that day.

### What you can do with it

- Create shifts with a start time, end time and break.
- Build a weekly shift schedule for all crew and choose the date it starts.
- See the whole team's schedule one week at a time.
- Change the shift of one person on one day.
- Review who changed what in the changelog.

## Create a shift

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Shifts**.
3. Select **New shift**.
4. Fill in **Shift name**, **Start time** and **End time**. All three are required. For example: Morning, 07:00, 15:00.
5. Fill in **Break (minutes)**. The break can be taken any time within the shift hours.
6. Select **Save**.

Repeat for each shift, for example Evening 14:00-22:00.

![The Shifts page with the default shifts and the Morning and Evening shifts](/help-media/schedule-01-shifts.png)

Three shifts come with Superp and carry a **Default** label: **Day off**, **Unpaid** and **No schedule**. They have no hours and cannot be edited or deleted.

## Edit, deactivate or delete a shift

1. Go to **HR**, **Settings**, **Shifts**.
2. Open the actions menu at the end of the shift's row.
3. Choose one:
   - **Edit** to change the name, times or break, then **Save changes**.
   - **Mark as inactive**, then **Mark inactive**. Crew no longer see this shift when clocking in. Attendance that already uses it stays unchanged. Use **Mark as active** to bring it back.
   - **Delete**, then **Delete shift**. A deleted shift cannot be restored.

Use the **Status** filter and the search field to find a shift quickly.

## Build a weekly shift schedule

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Schedule patterns**.
3. Select **New shift schedule**.
4. Pick the **Effective date**. This is required and is the first day the pattern applies.
5. Fill in **Name**, for example "December roster".
6. In the grid, each row is a crew member and each column is a day from **Mon** to **Sun**. Select a cell and pick a shift. Pick **Day off** for the days someone does not work.
7. Select **Save**.

![Building a weekly shift schedule: picking shifts for Rina Kartika and Budi Santoso from Monday to Sunday and saving](/help-media/schedule-02-build-pattern.gif)

The week you built repeats every week from the effective date until the next shift schedule starts. Only active crew appear in the grid. You must set at least one shift before you can save.

> **Tip:** Missing a shift while you build? Select **New shift** on the same page. The new shift appears in the pickers right away, and your work in the grid is kept.

## Change a shift schedule

1. Go to **HR**, **Settings**, **Schedule patterns**. The pattern in effect today carries an **Active** label.
2. Select the pattern's effective date, or open the actions menu at the end of the row and select **Edit**.
3. Change the shifts in the grid.
4. Select **Save changes**.
5. In **Apply these changes**, choose from when the edit takes effect:
   - **Whole schedule** rewrites this pattern from its effective date.
   - **From a specific date onward** keeps earlier days unchanged and starts a new version from the **Apply from** date.
6. Select **Apply**.

![The Apply these changes dialog with the Whole schedule and From a specific date onward choices](/help-media/schedule-03-apply-changes.png)

To see what was changed in a pattern, open the actions menu on its row and select **View changelog**.

To remove a pattern, open the actions menu on its row, select **Delete**, then **Delete schedule**. The shifts generated from that pattern are removed. Changes you made by hand to single days are kept.

## View the schedule

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Schedule**.
3. The grid shows this week, Monday to Sunday. Use the arrows at the top to go to the previous or next week, and **This week** to come back.

Each row is a crew member with their job position. Each column is a day, and the current day reads **Today**. A cell shows the shift name, such as **Morning**, with its hours underneath, or only the name for a shift without hours, such as **Day off**. A dash means no shift is set. Greyed cells are days before the person joined or after they stopped working.

![The Schedule grid for one payroll period with shift hours per crew member per day](/help-media/schedule-04-grid.png)

## Change one day by hand

1. Go to **HR**, **Schedule**.
2. Select the cell for the crew member and day you want to change.
3. In **Change shift**, pick the new **Shift**. Clear the field to remove the shift.
4. Select **Save changes**.

Inactive shifts still appear in this list, marked **Inactive**, so you can correct past days.

## Check the changelog

1. Go to **HR**, **Schedule**.
2. Scroll below the grid and open **Changelog**.

Each manual change lists the **Schedule date**, the **Crew**, the **Change** (old shift to new shift), **Changed by** and **Changed at**.

## Who can do this

Access comes from the **Employees** permissions of your role, set in **HR**, **Settings**, **Roles & permissions**.

- **View** lets you see the schedule, shifts and schedule patterns.
- **Add** lets you create shifts and shift schedules.
- **Edit** lets you change a day in the schedule, edit or deactivate shifts, and edit shift schedules.
- **Delete** lets you delete shifts and shift schedules.

Crew see their own schedule in [the crew app](/help-center/crew-app). The schedule also decides which shift a crew member clocks in for, see [Attendance](/help-center/attendance).
