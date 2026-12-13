"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Briefcase, Factory, Gauge, Map, ShieldCheck, ShieldHalf, Triangle, Activity } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useLoom } from "@/lib/store";
import { useDemoSession } from "@/lib/demo-session";
import { cn } from "@/lib/utils";

const PRIMARY_NAV = [
  { href: "/workbench?factory=ready&view=l-req", label: "Sample change", icon: Triangle },
  { href: "/work", label: "My changes", icon: Gauge },
  { href: "/factory/setup", label: "Factory setup", icon: Factory },
];
const ADVANCED_NAV = [
  { href: "/portfolio", label: "Portfolio", icon: Briefcase },
  { href: "/map", label: "Software map", icon: Map },
  { href: "/quality", label: "Quality", icon: ShieldCheck },
  { href: "/operations", label: "Operations", icon: Activity },
  { href: "/economics", label: "Economics", icon: BarChart3 },
  { href: "/governance", label: "Governance", icon: ShieldHalf },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { s } = useLoom();
  const { profile, signOut, loaded } = useDemoSession();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  // The workbench is a full-bleed application with its own shell.
  if (path === "/" || path === "/review-example" || path.startsWith("/workbench") || ["/sign-in", "/sign-up", "/onboarding"].includes(path)) return <>{children}</>;
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-4 px-4 py-4 md:flex-row md:gap-8 md:px-6">
      <aside className="md:w-52 md:shrink-0">
        <div className="flex items-center gap-2 py-2">
          <Triangle className="h-4 w-4 fill-foreground" aria-hidden />
          <span className="font-semibold tracking-tight">Loom</span>
          <Badge variant="dashed">Example data</Badge>
        </div>
        <nav aria-label="Main" className="-mx-1 flex gap-1 overflow-x-auto px-1 md:flex-col md:overflow-visible">
          {PRIMARY_NAV.map(({ href, label, icon: Icon }) => {
            const pathname = href.split("?")[0];
            const active = path === pathname || path.startsWith(pathname + "/");
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cn("flex h-10 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active && "bg-accent text-foreground")}>
                <Icon className="h-4 w-4" aria-hidden />{label}
              </Link>
            );
          })}
          <button type="button" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen((x) => !x)}
            className="flex h-10 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {advancedOpen ? "Hide more" : "More"}
          </button>
          {advancedOpen && ADVANCED_NAV.map(({ href, label, icon: Icon }) => {
            const active = path === href || path.startsWith(href + "/");
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cn("flex h-10 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active && "bg-accent text-foreground")}>
                <Icon className="h-4 w-4" aria-hidden />{label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main id="main" className="flex min-w-0 flex-1 flex-col gap-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 text-sm">
          <div className="min-w-0"><span className="truncate font-medium">{!loaded ? "Loading workspace…" : profile?.workspaceName ?? "Loom demo workspace"}</span>{loaded && <><span className="text-muted-foreground"> / {profile?.factoryName ?? "Example factory"}</span><Badge className="ml-2" variant="dashed">Local prototype</Badge></>}</div>
          {loaded && (profile ? <button onClick={signOut} className="rounded-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Sign out</button> : <Link href="/sign-in" className="text-muted-foreground underline underline-offset-4">Sign in</Link>)}
        </div>
        {s.factory.stopped && (
          <Alert variant="destructive"><AlertTitle>Emergency stop is on</AlertTitle><AlertDescription>No runs can start and queued work is held. Release it in Governance.</AlertDescription></Alert>
        )}
        {children}
      </main>
    </div>
  );
}
