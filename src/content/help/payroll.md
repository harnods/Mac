---
title: Payroll
description: Set your pay period and payroll components, run payroll for a period, review payslips, add one-time items and confirm.
---
# Payroll

## What payroll is

Payroll works out what each crew takes home for one pay period. It combines the basic salary and payroll components on the crew profile with attendance and approved overtime for that period. You run it as a preview first, check the figures, then confirm. Confirmed payslips appear on each crew's profile and in the crew app.

### What you can do with it

- Set the pay period (cutoff) and payday, with a dated history of changes.
- Create payroll components: earnings such as "Meal allowance" and deductions such as "Late penalty".
- Give each crew a basic salary and their own components.
- Run a payroll preview, add one-time items, then confirm and send payslips.
- Download a payslip as a PDF.

## Set the pay period and payday

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Payroll**.
3. Select **Edit**. The **Edit payroll settings** panel opens.
4. Fill in **Effective date** (required). Keep the same date to update the current settings, or pick a new date to add a new entry to the history.
5. Choose **Cutoff start day**, from the 1st to the 28th. The period always ends the day before the next one starts. For example, a start day of the 21st gives a period from the 21st to the 20th of the next month.
6. Choose **Payday**. If a month has fewer days, payday falls on the last day of that month.
7. Turn **Deduct absence from basic salary** on if absent working days should reduce the basic salary. The formula is shown under the toggle: Basic salary ÷ Working days in the period × Absent days.
8. Select **Save changes**.

![The Edit payroll settings panel with effective date, cutoff start day, payday and the absence toggle](/help-media/payroll-01-settings-panel.png)

The **Payroll settings details** tab shows the settings in effect today. The **Changelog** tab lists every version with its date range and an **Active** or **Inactive** status.

## Create a payroll component

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Settings**, then **Payroll components**.
3. Select **New payroll component**.
4. Fill in **Name** (required), for example "Meal allowance".
5. Choose **Type**: **Earning** or **Deduction**.
6. Fill in **Effective date** (required).
7. Choose **Formula**:
   - **No formula (fixed amount)**: the amount is set per crew, on the crew profile.
   - A formula basis such as **Late days**, **Absent days**, **Present days**, **Working days**, **Missing clock-in days**, **Missing clock-out days**, **Incomplete days (missing in/out)** or **Overtime hours**. Then fill in **Amount per unit** (required). For example, a "Late penalty" deduction with **Late days** and Rp30.000 deducts Rp30.000 for every late day.
8. Select **Save**.

![The New payroll component panel with a Late days formula and an amount per unit](/help-media/payroll-02-new-component.png)

To change a component, open the row's actions menu and select **Edit**. Saving with a new **Effective date** adds a new entry to the component's **Changelog**. To remove one, select **Delete**, then **Delete component**. A component marked **Default** cannot be deleted.

## Set a crew's salary and components

1. In the rail on the far left, select **HR**, then **Crew**.
2. Open the crew, for example Rina Kartika, then select **Actions** and **Edit**.
3. In the **Compensation** section, fill in **Basic salary**. The salary is per month. For part-time crew, a **Salary basis** field lets you choose **per day** or **per month**.
4. Under **Payroll components**, select **Add component**.
5. Choose the **Component**. For a fixed-amount component, fill in **Amount** and choose **Rate**: **per day**, **per week** or **per month**.
6. For a **per day** rate, tick **Per attendance** to pay only for days the crew clocked in. Left unticked, it is paid for every working day in the period.
7. Save the profile.

A component with a formula shows "Auto calculated": its amount is worked out when payroll runs. See [Crew](/help-center/crew) for the rest of the profile.

## Run payroll for a period

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Payroll**.
3. Choose the month at the top left. The period dates are shown next to it.
4. Select a crew row to expand it and check the **Earning components** and **Deduction components**.
5. Select **Run payroll**. A **Preview** banner appears and the table fills with figures.

![The Payroll page in preview, with the Re-run preview and Confirm payroll buttons](/help-media/payroll-03-run-preview.png)

How the figures are worked out:

- **Basic salary**: the monthly amount, prorated when a crew joined or left mid-period. A per day salary is multiplied by the days present.
- **Overtime**: approved overtime requests in the period. See [Overtime](/help-center/overtime).
- **Per day** components: the rate times working days, or times attended days when **Per attendance** is ticked. **Per week** components: the rate times the weeks in the period.
- **Absence deduction**: only when the toggle in payroll settings is on.

Part-time crew appear in the list only if they attended during the period.

## Review payslips and their lines

1. On the **Payroll** page, read each row: **Present**, **Absent**, **Earnings**, **Deductions** and **Take home pay**.
2. Select a row to see every line with its calculation, for example "3 late day(s) × Rp30.000".
3. Check **Total take home pay** at the bottom of the table.

![An expanded crew row showing earning and deduction components with their amounts](/help-media/payroll-04-payslip-lines.png)

> **Tip:** If attendance or overtime was corrected after the preview, select **Re-run preview** to recalculate.

## Add a one-time component

Use this for a bonus or a one-off deduction that applies to this period only.

1. On the **Payroll** page, select the crew row to expand it.
2. Under **Earning components** or **Deduction components**, select **Add component**.
3. Choose the **Component** (required) and fill in **Amount** (required). A formula component needs no amount.
4. Select **Add**. The line is labelled "one-time".
5. Select **Re-run preview** so the totals include it.

To remove a one-time component, select the bin icon next to its name, then re-run the preview.

## Confirm payroll and send payslips

1. Select **Confirm payroll**.
2. In the dialog, select **Confirm payroll** again.
3. Select **Send payslips**. The banner then shows the date the payslips were sent.

> **Important:** Confirming locks the period. It cannot be re-run afterwards, so add one-time components and fix attendance before you confirm.

## See a crew's payslip

In the back office, open the crew and select the **Payroll** tab. Choose the period, review the **Earnings** and **Deductions** tables, and select **Download PDF** to save the payslip.

![The Payroll tab on a crew profile with take home pay and the Download PDF button](/help-media/payroll-05-crew-payslip.png)

Crew see their own payslips in the crew app, on the **Payslip** tab. Each payslip shows the period, the paid date, the take home amount and every line. Only confirmed payroll is shown there. See [Crew app](/help-center/crew-app).

## Who can do this

Payroll uses the **Employees** permissions of a role:

- **View**: open Payroll, Payroll settings and Payroll components.
- **Add**: run payroll and create payroll components.
- **Edit**: confirm payroll, send payslips, add or remove one-time components, edit payroll settings and components.
- **Delete**: delete payroll components.
- **View compensation (salary)**: see salaries and the **Payroll** tab on a crew profile.

The account owner and the Super admin role can do all of this. See [Users and roles](/help-center/users-and-roles).
