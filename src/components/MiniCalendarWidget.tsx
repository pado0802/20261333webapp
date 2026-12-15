import { useState, type FormEvent, type KeyboardEvent } from "react";
import type { CalendarMemo } from "./CalendarView";
import { useKoreanHolidays } from "../hooks/useKoreanHolidays";

type MiniCalendarWidgetProps = {
  selectedDate: string;
  month: string;
  today: string;
  memosByDate: Record<string, CalendarMemo[]>;
  onSelectDate: (date: string) => void;
  onChangeMonth: (month: string) => void;
  onAddMemo: (date: string, text: string) => void;
  onDeleteMemo: (date: string, id: string) => void;
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function MiniCalendarWidget({
  selectedDate,
  month,
  today,
  memosByDate,
  onSelectDate,
  onChangeMonth,
  onAddMemo,
  onDeleteMemo,
}: MiniCalendarWidgetProps) {
  const [memoDraft, setMemoDraft] = useState("");
  const [year, monthNumber] = month.split("-").map(Number);
  const previousHolidays = useKoreanHolidays(year - 1);
  const holidaysInYear = useKoreanHolidays(year);
  const nextHolidays = useKoreanHolidays(year + 1);
  const holidays = { ...previousHolidays, ...holidaysInYear, ...nextHolidays };
  const monthIndex = monthNumber - 1;
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const lastDate = new Date(year, monthNumber, 0).getDate();
  const selectedMemos = memosByDate[selectedDate] ?? [];
  const days = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: lastDate }, (_, index) => index + 1),
  ];

  function shiftMonth(amount: number) {
    const next = new Date(year, monthIndex + amount, 1);
    onChangeMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`);
    onSelectDate(dateKey(next.getFullYear(), next.getMonth(), 1));
  }

  function submitMemo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = memoDraft.trim();
    if (!text) return;
    onAddMemo(selectedDate, text);
    setMemoDraft("");
  }

  function selectDay(date: string) {
    onSelectDate(date);
  }

  function handleDayKeyDown(event: KeyboardEvent<HTMLDivElement>, date: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectDay(date);
    }
  }

  return (
    <>
      <div className="cal-head">
        <button type="button" className="mini-calendar-nav-btn" onClick={() => shiftMonth(-1)} aria-label="이전 달">‹</button>
        <span>{year}년 {monthNumber}월</span>
        <button type="button" className="mini-calendar-nav-btn" onClick={() => shiftMonth(1)} aria-label="다음 달">›</button>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((day) => <div className="cal-dow" key={day}>{day}</div>)}
        {days.map((day, index) => {
          if (day === null) return <div key={`empty-${index}`} />;
          const date = dateKey(year, monthIndex, day);
          const hasMemo = Boolean(memosByDate[date]?.length);
          const holiday = holidays[date];
          const classes = [
            "cal-day",
            date === today ? "today" : "",
            date === selectedDate ? "selected" : "",
            holiday ? "holiday" : "",
          ].filter(Boolean).join(" ");
          return (
            <div
              key={date}
              className={classes}
              title={`${holiday ? `${holiday} · ` : ""}${hasMemo ? "메모 있음" : ""}`}
              role="button"
              tabIndex={0}
              aria-pressed={date === selectedDate}
              onClick={() => selectDay(date)}
              onKeyDown={(event) => handleDayKeyDown(event, date)}
            >
              <span className="cal-day-num-wrap">
                {day}
                {hasMemo && <span className="cal-day-memo-bullet" />}
              </span>
              {holiday && <span className="cal-hol-name">{holiday}</span>}
            </div>
          );
        })}
      </div>
      <form className="cal-quick-memo-row" onSubmit={submitMemo}>
        <input
          type="text"
          className="ux-input"
          value={memoDraft}
          onChange={(event) => setMemoDraft(event.target.value)}
          placeholder={`${selectedDate} 한 줄 입력...`}
          maxLength={50}
          aria-label="캘린더 메모"
          style={{ height: 24, fontSize: "0.68rem" }}
        />
        <button
          type="submit"
          className="mini-chip-btn"
          style={{ height: 24, padding: "0 7px" }}
          aria-label="선택한 날짜에 메모 추가"
        >
          +
        </button>
      </form>
      {selectedMemos.length > 0 && (
        <div className="cal-widget-selected-memos" aria-live="polite">
          {selectedMemos.map((memo) => (
            <div
              className="cal-widget-selected-memo"
              key={memo.id}
              title={memo.text}
              style={{
                color:
                  memo.accentColor ??
                  (memo.color && memo.color !== "#111318"
                    ? memo.color
                    : "var(--text-main)"),
                background:
                  memo.highlight && memo.highlight !== "transparent"
                    ? memo.highlight
                    : memo.color && memo.color !== "#111318"
                      ? memo.color
                      : "rgba(var(--card-rgb), 0.55)",
                borderLeftColor:
                  memo.accentColor ??
                  (memo.color && memo.color !== "#111318"
                    ? memo.color
                    : "var(--accent-color)"),
              }}
            >
              <span>{memo.text}</span>
              <button
                type="button"
                className="cal-widget-memo-delete"
                aria-label={`${memo.text} 삭제`}
                title="메모 삭제"
                onClick={() => onDeleteMemo(selectedDate, memo.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
