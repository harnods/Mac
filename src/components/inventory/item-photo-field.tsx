"use client";

import { useState } from "react";
import { Dropzone, FormControl, Text, Upload } from "@/pixel";
import { createClient } from "@/lib/supabase/client";
import { tenantUploadPath } from "@/lib/supabase/tenant-path";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = "image/png,image/jpeg,image/webp";
const IMAGE_HELP = "PNG, JPEG, or WebP, up to 5MB.";

/**
 * Check and upload an item image to the "product-images" bucket (in the
 * tenant's folder). Returns the public URL, or the error to show.
 */
export async function uploadItemImage(
  file: File,
  folder: string,
  accept = IMAGE_TYPES,
  helpText = IMAGE_HELP,
): Promise<{ url: string } | { error: string }> {
  if (!file.type.startsWith("image/")) return { error: "Select an image file" };
  if (!accept.split(",").includes(file.type)) return { error: `This file type is not supported. ${helpText}` };
  if (file.size > MAX_IMAGE_BYTES) return { error: "Image must be under 5MB" };
  const supabase = createClient();
  const ext = file.name.split(".").pop() || "jpg";
  let path: string;
  try {
    path = await tenantUploadPath(supabase, `${folder}/${Date.now()}.${ext}`);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not upload the image" };
  }
  const { error } = await supabase.storage.from("product-images").upload(path, file, { upsert: true });
  if (error) return { error: error.message };
  return { url: supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl };
}

/**
 * The photo field of the item forms: a Pixel Dropzone that uploads the picked
 * image to the "product-images" bucket and previews it, with the file-type /
 * size / upload errors shown under the field.
 */
export function ItemPhotoField({
  imageUrl,
  onChange,
  folder,
  accept = IMAGE_TYPES,
  helpText = IMAGE_HELP,
  onUploadingChange,
  compact = false,
  plain = false,
  label = "Photo",
  previewFit = "cover",
}: {
  imageUrl: string | null;
  onChange: (url: string | null) => void;
  /** Storage folder for the upload: the item id, or a fresh id for a new item. */
  folder: string;
  accept?: string;
  helpText?: string;
  onUploadingChange?: (uploading: boolean) => void;
  /** A fixed 120×120 photo box beside the form (like the crew photo), not a full-width dropzone. */
  compact?: boolean;
  /** A plain file field (Choose file); the photo shows under it once uploaded. */
  plain?: boolean;
  /** The field label: "Photo" for items, "Logo" for the business logo. */
  label?: string;
  /** How the plain preview fits its box: a logo is shown whole ("contain"). */
  previewFit?: "cover" | "contain";
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setBusy(busy: boolean) {
    setUploading(busy);
    onUploadingChange?.(busy);
  }

  async function upload(files: File[]) {
    const file = files[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    const result = await uploadItemImage(file, folder, accept, helpText);
    setBusy(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    onChange(result.url);
  }

  if (plain) {
    const fileName = imageUrl ? decodeURIComponent(imageUrl.split("/").pop() ?? "photo") : undefined;
    return (
      <FormControl label={label} isInvalid={!!error} errorMessage={error}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          {/* The caption sits right under the file field; the preview after it. */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
            <Upload
              accept={accept}
              onFilesSelected={upload}
              onClear={() => onChange(null)}
              fileName={fileName}
              isLoading={uploading}
              isInvalid={!!error}
            />
            {helpText && (
              <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
                {helpText}
              </Text>
            )}
          </div>
          {imageUrl && !uploading && (
            // The preview appears only once a photo is uploaded.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={label}
              style={{
                width: 120,
                height: 120,
                objectFit: previewFit,
                borderRadius: "var(--pxl-radius-md)",
                border: "var(--mp-border-widths-sm) solid var(--mp-colors-border-default)",
              }}
            />
          )}
        </div>
      </FormControl>
    );
  }

  return (
    <FormControl
      label={label}
      helpText={uploading ? "Uploading…" : helpText}
      isInvalid={!!error}
      errorMessage={error}
    >
      <Dropzone
        accept={accept}
        isDisabled={uploading}
        isInvalid={!!error}
        onFilesSelected={upload}
        preview={imageUrl ? { url: imageUrl, name: label } : null}
        onClearPreview={() => onChange(null)}
        shape={compact ? "avatar" : undefined}
        placeholder={compact ? (uploading ? "Uploading…" : "Upload photo") : "Drag & drop a photo, or click to browse"}
      />
    </FormControl>
  );
}
