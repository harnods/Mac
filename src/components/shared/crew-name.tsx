"use client";

import { useState, type ReactNode } from "react";
import { Avatar, Button, HoverCard, Icon, Skeleton, Text, TextLink, Tooltip, toast } from "@/pixel";
import { Copy, Smartphone } from "@/pixel/icons";
import { getCrewCard, type CrewCard } from "@/app/actions/employees";
import { waLink } from "@/lib/phone";

const secondary = { color: "var(--mp-colors-text-secondary)" };

// Loaded once per crew per page visit; every name on the page shares it.
const cache = new Map<string, Promise<CrewCard | null>>();
function load(id: string) {
  if (!cache.has(id)) cache.set(id, getCrewCard(id));
  return cache.get(id)!;
}

/**
 * A crew's name that, after a short hover (or focus), opens a card with their
 * photo, name, job position, department and phone: the phone opens WhatsApp
 * (wa.me) and can be copied. Use wherever a crew name is shown.
 */
export function CrewName({ id, name }: { id: string; name: string }) {
  const [card, setCard] = useState<CrewCard | null | undefined>(undefined);

  return (
    <HoverCard
      trigger={<span className="pxl-crewname">{name}</span>}
      onOpen={() => {
        if (card === undefined) load(id).then(setCard);
      }}
    >
      {card === undefined ? (
        <div style={{ display: "flex", gap: "var(--mp-spacing-3)", alignItems: "center" }}>
          <Skeleton width={36} height={36} borderRadius="50%" />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
            <Skeleton height={16} />
            <Skeleton height={12} width="60%" />
          </div>
        </div>
      ) : card === null ? (
        <Text style={secondary}>Crew details aren&apos;t available.</Text>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          <div style={{ display: "flex", gap: "var(--mp-spacing-3)", alignItems: "center" }}>
            <Avatar src={card.photo_url ?? undefined} alt={card.name} fallback={card.name} />
            <div style={{ minWidth: 0 }}>
              <Text as="span" weight="semiBold" style={{ display: "block" }}>
                {card.name}
              </Text>
              <Text as="span" size="body-small" style={{ display: "block", ...secondary }}>
                {card.jobPosition ?? "No job position"}
              </Text>
              <Text as="span" size="body-small" style={{ display: "block", ...secondary }}>
                {card.department ?? "No department"}
              </Text>
            </div>
          </div>
          {card.phone ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--mp-spacing-2)" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)", minWidth: 0 }}>
                <Smartphone size={16} aria-hidden="true" style={{ color: "var(--mp-colors-icon-default)", flexShrink: 0 }} />
                <TextLink href={waLink(card.phone)} target="_blank" rel="noreferrer">
                  {card.phone}
                </TextLink>
              </span>
              <Tooltip content="Copy phone number">
                <Button
                  variant="ghost"
                  iconOnly
                  aria-label="Copy phone number"
                  onClick={() => {
                    navigator.clipboard
                      .writeText(card.phone!)
                      .then(() => toast.success("Phone number copied"))
                      .catch(() => toast.error("Couldn't copy the phone number"));
                  }}
                >
                  <Icon size="sm">
                    <Copy />
                  </Icon>
                </Button>
              </Tooltip>
            </div>
          ) : (
            <Text size="body-small" style={secondary}>
              No phone number
            </Text>
          )}
        </div>
      )}
    </HoverCard>
  );
}

/**
 * A crew in a table or list: their avatar, then the name with its hover card,
 * and an optional second line under the name (job position, email). Use for
 * every cell that is about one crew.
 */
export function CrewAvatarName({
  id,
  name,
  photoUrl,
  sub,
}: {
  id: string;
  name: string;
  photoUrl?: string | null;
  sub?: ReactNode;
}) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
      <Avatar src={photoUrl ?? undefined} alt={name} fallback={name} />
      {sub ? (
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <CrewName id={id} name={name} />
          <Text as="span" size="body-small" className="pxl-datatable__sub">
            {sub}
          </Text>
        </span>
      ) : (
        <CrewName id={id} name={name} />
      )}
    </span>
  );
}
