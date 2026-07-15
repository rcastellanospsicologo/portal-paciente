import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  toCOParts,
  firstOfMonthCO,
  daysInMonthCO,
  monthLabelCO,
  dayInstantCO,
  coDayKey,
  addMonthsCO,
} from "@/lib/schedule";

const WEEKDAY_HEADERS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

interface MonthCalendarProps {
  /** Instante dentro del mes mostrado (hora Colombia). */
  month: Date;
  onMonthChange: (next: Date) => void;
  selectedKey: string | null;
  /** Claves de día (coDayKey) que tienen al menos una cita. */
  markedKeys: Set<string>;
  todayKey?: string;
  onSelectDay: (dayInstant: Date, key: string) => void;
}

export function MonthCalendar({
  month,
  onMonthChange,
  selectedKey,
  markedKeys,
  todayKey,
  onSelectDay,
}: MonthCalendarProps) {
  const first = firstOfMonthCO(month);
  const firstWeekday = toCOParts(first).weekday; // 0 dom … 6 sáb
  const lead = (firstWeekday + 6) % 7; // semana inicia en lunes
  const total = daysInMonthCO(month);

  const cells: (number | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(d);

  return (
    <div className="rounded-[2rem] bg-card p-4 shadow-soft">
      <div className="mb-3 flex items-center justify-between px-1">
        <button
          type="button"
          aria-label="Mes anterior"
          onClick={() => onMonthChange(addMonthsCO(month, -1))}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition active:scale-90 hover:bg-muted"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold capitalize text-foreground">
          {monthLabelCO(month)}
        </p>
        <button
          type="button"
          aria-label="Mes siguiente"
          onClick={() => onMonthChange(addMonthsCO(month, 1))}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition active:scale-90 hover:bg-muted"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1">
        {WEEKDAY_HEADERS.map((w) => (
          <span
            key={w}
            className="py-1 text-center text-[0.62rem] font-semibold uppercase text-muted-foreground"
          >
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, idx) => {
          if (day === null) return <span key={`b-${idx}`} />;
          const instant = dayInstantCO(month, day);
          const key = coDayKey(instant);
          const marked = markedKeys.has(key);
          const selected = selectedKey === key;
          const isToday = todayKey === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDay(instant, key)}
              className={
                "relative flex aspect-square flex-col items-center justify-center rounded-2xl text-sm font-medium transition active:scale-95 " +
                (selected
                  ? "bg-primary text-primary-foreground shadow-card"
                  : isToday
                    ? "bg-secondary/60 text-secondary-foreground"
                    : "text-foreground hover:bg-muted")
              }
            >
              {day}
              {marked && (
                <span
                  className={
                    "absolute bottom-1.5 h-1.5 w-1.5 rounded-full " +
                    (selected ? "bg-primary-foreground" : "bg-primary")
                  }
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}