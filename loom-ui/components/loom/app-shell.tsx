"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Briefcase, Factory, Gauge, Map, ShieldCheck, ShieldHalf, Triangle, Activity } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useLoom } from "@/lib/store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/workbench", label: "Workbench", icon: Triangle },
  { href: "/portfolio", label: "Portfolio", icon: Briefcase },
  { href: "/factory", label: "Factory", icon: Factory },
  { href: "/map", label: "Software map", icon: Map },
  { href: "/work", label: "Work", icon: Gauge },
  { href: "/quality", label: "Quality", icon: ShieldCheck },
  { href: "/operations", label: "Operations", icon: Activity },
  { href: "/economics", label: "Economics", icon: BarChart3 },
  { href: "/governance", label: "Governance", icon: ShieldHalf },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { s } = useLoom();
  // The workbench is a full-bleed application with its own shell.
  if (path.startsWith("/workbench")) return <>{children}</>;
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-4 px-4 py-4 md:flex-row md:gap-8 md:px-6">
      <aside className="md:w-52 md:shrink-0">
        <div className="flex items-center gap-2 py-2">
          <Triangle className="h-4 w-4 fill-foreground" aria-hidden />
          <span className="font-semibold tracking-tight">Loom</span>
          <Badge variant="dashed">Example data</Badge>
        </div>
        <nav aria-label="Main" className="-mx-1 flex gap-1 overflow-x-auto px-1 md:flex-col md:overflow-visible">
          {NAV.map(({ href, label, icon: Icon }) => {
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
        {s.factory.stopped && (
          <Alert variant="destructive"><AlertTitle>Emergency stop is on</AlertTitle><AlertDescription>No runs can start and queued work is held. Release it in Governance.</AlertDescription></Alert>
        )}
        {children}
      </main>
    </div>
  );
}
