"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ActionsMenu,
  Banner,
  Button,
  ButtonGroup,
  DeleteConfirmModal,
  FormControl,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Text,
  Tooltip,
  toast,
} from "@/pixel";
import { Plus, Trash2 } from "@/pixel/icons";
import { createSupplier, updateSupplier, deleteSupplier } from "@/app/actions/suppliers";
import type { SupplierWithPics } from "@/lib/supabase/types";

type PicRow = { key: string; name: string; whatsapp: string };

const NAME_MAX = 120;

function blankRow(): PicRow {
  return { key: crypto.randomUUID(), name: "", whatsapp: "" };
}

/** New (supplier omitted) or edit a supplier and its PICs, in a Pixel Modal. */
export function SupplierFormDialog({
  open,
  onOpenChange,
  supplier,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplier?: SupplierWithPics | null;
}) {
  return (
    <Modal isOpen={open} onClose={() => onOpenChange(false)} size="md">
      {/* Content unmounts when closed, so the form re-initializes on every open. */}
      {open && (
        <SupplierForm
          key={supplier?.id ?? "new"}
          supplier={supplier ?? null}
          onDone={() => onOpenChange(false)}
        />
      )}
    </Modal>
  );
}

function SupplierForm({
  supplier,
  onDone,
}: {
  supplier: SupplierWithPics | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(supplier?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pics, setPics] = useState<PicRow[]>(() =>
    supplier?.supplier_pics.length
      ? supplier.supplier_pics.map((p) => ({
          key: p.id,
          name: p.name,
          whatsapp: p.whatsapp ?? "",
        }))
      : [blankRow()],
  );

  function updatePic(key: string, patch: Partial<PicRow>) {
    setPics((rows) => rows.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  }

  function submit() {
    if (!name.trim()) {
      setNameError("You must fill in supplier name");
      return;
    }
    setServerError(null);
    const payload = {
      name: name.trim(),
      pics: pics
        .filter((p) => p.name.trim())
        .map((p) => ({ name: p.name.trim(), whatsapp: p.whatsapp.trim() })),
    };
    start(async () => {
      const res = supplier ? await updateSupplier(supplier.id, payload) : await createSupplier(payload);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(supplier ? "Changes saved" : "Supplier added");
      onDone();
      router.refresh();
    });
  }

  return (
    <ModalContent>
      <ModalHeader>
        {supplier ? "Edit supplier" : "New supplier"}
        <ModalCloseButton />
      </ModalHeader>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <FormControl
              label="Supplier name"
              htmlFor="sup-name"
              isRequired
              maxLength={NAME_MAX}
              valueLength={name.length}
              isInvalid={!!nameError}
              errorMessage={nameError}
            >
              <Input
                id="sup-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(null);
                }}
                maxLength={NAME_MAX}
                isInvalid={!!nameError}
                isFullWidth
              />
            </FormControl>

            <FormControl label="PIC">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
                {pics.map((p, i) => (
                  <div key={p.key} style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Input
                        aria-label={`PIC name ${i + 1}`}
                        value={p.name}
                        onChange={(e) => updatePic(p.key, { name: e.target.value })}
                        maxLength={80}
                        isFullWidth
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Input
                        aria-label={`WhatsApp number ${i + 1}`}
                        value={p.whatsapp}
                        onChange={(e) => updatePic(p.key, { whatsapp: e.target.value })}
                        inputMode="tel"
                        maxLength={30}
                        isFullWidth
                      />
                    </div>
                    <Tooltip content="Remove PIC">
                      <Button
                        type="button"
                        variant="ghost"
                        iconOnly
                        aria-label={`Remove PIC ${i + 1}`}
                        onClick={() => setPics((rows) => rows.filter((r) => r.key !== p.key))}
                      >
                        <Icon size="sm">
                          <Trash2 />
                        </Icon>
                      </Button>
                    </Tooltip>
                  </div>
                ))}
                {pics.length > 0 && (
                  <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
                    Name, then WhatsApp number.
                  </Text>
                )}
                <div>
                  <Button type="button" variant="secondary" onClick={() => setPics((rows) => [...rows, blankRow()])}>
                    Add PIC
                  </Button>
                </div>
              </div>
            </FormControl>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
            <Button type="submit" isLoading={pending}>
              {supplier ? "Save changes" : "Save"}
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </form>
    </ModalContent>
  );
}

/** The title-bar / empty-state "New supplier" button with its own form modal. */
export function NewSupplierButton({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New supplier
      </Button>
      <SupplierFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

/** The supplier detail page's title-bar Actions menu: Edit, then Delete. */
export function SupplierDetailActions({ supplier }: { supplier: SupplierWithPics }) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  return (
    <>
      <ActionsMenu
        groups={[
          [{ label: "Edit", onClick: () => setEditOpen(true) }],
          [{ label: "Delete", onClick: () => setDeleteOpen(true) }],
        ]}
      />
      <SupplierFormDialog open={editOpen} onOpenChange={setEditOpen} supplier={supplier} />
      <SupplierDeleteDialog
        supplier={supplier}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        redirectAfter="/purchasing/suppliers"
      />
    </>
  );
}

export function SupplierDeleteDialog({
  supplier,
  open,
  onOpenChange,
  redirectAfter,
}: {
  supplier: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Navigate here after deleting (e.g. back to the list from the detail page). */
  redirectAfter?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);

  function close() {
    setServerError(null);
    onOpenChange(false);
  }

  function remove() {
    if (!supplier) return;
    start(async () => {
      const res = await deleteSupplier(supplier.id);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Supplier deleted");
      close();
      if (redirectAfter) router.push(redirectAfter);
      else router.refresh();
    });
  }

  return (
    <DeleteConfirmModal
      isOpen={open}
      onClose={close}
      onConfirm={remove}
      isLoading={pending}
      object={supplier?.name ?? "supplier"}
      confirmLabel="Delete supplier"
      description={
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
          {serverError && <Banner variant="danger">{serverError}</Banner>}
          <Text>Deleted supplier cannot be restored. Its PICs and ingredient links are deleted too.</Text>
        </div>
      }
    />
  );
}
