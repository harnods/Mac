# Toast

Use a toast for short, non-blocking feedback **after** a user action —
confirming a success or surfacing neutral info. It is never the place for
form/field validation.

Component / runtime:

- the Pixel `Toast` (`@/components/pixel`) is **presentational only** — it renders
  the pill, the variant icon, and the label; visibility, positioning and
  auto-dismiss are the host's own state;
- one toast host is **mounted exactly once at the app root** (`src/App.tsx` renders
  `<Toast toasts={…} onDismiss={…} />`), fed by the `useNotification()` hook;
- feature code never renders a toast directly — it calls `notify(...)` from
  `useNotification()` (passed down as a prop, e.g. `notify` on panels);
- do not hand-roll a snackbar `<div>` or pull in another toast library
  (`rule/toast-use-pixel-toast`).

```tsx
import { useNotification } from '@/hooks/useNotification';

function Example() {
  const { notify } = useNotification();

  // notify(type, message, action?, autoDismissMs?)
  const onSaved = () => notify('success', 'Warehouse saved.');

  return /* … */;
}
```

`ToastType` (`src/api/types.ts`) is `'success' | 'error' | 'info'` — the variants
the library ships. The presentational Pixel `Toast` accepts
`variant?: ToastVariant` (`'success' | 'error' | 'greeting'`) and its children as
the label; the app host maps each queued `ToastType` to that component.

---

## Variants

| Variant   | Use for                                                       | Icon                               |
| --------- | ------------------------------------------------------------- | ---------------------------------- |
| `success` | A user action completed successfully                          | Pixel toast's default success icon |
| `info`    | Neutral, non-blocking information the user didn't have to fix | none / Pixel info treatment        |
| `error`   | A **system/async failure** the user can't correct at a field  | Pixel toast's default error icon   |

`rule/toast-success-only` — use a toast to confirm **success** or surface
**neutral info**. The **`error`** variant is reserved for **system/async
failures** (a request threw, a background job failed) that the user cannot fix at
a specific field. A **form/field validation** error is **never** a toast — see
["When not to use a toast"](#when-not-to-use-a-toast).

Icons come from the Pixel `Toast` component by variant. Do not override the icon,
and do not put an emoji or raw `<svg>` inside toast content
(`rule/icon-pixel-library`).

---

## Copy

Toast copy follows the **UXW copy library** (`rule/copy-uxw-library`). When exact
UXW copy is not available in the repo, use the fallback patterns below and confirm
with UXW before shipping production copy.

Copy format:

- short and contextual;
- object / context first, then action;
- past tense for success;
- sentence case;
- usually 2–4 words;
- no long operational explanation in the title.

### Success

Use a short result statement: `{Context object} {past-tense action}.`

| Action          | Pattern                                                   | Example                                      |
| --------------- | --------------------------------------------------------- | -------------------------------------------- |
| Create          | `{Context object} created.`                               | `Skill created.`                             |
| Save draft      | `{Context object} draft saved.`                           | `Prompt draft saved.`                        |
| Save / update   | `{Context object} saved.` / `{Context object} updated.`   | `Settings saved.` / `System prompt updated.` |
| Approve         | `{Context object} approved.`                              | `Request approved.`                          |
| Archive         | `{Context object} archived.`                              | `Company archived.`                          |
| Delete / remove | `{Context object} deleted.` / `{Context object} removed.` | `Member removed.`                            |

Keep the success title concise. Most success toasts should be title-only; add
extra context only when the result genuinely needs it.

### Error (system / async only)

Use a clear reason plus, when useful, a recovery instruction. Error copy can be
slightly more explicit than success copy because the user needs to know what
happened.

| Case                   | Pattern                              | Example                     |
| ---------------------- | ------------------------------------ | --------------------------- |
| Request failed         | `{Object/action} failed.` + recovery | `Import failed. Try again.` |
| Not allowed / conflict | `{Reason}.` + optional next step     | `Already assigned.`         |

Do not use "coming soon" as toast copy for production UI. If an action is not
available, remove the action or use a UXW-approved state/copy.

---

## Actions & dismissal

`notify(type, message, action?, autoDismissMs?)`:

- `action?` — an optional `ToastAction` (label + handler) rendered inline; use it
  for a single follow-up like **Undo** or **View**.
- `autoDismissMs?` — success/info default to auto-dismiss (`5000ms`); **`error`
  defaults to staying until dismissed** (`0`), so a failure isn't missed.

Inside the pill, use `Text` for the label and `TextLink` for an inline link;
never build a bespoke label element.

---

## When not to use a toast

- **Field-level validation with a visible field** → render the error **inline**
  below the field (`rule/form-errors-inline`, `rule/field-invalid-caption`), not
  as a toast. The `error` toast variant is for system/async failures only
  (`rule/toast-success-only`).
- **Multi-row / form validation the user must inspect** → inline error near the
  affected area.
- **Critical confirmation or blocking explanation** → a `Modal`.
- **Long instructions** → inline `Text`, not a toast.

---

## Checklist

- [ ] Feedback goes through `notify(...)` from `useNotification()`; the Pixel
      `Toast` host is mounted once at the app root (`rule/toast-use-pixel-toast`).
- [ ] Variant is `success` / `info` for confirmations, `error` only for a
      system/async failure (`rule/toast-success-only`).
- [ ] Form/field validation is **inline**, never a toast
      (`rule/form-errors-inline`).
- [ ] Icon is not overridden; it comes from the Pixel `Toast` by variant
      (`rule/icon-pixel-library`).
- [ ] Copy follows the UXW library or the fallback patterns above
      (`rule/copy-uxw-library`).
- [ ] Toast is non-blocking and short.
      </content>
      </invoke>
