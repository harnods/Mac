---
title: Attendance
description: See who clocked in each day, correct attendance records, set late and location rules, and read the attendance report.
---
# Attendance

## What Attendance is

Attendance is the daily record of when each crew member clocked in and out. Crew clock in themselves from the crew app, against the shift they are scheduled for. You review the records, fix mistakes, and set the rules: how late counts as late, and where crew are allowed to clock in from.

### What you can do with it

- See every clock in, clock out and break for a chosen day.
- Add a record by hand, or correct one.
- Set late and early-leave tolerance.
- Limit clock in to the store wifi, the store location, or certain hours.
- Read a per-crew attendance report for a payroll period and export it.

## How crew clock in and out

Crew open the crew app on their phone and select **Clock in** at the start of their shift and **Clock out** at the end. The shift is taken from the [schedule](/help-center/schedule), so a crew member with no working shift that day cannot clock in for a shift. Breaks are recorded with **Start break** and **End break**. See [The crew app](/help-center/crew-app) for the crew's side.

Each record shows its **Source**: **Mobile** when it came from a phone, **Web** when it came from a computer.

## View attendance for a day

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Attendance**.
3. Pick the month from the list, then select a day in the row of days. The current day reads **Today**.
4. Use **Search crew** to find one person.
5. Select the column settings button to show or hide columns, for example **Overtime clock in** or **Location (IP / GPS)**.

![The Attendance page for one day with shift, clock in, clock out, duration and status per crew member](/help-media/attendance-01-day.png)

The **Status** column shows:

- **Present**: clocked in on time and did not leave early.
- **Late**: clocked in after the shift start, beyond the late tolerance.
- **Early leave**: clocked out before the shift end, beyond the early clock-out tolerance.

A record can be both **Late** and **Early leave**. **Duration** is the time worked minus breaks, plus any overtime that day.

## Add attendance by hand

Use this when someone forgot to clock in or could not use the crew app.

1. Go to **HR**, **Attendance**.
2. Select **New attendance**.
3. Pick the **Crew**. This is required.
4. Fill in **Date**, **Shift**, **Clock in**, **Clock out**, **Break (minutes)** and **Note**.
5. Select **Save**.

![The New attendance dialog with Crew, Date, Shift, Clock in and Clock out fields](/help-media/attendance-02-new-attendance.png)

A crew member can have only one record per date for the same shift. If one already exists, edit it instead.

## Correct or delete a record

1. Go to **HR**, **Attendance** and open the right day.
2. Open the actions menu at the end of the row.
3. Select **Edit**, change the times, break, shift or note, then select **Save changes**.

To change only the shift, hover over the row, select the pencil button next to the shift name (**Change shift**), pick the shift and select **Save changes**.

To remove a record, open the actions menu, select **Delete**, then **Delete attendance**. Deleted attendance cannot be restored.

> **Tip:** To review one person across a whole payroll period, open them in **Crew** and select the **Attendance** tab. It shows totals such as **Present**, **Late**, **Early leave** and **Incomplete**, with every day listed.

## Set the attendance rules

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Attendance**.
3. Select **Edit**.
4. Under **General**, fill in **Working days per week**.
5. Under **Tolerance**, fill in:
   - **Late tolerance** in minutes, and **Counted from**: **after shift start** or **before shift start**. With "after", clocking in later than that many minutes past the shift start is marked Late. With "before", crew must clock in at least that many minutes early.
   - **Early clock-out tolerance** in minutes. Clocking out earlier than this before the shift end is marked Early leave.
6. Select **Save changes**.

![The Attendance settings page listing late tolerance, allowed network, store location and clock-in time window](/help-media/attendance-03-settings.png)

## Limit where and when crew can clock in

These rules are in the same **Edit attendance settings** panel, under **Clock in/out via crew app** and **Clock-in window**.

1. Go to **HR**, **Settings**, **Attendance** and select **Edit**.
2. To allow clock in and out only on the store wifi, tick **Allowed network** and fill in **IP address or CIDR range**. To find it, connect a phone or laptop to the store wifi, open ifconfig.me and copy the IP shown. Separate several with commas.
3. To allow clock in and out only at the store, tick **GPS location** and fill in **Latitude**, **Longitude** and **Radius** in metres. To get the coordinates, open Google Maps at the store, press and hold your spot and copy the numbers, latitude first.
4. To allow clock in only during certain hours, turn on **Limit clock-in time** and fill in **From** and **Until**. Leave one empty for no limit on that side.
5. Select **Save changes**.

![The Edit attendance settings panel with Allowed network and GPS location ticked](/help-media/attendance-04-edit-settings.png)

> **Important:** Use the store's exact IP, not a broad range. With a broad range, crew on the same internet provider could clock in from home. When **GPS location** is on, crew must allow location access on their phone or the clock in is refused.

A crew member outside the allowed network sees a warning in the crew app and cannot clock in or out.

## Read the attendance report

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Reports**, then **Attendance**.
3. Pick the payroll period from the month list. Filter by **Department** or use **Search crew**.
4. Read the totals at the top: **Crew in report** and **Attendance rate** (days clocked in divided by scheduled working days).
5. Select the **Export** button to download the table as a CSV file.

For each crew member the table shows **Present** (out of scheduled working days), **Day off**, **No schedule**, **Absent**, **No clock-in**, **No clock-out**, **Late**, **Early leave**, **Worked (h)**, **Overtime (h)** and **Rate**. Hover over the small info mark in a column heading to see how it is counted. Overtime hours count only approved overtime.

## Who can do this

Access comes from the **Employees** permissions of your role, set in **HR**, **Settings**, **Roles & permissions**.

- **View** lets you see attendance, the settings and the report.
- **Add** lets you add attendance by hand.
- **Edit** lets you correct records, change a shift and edit the attendance settings.
- **Delete** lets you delete a record.
