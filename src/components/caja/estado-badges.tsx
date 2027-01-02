import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TENANT_STATUS_LABELS, type TenantStatus } from "@/modules/identity/access";

export function TenantStatusBadge({
  estado,
  className,
}: {
  estado: TenantStatus;
  className?: string;
}) {
  const styles: Record<TenantStatus, string> = {
    trial: "border-ink/15 bg-ink/5 text-ink-soft",
    active: "border-paid/30 bg-paid-soft text-paid",
    suspended: "border-destructive/30 bg-destructive/5 text-destructive",
    cancelled: "border-ink/15 bg-muted text-muted-foreground",
  };

  return (
    <Badge variant="outline" className={cn(styles[estado], className)}>
      {TENANT_STATUS_LABELS[estado]}
    </Badge>
  );
}
