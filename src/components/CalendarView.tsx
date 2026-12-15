import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useKoreanHolidays } from "../hooks/useKoreanHolidays";

export type CalendarMemo = {
  id: string;
  text: string;
  color: string;
  highlight: string;
};

type CalendarViewProps = {
  selectedDate: string;
  month: string;
  today: string;
  studySecondsByDate: Record<string, number>;
  memosByDate: Record<string, CalendarMemo[]>;
  onSelectDate: (date: string) => void;
  onChangeMonth: (month: string) => void;
  onAddMemo: (
    date: string,
    text: string,
    color?: string,
    highlight?: string,
  ) => void;
  onDeleteMemo: (date: string, id: string) => void;
  onClearMemos: (date: string) => void;
  onOpenRecords: (date: string) => void;
  onBackToPlanner: () => void;
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const TEXT_COLORS = [
  ["#111318", "검정"],
  ["#dc2626", "빨강"],
  ["#2563eb", "파랑"],
  ["#059669", "초록"],
  ["#7c3aed", "보라"],
] as const;
const HIGHLIGHTS = [
  ["transparent", "없음"],
  ["#fef08a", "노랑"],
  ["#fbcfe8", "핑크"],
  ["#bbf7d0", "민트"],
  ["#bae6fd", "하늘"],
] as const;

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatHoursMinutes(totalSeconds: number) {
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}시간 ${minutes}분` : `${minutes}분`;
}

function formatDateHeading(date: string) {
  const [year, month, day] = date.split("-");
  return `${year}년 ${month}월 ${day}일`;
}

function getMemoTextColor(memo: CalendarMemo) {
  return memo.color && memo.color !== "#111318"
    ? memo.color
    : "var(--text-main)";
}

export function CalendarView({
  selectedDate,
  month,
  today,
  studySecondsByDate,
  memosByDate,
  onSelectDate,
  onChangeMonth,
  onAddMemo,
  onDeleteMemo,
  onClearMemos,
  onOpenRecords,
  onBackToPlanner,
}: CalendarViewProps) {
  const [draft, setDraft] = useState("");
  const [selectedColor, setSelectedColor] = useState("#111318");
  const [selectedHighlight, setSelectedHighlight] = useState("transparent");
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  const [year, monthNumber] = month.split("-").map(Number);
  const holidaysInYear = useKoreanHolidays(year);
  const holidays = holidaysInYear;
  const monthDate = new Date(year, monthNumber - 1, 1);
  const firstDay = monthDate.getDay();
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const previousMonthDays = new Date(year, monthNumber - 1, 0).getDate();
  const totalCells = 42;
  const selectedMemos = memosByDate[selectedDate] ?? [];

  function submitMemo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onAddMemo(selectedDate, text, selectedColor, selectedHighlight);
    setDraft("");
  }

  function changeMonth(amount: number) {
    const next = new Date(year, monthNumber - 1 + amount, 1);
    const nextMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
    onChangeMonth(nextMonth);
    onSelectDate(dateKey(next.getFullYear(), next.getMonth() + 1, 1));
  }

  function selectCalendarDate(date: string) {
    onSelectDate(date);
    if (date.slice(0, 7) !== month) onChangeMonth(date.slice(0, 7));
  }

  function handleCellKeyDown(
    event: KeyboardEvent<HTMLDivElement>,
    date: string,
  ) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectCalendarDate(date);
    }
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
    const memos = memosByDate[date] ?? [];
    const holiday = holidays[date];
    const classes = [
      "notion-day-cell",
      isOtherMonth ? "other-month" : "",
      date === today ? "today-cell" : "",
      date === selectedDate ? "selected-cell" : "",
      holiday ? "holiday-cell" : "",
    ].filter(Boolean).join(" ");

    return (
      <div
        key={date}
        className={`${classes}${isOtherMonth ? " empty-other-month" : ""}`}
        role={isOtherMonth ? undefined : "button"}
        tabIndex={isOtherMonth ? -1 : 0}
        aria-pressed={isOtherMonth ? undefined : date === selectedDate}
        onClick={isOtherMonth ? undefined : () => selectCalendarDate(date)}
        onKeyDown={isOtherMonth ? undefined : (event) => handleCellKeyDown(event, date)}
      >
        {!isOtherMonth && (
          <>
            <div className="notion-day-header">
              <span
                className={`notion-day-num${cellDate.getDate() === 1 ? " month-day-num" : ""}`}
              >
                {cellDate.getDate() === 1
                  ? `${cellDate.getMonth() + 1}/${cellDate.getDate()}`
                  : cellDate.getDate()}
              </span>
              {(studySecondsByDate[date] ?? 0) > 0 && (
                <span className="notion-study-pill">
                  {formatHoursMinutes(studySecondsByDate[date])}
                </span>
              )}
            </div>
            {holiday && (
              <div className="notion-holiday-bar" title={holiday}>
                {holiday}
              </div>
            )}
            {memos.slice(0, 3).map((memo) => (
              <div
                className="notion-event-bar"
                key={memo.id}
                style={{
                  color: getMemoTextColor(memo),
                  background:
                    memo.highlight && memo.highlight !== "transparent"
                      ? memo.highlight
                      : `color-mix(in srgb, ${getMemoTextColor(memo)} 12%, rgba(var(--card-rgb), 0.96))`,
                  borderLeftColor: getMemoTextColor(memo),
                }}
                title={memo.text}
              >
                {memo.text}
              </div>
            ))}
            {memos.length > 3 && (
              <div style={{ fontSize: "0.64rem", fontWeight: 700, color: "var(--text-sub)", paddingLeft: 4 }}>
                +{memos.length - 3}개 더보기
              </div>
            )}
          </>
        )}
      </div>
    );
  });

  return (
    <div className="notion-cal-shell">
      <div className="notion-cal-topbar">
        <div className="notion-cal-title-group">
          <div className="notion-cal-month">{year}년 {monthNumber}월</div>
          <div className="notion-nav-pill">
            <button type="button" onClick={() => changeMonth(-1)} title="이전 달">‹</button>
            <button
              type="button"
              onClick={() => {
                onChangeMonth(today.slice(0, 7));
                onSelectDate(today);
              }}
            >
              오늘
            </button>
            <button type="button" onClick={() => changeMonth(1)} title="다음 달">›</button>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <button
            type="button"
            className="ghost-pill-btn"
            style={{ height: 32, fontSize: "0.78rem" }}
            onClick={() => onOpenRecords(selectedDate)}
          >
            공부 기록 상세
          </button>
          <button
            type="button"
            className="ghost-pill-btn"
            style={{ height: 32, fontSize: "0.78rem" }}
            onClick={onBackToPlanner}
          >
            플래너
          </button>
        </div>
      </div>

      <div className="notion-dow-header">
        {WEEKDAYS.map((day) => <div className="notion-dow-cell" key={day}>{day}</div>)}
      </div>
      <div
        className="notion-grid-body"
        style={{
          gridTemplateRows: `repeat(${totalCells / 7}, minmax(0, 1fr))`,
        }}
      >
        {cells}
      </div>

      <div className="notion-detail-drawer">
        <div className="panel-header-row">
          <strong style={{ fontSize: "0.88rem", color: "var(--text-main)" }}>
            {formatDateHeading(selectedDate)} 일정 · 메모
          </strong>
        </div>
        <div className="cal-memo-compact-row">
          <form
            className="cal-line-input-row"
            onSubmit={submitMemo}
            style={{ flex: 1, minWidth: 0 }}
          >
            <div className="style-dropdown-wrap">
              <button
                type="button"
                className="style-picker-trigger"
                title="글자색 및 형광펜 선택"
                style={{ height: 32, padding: "0 9px" }}
                aria-expanded={stylePickerOpen}
                onClick={() => setStylePickerOpen((open) => !open)}
              >
                <span
                  className="style-preview-badge"
                  style={{
                    color: selectedColor,
                    background:
                      selectedHighlight === "transparent"
                        ? "transparent"
                        : selectedHighlight,
                  }}
                >
                  가
                </span>
                <span style={{ fontSize: "0.7rem", opacity: 0.7 }}>▾</span>
              </button>
              <div className={`style-popover-menu${stylePickerOpen ? " open" : ""}`}>
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "#4b5563", marginBottom: 5 }}>
                    글자 색상
                  </div>
                  <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
                    {TEXT_COLORS.map(([color, label]) => (
                      <button
                        key={color}
                        type="button"
                        className={`cal-color-chip${selectedColor === color ? " selected" : ""}`}
                        style={{ background: color, width: 20, height: 20 }}
                        title={label}
                        aria-label={label}
                        onClick={() => setSelectedColor(color)}
                      />
                    ))}
                    <input
                      type="color"
                      value={selectedColor}
                      title="직접 색상 선택"
                      aria-label="직접 글자 색상 선택"
                      style={{ width: 22, height: 22, border: "none", background: "transparent", cursor: "pointer" }}
                      onChange={(event) => setSelectedColor(event.target.value)}
                    />
                  </div>
                </div>
                <div style={{ height: 1, background: "rgba(17,19,24,0.08)" }} />
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "#4b5563", marginBottom: 5 }}>
                    형광펜 배경
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {HIGHLIGHTS.map(([color, label]) => (
                      <button
                        key={color}
                        type="button"
                        className={`cal-hl-pill${color === "transparent" ? " none-pill" : ""}${selectedHighlight === color ? " selected" : ""}`}
                        style={{
                          background:
                            color === "transparent" ? undefined : color,
                          width: 26,
                          height: 20,
                        }}
                        title={label}
                        aria-label={`${label} 형광펜`}
                        onClick={() => setSelectedHighlight(color)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <input
              type="text"
              className="ux-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="일정·메모 입력 후 Enter..."
              maxLength={50}
              aria-label="일정·메모 입력"
              style={{ height: 32, fontSize: "0.78rem" }}
            />
            <button
              type="submit"
              className="accent-pill-btn"
              style={{ height: 32, padding: "0 12px", fontSize: "0.76rem", flexShrink: 0 }}
            >
              추가
            </button>
            <button
              type="button"
              className="ghost-pill-btn"
              style={{ height: 32, fontSize: "0.74rem", padding: "0 10px", flexShrink: 0 }}
              onClick={() => onClearMemos(selectedDate)}
            >
              전체 삭제
            </button>
          </form>
        </div>
        <div className="cal-line-items-wrap" style={{ maxWidth: 620 }}>
          {selectedMemos.map((memo) => (
            <div
              className="cal-line-item-row"
              key={memo.id}
            >
              <span
                className="cal-line-item-badge"
                style={{
                  color: getMemoTextColor(memo),
                  background:
                    memo.highlight === "transparent"
                      ? `color-mix(in srgb, ${getMemoTextColor(memo)} 12%, rgba(var(--card-rgb), 0.96))`
                      : memo.highlight,
                }}
              >
                {memo.text}
              </span>
              <button
                type="button"
                className="todo-del"
                title="줄 삭제"
                aria-label={`${memo.text} 삭제`}
                onClick={() => onDeleteMemo(selectedDate, memo.id)}
              >
                ✕
              </button>
            </div>
          ))}
          {selectedMemos.length === 0 && (
            <div style={{ fontSize: "0.76rem", color: "var(--text-sub)", padding: "4px 2px" }}>
              등록된 일정·메모가 없습니다.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
