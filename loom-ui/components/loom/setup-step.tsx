import { Check, Lock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type StepState = "locked" | "active" | "done";

export function SetupStep({ n, title, description, state, children }: { n: number; title: string; description: string; state: StepState; children?: React.ReactNode }) {
  return (
    <Card className={cn(state === "active" && "border-foreground", state === "locked" && "border-dashed opacity-70")}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs", state === "done" && "border-success bg-success/15 text-success")}>
            {state === "done" ? <Check className="h-3.5 w-3.5" aria-label="Done" /> : state === "locked" ? <Lock className="h-3 w-3" aria-label="Locked" /> : n}
          </span>
          <CardTitle>{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {state !== "locked" && children && <CardContent className="flex flex-col gap-4">{children}</CardContent>}
    </Card>
  );
}
