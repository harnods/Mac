import { notFound } from "next/navigation";
import { loadPublicMenu } from "@/lib/public-menu";
import { MenuBook } from "@/components/menu-book/menu-book";
import { PrintOnLoad } from "@/components/menu-book/toolbar";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const menu = await loadPublicMenu((await params).slug);
  const name = menu?.data.brand.name;
  return { title: name ? `${name} menu` : "Menu" };
}

/** The public menu as A4 pages, for a customer to save as PDF (?print=1 opens the print dialog). */
export default async function PublicMenuPdfPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ photos?: string; print?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const menu = await loadPublicMenu(slug);
  if (!menu) notFound();
  return (
    <MenuBook
      data={menu.data}
      full={false}
      theme={menu.theme}
      photos={sp.photos !== "off"}
      before={<PrintOnLoad auto={sp.print === "1"} />}
    />
  );
}
