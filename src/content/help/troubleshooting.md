---
title: Troubleshooting
description: Fixes for common problems such as sign-in errors, the No access screen, missing menus, crew who cannot clock in, failed uploads and duplicate names.
---
# Troubleshooting

## What this page is

Each section below is one problem, with what you see on screen and what to do about it. Messages are quoted as they appear in the app. Some crew app messages are in Bahasa Indonesia. For general questions, see the [FAQ](/help-center/faq).

## You cannot sign in

**What you see**

A red message above the sign-in form after you select **Sign in**, or "You must fill in email" or "You must fill in password" under a field.

**What to do**

1. Check the email for typos. You sign in with the login email, which can differ from your contact email.
2. Check the password. Select **Show** in the field to see what you typed.
3. If you forgot the password, ask someone with the **Manage roles** permission to reset it: **HR**, **Settings**, **Users**, the actions menu on your row, **Reset password**. See [Users and roles](/help-center/users-and-roles).
4. If you are the account owner and cannot get in, contact Superp. The owner's password cannot be reset from the **Users** page.

## "This account is no longer active"

**What you see**

"This account is no longer active. Ask an admin if you think this is a mistake."

**What to do**

This appears in two cases:

- **Access was revoked** on the **Users** page. For a user who is not crew, add them again with **New user** and the same email. For crew, open their crew profile and select **Grant access**.
- **The crew has left.** A crew who resigned and is past their last day, or who is marked inactive, can no longer sign in. If that was a mistake, open the crew in **HR**, **Crew**, select **Actions**, then **Mark as active**. See [Crew](/help-center/crew).

## The "No access" screen after signing in

**What you see**

A full-page message: "Your account doesn't have access to any app yet. Ask an admin to grant you access." You are signed out automatically and can select **Back to sign in**.

**What to do**

The account is not crew, and its role cannot use the back office. Ask someone with **Manage roles** to do one of these:

1. Change the user's role to one with back-office access: **HR**, **Settings**, **Users**, then the **Role** column.
2. Or open the role under **Roles & permissions** and turn **Back office** on.

## A page says "No access" or "You don't have permission to view the data"

**What you see**

- "No access" with "Your role can't manage roles. Ask an admin for access." on **Users** or **Roles & permissions**.
- "No access" on the Attendance report.
- "You don't have permission to view the data" in place of a list.

**What to do**

Your role lacks a permission. Ask someone with **Manage roles** to open your role and tick it:

- **Users** and **Roles & permissions** need **Manage roles** in the **Settings** row.
- A list that shows "You don't have permission to view the data" needs **View** for that module. This happens when a role has **Add** without **View**.

## A menu item is missing

**What you see**

A page your colleagues use does not appear in your left menu, or **HR** is missing from the rail.

**What to do**

1. Check the role. A menu item is hidden when the role cannot view or add in that module. **HR** appears in the rail only for roles with **View** or **Add** under **Employees**.
2. A Super admin can confirm this with **View as** in the account menu, then fix the role's permissions.
3. If **Recruitment** or the **Telegram** page under Purchasing is missing for everyone, including the owner, the module is off. These are add-ons. Ask Superp to turn them on.

## Crew cannot clock in

**What you see**

A message in the crew app when the crew taps clock in. Find the message below.

**What to do**

- **"Clock in/out hanya bisa saat terhubung ke wifi toko."** The phone is not on the store network. Have the crew connect to the store wifi. If they are on it and it still fails, your internet address may have changed: in **HR**, select **Settings**, **Attendance** and update **IP address or CIDR range** under **Allowed network**.
- **"Aktifkan izin lokasi (GPS) untuk clock in/out."** The phone did not share its location. Have the crew allow location access for the browser and try again.
- **A message that the crew is some metres from the store.** The phone is outside the allowed radius. Have the crew move closer. If they are inside the cafe, check **Latitude**, **Longitude** and **Radius** under **GPS location** in the attendance settings.
- **"Clock in paling awal jam ..." or "Clock in paling akhir jam ..."** The crew is outside the clock-in window. Adjust **From** and **Until** under **Limit clock-in time**, or add the attendance record yourself.
- **"Kamu tidak dijadwalkan kerja hari ini."** The crew has no working shift on today's schedule. Add the shift in [Schedule](/help-center/schedule), then have them try again.
- **"No crew profile linked to this account."** The login is a user who is not crew, so there is nothing to clock in to.

See [Attendance](/help-center/attendance) for the settings and for adding a record by hand, and [Crew app](/help-center/crew-app) for the crew's side.

## An upload fails

**What you see**

A message under the upload field, such as "This file type is not supported", "Image must be under 5MB" or "Photo cannot exceed 10 MB".

**What to do**

Check the file against the limits:

- **Logo** in General settings: PNG or SVG, up to 5MB.
- **Item or product photo**: PNG, JPEG or WebP, up to 5MB.
- **Crew photo**: PNG, JPG or WebP, up to 10MB.
- **Applicant photo** on the job application form: an image, up to 2MB.
- **Applicant résumé** on the job application form: PDF only, up to 2MB.

Convert or resize the file, then upload it again.

## A name or email is already in use

**What you see**

A message such as "Station already exists", "Unit already exists", "Supplier already exists", "Payment method already exists", "Another item already has this SKU.", "Another role already has this name" or "That login email is already in use."

**What to do**

1. Search the list for the existing record. It may be spelled slightly differently or sit on another page of the list.
2. Use the existing record, or choose a different name.
3. For emails: each email can belong to one login only. If the email belonged to a user whose access was revoked, add that user again from **Users** with **New user** to give their login back.
