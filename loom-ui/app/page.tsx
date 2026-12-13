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
            <p className="text-sm font-medium text-primary">Review work against an agreed outcome</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">See what passed and what it cost.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Review a sample customer handoff, return a missing requirement, and see how the receipt records the accepted revision and both attempts.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/review-example">Review a sample handoff <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </Button>

            </div>
            <Link href="/workbench?factory=ready&view=l-req" className="mt-4 inline-block text-sm underline underline-offset-4">Explore the software Workbench</Link>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">The example opens at the review decision and uses fictional data.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-success" aria-hidden />Human decisions stay visible</span>
              <span className="inline-flex items-center gap-2"><FileCheck2 className="h-4 w-4 text-primary" aria-hidden />Checks and evidence stay together</span>
            </div>
          </div>

          <Card className="overflow-hidden border-border/80 shadow-lg shadow-black/10">
            <CardHeader className="border-b bg-card/70 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">Example order</p>
                <Badge variant="dashed">Scripted preview</Badge>
              </div>
              <CardTitle className="pt-2 text-xl">Prepare a customer workspace</CardTitle>
              <p className="text-sm text-muted-foreground">Revision 1 is ready for your decision.</p>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">The request</p>
                <p className="mt-1 text-sm leading-6">Prepare a customer workspace for its first training session.</p>
              </div>
              <div className="rounded-lg border bg-background/60 p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success/10 text-success"><Check className="h-4 w-4" aria-hidden /></span>
                  <div>
                    <p className="text-sm font-medium">How success is checked</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">Access matches the approved roles, and training covers the agreed first-day tasks.</p>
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
              <p className="flex items-start gap-2 border-t pt-4 text-xs leading-5 text-muted-foreground"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />The example uses simulated submissions and costs. The shared pilot uses separate role invitations and a signed receipt.</p>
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
