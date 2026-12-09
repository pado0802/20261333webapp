import { useRef, useState, type FormEvent } from "react";
import type { ActiveSession, TimerMode, Todo } from "../types";

const SUBJECT_COLORS = [
  "#6f9c87",
  "#8299c4",
  "#b89d64",
  "#b486a0",
  "#829c70",
  "#d18a68",
] as const;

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

    onGoalMinutesChange(Math.min(1440, Math.max(0, Math.round(minutes))));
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
      <div className="today-time-goal-group">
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
      </div>
      <div className="today-goal-divider" />
      <div className="today-progress-group">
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
            min={0}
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
  onRenameSubject: (subject: string, nextName: string) => boolean;
};

export function SubjectStatsWidget({
  subjects,
  subjectTotals,
  currentSubject,
  onSelectSubject,
  onAddSubject,
  onRenameSubject,
}: SubjectStatsWidgetProps) {
  const [subjectDraft, setSubjectDraft] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [subjectError, setSubjectError] = useState("");
  const [editingSubject, setEditingSubject] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editError, setEditError] = useState("");
  const subjectRows = subjects.map((subject, index) => ({
    subject,
    seconds: Math.max(0, subjectTotals.get(subject) ?? 0),
    color: SUBJECT_COLORS[index % SUBJECT_COLORS.length],
  }));
  const totalSeconds = Array.from(subjectTotals.values()).reduce(
    (total, seconds) => total + Math.max(0, seconds),
    0,
  );
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = String(totalMinutes % 60).padStart(2, "0");

  function submitSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const subject = subjectDraft.trim();
    if (!subject) {
      setSubjectError("과목 이름을 입력해 주세요.");
      return;
    }
    if (subjects.includes(subject)) {
      setSubjectError("이미 등록된 과목입니다.");
      return;
    }
    onAddSubject(subject);
    setSubjectDraft("");
    setShowAddForm(false);
    setSubjectError("");
  }

  function startEditingSubject(subject: string) {
    setEditingSubject(subject);
    setEditDraft(subject);
    setEditError("");
  }

  function submitSubjectRename(
    event: FormEvent<HTMLFormElement>,
    subject: string,
  ) {
    event.preventDefault();
    const nextName = editDraft.trim();
    if (!nextName) {
      setEditError("과목 이름을 입력해 주세요.");
      return;
    }
    if (nextName !== subject && !onRenameSubject(subject, nextName)) {
      setEditError("이미 등록된 과목입니다.");
      return;
    }
    setEditingSubject(null);
    setEditError("");
  }

  return (
    <div className="subject-stats-content">
      <div className="subject-stats-toolbar">
        <button
          type="button"
          className="subject-add-button"
          aria-expanded={showAddForm}
          onClick={() => {
            setShowAddForm((visible) => !visible);
            setSubjectError("");
          }}
        >
          {showAddForm ? "취소" : "+ 과목 추가"}
        </button>
      </div>
      {showAddForm && (
        <form className="subject-add-form" onSubmit={submitSubject}>
          <input
            className="ux-input"
            value={subjectDraft}
            onChange={(event) => {
              setSubjectDraft(event.target.value);
              setSubjectError("");
            }}
            maxLength={24}
            placeholder="과목 이름"
            aria-label="새 과목 이름"
            autoFocus
          />
          <button type="submit" className="subject-form-submit">
            추가
          </button>
          {subjectError && (
            <span className="subject-form-error" role="alert">
              {subjectError}
            </span>
          )}
        </form>
      )}
      <section className="subject-total-card" aria-label="오늘 공부 시간 요약">
        <div className="subject-total-heading">
          <span className="subject-total-label">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8" />
              <path d="M12 7v5l3 2" />
            </svg>
            오늘 총 공부 시간
          </span>
          <span className="subject-count-badge">{subjects.length}개 과목</span>
        </div>
        <div className="subject-total-value">
          <strong>{totalHours > 0 ? totalHours : "00"}</strong>
          <span>시간</span>
          <strong>{remainingMinutes}</strong>
          <span>분</span>
        </div>
        <div className="subject-total-segments" aria-label="과목별 공부 시간 비율">
          {subjectRows.length > 0 && totalSeconds > 0 ? (
            subjectRows
              .filter((row) => row.seconds > 0)
              .map((row) => (
                <span
                  key={row.subject}
                  style={{
                    width: `${(row.seconds / totalSeconds) * 100}%`,
                    backgroundColor: row.color,
                  }}
                />
              ))
          ) : (
            <span className="subject-total-segment-empty" />
          )}
        </div>
      </section>
      {subjects.length === 0 ? (
        <div className="subject-empty-state">
          <span className="subject-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M4.5 5.5c2.8-.9 5.3-.5 7.5 1.2v13c-2.2-1.7-4.7-2.1-7.5-1.2zM19.5 5.5c-2.8-.9-5.3-.5-7.5 1.2v13c2.2-1.7 4.7-2.1 7.5-1.2z" />
            </svg>
          </span>
          <strong>아직 등록된 과목이 없어요.</strong>
          <p>과목을 추가하면 공부 시간이 자동으로 기록돼요.</p>
          <button
            type="button"
            className="subject-empty-add"
            onClick={() => setShowAddForm(true)}
          >
            + 첫 과목 추가하기
          </button>
        </div>
      ) : (
        <section className="subject-stats-list" aria-label="과목별 공부 시간">
          <div className="subject-stats-list-heading">
            <strong>과목별 시간</strong>
            <span>전체 공부 시간 대비</span>
          </div>
          {subjectRows.map(({ subject, seconds, color }) => {
            const progress =
              totalSeconds > 0 ? Math.min(100, (seconds / totalSeconds) * 100) : 0;
            const isEditing = editingSubject === subject;

            return (
              <div className="subj-stat-row" key={subject}>
                {isEditing ? (
                  <form
                    className="subject-edit-form"
                    onSubmit={(event) => submitSubjectRename(event, subject)}
                  >
                    <input
                      className="ux-input"
                      value={editDraft}
                      onChange={(event) => {
                        setEditDraft(event.target.value);
                        setEditError("");
                      }}
                      maxLength={24}
                      aria-label={`${subject} 과목 이름`}
                      autoFocus
                    />
                    <button type="submit" className="subject-form-submit">
                      저장
                    </button>
                    <button
                      type="button"
                      className="subject-form-cancel"
                      onClick={() => setEditingSubject(null)}
                    >
                      취소
                    </button>
                    {editError && (
                      <span className="subject-form-error" role="alert">
                        {editError}
                      </span>
                    )}
                  </form>
                ) : (
                  <>
                    <div className="subj-stat-top">
                      <button
                        type="button"
                        className={`subj-stat-name${subject === currentSubject ? " active" : ""}`}
                        aria-pressed={subject === currentSubject}
                        onClick={() => onSelectSubject(subject)}
                      >
                        <span
                          className="subj-stat-dot"
                          style={{ backgroundColor: color }}
                        />
                        <span>{subject}</span>
                      </button>
                      <div className="subj-stat-value">
                        <span>{formatHoursMinutes(seconds)}</span>
                        <button
                          type="button"
                          className="subj-stat-edit"
                          aria-label={`${subject} 과목 이름 수정`}
                          title="과목 이름 수정"
                          onClick={() => startEditingSubject(subject)}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="m14 4 6 6M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="subj-stat-bar">
                      <div
                        className="subj-stat-fill"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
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
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4.5 7h15M9.5 7V4.5h5V7m-8.5 0 1 13h10l1-13M10 10.5v6M14 10.5v6" />
              </svg>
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
