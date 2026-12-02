import { type FormHTMLAttributes, type ReactNode } from 'react';
import { ButtonGroup } from '../ButtonGroup';
import { Text } from '../Text';

/*
 * Form layout (docs/patterns/Form.md). Fields stack in one column 20px apart
 * (rule/form-field-gap-20), the form takes 6 of the stage's 12 columns
 * (--form-max-width; full width below 1180px), and the actions come last in a
 * footer ButtonGroup: ghost Cancel, then the primary (rule/btn-footer-group).
 *
 * Select, Autocomplete and DatePicker fields are never wider than 3 grid
 * columns (owner rule): half of a 6-column form, a quarter of a full-width
 * one. The form is a size container and `.pxl-form` caps them in CSS, so no
 * form has to remember it. Fields inside tables are left alone.
 *
 *   <FormLayout onSubmit={…}>
 *     <FormSection title="Ingredient info">
 *       <FormControl label="Name">…</FormControl>
 *       <FormRow>{two fields side by side, only when asked}</FormRow>
 *     </FormSection>
 *     <FormActions>
 *       <Button variant="ghost">Cancel</Button>
 *       <Button type="submit">Save</Button>
 *     </FormActions>
 *   </FormLayout>
 */

export interface FormLayoutProps extends FormHTMLAttributes<HTMLFormElement> {
  /** A form beside something else (a preview, a side panel) may take the whole width. */
  isFullWidth?: boolean;
  children: ReactNode;
}

export function FormLayout({ isFullWidth = false, className, style, children, ...rest }: FormLayoutProps) {
  return (
    <form
      noValidate
      {...rest}
      className={['pxl-form', className].filter(Boolean).join(' ')}
      data-full-width={isFullWidth || undefined}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--mp-spacing-8)',
        maxWidth: isFullWidth ? undefined : 'var(--form-max-width)',
        ...style,
      }}
    >
      {children}
    </form>
  );
}

/** A titled group of fields (h2: the page title is the one h1). */
export function FormSection({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    // 12px under the title (app-wide rule), 20px between fields.
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--mp-spacing-3)' }}>
      {title ? (
        <Text as="h2" size="h2" weight="semiBold">
          {title}
        </Text>
      ) : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--mp-spacing-5)' }}>{children}</div>
    </section>
  );
}

/** Two (or more) fields on one row, 24px apart — only where the design pairs them. */
export function FormRow({ children, columns = 2 }: { children: ReactNode; columns?: number }) {
  return (
    <div
      className="pxl-form-row"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gap: 'var(--mp-spacing-6)',
        alignItems: 'start',
      }}
    >
      {children}
    </div>
  );
}

/** The form's last row: ghost Cancel then the primary, right-aligned. */
export function FormActions({ children }: { children: ReactNode }) {
  return <ButtonGroup footer>{children}</ButtonGroup>;
}
