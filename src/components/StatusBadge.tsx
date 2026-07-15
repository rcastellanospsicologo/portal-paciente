import type { AppointmentStatus } from "@/lib/clinic";

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const isConfirmed = status === "confirmada";
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize " +
        (isConfirmed
          ? "bg-success text-success-foreground"
          : "bg-warning text-warning-foreground")
      }
    >
      <span
        className={
          "h-1.5 w-1.5 rounded-full " +
          (isConfirmed ? "bg-success-foreground" : "bg-warning-foreground")
        }
      />
      {status}
    </span>
  );
}