import { type ReactNode } from 'react';

export interface BaseLayoutProps {
  /** The <HeaderBar /> pattern. */
  header?: ReactNode;
  /**
   * The <ProductRail /> app switcher: a dark column left of the rounded
   * container, on the header's ground (erp-app ErpNavbarGroup).
   */
  productRail?: ReactNode;
  /** The <SidebarNavLevel1 /> pattern (primary nav / rail). */
  sidebarLevel1?: ReactNode;
  /** The <SidebarNavLevel2 /> pattern — omit when the active section has no submenu. */
  sidebarLevel2?: ReactNode;
  /** The <PageTitle /> pattern, above the stage. */
  pageTitle?: ReactNode;
  /** Stage content — the page body. */
  children?: ReactNode;
  /**
   * Strip the stage chrome (white rounded card + padding) so the page body
   * fills the content area edge-to-edge. Used by full-bleed routes like Chat
   * that own their own scroll and layout.
   */
  fullBleed?: boolean;
  /**
   * The page renders its own title bar and stage (the `Page` pattern), so the
   * content column takes `children` as they are. Lets a server-rendered page
   * own its title, breadcrumb and actions instead of portalling them up.
   */
  bare?: boolean;
}

/**
 * The **Base layout**: the standard Mekari page shell every product page uses.
 *
 *   Header bar
 *   ────────────────────────────────
 *   Container
 *     ├ Sidebar nav level 1
 *     ├ Sidebar nav level 2 (if any)
 *     └ Content
 *         ├ Page title
 *         └ Stage  ← page body goes here
 *
 * Pure structural shell — every region is a slot filled with the corresponding
 * pattern. The stage scrolls independently; header and sidebars stay fixed.
 */
export function BaseLayout({
  header,
  productRail,
  sidebarLevel1,
  sidebarLevel2,
  pageTitle,
  children,
  fullBleed = false,
  bare = false,
}: BaseLayoutProps) {
  const container = (
      <div className="pxl-layout__container">
        {sidebarLevel1}
        {sidebarLevel2}
        <div className="pxl-layout__content">
          {pageTitle}
          {bare ? (
            children
          ) : (
            <div className={`pxl-layout__stage${fullBleed ? ' pxl-layout__stage--bleed' : ''}`}>
              {children}
            </div>
          )}
        </div>
      </div>
  );
  return (
    <div className="pxl-layout">
      {header}
      {productRail ? (
        <div className="pxl-layout__body">
          {productRail}
          {container}
        </div>
      ) : (
        container
      )}
    </div>
  );
}
