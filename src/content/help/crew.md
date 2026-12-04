---
title: Crew
description: Add crew members, give them a login for the crew app, and keep their records up to date when they change role, go inactive or resign.
---
# Crew

## What Crew is

Crew is the list of everyone who works at your cafe. Each crew member has a profile with personal data, job details, bank details and pay. Every crew member is also a user: they get a login for the crew app, where they clock in and see their schedule and payslip.

### What you can do with it

- Keep one record per person, with photo, position, department and join date.
- Set each person's basic salary and payroll components.
- Give every crew member a login for the crew app.
- Mark someone inactive, record a resignation, or delete a record.
- Open one person's attendance, overtime and payslips from their profile.

## Find a crew member

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Crew**.
3. Use the filters above the table:
   - **Department** shows one department, for example Bar.
   - **Status** shows **Active**, **Inactive** or **Resigned** crew. The list opens on **Active**. Clear the field to see every status.
   - **Search crew** finds a person by name.
4. Select the column settings button next to the search to show or hide columns such as **Job level**, **Join date** or **Last updated**.

![The Crew list with the Department and Status filters and four crew members](/help-media/crew-01-list.png)

## Add a crew member

1. In the rail on the far left, select **HR**.
2. In the left menu, select **Crew**.
3. Select **New crew**.
4. Under **Employee info**, fill in **Name**, **Email** and **WhatsApp no**. These three are required. You can also fill in **Birthdate**, **NIK**, **Gender** and **Address**.
5. Under **Employment info**, fill in **Join date**, **Job position**, **Department**, **Job level** and **Employment status**. All five are required. When you pick a job position, the department follows that position.
6. Under **Crew login**, fill in **Login email**, for example rina-crew@central-perk.local. This is required.
7. Under **Bank info**, fill in **Bank name**, **Bank account number** and **Account holder name**.
8. Under **Compensation**, fill in **Basic salary**. It is counted per month. For a part-time employment status you can also choose **Salary basis**: **per day** or **per month**.
9. To add an allowance or deduction, select **Add component**, choose the **Component**, then fill in **Amount** and **Rate** (**per day**, **per week** or **per month**). For a per day rate you can tick **Per attendance** so it is paid only for days the crew clocked in.
10. On the right, under **Photo**, select **Upload photo** and choose a PNG, JPG or WebP image up to 10 MB.
11. Select **Save**.

![The New crew form with the Employee info and Employment info sections and the Photo upload on the right](/help-media/crew-02-new-crew-form.png)

> **Tip:** If a job position, department, job level or employment status is not in the list yet, type its name in the field and select **Add "..." as new**. You do not need to leave the form.

## Give a crew member their login

Every new crew member gets a login when you save the form.

1. Tell the crew member the address of your crew app, their **Login email** and the first password, which is `crew-2026`.
2. The first time they sign in, the crew app asks them to set their own password before they can continue.

To change the login email later:

1. Open the crew member from the **Crew** list.
2. Under **Crew login**, select **Change login email**. If no login exists yet, the link reads **Set login email**.
3. Fill in **Login email** and select **Save**.

![The Crew login section of a crew profile with the Change login email link](/help-media/crew-03-crew-login.png)

> **Important:** Saving a login email resets the password to `crew-2026`. The crew member must set a new password the next time they sign in.

See [The crew app](/help-center/crew-app) for what the crew member sees.

## View a crew profile

1. In the **Crew** list, select the crew member's row.
2. Read the **Crew profile** tab: **Employee info**, **Employment info**, **Crew login**, **Bank info** and **Compensation**.
3. In **Compensation**, select the eye button (**Show compensation**) to reveal the salary. It is hidden by default.
4. Use the other tabs to see this person's **Attendance**, **Overtime** and **Payroll**. The **Time off** tab is empty for now.
5. To jump to another person, select the arrow beside the name and pick from the list.

The bottom of the profile shows who last updated the record and when.

![A crew profile with the Crew profile, Attendance, Overtime, Time off and Payroll tabs](/help-media/crew-04-profile.png)

## Edit a crew member

1. Open the crew member.
2. Select **Actions**, then **Edit**.
3. Change the fields you need.
4. Select **Save changes**.

The login email is not on the edit form. Change it from the **Crew login** section of the profile.

## Mark a crew member inactive

Use this when someone stops working for a while but has not resigned.

1. Open the crew member.
2. Select **Actions**, then **Mark as inactive**.
3. Pick the **Effective date**.
4. Select **Mark inactive**.

From the effective date, this person drops off the schedule. To bring them back, select **Actions**, then **Mark as active**.

## Record a resignation

1. Open the crew member.
2. Select **Actions**, then **Resign**.
3. Fill in **Termination date** and **Last day**. Both are required and cannot be before the join date.
4. Select **Resign crew**.

The person now appears under the **Resigned** status in the list, with their **Last day** shown.

## Delete a crew member

1. Open the crew member.
2. Select **Actions**, then **Delete**.
3. Select **Delete crew** to confirm.

> **Important:** A deleted crew member leaves the crew directory, payroll, attendance and schedules, and loses the crew app. Their user account stays, so they keep back-office access if they had it. For someone who simply left, record a resignation instead.

## Who can do this

Access comes from the **Employees** permissions of your role, set in **HR**, **Settings**, **Roles & permissions**.

- **View** lets you open the list and profiles.
- **Add** lets you create crew members.
- **Edit** lets you edit, mark inactive or active, and record a resignation.
- **Delete** lets you delete a crew member.
- **Grant / revoke login** is needed, together with **Edit**, to set or change a login email.
- **View compensation (salary)** lets you see salary figures. Without it the **Compensation** section shows **Restricted**. The account owner always sees it.

See [Users and roles](/help-center/users-and-roles) to change what a role can do.
