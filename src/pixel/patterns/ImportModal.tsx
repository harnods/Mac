'use client';

import { useEffect, useState } from 'react';
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
} from '../Modal';
import { Button } from '../Button';
import { ButtonGroup } from '../ButtonGroup';
import { ErpDropzone } from './ErpDropzone';

/**
 * ImportModal — the file-drop import modal, a React port of envoy's generic
 * `ImportVendorInvoicesModal.vue`. The same shell everywhere you bring files
 * in (Purchase invoice import, Expenses / bank-statement OCR …): a `Modal`
 * (size md) + the shared `ErpDropzone` + a Cancel / Upload footer that only
 * appears once at least one file is staged.
 *
 * It only UPLOADS — downstream processing (OCR, matching) happens later on the
 * resulting rows. Reuse this generic component (pass `title` / `description` /
 * `initialFiles`); don't hand-roll a new import modal. A spreadsheet import
 * with a downloadable template is a stepped PAGE, not this modal.
 */
export interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (files: File[]) => void;
  title?: string;
  description?: string;
  /** Files handed off by page-level drag-and-drop; the list seeds from these. */
  initialFiles?: File[];
  accept?: string;
  formats?: string;
  maxSize?: string;
}

export function ImportModal({
  isOpen,
  onClose,
  onUpload,
  title = 'Upload vendor invoices',
  description = "Drop your vendor invoice files here. We'll upload them and scan each one into a purchase invoice.",
  initialFiles,
  accept,
  formats,
  maxSize,
}: ImportModalProps) {
  const [files, setFiles] = useState<File[]>(() => [...(initialFiles ?? [])]);

  // Reset the file list each time the modal opens — also picks up any files
  // handed off by page-level drag-and-drop via `initialFiles`. Syncing local
  // state to the open/props transition is the intended use here.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isOpen) setFiles([...(initialFiles ?? [])]);
  }, [isOpen, initialFiles]);

  function addFiles(list: FileList) {
    setFiles((current) => {
      const next = [...current];
      for (const f of Array.from(list)) {
        if (!next.some((x) => x.name === f.name)) next.push(f);
      }
      return next;
    });
  }
  function removeFile(name: string) {
    setFiles((current) => current.filter((f) => f.name !== name));
  }
  function doUpload() {
    onUpload([...files]);
    onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalContent>
        <ModalHeader>
          {title}
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div className="erp-import-modal-body">
            <p className="erp-import-modal-desc">{description}</p>
            <ErpDropzone
              id="erp-import-dropzone"
              files={files}
              accept={accept}
              formats={formats}
              maxSize={maxSize}
              onChange={addFiles}
              onRemove={removeFile}
            />
          </div>
        </ModalBody>
        {files.length > 0 && (
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" onClick={doUpload}>
                Upload
              </Button>
            </ButtonGroup>
          </ModalFooter>
        )}
      </ModalContent>
    </Modal>
  );
}
