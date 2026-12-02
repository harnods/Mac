'use client';

import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { UploadCloud, X } from './icons';

export interface DropzoneProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  preview?: { url: string; name: string } | null;
  onClearPreview?: () => void;
  placeholder?: ReactNode;
  /**
   * `avatar`: a fixed 120×120 box for a profile photo, the photo cropped to
   * fill it (Pixel's avatar preview shape). Default: full width, the preview
   * fitted inside.
   */
  shape?: 'default' | 'avatar';
}

/**
 * Does a dropped file satisfy the `accept` filter? Mirrors the semantics the
 * browser applies to `<input accept>`: comma-separated list of extensions
 * (`.pdf`), exact MIME types (`application/pdf`), or wildcard MIME (`image/*`).
 */
function fileMatchesAccept(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

/**
 * React port of Pixel 3's `MpDropzone`
 * (`@mekari/pixel3-theme/src/recipes/dropzone.ts`, `data-variant=default`,
 * `_nextTheme` branch). The real recipe also has `avatar`/`logo`/`product`
 * preview-box shapes — not ported, same trimming rationale as `Upload`'s
 * comment on this file.
 */
export function Dropzone({
  onFilesSelected,
  accept,
  multiple = false,
  isDisabled = false,
  isInvalid = false,
  preview,
  onClearPreview,
  placeholder = 'Drag & drop a file, or click to browse',
  shape = 'default',
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  // Depth counter so the drag highlight doesn't flicker as the pointer crosses
  // child elements (each child fires its own dragenter/dragleave).
  const dragDepth = useRef(0);

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    dragDepth.current = 0;
    setIsDragOver(false);
    if (isDisabled) return;
    let files = Array.from(e.dataTransfer.files);
    // Apply the same `accept` filter the file input enforces on click-to-
    // browse — drag-and-drop bypasses the native check, so do it here.
    if (accept) files = files.filter((file) => fileMatchesAccept(file, accept));
    if (files.length > 0) onFilesSelected(files);
  }

  return (
    <div className={shape === 'avatar' ? 'pxl-dropzone pxl-dropzone--avatar' : 'pxl-dropzone'}>
      <div
        className="pxl-dropzone__wrapper"
        data-invalid={isInvalid}
        data-disabled={isDisabled}
        data-drag-over={isDragOver}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        onClick={() => !isDisabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isDisabled) inputRef.current?.click();
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          if (isDisabled) return;
          dragDepth.current += 1;
          setIsDragOver(true);
        }}
        onDragOver={(e) => {
          // Required so the element is a valid drop target (fires the drop).
          e.preventDefault();
        }}
        onDragLeave={() => {
          dragDepth.current -= 1;
          if (dragDepth.current <= 0) {
            dragDepth.current = 0;
            setIsDragOver(false);
          }
        }}
        onDrop={handleDrop}
      >
        {preview ? (
          <div className="pxl-dropzone__preview">
            <img src={preview.url} alt={preview.name} className="pxl-dropzone__preview-image" />
          </div>
        ) : (
          <div className="pxl-dropzone__box">
            <UploadCloud size={24} aria-hidden="true" className="pxl-dropzone__box-icon" />
            <span className="pxl-dropzone__box-label">{placeholder}</span>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          className="pxl-shared__hidden"
          accept={accept}
          multiple={multiple}
          disabled={isDisabled}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length > 0) onFilesSelected(files);
            e.target.value = '';
          }}
        />
      </div>
      {preview && onClearPreview && (
        <button
          type="button"
          className="pxl-dropzone__clear"
          onClick={(e) => {
            e.stopPropagation();
            onClearPreview();
          }}
          aria-label="Remove file"
        >
          <X size={12} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
