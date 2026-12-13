import Link from "next/link";
import { ArrowRight, Check, CircleHelp, FileCheck2, ShieldCheck, Triangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Home() {
  return (
    <main id="main" className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-5 sm:px-8 sm:py-7">
        <header className="flex items-center gap-2">
          <Triangle className="h-4 w-4 fill-foreground" aria-hidden />
          <span className="font-semibold tracking-tight">Loom</span>
          <Badge variant="dashed">Prototype</Badge>
          <nav aria-label="Account and product links" className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/factory/setup" className="hidden text-muted-foreground underline-offset-4 hover:underline sm:inline">Factory setup</Link>
            <Link href="/sign-in" className="rounded-sm text-muted-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Sign in</Link>
          </nav>
        </header>

        <section className="grid flex-1 items-center gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,0.82fr)] lg:gap-16 lg:py-16">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary">A clearer way to deliver software changes</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">A software change should come with proof.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Follow one request from what needs to change to how the result is checked, approved, and understood.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/workbench?factory=ready&view=l-req">Walk through a sample change <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link href="/work/new">Draft my own change</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">No account or project connection needed to explore. The sample is scripted; it does not change code.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-success" aria-hidden />Human decisions stay visible</span>
              <span className="inline-flex items-center gap-2"><FileCheck2 className="h-4 w-4 text-primary" aria-hidden />Checks and evidence stay together</span>
            </div>
          </div>

          <Card className="overflow-hidden border-border/80 shadow-lg shadow-black/10">
            <CardHeader className="border-b bg-card/70 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">Example change record</p>
                <Badge variant="dashed">Scripted preview</Badge>
              </div>
              <CardTitle className="pt-2 text-xl">Limit customer result pages</CardTitle>
              <p className="text-sm text-muted-foreground">A sample request shown in the guided walkthrough.</p>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">The request</p>
                <p className="mt-1 text-sm leading-6">Set a safe maximum for <code className="rounded bg-muted px-1 py-0.5 text-xs">GET /customers</code> while keeping current consumers working.</p>
              </div>
              <div className="rounded-lg border bg-background/60 p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success/10 text-success"><Check className="h-4 w-4" aria-hidden /></span>
                  <div>
                    <p className="text-sm font-medium">How success is checked</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">The limit is enforced, and existing consumers continue to work.</p>
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">Before work</p>
                  <p className="mt-1 text-sm">Agree the cost limit and review points</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">At the end</p>
                  <p className="mt-1 text-sm">See checks, evidence, and actual effort</p>
                </div>
              </div>
              <p className="flex items-start gap-2 border-t pt-4 text-xs leading-5 text-muted-foreground"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />The record preview shows the product direction. This prototype uses example plans, agent activity, and checks—not a live repository or AI run.</p>
            </CardContent>
          </Card>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs text-muted-foreground">
          <span>Early prototype · local demo state only</span>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/sign-up" className="underline-offset-4 hover:underline">Create a local demo profile</Link>
            <Link href="/portfolio" className="underline-offset-4 hover:underline">Explore the factory</Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
