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
  if (s === 'COMPLETED') return 'bg-[#10B981]/18 text-[#065F46] border-[#10B981]/40';
  if (s === 'OVERDUE') return 'bg-[#F43F5E]/18 text-[#9F1239] border-[#F43F5E]/40';
  if (s === 'CANCELLED') return 'bg-[#526478]/15 text-[#334155] border-[#526478]/25';
  if (s === 'RESCHEDULED') return 'bg-[#7C6FF6]/18 text-[#4C1D95] border-[#7C6FF6]/40';
  return 'bg-[#3B6FF5]/18 text-[#1E40AF] border-[#3B6FF5]/35';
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
          <div className="neu-dock flex h-11 w-11 items-center justify-center rounded-2xl text-[#22D3EE] cyan-glow-ring">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-xl font-extrabold text-[#0F172A]">
              {viewMode === 'MONTH'
                ? format(cursorDate, 'MMMM yyyy')
                : viewMode === 'WEEK'
                  ? `Week of ${format(startOfWeek(selectedDate, { weekStartsOn: 1 }), 'dd MMM yyyy')}`
                  : format(selectedDate, 'EEEE, dd MMM yyyy')}
            </h3>
            <p className="text-xs font-medium text-[#334155]">
              Click any date tile to inspect scheduled callbacks or reschedule
            </p>
          </div>
        </div>

        {/* Neo-Tactile Dark Charcoal View Dock */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="neu-dock flex rounded-full p-1 text-xs">
            {(['MONTH', 'WEEK', 'DAY'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 font-semibold transition',
                  viewMode === m
                    ? 'bg-[#3B6FF5] text-white shadow-md'
                    : 'text-[#CBD5E1] hover:text-white'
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
              className="neu-elevated rounded-full p-2 text-[#334155] hover:text-[#0F172A]"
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
              className="neu-elevated rounded-full px-3.5 py-1.5 text-xs font-bold text-[#3B6FF5]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={navigateNext}
              aria-label="Next period"
              className="neu-elevated rounded-full p-2 text-[#334155] hover:text-[#0F172A]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode !== 'DAY' && (
        <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-bold uppercase tracking-wider text-[#334155]">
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
                'min-h-[88px] cursor-pointer rounded-2xl p-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]',
                viewMode === 'DAY' && 'min-h-[200px] p-4',
                isSelected
                  ? 'bg-gradient-to-br from-[#EDF4FC] to-[#DCE8F8] ring-2 ring-[#3B6FF5] shadow-md'
                  : 'neu-elevated hover:-translate-y-0.5',
                !inCurrentMonth && 'opacity-45'
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold',
                    isToday
                      ? 'bg-[#1F2A37] text-[#22D3EE] cyan-glow-ring'
                      : isSelected
                        ? 'bg-[#3B6FF5] text-white'
                        : 'text-[#0F172A]'
                  )}
                >
                  {format(day, 'd')}
                </span>
                {dayEvents.length > 0 && (
                  <span className="rounded-full bg-[#3B6FF5] px-1.5 py-0.5 text-xs font-bold text-white">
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
                      'block w-full truncate rounded-lg border px-1.5 py-0.5 text-left text-xs font-semibold',
                      statusColor(ev.status)
                    )}
                  >
                    {ev.title}
                  </button>
                ))}
                {viewMode !== 'DAY' && dayEvents.length > 2 && (
                  <p className="text-xs font-bold text-[#3B6FF5]">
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
