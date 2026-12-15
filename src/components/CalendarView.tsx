import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useKoreanHolidays } from "../hooks/useKoreanHolidays";

export type CalendarMemo = {
  id: string;
  startDate?: string;
  endDate?: string;
  date?: string;
  text: string;
  completed?: boolean;
  color?: string;
  accentColor?: string;
  highlight?: string;
};

export type ScheduleItem = {
  id: string;
  startDate: string;
  endDate: string;
  text: string;
  completed: boolean;
  color: string;
  accentColor: string;
};

type CalendarViewProps = {
  selectedDate: string;
  month: string;
  today: string;
  studySecondsByDate: Record<string, number>;
  memosByDate: Record<string, CalendarMemo[]>;
  onSelectDate: (date: string) => void;
  onChangeMonth: (month: string) => void;
  onAddSchedule: (item: ScheduleItem) => void;
  onDeleteSchedule: (id: string) => void;
  onToggleSchedule: (id: string) => void;
  onOpenRecords: (date: string) => void;
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const SCHEDULE_COLORS = [
  ["#FFE4E6", "#F43F5E", "코랄"],
  ["#FEF3C7", "#D97706", "노랑"],
  ["#DCFCE7", "#16A34A", "초록"],
  ["#DBEAFE", "#2563EB", "파랑"],
  ["#EDE9FE", "#7C3AED", "보라"],
  ["#FCE7F3", "#DB2777", "핑크"],
] as const;

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function normalizeSchedule(item: CalendarMemo): ScheduleItem {
  const date = item.startDate ?? item.date ?? "";
  return {
    id: item.id,
    startDate: date,
    endDate: item.endDate ?? date,
    text: item.text,
    completed: item.completed ?? false,
    color: item.color && item.color !== "#111318"
      ? item.color
      : item.highlight && item.highlight !== "transparent"
        ? item.highlight
        : "#FFE4E6",
    accentColor: item.accentColor ?? "#F43F5E",
  };
}

export function CalendarView({
  selectedDate,
  month,
  today,
  memosByDate,
  onSelectDate,
  onChangeMonth,
  onAddSchedule,
  onDeleteSchedule,
  onToggleSchedule,
  onOpenRecords,
}: CalendarViewProps) {
  const [draft, setDraft] = useState("");
  const [draftEndDate, setDraftEndDate] = useState(selectedDate);
  const [composerDate, setComposerDate] = useState<string | null>(null);
  const [popoverPosition, setPopoverPosition] = useState({ top: 0, left: 0 });
  const [colorOpen, setColorOpen] = useState(false);
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [year, monthNumber] = month.split("-").map(Number);
  const holidays = useKoreanHolidays(year);
  const monthDate = new Date(year, monthNumber - 1, 1);
  const firstDay = monthDate.getDay();
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const previousMonthDays = new Date(year, monthNumber - 1, 0).getDate();

  useEffect(() => {
    setDraftEndDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    if (!composerDate) return;
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setComposerDate(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", closeComposer);
    window.addEventListener("scroll", closeComposer, true);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", closeComposer);
      window.removeEventListener("scroll", closeComposer, true);
    };
  }, [composerDate]);

  function closeComposer() {
    setComposerDate(null);
  }

  const allSchedules = Object.values(memosByDate)
    .flat()
    .map(normalizeSchedule);
  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;

  function changeMonth(amount: number) {
    const next = new Date(year, monthNumber - 1 + amount, 1);
    const nextMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
    onChangeMonth(nextMonth);
    onSelectDate(dateKey(next.getFullYear(), next.getMonth() + 1, 1));
  }

  function selectCalendarDate(date: string) {
    onSelectDate(date);
    setDraftEndDate(date);
    setComposerDate(null);
    setColorOpen(false);
  }

  function handleCellKeyDown(event: KeyboardEvent<HTMLDivElement>, date: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectCalendarDate(date);
    }
  }

  function openComposer(date: string) {
    const trigger = document.activeElement as HTMLElement | null;
    const rect = trigger?.closest(".notion-day-cell")?.getBoundingClientRect();
    const width = 280;
    const estimatedHeight = 230;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const sourceLeft = rect?.right ?? 0;
    const sourceTop = rect?.top ?? 0;
    let left = sourceLeft + 8;
    if (left + width > viewportWidth - 12) left = (rect?.left ?? 0) - width - 8;
    left = Math.max(12, Math.min(left, viewportWidth - width - 12));
    let top = sourceTop;
    if (top + estimatedHeight > viewportHeight - 12) {
      top = viewportHeight - estimatedHeight - 12;
    }
    top = Math.max(12, top);
    setPopoverPosition({ top, left });
    onSelectDate(date);
    setDraft("");
    setDraftEndDate(date);
    setComposerDate(date);
    setColorOpen(false);
  }

  function submitSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!composerDate || !draft.trim()) return;
    const endDate = draftEndDate >= composerDate ? draftEndDate : composerDate;
    const [color, accentColor] = SCHEDULE_COLORS[selectedColorIndex];
    onAddSchedule({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      startDate: composerDate,
      endDate,
      text: draft.trim(),
      completed: false,
      color,
      accentColor,
    });
    setDraft("");
    setComposerDate(null);
  }

  const cells = Array.from({ length: totalCells }, (_, index) => {
    let cellDate: Date;
    let isOtherMonth = false;

    if (index < firstDay) {
      cellDate = new Date(year, monthNumber - 2, previousMonthDays - firstDay + index + 1);
      isOtherMonth = true;
    } else if (index >= firstDay + daysInMonth) {
      cellDate = new Date(year, monthNumber, index - (firstDay + daysInMonth) + 1);
      isOtherMonth = true;
    } else {
      cellDate = new Date(year, monthNumber - 1, index - firstDay + 1);
    }

    const date = dateKey(
      cellDate.getFullYear(),
      cellDate.getMonth() + 1,
      cellDate.getDate(),
    );
    const schedules = allSchedules.filter(
      (item) => date >= item.startDate && date <= item.endDate,
    );
    const holiday = holidays[date];

    return (
      <div
        key={date}
        className={[
          "notion-day-cell",
          isOtherMonth ? "other-month empty-other-month" : "",
          date === today ? "today-cell" : "",
          date === selectedDate ? "selected-cell" : "",
          holiday ? "holiday-cell" : "",
        ].filter(Boolean).join(" ")}
        role={isOtherMonth ? undefined : "button"}
        tabIndex={isOtherMonth ? -1 : 0}
        aria-pressed={isOtherMonth ? undefined : date === selectedDate}
        onClick={isOtherMonth ? undefined : () => selectCalendarDate(date)}
        onKeyDown={isOtherMonth ? undefined : (event) => handleCellKeyDown(event, date)}
      >
        {isOtherMonth && (
          <span className="notion-outside-date">
            {cellDate.getMonth() + 1}/{cellDate.getDate()}
          </span>
        )}
        {!isOtherMonth && (
          <>
            <div className="notion-day-header">
              <span className={`notion-day-num${cellDate.getDate() === 1 ? " month-day-num" : ""}`}>
                {cellDate.getDate() === 1 ? `${cellDate.getMonth() + 1}/${cellDate.getDate()}` : cellDate.getDate()}
              </span>
              <button
                type="button"
                className="notion-cell-add"
                aria-label={`${date} 일정 추가`}
                title="일정 추가"
                onClick={(event) => {
                  event.stopPropagation();
                  openComposer(date);
                }}
              >
                +
              </button>
            </div>

            {holiday && <div className="notion-holiday-bar" title={holiday}>{holiday}</div>}

            <div className="notion-schedule-list">
              {schedules.slice(0, 4).map((schedule) => {
                const startsHere = schedule.startDate === date;
                const endsHere = schedule.endDate === date;
                return (
                  <button
                    type="button"
                    key={schedule.id}
                    className={[
                      "notion-schedule-bar",
                      startsHere ? "period-start" : "period-continue",
                      endsHere ? "period-end" : "",
                      schedule.completed ? "completed" : "",
                    ].filter(Boolean).join(" ")}
                    style={{
                      background: schedule.color,
                      borderLeftColor: schedule.accentColor,
                      color: schedule.accentColor,
                    }}
                    title={`${schedule.startDate} ~ ${schedule.endDate}: ${schedule.text}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleSchedule(schedule.id);
                    }}
                  >
                    <span className="schedule-check" aria-hidden="true">
                      {schedule.completed ? "✓" : ""}
                    </span>
                    <span className="schedule-text">{schedule.text}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="schedule-delete"
                      aria-label={`${schedule.text} 삭제`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDeleteSchedule(schedule.id);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          onDeleteSchedule(schedule.id);
                        }
                      }}
                    >
                      ×
                    </span>
                  </button>
                );
              })}
            </div>

          </>
        )}
      </div>
    );
  });

  return (
    <div className="notion-cal-shell">
      <div className="notion-cal-topbar">
        <div className="notion-cal-month">{year}년 {monthNumber}월</div>
        <div className="notion-cal-actions">
          <div className="calendar-segment-tabs" role="tablist" aria-label="캘린더 화면 전환">
            <button type="button" className="active" role="tab" aria-selected="true">
              캘린더
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="false"
              onClick={() => onOpenRecords(selectedDate)}
            >
              공부 기록
            </button>
          </div>
          <div className="notion-nav-ghost">
            <button type="button" onClick={() => changeMonth(-1)} title="이전 달" aria-label="이전 달">
              <ChevronLeft size={15} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeMonth(today.slice(0, 7));
                onSelectDate(today);
              }}
            >
              오늘
            </button>
            <button type="button" onClick={() => changeMonth(1)} title="다음 달" aria-label="다음 달">
              <ChevronRight size={15} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      <div className="notion-dow-header">
        {WEEKDAYS.map((day) => <div className="notion-dow-cell" key={day}>{day}</div>)}
      </div>
      <div
        className="notion-grid-body"
        style={{ gridTemplateRows: `repeat(${totalCells / 7}, minmax(0, 1fr))` }}
      >
        {cells}
      </div>
      {composerDate &&
        createPortal(
          <div
            className="calendar-schedule-popover"
            role="dialog"
            aria-label="일정 추가"
            style={{ top: popoverPosition.top, left: popoverPosition.left }}
          >
            <div className="calendar-popover-header">
              <div>
                {new Intl.DateTimeFormat("ko-KR", {
                  month: "long",
                  day: "numeric",
                  weekday: "short",
                }).format(new Date(`${composerDate}T12:00:00`))}
              </div>
              <button type="button" aria-label="닫기" onClick={closeComposer}>
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>
            <form className="calendar-popover-form" onSubmit={submitSchedule}>
              <div className="calendar-popover-input-row">
                <div className="notion-color-picker">
                  <button
                    type="button"
                    className="notion-color-dot"
                    style={{
                      background: SCHEDULE_COLORS[selectedColorIndex][0],
                      borderColor: SCHEDULE_COLORS[selectedColorIndex][1],
                    }}
                    aria-label="일정 컬러 선택"
                    aria-expanded={colorOpen}
                    onClick={() => setColorOpen((open) => !open)}
                  >
                    <ChevronRight size={10} strokeWidth={1.75} className="color-dot-chevron" />
                  </button>
                  {colorOpen && (
                    <div className="notion-color-menu">
                      {SCHEDULE_COLORS.map(([color, accent, label], index) => (
                        <button
                          type="button"
                          key={color}
                          className="notion-color-option"
                          aria-label={label}
                          title={label}
                          style={{ background: color, borderColor: accent }}
                          onClick={() => {
                            setSelectedColorIndex(index);
                            setColorOpen(false);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <input
                  className="calendar-popover-input"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="일정·메모 입력 후 Enter..."
                  maxLength={50}
                  autoFocus
                  aria-label="일정·메모 입력"
                />
                <button type="submit" className="calendar-popover-plus" aria-label="일정 추가">
                  <Plus size={16} strokeWidth={1.75} />
                </button>
              </div>
              <label className="calendar-popover-enddate">
                <span>종료일</span>
                <input
                  type="date"
                  value={draftEndDate}
                  min={composerDate}
                  onChange={(event) => setDraftEndDate(event.target.value)}
                />
              </label>
            </form>
            <div className="calendar-popover-checklist">
              {allSchedules
                .filter((item) => composerDate >= item.startDate && composerDate <= item.endDate)
                .map((item) => (
                  <div className="calendar-popover-check-row" key={item.id}>
                    <button
                      type="button"
                      className={`calendar-popover-check${item.completed ? " checked" : ""}`}
                      style={{ borderColor: item.accentColor, color: item.accentColor }}
                      aria-label={item.completed ? "완료 해제" : "완료"}
                      onClick={() => onToggleSchedule(item.id)}
                    >
                      {item.completed ? "✓" : ""}
                    </button>
                    <span className={item.completed ? "completed" : ""}>{item.text}</span>
                    <button
                      type="button"
                      className="calendar-popover-delete"
                      aria-label={`${item.text} 삭제`}
                      onClick={() => onDeleteSchedule(item.id)}
                    >
                      <X size={14} strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              {!allSchedules.some((item) => composerDate >= item.startDate && composerDate <= item.endDate) && (
                <div className="calendar-popover-empty">등록된 일정이 없습니다.</div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
