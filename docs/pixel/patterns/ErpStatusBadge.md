# StatusBadge

**Component:** the Pixel **`Badge`** (`@/components/pixel`), driven by a status
string through **one central status → intent map**.
**Purpose:** render the correct `Badge` colour + label for a given status
string, so a status colour is defined in exactly one place and never drifts
between screens.

**Rules:** `rule/badge-single-component`, `rule/badge-size-default`.

> There is no `ErpStatusBadge.vue` in this repo (this file keeps its old name
> for stable links). React has no per-status component file — the pattern is a
> small `StatusBadge` wrapper plus a `statusConfig` record, both shown below.
> Put them wherever the status is shown (e.g. `src/components/StatusBadge.tsx`).

---

## The central map + wrapper

`Badge` takes a semantic **`color`** (`BadgeColor`), not a status. Resolve the
status → `color` + label in ONE record, then render `Badge` from it. This is
`rule/badge-single-component`: one badge component, one map, colours never
drift.

```tsx
import { Badge, type BadgeColor } from '@/components/pixel';

type StatusConfig = { color: BadgeColor; label: string };

// The single source of truth for status colours. Add a status here — nowhere else.
const statusConfig: Record<string, StatusConfig> = {
  // completed = green
  paid: { color: 'completed', label: 'Paid' },
  approved: { color: 'completed', label: 'Approved' },
  active: { color: 'completed', label: 'Active' },
  completed: { color: 'completed', label: 'Completed' },
  verified: { color: 'completed', label: 'Verified' },
  success: { color: 'completed', label: 'Success' },

  // warning = yellow
  open: { color: 'warning', label: 'Open' },
  pending: { color: 'warning', label: 'Pending' },
  draft: { color: 'warning', label: 'Draft' },
  'in review': { color: 'warning', label: 'In review' },
  'on progress': { color: 'warning', label: 'On progress' },

  // critical = red
  overdue: { color: 'critical', label: 'Overdue' },
  rejected: { color: 'critical', label: 'Rejected' },
  failed: { color: 'critical', label: 'Failed' },
  expired: { color: 'critical', label: 'Expired' },
  error: { color: 'critical', label: 'Error' },

  // announcement = gray / neutral (Pixel's neutral badge — NOT information)
  closed: { color: 'announcement', label: 'Closed' },
  voided: { color: 'announcement', label: 'Voided' },
  inactive: { color: 'announcement', label: 'Inactive' },
  archived: { color: 'announcement', label: 'Archived' },
  cancelled: { color: 'announcement', label: 'Cancelled' },
  'not started': { color: 'announcement', label: 'Not started' },

  // information = blue
  new: { color: 'information', label: 'New' },
  beta: { color: 'information', label: 'Beta' },
  vip: { color: 'information', label: 'VIP' },
  featured: { color: 'information', label: 'Featured' },
};

export function StatusBadge({ status }: { status: string }) {
  // Case-insensitive lookup; unknown statuses fall back to blue + raw string.
  const config = statusConfig[status.toLowerCase()] ?? {
    color: 'information' as BadgeColor,
    label: status,
  };
  // No size prop — md is the default (rule/badge-size-default).
  return <Badge color={config.color}>{config.label}</Badge>;
}
```

---

## Usage

```tsx
<StatusBadge status="paid" />
<StatusBadge status="overdue" />
<StatusBadge status="draft" />
```

The `status` prop is **case-insensitive**. Unknown statuses fall back to
`color="information"` (blue) with the raw string as the label.

---

## Status → Badge colour mapping

> Pixel `Badge` has **5** `color`s and **no purple**. The **gray / neutral**
> badge is **`announcement`** (Pixel's own example uses `announcement` for
> "Inactive"). `information` is **blue**, not gray.

| `color` (`BadgeColor`) | Colour   | Statuses                                                               |
| ---------------------- | -------- | ---------------------------------------------------------------------- |
| `completed`            | green    | `paid`, `approved`, `active`, `completed`, `verified`, `success`       |
| `warning`              | yellow   | `open`, `pending`, `draft`, `in review`, `on progress`                 |
| `critical`             | red      | `overdue`, `rejected`, `failed`, `expired`, `error`                    |
| `announcement`         | **gray** | `closed`, `voided`, `inactive`, `archived`, `cancelled`, `not started` |
| `information`          | blue     | `new`, `beta`, `vip`, `featured`                                       |

`BadgeColor` = `'information' | 'completed' | 'warning' | 'critical' | 'announcement'`.

---

## Adding a new status

Add ONE entry to `statusConfig` — never map a status to a colour inline at a
call site, and never build a second badge wrapper (`rule/badge-single-component`):

```tsx
refunded: { color: 'information', label: 'Refunded' },
```

---

## Rules carried

- **`rule/badge-single-component`** — status colour uses the Pixel `Badge` with a
  semantic intent, resolved through ONE central map (`statusConfig`) so colours
  never drift. Don't hand-map a status to a colour inline, or build a second
  badge wrapper.
- **`rule/badge-size-default`** — always the default badge size. Don't pass
  `size` to `Badge` inside `StatusBadge`.

---

## Verbal shorthand

| User says             | What to do                                                                            |
| --------------------- | ------------------------------------------------------------------------------------- |
| "add [X] status"      | Add one entry to `statusConfig`                                                       |
| "change [X] to green" | Change that entry's `color` to `completed`                                            |
| "show [X] sub-label"  | In the page component, not `StatusBadge` — render your own text below `<StatusBadge>` |
