import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { isCrewHost as hostIsCrew } from "@/lib/hosts";

/**
 * Refresh an expiring session here, where cookies can be written. The access
 * token lasts an hour; Server Components refresh it too but cannot save the
 * new cookies, and with refresh token rotation the old refresh token then
 * stops working, which signed people out. getClaims() verifies locally and
 * only calls Auth when the token needs refreshing. Returns the cookies to set.
 */
async function refreshSession(request: NextRequest) {
  const out: { name: string; value: string; options: CookieOptions }[] = [];
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(toSet) {
          // Later reads in this request (Server Components) see the new tokens.
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          out.push(...toSet);
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  return { cookies: out, valid: !!data?.claims?.sub };
}

export async function updateSession(request: NextRequest) {
  const response = await route(request);
  for (const { name, value, options } of pendingCookies.get(request)?.cookies ?? []) {
    response.cookies.set(name, value, options);
  }
  return response;
}

const pendingCookies = new WeakMap<NextRequest, Awaited<ReturnType<typeof refreshSession>>>();

async function route(request: NextRequest) {
  const url = request.nextUrl;
  const { pathname } = url;
  const host = (request.headers.get("host") ?? "").toLowerCase();
  // Crew subdomain (me.machimoto.cafe, crew.superp.app) serves the /me/* app;
  // every other host (admin.*, *.vercel.app, apex) serves the back-office.
  const isCrewHost = hostIsCrew(host);
  // Public take-away storefront (order.machimoto.cafe) → /takeaway/*.
  // (Dine-in lives at /order/* on the myorder host and is left untouched.)
  const isOrderHost = host.startsWith("order.");
  // Public recruitment apply page (hire.machimoto.cafe/<code>) → /apply/*.
  const isHireHost = host.startsWith("hire.");
  // Apex + www show a public placeholder landing page.
  const isApexHost = host === "machimoto.cafe" || host === "www.machimoto.cafe";

  // Metadata/static files must serve directly (not be rewritten to /landing on apex).
  const isMeta =
    pathname === "/robots.txt" || pathname === "/sitemap.xml" ||
    pathname === "/icon.svg" || pathname === "/favicon.ico" ||
    pathname === "/opengraph-image" || pathname === "/manifest.webmanifest";
  const isInfraEarly =
    pathname.startsWith("/_next") || pathname.startsWith("/api/") || pathname === "/favicon.ico" || isMeta;
  // The public menu (/menu/<slug>) is served on the apex too, so the link a
  // cafe shares reads machimoto.cafe/menu/… rather than its admin host.
  if (isApexHost && !isInfraEarly && !pathname.startsWith("/menu/") && !pathname.startsWith("/b/")) {
    const rw = url.clone();
    rw.pathname = "/landing";
    return NextResponse.rewrite(rw, { request: { headers: request.headers } });
  }

  // superp.app apex + www show the Superp marketing page.
  const isSuperpApex = host === "superp.app" || host === "www.superp.app";
  if (isSuperpApex && !isInfraEarly && !pathname.startsWith("/superp-") && !/\.(svg|png|jpe?g|webp|ico)$/.test(pathname)) {
    const rw = url.clone();
    rw.pathname = "/superp";
    return NextResponse.rewrite(rw, { request: { headers: request.headers } });
  }

  // Determine auth state purely from the Supabase session cookie — zero
  // network calls, no Edge Runtime timeout risk. Full token verification
  // and session refresh happen in Server Components via getUser().
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
  const cookieName = `sb-${projectRef}-auth-token`;
  let hasSession =
    request.cookies.has(cookieName) || request.cookies.has(`${cookieName}.0`);

  const isInfra =
    pathname.startsWith("/_next") || pathname.startsWith("/api/") || pathname === "/favicon.ico" || isMeta;

  if (hasSession && !isInfra) {
    const session = await refreshSession(request);
    pendingCookies.set(request, session);
    // A session Auth no longer knows (signed out elsewhere, user deleted, token
    // already used): its cookies are cleared above, so treat it as signed out
    // and send the person to sign in instead of erroring in the browser.
    if (!session.valid) hasSession = false;
  }

  // --- Order subdomain: map the root onto /order/*, fully public (no auth) ---
  if (isOrderHost && !isInfra) {
    const target = pathname.startsWith("/takeaway")
      ? pathname
      : pathname === "/"
        ? "/takeaway"
        : `/takeaway${pathname}`;
    if (target !== pathname) {
      const rw = url.clone();
      rw.pathname = target;
      return NextResponse.rewrite(rw, { request: { headers: request.headers } });
    }
    return NextResponse.next({ request });
  }

  // --- Hire subdomain: map the root onto /apply/*, fully public (no auth) ---
  if (isHireHost && !isInfra) {
    const target = pathname.startsWith("/apply")
      ? pathname
      : pathname === "/"
        ? "/apply"
        : `/apply${pathname}`;
    if (target !== pathname) {
      const rw = url.clone();
      rw.pathname = target;
      return NextResponse.rewrite(rw, { request: { headers: request.headers } });
    }
    return NextResponse.next({ request });
  }

  // --- Crew subdomain: map the root onto the /me/* routes ---
  if (isCrewHost && !isInfra) {
    // "/" -> "/me", "/login" -> "/me/login", "/overtime" -> "/me/overtime".
    // Paths already under /me pass through unchanged (no double prefix).
    const target = pathname.startsWith("/me")
      ? pathname
      : pathname === "/"
        ? "/me"
        : `/me${pathname}`;

    const isPublic = target === "/me/login";
    if (!hasSession && !isPublic) {
      const redir = url.clone();
      redir.pathname = "/login"; // resolves to /me/login on the next pass
      redir.searchParams.set("next", pathname);
      return NextResponse.redirect(redir);
    }
    if (target !== pathname) {
      const rw = url.clone();
      rw.pathname = target;
      return NextResponse.rewrite(rw, { request: { headers: request.headers } });
    }
    return NextResponse.next({ request });
  }

  // --- Back-office (admin.* and every other host) ---
  const isPublic =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/help-center" ||
    pathname.startsWith("/help-center/") ||
    pathname === "/me/login" ||
    pathname === "/order" ||
    pathname.startsWith("/order/") ||
    // The public menu an admin shares from Menu book (/menu/<slug>, /menu/<slug>/pdf).
    pathname.startsWith("/menu/") ||
    // A booking's pre-order link (/b/<code>), sent to the customer.
    pathname.startsWith("/b/") ||
    pathname === "/takeaway" ||
    pathname.startsWith("/takeaway/") ||
    pathname === "/apply" ||
    pathname.startsWith("/apply/") ||
    pathname === "/landing" ||
    pathname === "/superp" ||
    pathname.startsWith("/mcp/") ||
    pathname.startsWith("/.well-known/") ||
    isInfra;

  // Crew paths reached on a non-crew host still use the crew login.
  const isCrewPath = pathname === "/me" || pathname.startsWith("/me/");

  if (!hasSession && !isPublic) {
    const redir = url.clone();
    redir.pathname = isCrewPath ? "/me/login" : "/login";
    redir.searchParams.set("next", pathname);
    return NextResponse.redirect(redir);
  }

  return NextResponse.next({ request });
}
