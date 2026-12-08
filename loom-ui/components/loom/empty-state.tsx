import { Card } from "@/components/ui/card";

export function EmptyState({ icon: Icon, title, children, action }: { icon: React.ElementType; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 border-dashed p-10 text-center">
      <Icon className="h-6 w-6 text-muted-foreground" aria-hidden />
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="max-w-sm text-sm text-muted-foreground">{children}</p>
      {action}
    </Card>
  );
}
