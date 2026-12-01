"use client";

import { useState } from "react";
import { Button } from "../Button";
import { Checkbox } from "../Checkbox";
import { Icon } from "../Icon";
import { Popover } from "../Popover";
import { Tooltip } from "../Tooltip";
import { TableProperties } from "../icons";
export type ColumnDef = { key: string; label: string; defaultHidden?: boolean };

type Props = {
  columns: ColumnDef[];
  isVisible: (key: string) => boolean;
  toggle: (key: string) => void;
};

/**
 * Column settings for a list table (the filter bar's right group, ERP index
 * format): a 36px icon button with a tooltip (rule/btn-icon-36,
 * rule/btn-icon-tooltip) opening a Popover of column checkboxes.
 */
export function ColumnsMenu({ columns, isVisible, toggle }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      trigger={
        <Tooltip content="Column settings" placement="bottom">
          <Button
            variant="secondary"
            iconOnly
            aria-label="Column settings"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon size="sm">
              <TableProperties />
            </Icon>
          </Button>
        </Tooltip>
      }
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--mp-spacing-3)",
          padding: "var(--mp-spacing-3) var(--mp-spacing-4)",
        }}
      >
        {columns.map((c) => (
          <Checkbox
            key={c.key}
            label={c.label}
            checked={isVisible(c.key)}
            onChange={() => toggle(c.key)}
          />
        ))}
      </div>
    </Popover>
  );
}
