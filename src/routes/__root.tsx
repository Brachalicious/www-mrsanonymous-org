import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { initTest911 } from "@/lib/test-911";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { AuthProvider } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { QuickExit } from "@/components/QuickExit";
import { TermsGate } from "@/components/TermsGate";
import { EmergencyWidget } from "@/components/EmergencyWidget";
import { CalcGate } from "@/components/CalcGate";
import { PrivacyBanner } from "@/components/PrivacyBanner";
import { BackToSite } from "@/components/BackToSite";
import { SAME_TAB_NAVIGATION_SCRIPT } from "@/lib/same-tab-navigation";
import { CALCULATOR_CRITICAL_CSS, CALCULATOR_LAUNCH_SCRIPT } from "@/lib/calculator-launch";

function NotFoundComponent() {
  return (
    <div className="paper-bg flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-serif text-7xl font-bold text-ink-900">404</h1>
        <h2 className="mt-4 font-serif text-xl font-semibold text-ink-900">Page not found</h2>
        <p className="mt-2 text-sm text-ink-500">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="btn-rose"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="paper-bg flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-serif text-xl font-semibold tracking-tight text-ink-900">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn-rose"
          >
            Try again
          </button>
          <a
            href="/"
            className="btn-ghost"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MrsANONymous.org — A safe & 100% anonymous space" },
      { name: "description", content: "A safe, anonymous support space for women and girls. Tell your story without fear of exposure, judgment, or retaliation." },
      { name: "author", content: "MrsANONymous.org" },
      { property: "og:title", content: "MrsANONymous.org — A safe & 100% anonymous space" },
      { property: "og:description", content: "A safe, anonymous support space for women and girls. Tell your story without fear of exposure, judgment, or retaliation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@MrsANONymous" },
      { name: "theme-color", content: "#F9F6F0" },
      { name: "theme-color", content: "#DC2626", media: "(prefers-color-scheme: dark)" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Calculator" },
      { name: "mobile-web-app-capable", content: "yes" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "icon", href: "/calc-icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/calc-icon-192.png", sizes: "192x192" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Caveat:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Figtree:wght@400;500;600;700;800&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="calc-boot" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: CALCULATOR_CRITICAL_CSS }} />
        <base target="_self" />
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: CALCULATOR_LAUNCH_SCRIPT,
          }}
        />
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: SAME_TAB_NAVIGATION_SCRIPT,
          }}
        />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const { pathname } = useLocation();
  const contentShell = useRef<HTMLDivElement>(null);

  useEffect(() => {
    contentShell.current?.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    const navigateInternally = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "string") return;
      const url = new URL(event.detail, window.location.href);
      if (url.origin !== window.location.origin) return;
      event.preventDefault();
      // Hidden history replaces the entry; otherwise Back keeps working normally.
      const replace = window.localStorage.getItem("mrsanon:hide-history") !== "0";
      void router.navigate({ href: url.pathname + url.search + url.hash, replace });
    };
    window.addEventListener("mrsanon:internal-navigation", navigateInternally);
    return () => window.removeEventListener("mrsanon:internal-navigation", navigateInternally);
  }, [router]);

  useEffect(() => {
    initTest911();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (event === "SIGNED_OUT") window.dispatchEvent(new Event("calculator-sign-out"));
      router.invalidate();
      if (event !== "SIGNED_OUT") {
        queryClient.invalidateQueries();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LanguageProvider>
          <div ref={contentShell} className="app-content-shell flex flex-col">
            <PrivacyBanner />
            <Navbar />
            <main className="flex-1">
              <Outlet />
            </main>
            <Footer />
            <EmergencyWidget />
            <QuickExit />
            <BackToSite />
            <CalcGate />
            <TermsGate />
          </div>
        </LanguageProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
