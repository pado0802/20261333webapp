import { useRef, useState, type FormEvent } from "react";
import type { ActiveSession, TimerMode, Todo } from "../types";

type StudyTimeWidgetProps = {
  totalSeconds: number;
  goalMinutes: number;
  onGoalMinutesChange: (minutes: number) => void;
};

export function StudyTimeWidget({
  totalSeconds,
  goalMinutes,
  onGoalMinutesChange,
}: StudyTimeWidgetProps) {
  const [goalInput, setGoalInput] = useState(String(goalMinutes));
  const goalDialogRef = useRef<HTMLDialogElement>(null);
  const goalInputRef = useRef<HTMLInputElement>(null);
  const progress = Math.min(
    100,
    Math.round((totalSeconds / Math.max(60, goalMinutes * 60)) * 100),
  );
  const goalHours = String(Math.floor(goalMinutes / 60)).padStart(2, "0");
  const goalRemainder = String(goalMinutes % 60).padStart(2, "0");

  function submitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const minutes = Number(goalInput);
    if (!Number.isFinite(minutes)) return;

    onGoalMinutesChange(Math.min(1440, Math.max(10, Math.round(minutes))));
    goalDialogRef.current?.close();
  }

  function openGoalEditor() {
    setGoalInput(String(goalMinutes));
    goalDialogRef.current?.showModal();
    const input = goalInputRef.current;
    input?.focus();
    window.requestAnimationFrame(() => input?.select());
  }

  return (
    <div className="today-clean-wrap">
      <div className="today-hms-hero">{formatTime(totalSeconds)}</div>
      <div className="today-goal-line">
        <span className="today-goal-caption">오늘의 목표 시간</span>
        <div className="today-goal-value-group">
          <strong className="today-goal-value">
            {goalHours}시간 {goalRemainder}분
          </strong>
          <button
            type="button"
            className="today-goal-action"
            aria-label="목표 시간 변경"
            title="목표 시간 변경"
            onClick={openGoalEditor}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m14 4 6 6M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
            </svg>
          </button>
        </div>
      </div>
      <div className="today-goal-divider" />
      <div className="today-goal-summary">
        <span>목표 달성률</span>
        <strong>{progress}%</strong>
      </div>
      <div
        className="goal-track"
        role="progressbar"
        aria-label="일일 공부 목표 달성률"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="goal-fill" style={{ width: `${progress}%` }} />
      </div>
      <dialog
        ref={goalDialogRef}
        className="today-goal-edit-dialog"
        aria-labelledby="today-goal-dialog-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) goalDialogRef.current?.close();
        }}
      >
        <form className="today-goal-edit-form" onSubmit={submitGoal}>
          <h2 id="today-goal-dialog-title" className="today-goal-dialog-title">
            오늘 목표 시간
          </h2>
          <label className="today-goal-dialog-label" htmlFor="today-goal-minutes">
            목표 공부 시간 (분)
          </label>
          <input
            ref={goalInputRef}
            id="today-goal-minutes"
            type="number"
            className="today-goal-input"
            min={10}
            max={1440}
            step={1}
            inputMode="numeric"
            enterKeyHint="done"
            value={goalInput}
            onChange={(event) => setGoalInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                goalDialogRef.current?.close();
              }
            }}
            required
          />
          <div className="today-goal-edit-actions">
            <button type="submit" className="today-goal-dialog-button primary">
              저장
            </button>
            <button
              type="button"
              className="today-goal-dialog-button"
              onClick={() => goalDialogRef.current?.close()}
            >
              취소
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

type FocusTimerWidgetProps = {
  mode: TimerMode;
  activeSession: ActiveSession | null;
  currentSubject: string;
  displaySeconds: number;
  timerMinutes: number;
  pomodoroCycles: number;
  onModeChange: (mode: TimerMode) => void;
  onTimerMinutesChange: (minutes: number) => void;
  onStartFinish: () => void;
  onReset: () => void;
};

export function FocusTimerWidget({
  mode,
  activeSession,
  currentSubject,
  displaySeconds,
  timerMinutes,
  pomodoroCycles,
  onModeChange,
  onTimerMinutesChange,
  onStartFinish,
  onReset,
}: FocusTimerWidgetProps) {
  const activeMode = activeSession?.mode ?? mode;
  const phase = activeSession?.phase ?? "focus";
  const modeLabel =
    activeMode === "pomodoro"
      ? `뽀모도로 ${phase === "focus" ? "집중 (25분)" : "휴식 (5분)"} · 완료 ${pomodoroCycles}회`
      : activeMode === "timer"
        ? `타이머 (${timerMinutes}분 설정)`
        : "스톱워치 · 시작 누르면 공부시간 기록";
  const modes: ReadonlyArray<[TimerMode, string]> = [
    ["stopwatch", "스톱워치"],
    ["timer", "타이머"],
    ["pomodoro", "뽀모도로"],
  ];

  return (
    <>
      <div className="integrated-timer-top">
        <div className="active-subj-pill">
          <span className="active-subj-dot" />
          <span>{activeSession?.subject ?? currentSubject}</span>
        </div>
        <div className="timer-mode-tabs" role="group" aria-label="타이머 종류">
          {modes.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`t-tab${activeMode === value ? " active" : ""}`}
              onClick={() => onModeChange(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="timer-center-stage">
        <div className="timer-digits" aria-live="polite">
          {formatTimer(displaySeconds)}
        </div>
        <div className="timer-sub">{modeLabel}</div>
      </div>
      {activeMode === "timer" && !activeSession && (
        <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
          <input
            type="number"
            className="ux-input"
            min={1}
            max={180}
            value={timerMinutes}
            onChange={(event) =>
              onTimerMinutesChange(
                Math.min(180, Math.max(1, Number(event.target.value) || 10)),
              )
            }
            aria-label="타이머 시간(분)"
            style={{ height: 26, fontSize: "0.72rem", width: 66, textAlign: "center" }}
          />
          <span style={{ fontSize: "0.7rem", color: "var(--text-sub)" }}>분</span>
        </div>
      )}
      <div className="timer-actions">
        <button className="t-btn primary-t-btn" type="button" onClick={onStartFinish}>
          {activeSession ? "완료·저장" : "시작"}
        </button>
        <button className="t-btn" type="button" onClick={onReset}>
          리셋
        </button>
      </div>
    </>
  );
}

type SubjectStatsWidgetProps = {
  subjects: string[];
  subjectTotals: Map<string, number>;
  currentSubject: string;
  onSelectSubject: (subject: string) => void;
  onAddSubject: (subject: string) => void;
};

export function SubjectStatsWidget({
  subjects,
  subjectTotals,
  currentSubject,
  onSelectSubject,
  onAddSubject,
}: SubjectStatsWidgetProps) {
  const [subjectDraft, setSubjectDraft] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  function submitSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const subject = subjectDraft.trim();
    if (!subject || subjects.includes(subject)) return;
    onAddSubject(subject);
    setSubjectDraft("");
    setShowAddForm(false);
  }

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
        <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-sub)" }}>
          과목 선택 시 타이머 연동
        </span>
        <button
          type="button"
          className="mini-chip-btn"
          onClick={() => setShowAddForm((visible) => !visible)}
        >
          + 과목 추가·관리
        </button>
      </div>
      {showAddForm && (
        <form className="todo-input-row" onSubmit={submitSubject}>
          <input
            className="ux-input"
            value={subjectDraft}
            onChange={(event) => setSubjectDraft(event.target.value)}
            maxLength={24}
            placeholder="과목 이름"
            aria-label="새 과목 이름"
          />
          <button type="submit" className="t-btn" style={{ flex: "0 0 42px", height: 28 }}>
            +
          </button>
        </form>
      )}
      <div className="subj-chip-wrap">
        {subjects.length === 0 ? (
          <span style={{ fontSize: "0.72rem", color: "var(--text-sub)" }}>
            과목을 추가해 공부 시간을 기록해 보세요.
          </span>
        ) : (
          subjects.map((subject) => (
            <button
              key={subject}
              type="button"
              className={`subj-chip${subject === currentSubject ? " active" : ""}`}
              onClick={() => onSelectSubject(subject)}
            >
              {subject}
            </button>
          ))
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {subjects.map((subject) => {
          const seconds = subjectTotals.get(subject) ?? 0;
          const progress = Math.min(100, Math.round((seconds / 3600) * 100));
          return (
            <div className="subj-stat-row" key={subject}>
              <div className="subj-stat-top">
                <span>{subject}</span>
                <span>{formatHoursMinutes(seconds)} / 60분</span>
              </div>
              <div className="subj-stat-bar">
                <div className="subj-stat-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

type TodoWidgetProps = {
  todos: Todo[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
};

export function TodoWidget({ todos, onAdd, onToggle, onDelete }: TodoWidgetProps) {
  const [draft, setDraft] = useState("");

  function submitTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft("");
  }

  return (
    <>
      <form className="todo-input-row" onSubmit={submitTodo}>
        <input
          className="ux-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={60}
          placeholder="할 일 추가..."
          aria-label="할 일 추가"
          style={{ height: 28, fontSize: "0.76rem" }}
        />
        <button type="submit" className="t-btn" style={{ flex: "0 0 42px", height: 28 }}>
          +
        </button>
      </form>
      <div className="todo-list">
        {todos.map((todo) => (
          <div className={`todo-item${todo.done ? " done" : ""}`} key={todo.id}>
            <button
              type="button"
              className="todo-left"
              aria-pressed={todo.done}
              onClick={() => onToggle(todo.id)}
            >
              <span className="pretty-checkbox">
                <svg viewBox="0 0 14 14" aria-hidden="true">
                  <polyline points="2.5 7.5 5.5 10.5 11.5 3.5" />
                </svg>
              </span>
              <span className="todo-text">{todo.text}</span>
            </button>
            <button
              type="button"
              className="todo-del"
              aria-label={`${todo.text} 삭제`}
              onClick={() => onDelete(todo.id)}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

type MemoWidgetProps = {
  value: string;
  onChange: (value: string) => void;
};

export function MemoWidget({ value, onChange }: MemoWidgetProps) {
  return (
    <>
      <label className="sr-only" htmlFor="quick-memo">자유 메모</label>
      <textarea
        id="quick-memo"
        className="memo-textarea"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="자유 메모를 적어보세요..."
      />
    </>
  );
}

function formatTime(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;

  return [hours, minutes, remainder]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function formatTimer(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return [minutes, remainder]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function formatHoursMinutes(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours}시간 ${minutes}분` : `${minutes}분`;
}
