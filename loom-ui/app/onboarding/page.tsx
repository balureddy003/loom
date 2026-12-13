"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Factory, Triangle } from "lucide-react";
import { useDemoSession } from "@/lib/demo-session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OnboardingPage() {
  const router = useRouter();
  const { profile, loaded, authenticated, signOut } = useDemoSession();
  if (!loaded) return <main id="main" className="p-6" role="status">Loading local workspace…</main>;
  if (!authenticated || !profile) return <main id="main" className="mx-auto max-w-xl p-6"><Card><CardHeader><CardTitle>Choose a local demo workspace</CardTitle><CardDescription>Sign in to your saved local profile, or create one for this browser.</CardDescription></CardHeader><CardContent className="flex gap-3"><Button asChild><Link href="/sign-in">Sign in</Link></Button><Button asChild variant="outline"><Link href="/sign-up">Create profile</Link></Button></CardContent></Card></main>;
  return (
    <main id="main" className="min-h-dvh bg-background px-4 py-8 text-foreground sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center gap-2"><Link href="/" className="flex items-center gap-2 font-semibold"><Triangle className="h-4 w-4 fill-foreground" aria-hidden />Loom</Link><Badge variant="dashed">Local prototype</Badge><span className="ml-auto text-sm text-muted-foreground">{profile.displayName} · {profile.workspaceName}</span><Button variant="ghost" size="sm" onClick={() => { signOut(); router.push("/sign-in"); }}>Sign out</Button></header>
        <section className="py-10"><p className="text-sm text-muted-foreground">Workspace ready</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">What would you like to change?</h1><p className="mt-3 max-w-2xl text-muted-foreground">Start with a request in your own words. You can set up the factory when you are ready to run work.</p></section>
        <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(17rem,0.8fr)]">
          <Card className="border-primary/40"><CardHeader><CardTitle>Start with a change</CardTitle><CardDescription>Describe the result you want. Add a check so the work can be reviewed.</CardDescription></CardHeader><CardContent className="space-y-4"><p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">Example: “Let customers download a PDF copy of each invoice.”</p><Button className="w-full sm:w-auto" onClick={() => router.push("/work/new")}>Draft a change <ArrowRight className="h-4 w-4" aria-hidden /></Button><p className="text-xs text-muted-foreground">This local prototype saves a draft in this browser. Running work requires factory setup; no repository or infrastructure is connected.</p></CardContent></Card>
          <Card><CardHeader><div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"><Factory className="h-5 w-5" aria-hidden /></div><CardTitle>Set up the factory</CardTitle><CardDescription>{profile.factoryName} · {profile.workspaceName}</CardDescription></CardHeader><CardContent className="space-y-4"><p className="text-sm text-muted-foreground">Review the example discovery, readiness checks and operating boundaries.</p><Button className="w-full" variant="outline" onClick={() => router.push("/factory/setup")}>Open setup <ArrowRight className="h-4 w-4" aria-hidden /></Button></CardContent></Card>
        </div>
        <p className="mt-5 text-sm text-muted-foreground">Prefer a worked example? <Link className="underline underline-offset-4" href="/workbench?factory=ready&view=l-req">Explore the scripted walkthrough</Link>. No code changes are made.</p>
        <p className="mt-6 text-xs text-muted-foreground">This is local demo identity, not production sign-in. Sign out to return to the local profile picker.</p>
      </div>
    </main>
  );
}
