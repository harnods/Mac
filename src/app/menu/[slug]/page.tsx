import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { loadPublicMenu } from "@/lib/public-menu";
import { MobileMenu } from "@/components/menu-book/mobile-menu";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const menu = await loadPublicMenu((await params).slug);
  const name = menu?.data.brand.name;
  return { title: name ? `${name} menu` : "Menu" };
}

/** The public menu (shared by an admin from Menu book): a phone page anyone with the link can open. */
export default async function PublicMenuPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ photos?: string }> }) {
  const { slug } = await params;
  const menu = await loadPublicMenu(slug);
  if (!menu) notFound();
  return <MobileMenu data={menu.data} theme={menu.theme} photos={(await searchParams).photos !== "off"} slug={slug} />;
}
