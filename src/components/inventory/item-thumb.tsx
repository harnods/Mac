import { Avatar } from "@/pixel";
import { Image as ImageIcon } from "@/pixel/icons";

/**
 * An item's photo (products, prep items for sale). Without one: a gray
 * placeholder with an image icon, never initials.
 */
export function ItemThumb({ src, name, size = "lg" }: { src: string | null | undefined; name: string; size?: "md" | "lg" | "xl" }) {
  return (
    <Avatar
      src={src ?? undefined}
      alt={name}
      icon={<ImageIcon size={size === "xl" ? 24 : 16} aria-hidden="true" />}
      color="gray"
      size={size}
    />
  );
}

/** An item's photo at 240×240 (the detail page); a gray image placeholder without one. */
export function ItemPhoto({ src, name }: { src: string | null | undefined; name: string }) {
  const box = {
    width: 240,
    height: 240,
    flexShrink: 0,
    borderRadius: "var(--pxl-radius-lg)",
    overflow: "hidden",
    background: "var(--mp-colors-background-neutral-subtle)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "var(--mp-colors-text-secondary)",
  } as const;
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- storage URLs, sized by CSS
    <img src={src} alt={name} style={{ ...box, objectFit: "cover" }} />
  ) : (
    <div style={box} role="img" aria-label={`${name}: no photo`}>
      <ImageIcon size={48} aria-hidden="true" />
    </div>
  );
}

