'use client';

import { useRef, type ChangeEvent, type ReactNode } from 'react';
import { X, Loader2 } from './icons';
import { Tooltip } from './Tooltip';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../../data/pixelIconBase';

export interface UploadProps {
  onFilesSelected: (files: File[]) => void;
  onClear?: () => void;
  fileName?: string;
  accept?: string;
  isMultiple?: boolean;
  isLoading?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  isFullWidth?: boolean;
  placeholder?: string;
  loadingText?: string;
  buttonText?: string;
  className?: string;
}

/**
 * React port of Pixel 3's `MpUpload`
 * (`@mekari/pixel3-theme/src/recipes/upload.ts`,
 * docs.mekari.design/components/upload.html). The real component is a single
 * **bordered input-like control** (`root`: 1px border, radius md, bg
 * background.neutral, ~36px tall) with a compact "Choose file" button INSIDE
 * it on the left, the filename / placeholder text beside it, and a
 * `resetButton` (×) absolutely pinned right that appears on hover once a file
 * is chosen (`&[data-has-reset=true]:hover`). Prop surface mirrors the real
 * one: `button-text` ("Choose file"), `placeholder` ("No file selected"),
 * `loading-text` ("Uploading…"), plus is-loading/-disabled/-invalid/
 * -multiple/-full-width.
 */
export function Upload({
  onFilesSelected,
  onClear,
  fileName,
  accept,
  isMultiple = false,
  isLoading = false,
  isDisabled = false,
  isInvalid = false,
  isFullWidth = true,
  placeholder = 'No file selected',
  loadingText = 'Uploading...',
  buttonText = 'Choose file',
  className,
}: UploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hasReset = Boolean(fileName && onClear && !isDisabled && !isLoading);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) onFilesSelected(files);
    e.target.value = '';
  }

  return (
    <div
      className={['pxl-upload', isFullWidth && 'pxl-upload--full', className]
        .filter(Boolean)
        .join(' ')}
      data-invalid={isInvalid}
      data-disabled={isDisabled}
      data-has-reset={hasReset}
    >
      <button
        type="button"
        className="pxl-upload__button"
        disabled={isDisabled || isLoading}
        onClick={() => inputRef.current?.click()}
      >
        {isLoading && <Loader2 size={14} className="pxl-btn__spinner" aria-hidden="true" />}
        {isLoading ? loadingText : buttonText}
      </button>
      <span className="pxl-upload__text" data-empty={!fileName}>
        {fileName ?? placeholder}
      </span>
      {hasReset && (
        <button type="button" className="pxl-upload__reset" onClick={onClear} aria-label="Clear">
          <X size={16} aria-hidden="true" />
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        className="pxl-shared__hidden"
        accept={accept}
        multiple={isMultiple}
        disabled={isDisabled}
        onChange={handleChange}
      />
    </div>
  );
}

export type UploadListItemStatus = 'success' | 'error' | 'loading';

/** The file kinds we have a dedicated Pixel document icon for. */
export type UploadFileType = 'pdf' | 'image' | 'doc' | 'sheet' | 'zip' | 'file';

/** Pixel icon-library file name per kind (default `outline` variant where the
 *  icon has variants; the `*-document` badges are variant-less). */
const FILE_TYPE_ICON: Record<UploadFileType, string> = {
  pdf: 'pdf-document',
  image: 'image-document',
  doc: 'word-document',
  sheet: 'excel-document',
  zip: 'zip-outline',
  file: 'blank-outline',
};

/** Infer the file kind from a filename's extension. */
function inferFileType(name: string): UploadFileType {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'].includes(ext)) return 'image';
  if (['doc', 'docx'].includes(ext)) return 'doc';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'sheet';
  if (['zip', 'rar', '7z', 'gz', 'tar'].includes(ext)) return 'zip';
  return 'file';
}

export interface UploadListItemProps {
  title: string;
  subtitle?: ReactNode;
  status?: UploadListItemStatus;
  /** File kind → which document icon shows. Inferred from `title`'s extension
   *  when omitted. */
  fileType?: UploadFileType;
  isShowRemoveButton?: boolean;
  isShowCancelButton?: boolean;
  /** Fired by clicking the filename - the file name IS the download link. */
  onDownload?: () => void;
  onRemove?: () => void;
  onCancel?: () => void;
}

/**
 * React port of Pixel 3's `MpUploadList` (upload recipe `uploadListSlotRecipe`,
 * docs.mekari.design/components/upload.html) - one attached-file row. The
 * leading icon is the file's own document icon from the Pixel icon library
 * (PDF / Image / Doc / Sheet / Zip), top-aligned. There is no download button:
 * the filename itself is the download link. The only trailing control is an
 * icon-button `−` (`minus-circular`) to remove - always with a "Remove"
 * tooltip on hover (a "Cancel" one while still uploading).
 */
export function UploadListItem({
  title,
  subtitle,
  status = 'success',
  fileType,
  isShowRemoveButton = true,
  isShowCancelButton = true,
  onDownload,
  onRemove,
  onCancel,
}: UploadListItemProps) {
  const kind = fileType ?? inferFileType(title);
  const iconSrc = `${PIXEL_ICON_BASE}/${FILE_TYPE_ICON[kind]}.svg?v=${PIXEL_ICON_VERSION}`;

  return (
    <div className="pxl-upload-list" data-status={status}>
      {status === 'loading' ? (
        <Loader2 size={24} aria-hidden="true" className="pxl-upload-list__icon pxl-btn__spinner" />
      ) : (
        <img
          className="pxl-upload-list__icon"
          src={iconSrc}
          alt=""
          width={24}
          height={24}
          loading="lazy"
        />
      )}
      <div className="pxl-upload-list__title-wrapper">
        {onDownload ? (
          <button type="button" className="pxl-upload-list__name" onClick={onDownload}>
            {title}
          </button>
        ) : (
          <span className="pxl-upload-list__name">{title}</span>
        )}
        {subtitle && <span className="pxl-upload-list__meta">{subtitle}</span>}
      </div>
      <div className="pxl-upload-list__actions">
        {status === 'loading'
          ? isShowCancelButton &&
            onCancel && (
              <Tooltip content="Cancel">
                <button
                  type="button"
                  className="pxl-upload-list__action"
                  onClick={onCancel}
                  aria-label={`Cancel ${title}`}
                >
                  <img
                    className="pxl-upload-list__action-icon"
                    src={`${PIXEL_ICON_BASE}/minus-circular-outline.svg?v=${PIXEL_ICON_VERSION}`}
                    alt=""
                    width={20}
                    height={20}
                  />
                </button>
              </Tooltip>
            )
          : isShowRemoveButton &&
            onRemove && (
              <Tooltip content="Remove">
                <button
                  type="button"
                  className="pxl-upload-list__action"
                  onClick={onRemove}
                  aria-label={`Remove ${title}`}
                >
                  <img
                    className="pxl-upload-list__action-icon"
                    src={`${PIXEL_ICON_BASE}/minus-circular-outline.svg?v=${PIXEL_ICON_VERSION}`}
                    alt=""
                    width={20}
                    height={20}
                  />
                </button>
              </Tooltip>
            )}
      </div>
    </div>
  );
}
