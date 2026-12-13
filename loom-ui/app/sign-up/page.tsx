"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Triangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDemoSession } from "@/lib/demo-session";

export default function SignUpPage() {
  const router = useRouter();
  const { createProfile } = useDemoSession();
  const [workspaceName, setWorkspaceName] = useState("");
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!workspaceName.trim()) {
      setError("Add a workspace name to continue.");
      return;
    }
    createProfile({ displayName: "You", workspaceName: workspaceName.trim(), factoryName: "Customer Platform" });
    router.push("/onboarding");
  }

  return (
    <main id="main" className="min-h-dvh bg-background px-4 py-8 text-foreground sm:px-8">
      <div className="mx-auto max-w-xl">
        <header className="flex items-center gap-2"><Link href="/" className="flex items-center gap-2 font-semibold"><Triangle className="h-4 w-4 fill-foreground" aria-hidden />Loom</Link><Badge variant="dashed">Local prototype</Badge></header>
        <Card className="mt-10">
          <CardHeader>
            <CardTitle>Create a demo workspace</CardTitle>
            <CardDescription>Set up a local profile, then choose how to explore the factory. You can change these names later.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-5 rounded-md border border-dashed p-3 text-sm text-muted-foreground"><b className="text-foreground">Prototype sign-up.</b> Your profile and demo progress are saved only in this browser so you can resume. No email, password, identity provider, or external service is used.</div>
            <form className="space-y-4" onSubmit={submit}>
              <div className="space-y-1.5"><Label htmlFor="workspaceName">Workspace name</Label><Input id="workspaceName" autoComplete="organization" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="e.g. Acme Engineering" required /></div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full">Create demo workspace <ArrowRight className="h-4 w-4" aria-hidden /></Button>
            </form>
            <p className="mt-5 text-sm text-muted-foreground">Already made a local demo profile? <Link className="underline underline-offset-4" href="/sign-in">Sign in</Link></p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
