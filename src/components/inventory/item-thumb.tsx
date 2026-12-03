import { Avatar } from "@/pixel";
import { Image as ImageIcon } from "@/pixel/icons";

/**
 * An item's photo (products, prep items for sale). Without one: a gray
 * placeholder with an image icon, never initials. Square (product photos are
 * square; only people's avatars are round).
 */
export function ItemThumb({ src, name, size = "lg" }: { src: string | null | undefined; name: string; size?: "md" | "lg" | "xl" }) {
  return (
    <Avatar
      src={src ?? undefined}
      alt={name}
      icon={<ImageIcon size={size === "xl" ? 24 : 16} aria-hidden="true" />}
      color="gray"
      size={size}
      variant="square"
    />
  );
}
