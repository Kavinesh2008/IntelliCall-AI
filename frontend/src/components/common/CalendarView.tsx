import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface CalendarEventItem {
  id: string;
  title: string;
  date: Date;
  status: string;
  subtitle?: string;
}

interface CalendarViewProps {
  events: CalendarEventItem[];
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onEventClick?: (id: string) => void;
}

type ViewMode = 'MONTH' | 'WEEK' | 'DAY';

const statusColor = (status: string) => {
  const s = status.toUpperCase();
  if (s === 'COMPLETED') return 'bg-[#35C98A]/20 text-[#5CE0A8] border-[#35C98A]/40';
  if (s === 'OVERDUE') return 'bg-[#F16D7A]/20 text-[#F89AA3] border-[#F16D7A]/40';
  if (s === 'CANCELLED') return 'bg-white/[0.06] text-[#A9B7CA] border-[#A9B7CA]/25';
  if (s === 'RESCHEDULED') return 'bg-[#9275F5]/20 text-[#C4B5FD] border-[#9275F5]/40';
  return 'bg-[#38BDF8]/20 text-[#7DD3FC] border-[#38BDF8]/40';
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  selectedDate,
  onSelectDate,
  onEventClick,
}) => {
  const [cursorDate, setCursorDate] = useState<Date>(selectedDate);
  const [viewMode, setViewMode] = useState<ViewMode>('MONTH');

  const days = useMemo(() => {
    if (viewMode === 'DAY') {
      return [selectedDate];
    }
    if (viewMode === 'WEEK') {
      const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(monthStart);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    const result: Date[] = [];
    let cur = gridStart;
    while (cur <= gridEnd) {
      result.push(cur);
      cur = addDays(cur, 1);
    }
    return result;
  }, [cursorDate, selectedDate, viewMode]);

  const navigatePrev = () => {
    if (viewMode === 'MONTH') setCursorDate((d) => subMonths(d, 1));
    else if (viewMode === 'WEEK') onSelectDate(addDays(selectedDate, -7));
    else onSelectDate(addDays(selectedDate, -1));
  };

  const navigateNext = () => {
    if (viewMode === 'MONTH') setCursorDate((d) => addMonths(d, 1));
    else if (viewMode === 'WEEK') onSelectDate(addDays(selectedDate, 7));
    else onSelectDate(addDays(selectedDate, 1));
  };

  return (
    <div className="neu-surface rounded-3xl p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9275F5] to-[#38BDF8] text-white shadow-md">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#F4F7FC]">
              {viewMode === 'MONTH'
                ? format(cursorDate, 'MMMM yyyy')
                : viewMode === 'WEEK'
                  ? `Week of ${format(startOfWeek(selectedDate, { weekStartsOn: 1 }), 'dd MMM yyyy')}`
                  : format(selectedDate, 'EEEE, dd MMM yyyy')}
            </h3>
            <p className="text-xs font-medium text-[#A9B7CA]">
              Click any date cell to inspect or schedule customer follow-ups
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="neu-inset flex rounded-xl p-1 text-xs">
            {(['MONTH', 'WEEK', 'DAY'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={cn(
                  'rounded-lg px-3 py-1.5 font-semibold transition',
                  viewMode === m
                    ? 'bg-gradient-to-r from-[#9275F5] to-[#38BDF8] text-white shadow-sm'
                    : 'text-[#A9B7CA] hover:text-[#F4F7FC]'
                )}
              >
                {m.charAt(0) + m.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={navigatePrev}
              aria-label="Previous period"
              className="neu-elevated rounded-xl p-2 text-[#A9B7CA] hover:text-[#F4F7FC]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                setCursorDate(today);
                onSelectDate(today);
              }}
              className="neu-elevated rounded-xl px-3 py-1.5 text-xs font-semibold text-[#F4F7FC] hover:border-[#38BDF8]/50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={navigateNext}
              aria-label="Next period"
              className="neu-elevated rounded-xl p-2 text-[#A9B7CA] hover:text-[#F4F7FC]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode !== 'DAY' && (
        <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-bold uppercase tracking-wider text-[#A9B7CA]">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
      )}

      <div className={cn('grid gap-2', viewMode === 'DAY' ? 'grid-cols-1' : 'grid-cols-7')}>
        {days.map((day) => {
          const dayEvents = events.filter((e) => isSameDay(e.date, day));
          const isSelected = isSameDay(day, selectedDate);
          const isToday = isSameDay(day, new Date());
          const inCurrentMonth = viewMode !== 'MONTH' || isSameMonth(day, cursorDate);

          return (
            <div
              key={day.toISOString()}
              onClick={() => onSelectDate(day)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDate(day);
                }
              }}
              className={cn(
                'min-h-[86px] cursor-pointer rounded-2xl border p-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]',
                viewMode === 'DAY' && 'min-h-[200px] p-4',
                isSelected
                  ? 'border-[#38BDF8] bg-[#172840] shadow-[0_0_20px_rgba(56,189,248,0.16)]'
                  : 'border-[#A9B7CA]/12 bg-[#0D1627]/75 hover:border-[#9275F5]/45',
                !inCurrentMonth && 'opacity-40'
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
                    isToday
                      ? 'bg-gradient-to-r from-[#9275F5] to-[#23C6B7] text-white'
                      : 'text-[#F4F7FC]'
                  )}
                >
                  {format(day, 'd')}
                </span>
                {dayEvents.length > 0 && (
                  <span className="rounded-full bg-[#9275F5]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#C4B5FD]">
                    {dayEvents.length}
                  </span>
                )}
              </div>

              <div className="mt-1.5 space-y-1">
                {(viewMode === 'DAY' ? dayEvents : dayEvents.slice(0, 2)).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEventClick?.(ev.id);
                    }}
                    className={cn(
                      'block w-full truncate rounded-lg border px-1.5 py-0.5 text-left text-[11px] font-semibold',
                      statusColor(ev.status)
                    )}
                  >
                    {ev.title}
                  </button>
                ))}
                {viewMode !== 'DAY' && dayEvents.length > 2 && (
                  <p className="text-[10px] font-semibold text-[#A9B7CA]">
                    +{dayEvents.length - 2} more
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
