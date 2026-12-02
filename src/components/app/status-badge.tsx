import { cn } from "@/lib/utils";
import { equipmentStatusLabel, resultLabel, type DueState } from "@/lib/format";

const resultCls: Record<string, string> = {
  pass: "bg-pass/15 text-pass border-pass/30",
  fail: "bg-fail/15 text-fail border-fail/30",
  indeterminate: "bg-indeterminate/20 text-foreground border-indeterminate/40",
  missing_uncertainty: "bg-indeterminate/20 text-foreground border-indeterminate/40",
  not_evaluated: "bg-not-evaluated/15 text-muted-foreground border-not-evaluated/30",
};

export function ResultBadge({ result }: { result: string }) {
  return (
    <span className={cn("inline-flex rounded border px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide", resultCls[result])}>
      {resultLabel[result] ?? result}
    </span>
  );
}

const statusCls: Record<string, string> = {
  active: "bg-secondary/15 text-foreground border-secondary/40",
  inactive: "bg-muted text-muted-foreground border-border",
  under_maintenance: "bg-accent/25 text-accent-foreground border-accent/50",
  out_of_service: "bg-fail/10 text-fail border-fail/30",
  retired: "bg-muted text-muted-foreground border-border",
};

export function EquipmentStatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded border px-2 py-0.5 text-xs", statusCls[status])}>
      {equipmentStatusLabel[status] ?? status}
    </span>
  );
}

export function DueBadge({ state }: { state: DueState }) {
  const map: Record<DueState, [string, string]> = {
    overdue: ["เกินกำหนด", "bg-fail/15 text-fail border-fail/30"],
    due_soon: ["ใกล้ครบกำหนด", "bg-indeterminate/20 text-foreground border-indeterminate/40"],
    ok: ["ตามกำหนด", "bg-pass/10 text-pass border-pass/30"],
    unscheduled: ["ยังไม่กำหนด", "bg-muted text-muted-foreground border-border"],
  };
  const [label, cls] = map[state];
  return <span className={cn("inline-flex whitespace-nowrap rounded border px-2 py-0.5 text-xs", cls)}>{label}</span>;
}
