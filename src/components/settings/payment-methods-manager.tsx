"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  RowActions,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  toast,
  usePagedRows,
  useTableSort,
  FilterBar,
  UrlSearchInput,
  EmptyState,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { createPaymentMethod, updatePaymentMethod, deletePaymentMethod } from "@/app/actions/payment-methods";

type Method = { id: string; name: string };

const NAME_MAX = 60;

/**
 * Create / rename a payment method (one Name field). Errors stay inline:
 * the field error under the field, a server error in a danger Banner.
 */
function PaymentMethodModal({
  isOpen,
  onClose,
  method,
}: {
  isOpen: boolean;
  onClose: () => void;
  /** Set to rename an existing method; leave out to create one. */
  method?: Method;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(method?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const isEdit = !!method;

  function close() {
    setName(method?.name ?? "");
    setError(null);
    setServerError(null);
    onClose();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("You must fill in name");
      return;
    }
    start(async () => {
      const res = isEdit
        ? await updatePaymentMethod(method.id, { name })
        : await createPaymentMethod({ name });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Changes saved" : "Payment method added");
      setName(isEdit ? name : "");
      setError(null);
      setServerError(null);
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={isOpen} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          {isEdit ? "Edit payment method" : "New payment method"}
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={submit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl
                label="Name"
                htmlFor={isEdit ? "pm-edit-name" : "pm-name"}
                isRequired
                maxLength={NAME_MAX}
                valueLength={name.length}
                isInvalid={!!error}
                errorMessage={error}
                helpText="For example EDC Bank Mandiri, QRIS or Cash."
              >
                <Input
                  id={isEdit ? "pm-edit-name" : "pm-name"}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  maxLength={NAME_MAX}
                  isInvalid={!!error}
                  isFullWidth
                  autoFocus
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={pending}>
                {isEdit ? "Save changes" : "Save"}
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

/** "New payment method" — the title-bar primary, or the empty state's secondary. */
export function NewPaymentMethodButton({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New payment method
      </Button>
      <PaymentMethodModal isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function PaymentMethodsTable({
  methods,
  canEdit,
  canDelete,
}: {
  methods: Method[];
  canEdit: boolean;
  canDelete: boolean;
}) {
  const hasActions = canEdit || canDelete;
  const q = (useSearchParams().get("q") ?? "").trim().toLowerCase();
  const filtered = methods.filter((m) => m.name.toLowerCase().includes(q));
  const { rows: sorted, sortHead } = useTableSort(filtered, { name: { type: "text", value: (m) => m.name } });
  const { pageRows, pagination } = usePagedRows(sorted);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState<Method | null>(null);
  const [del, setDel] = useState<Method | null>(null);

  function remove() {
    if (!del) return;
    start(async () => {
      const res = await deletePaymentMethod(del.id);
      if (!res.ok) {
        // No field to show it next to: the delete itself failed.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Payment method deleted");
      setDel(null);
      router.refresh();
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      <FilterBar right={<UrlSearchInput label="Search payment methods" />} />
      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search or filter."
          action={
            <Button variant="secondary" href="/settings/payment-methods">
              Clear all filters
            </Button>
          }
        />
      ) : (
      <div>
        <Table packed="beforeLast">
          <TableHead>
            <TableRow>
              <TableHeaderCell>{sortHead("name", "Name")}</TableHeaderCell>
              {hasActions && <TableHeaderCell aria-label="Actions" />}
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((m) => (
              <TableRow key={m.id}>
                <TableCell>{m.name}</TableCell>
                {hasActions && (
                  <TableCell align="right">
                    <RowActions
                      label={`Actions for ${m.name}`}
                      groups={[
                        [{ label: "Edit", onClick: () => setEdit(m), hidden: !canEdit }],
                        [{ label: "Delete", onClick: () => setDel(m), hidden: !canDelete }],
                      ]}
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {pagination}
      </div>
      )}

      {edit && <PaymentMethodModal key={edit.id} isOpen method={edit} onClose={() => setEdit(null)} />}

      <DeleteConfirmModal
        isOpen={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        isLoading={pending}
        object="payment method"
        description={`Deleted payment method cannot be restored. Existing sales entries keep "${del?.name ?? ""}" as their recorded payment name.`}
      />
    </div>
  );
}
