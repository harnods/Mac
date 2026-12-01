#!/usr/bin/env bash
# Run pixel-police (scripts/pixel-police.sh, from the Pixel React reference app)
# over the given .tsx files, or over every Pixel-migrated surface by default.
# Usage: bash scripts/pixel-check.sh [file ...]
set -uo pipefail
cd "$(dirname "$0")/.."
FILES=("$@")
if [ ${#FILES[@]} -eq 0 ]; then
  FILES=(
    "src/app/(app)/layout.tsx"
    "src/app/(app)/loading.tsx"
    "src/app/(app)/inventory/[itemType]/page.tsx"
    "src/app/(app)/inventory/[itemType]/[id]/page.tsx"
    "src/app/(app)/inventory/[itemType]/[id]/edit/page.tsx"
    "src/app/(app)/inventory/[itemType]/new/page.tsx"
    "src/app/(app)/not-found.tsx"
    src/components/inventory/item-detail-actions.tsx
    src/components/shell/*.tsx
    src/components/inventory/items-filter.tsx
    src/components/inventory/item-bulk-table.tsx
    src/components/inventory/item-table-row.tsx
    src/components/inventory/qty-text.tsx
    src/components/inventory/item-delete-dialog.tsx
    src/components/inventory/quick-adjust-dialog.tsx
    src/components/inventory/import-items-button.tsx
    src/components/purchasing/add-supplier-dialog.tsx
    src/components/ui/columns-menu.tsx
    src/components/clear-data-dialog.tsx
    src/components/view-as-banner.tsx
    src/components/orders/order-shift-sidebar.tsx
  )
fi
status=0
for f in "${FILES[@]}"; do
  out=$(printf '{"tool_input":{"file_path":"%s"}}' "$PWD/$f" | bash scripts/pixel-police.sh 2>&1)
  code=$?
  if [ $code -ne 0 ] || [ -n "$out" ]; then
    echo "── $f"
    echo "$out"
    status=1
  fi
done
[ $status -eq 0 ] && echo "pixel-police: clean (${#FILES[@]} files)"
exit $status
