"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Triangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDemoSession } from "@/lib/demo-session";

export default function SignInPage() {
  const router = useRouter();
  const { profile, loaded, signIn } = useDemoSession();
  return (
    <main id="main" className="min-h-dvh bg-background px-4 py-8 text-foreground sm:px-8">
      <div className="mx-auto max-w-xl">
        <header className="flex items-center gap-2"><Link href="/" className="flex items-center gap-2 font-semibold"><Triangle className="h-4 w-4 fill-foreground" aria-hidden />Loom</Link><Badge variant="dashed">Local prototype</Badge></header>
        <Card className="mt-10">
          <CardHeader><CardTitle>Sign in to your demo workspace</CardTitle><CardDescription>Resume the local profile saved in this browser.</CardDescription></CardHeader>
          <CardContent>
            <div className="mb-5 rounded-md border border-dashed p-3 text-sm text-muted-foreground"><b className="text-foreground">Prototype sign-in.</b> This is a local profile picker, not account authentication. No password or email is requested or sent.</div>
            {!loaded ? <p role="status" className="text-sm text-muted-foreground">Checking this browser for a demo profile…</p> : profile ? (
              <div className="space-y-4 rounded-lg border p-4">
                <div><p className="font-medium">{profile.displayName}</p><p className="text-sm text-muted-foreground">{profile.workspaceName} · {profile.factoryName} factory</p></div>
                <Button className="w-full" onClick={() => { if (signIn()) router.push("/onboarding"); }}>Continue to workspace <ArrowRight className="h-4 w-4" aria-hidden /></Button>
              </div>
            ) : (
              <div className="space-y-4"><p className="text-sm">No local profile is saved in this browser yet.</p><Button asChild className="w-full"><Link href="/sign-up">Create a demo workspace <ArrowRight className="h-4 w-4" aria-hidden /></Link></Button></div>
            )}
            <p className="mt-5 text-sm text-muted-foreground">New to this preview? <Link className="underline underline-offset-4" href="/sign-up">Create a local profile</Link></p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
