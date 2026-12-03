---
title: HR reports
description: Read the Turnover and Attendance reports, filter them by year, month or department, and export attendance figures.
---
# HR reports

## What HR reports are

HR has two reports. The Turnover report shows how many crew joined and left in a year and how your headcount changed month by month. The Attendance report summarises each crew's attendance for one pay period: days present, absences, late arrivals, hours worked and overtime. Both are read-only and are built from your crew, schedule and attendance records.

### What you can do with it

- See your turnover rate for any year with crew data.
- See who left in a year and how long they stayed.
- Compare attendance across crew for a pay period.
- Filter the attendance report by department or crew name.
- Export the attendance report to a spreadsheet file.

## Open the Turnover report

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Reports**, then **Turnover**.
3. Choose a year at the top left. The list holds every year in which a crew joined or left, plus the current year.

![The Turnover report with the year filter, four summary figures and the monthly breakdown](/help-media/hr-reports-01-turnover.png)

## Read the Turnover report

The four figures at the top:

- **Active crew**: crew active as of today.
- **Joined**: crew whose join date falls in the chosen year.
- **Left**: crew whose last day falls in the chosen year.
- **Turnover rate**: crew who left, divided by the average headcount for the year.

**Monthly breakdown** shows a line chart, **Headcount at month end**, and a table with one row per month:

- **Start** and **End**: headcount on the first and last day of the month.
- **Joined** and **Left**: crew who joined or left during the month.
- **Turnover**: crew who left, divided by the average of **Start** and **End**.

For the current year, the table stops at the current month.

**Leavers** lists everyone who left in the chosen year with their **Department**, **Join date**, **Last day** and **Tenure**. Hover a name to see the crew's photo, job position, department and phone number.

> **Tip:** The report relies on join dates and last days. Record a resignation on the crew profile so the leaver is counted in the right month. See [Crew](/help-center/crew).

## Open the Attendance report

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Reports**, then **Attendance**.
3. Choose a month at the top left. You can go back up to 14 months.

The report covers one pay period, not a calendar month. The exact dates are shown after **Period**, and they follow the cutoff in your payroll settings. For example, with a cutoff start day of the 21st, "Dec 2026" covers 21 November to 20 December. See [Payroll](/help-center/payroll).

![The Attendance report with the month and department filters, summary figures and the crew table](/help-media/hr-reports-02-attendance.png)

## Read the Attendance report

The two figures at the top apply to the crew currently shown:

- **Crew in report**: the number of crew listed.
- **Attendance rate**: days clocked in divided by scheduled working days.

Each row is one crew. Hover the small icon next to a column title to see what it counts.

- **Present**: days clocked in, against scheduled working days.
- **Day off**: scheduled days off in the period.
- **No schedule**: part-timer days with no shift scheduled. These are not counted as absent.
- **Absent**: past days with neither a clock-in nor a clock-out, outside days off.
- **No clock-in**: days the crew clocked out but never clocked in.
- **No clock-out**: days the crew clocked in but never clocked out.
- **Late**: days clocked in after the shift start, beyond the late tolerance.
- **Early leave**: days clocked out before the shift end, beyond the tolerance.
- **Worked (h)**: total hours worked, breaks excluded.
- **Overtime (h)**: approved overtime hours in the period.
- **Rate**: present days divided by scheduled working days.

Today and future days are never counted as absent. Crew who joined during the period, or who left during it, are only counted for the days they were with you.

The late and early leave tolerances come from your attendance settings. See [Attendance](/help-center/attendance). Working days come from the schedule. See [Schedule](/help-center/schedule).

## Filter the Attendance report

1. Select **Department** and choose one, for example "Bar". Clear it to see everyone again.
2. Type a name in the search field, for example "Rina", to narrow the list to matching crew.

**Crew in report** and **Attendance rate** update to match the filters.

![The Attendance report filtered to one department, with the Export button at the far right](/help-media/hr-reports-03-attendance-filter.png)

## Export the Attendance report

1. Set the month and any filters you want.
2. Select the **Export** icon at the far right of the filter bar.

A CSV file downloads, named after the period, for example "attendance-report-2026-12.csv". It holds the crew currently shown, with every column in the table plus **Working days**. Open it in any spreadsheet app.

## Who can do this

Both reports are in the HR app, so your role needs access to HR: **View** or **Add** under **Employees**. The Attendance report also needs **View** under **Employees**. Without it you see a "No access" message. The account owner and the Super admin role can open both.

See [Users and roles](/help-center/users-and-roles) to change what a role can see.
