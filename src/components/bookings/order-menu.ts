import type { MenuBookData } from "@/components/menu-book/menu-book";
import type { OrderMenu, OrderOption } from "./order-picker";

/**
 * The menu as rows to order from: a product without variants is one row; a
 * product with variants is a row per variant (Americano · Iced), at the
 * variant's price when the product prices per variant.
 */
export function toOrderMenu(data: MenuBookData): OrderMenu {
  return data.book.map(({ section, groups }) => ({
    section,
    groups: groups.map((g) => ({
      title: g.title,
      options: g.products.flatMap((p): OrderOption[] =>
        p.variants.length
          ? p.variants.map((v) => ({
              key: `${p.id}:${v.id}`,
              product_id: p.id,
              variant_id: v.id,
              name: `${p.name} · ${v.label}`,
              detail: p.description,
              price: p.variant_price_each && v.price != null ? v.price : Number(p.sell_price ?? 0),
            }))
          : [{ key: `${p.id}:`, product_id: p.id, variant_id: null, name: p.name, detail: p.description, price: Number(p.sell_price ?? 0) }],
      ),
    })),
  }));
}
