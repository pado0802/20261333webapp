import { useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import type { ActiveSession, TimerMode, Todo } from "../types";

export const SUBJECT_COLORS = [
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
    const dialog = goalDialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    window.requestAnimationFrame(() => {
      const input = goalInputRef.current;
      input?.focus();
      input?.select();
    });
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
          <div className="today-goal-input-shell">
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
            <span className="today-goal-input-unit" aria-hidden="true">분</span>
          </div>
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
  selectedSubject: string;
  subjects: string[];
  subjectColors: Record<string, string>;
  displaySeconds: number;
  timerMinutes: number;
  onModeChange: (mode: TimerMode) => void;
  onTimerMinutesChange: (minutes: number) => void;
  onSelectSubject: (subject: string) => void;
  onToggleSession: (durationMinutes?: number) => void;
  onReset: () => void;
};

export function FocusTimerWidget({
  mode,
  activeSession,
  selectedSubject,
  subjects,
  subjectColors,
  displaySeconds,
  timerMinutes,
  onModeChange,
  onTimerMinutesChange,
  onSelectSubject,
  onToggleSession,
  onReset,
}: FocusTimerWidgetProps) {
  const [subjectPickerOpen, setSubjectPickerOpen] = useState(false);
  const [timerDraft, setTimerDraft] = useState(String(timerMinutes));
  const timerSettingsRef = useRef<HTMLDialogElement>(null);
  const timerInputRef = useRef<HTMLInputElement>(null);
  const activeMode = activeSession?.mode ?? mode;
  const selectedMode = activeMode === "stopwatch" ? "stopwatch" : "timer";
  const running = activeSession !== null && activeSession.pausedAt === undefined;
  const paused = activeSession !== null && activeSession.pausedAt !== undefined;
  const subject = activeSession ? activeSession.subject : selectedSubject;
  const selectedSubjectColor = subject
    ? subjectColors[subject] ??
      SUBJECT_COLORS[
        Math.max(0, subjects.indexOf(subject)) % SUBJECT_COLORS.length
      ]
    : undefined;
  const durationSeconds =
    activeSession && activeSession.mode !== "stopwatch"
      ? activeSession.durationSeconds
      : timerMinutes * 60;
  const remaining = Math.max(0, displaySeconds);
  const progress =
    selectedMode === "timer"
      ? durationSeconds > 0
        ? Math.min(1, Math.max(0, 1 - remaining / durationSeconds))
        : 0
      : (remaining % 60) / 60;
  const ringCircumference = 2 * Math.PI * 48;

  function openTimerSettings() {
    setTimerDraft(String(timerMinutes));
    const dialog = timerSettingsRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    window.requestAnimationFrame(() => {
      timerInputRef.current?.focus();
    });
  }

  function handleTimerPrimaryAction() {
    if (!activeSession && selectedMode === "timer") {
      openTimerSettings();
      return;
    }
    onToggleSession();
  }

  function saveTimerSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const minutes = Number(timerDraft);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 9999) return;
    onTimerMinutesChange(minutes);
    timerSettingsRef.current?.close();
    onToggleSession(minutes);
  }

  return (
    <div className="focus-timer-widget">
      <div className="focus-timer-mode-tabs" role="group" aria-label="타이머 모드">
        {([
          ["timer", "타이머"],
          ["stopwatch", "스톱워치"],
        ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`focus-timer-mode-tab${selectedMode === value ? " active" : ""}`}
              aria-pressed={selectedMode === value}
              onClick={() => onModeChange(value)}
            >
              {label}
            </button>
        ))}
      </div>

      <div
        className={`focus-timer-ring${selectedMode === "stopwatch" ? " stopwatch" : ""}`}
        role="timer"
        aria-label={`${selectedMode === "timer" ? "남은 시간" : "측정 시간"} ${selectedMode === "timer" ? formatTimer(remaining) : formatTime(remaining)}`}
      >
        <svg className="focus-timer-ring-svg" viewBox="0 0 104 104" aria-hidden="true">
          <circle className="focus-timer-ring-track" cx="52" cy="52" r="48" />
          <circle
            className="focus-timer-ring-progress"
            cx="52"
            cy="52"
            r="48"
            style={{
              strokeDasharray: ringCircumference,
              strokeDashoffset: ringCircumference * (1 - progress),
            }}
          />
        </svg>
        <div className="focus-timer-ring-content">
          {selectedMode === "timer" ? (
            <span className="focus-timer-caption">남은 시간</span>
          ) : null}
          <strong className="focus-timer-time" aria-live="off">
            {selectedMode === "timer"
              ? formatTimer(remaining)
              : formatTime(remaining)}
          </strong>
          {selectedMode === "timer" && (
            null
          )}
        </div>
      </div>

      {subjects.length > 0 && (
        <div className="focus-subject-accordion">
          <button
            type="button"
            className="focus-subject-trigger"
            aria-expanded={subjectPickerOpen}
            aria-controls="focus-subject-options"
            onClick={() => setSubjectPickerOpen((open) => !open)}
          >
            {subject && (
              <span
                className="focus-subject-dot"
                style={{ backgroundColor: selectedSubjectColor }}
              />
            )}
            <span className="focus-subject-label">
              {subject || "과목 선택"}
            </span>
            <svg
              className={subjectPickerOpen ? "expanded" : ""}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {subjectPickerOpen && (
            <div
              id="focus-subject-options"
              className="focus-subject-options"
              role="listbox"
              aria-label="공부 과목 선택"
            >
              <button
                type="button"
                className={`focus-subject-option${subject === "" ? " selected" : ""}`}
                role="option"
                aria-selected={subject === ""}
                onClick={() => {
                  onSelectSubject("");
                  setSubjectPickerOpen(false);
                }}
              >
                과목 선택 안 함
              </button>
              {subjects.map((name, index) => (
                <button
                  type="button"
                  className={`focus-subject-option${subject === name ? " selected" : ""}`}
                  key={name}
                  role="option"
                  aria-selected={subject === name}
                  onClick={() => {
                    onSelectSubject(name);
                    setSubjectPickerOpen(false);
                  }}
                >
                  <span
                    className="focus-subject-dot"
                    style={{
                      backgroundColor:
                        subjectColors[name] ??
                        SUBJECT_COLORS[index % SUBJECT_COLORS.length],
                    }}
                  />
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="focus-timer-actions">
        <button
          className="focus-timer-reset"
          type="button"
          onClick={onReset}
          aria-label="타이머 초기화 및 기록 저장"
          title="초기화"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4.5 8V4.5M4.5 8H8M5.2 8a7.5 7.5 0 1 1-1 6" />
          </svg>
        </button>
        <button
          className="focus-timer-primary"
          type="button"
          onClick={handleTimerPrimaryAction}
          aria-label={running ? "집중 타이머 일시정지" : paused ? "집중 타이머 이어하기" : "집중 타이머 시작"}
          title={running ? "일시정지" : paused ? "이어하기" : "시작하기"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {running ? (
              <path d="M8 5h3v14H8zM15 5h3v14h-3z" />
            ) : (
              <path d="m8 5 11 7-11 7z" />
            )}
          </svg>
        </button>
      </div>

      <dialog
        ref={timerSettingsRef}
        className="focus-timer-settings-dialog"
        aria-labelledby="focus-timer-settings-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            timerSettingsRef.current?.close();
          }
        }}
      >
        <form className="focus-timer-settings-form" onSubmit={saveTimerSettings}>
          <h2 id="focus-timer-settings-title" className="focus-timer-settings-title">
            타이머 시간 설정
          </h2>
          <div className="focus-timer-input-shell">
            <div className="focus-timer-value-row">
              <input
                ref={timerInputRef}
                id="focus-timer-minutes"
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={1}
                max={9999}
                step={1}
                value={timerDraft}
                style={{
                  width: `${Math.max(1, String(timerDraft).replace(/[^0-9]/g, "").length) * 1.05}em`,
                }}
                onChange={(event) => setTimerDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    timerSettingsRef.current?.close();
                  }
                }}
                required
              />
              <span className="focus-timer-input-unit" aria-hidden="true">분</span>
            </div>
            <div className="focus-timer-stepper" aria-label="타이머 시간 조절">
              <button
                type="button"
                aria-label="시간 증가"
                onClick={() => {
                  const next = Math.min(9999, (Number(timerDraft) || 1) + 1);
                  setTimerDraft(String(next));
                }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4z" /></svg>
              </button>
              <button
                type="button"
                aria-label="시간 감소"
                onClick={() => {
                  const next = Math.max(1, (Number(timerDraft) || 1) - 1);
                  setTimerDraft(String(next));
                }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4z" /></svg>
              </button>
            </div>
          </div>
          <div className="focus-timer-settings-actions">
            <button
              type="button"
              onClick={() => timerSettingsRef.current?.close()}
            >
              취소
            </button>
            <button type="submit" className="primary">시작</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

type SubjectStatsWidgetProps = {
  subjects: string[];
  subjectColors: Record<string, string>;
  subjectTotals: Map<string, number>;
  todaySeconds: number;
  currentSubject: string;
  onSelectSubject: (subject: string) => void;
  onAddSubject: (subject: string, color: string) => void;
  onRenameSubject: (
    subject: string,
    nextName: string,
    color: string,
  ) => boolean;
  onDeleteSubject: (subject: string) => boolean;
};

export function SubjectStatsWidget({
  subjects,
  subjectColors,
  subjectTotals,
  todaySeconds,
  currentSubject,
  onSelectSubject,
  onAddSubject,
  onRenameSubject,
  onDeleteSubject,
}: SubjectStatsWidgetProps) {
  const [subjectDraft, setSubjectDraft] = useState("");
  const [subjectColorDraft, setSubjectColorDraft] = useState<string>(SUBJECT_COLORS[0]);
  const [modal, setModal] = useState<"add" | "edit" | "delete" | null>(null);
  const [formError, setFormError] = useState("");
  const [editingSubject, setEditingSubject] = useState<string | null>(null);
  const subjectRows = subjects.map((subject, index) => ({
    subject,
    seconds: Math.max(0, subjectTotals.get(subject) ?? 0),
    color: subjectColors[subject] ?? SUBJECT_COLORS[index % SUBJECT_COLORS.length],
  }));
  const totalSeconds = Math.max(0, todaySeconds);
  const listedSubjectSeconds = subjectRows.reduce(
    (total, row) => total + row.seconds,
    0,
  );
  const unassignedSeconds = Math.max(0, totalSeconds - listedSubjectSeconds);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = String(totalMinutes % 60).padStart(2, "0");

  function closeModal() {
    setModal(null);
    setEditingSubject(null);
    setFormError("");
  }

  function openAddModal() {
    setSubjectDraft("");
    setSubjectColorDraft(SUBJECT_COLORS[0]);
    setEditingSubject(null);
    setFormError("");
    setModal("add");
  }

  function startEditingSubject(subject: string, color: string) {
    setEditingSubject(subject);
    setSubjectDraft(subject);
    setSubjectColorDraft(color);
    setFormError("");
    setModal("edit");
  }

  function submitSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const subject = subjectDraft.trim();
    if (!subject) {
      setFormError("과목 이름을 입력해 주세요.");
      return;
    }

    if (modal === "add") {
      if (subjects.includes(subject)) {
        setFormError("이미 등록된 과목입니다.");
        return;
      }
      onAddSubject(subject, subjectColorDraft);
    } else if (modal === "edit" && editingSubject) {
      if (!onRenameSubject(editingSubject, subject, subjectColorDraft)) {
        setFormError("이미 등록된 과목입니다.");
        return;
      }
    } else {
      return;
    }

    closeModal();
  }

  function confirmDeleteSubject() {
    if (!editingSubject) return;
    if (!onDeleteSubject(editingSubject)) {
      setFormError("공부 중인 과목은 타이머를 종료한 뒤 삭제할 수 있어요.");
      return;
    }
    closeModal();
  }

  return (
    <div className="subject-stats-content">
      {subjects.length > 0 && (
        <div className="subject-stats-toolbar">
          <button
            type="button"
            className="subject-add-button"
            onClick={openAddModal}
          >
            + 과목 추가
          </button>
        </div>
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
        </div>
        <div className="subject-total-value">
          <strong>{totalHours > 0 ? totalHours : "00"}</strong>
          <span>시간</span>
          <strong>{remainingMinutes}</strong>
          <span>분</span>
          <span className="subject-count-badge">{subjects.length}개 과목</span>
        </div>
        <div className="subject-total-segments" aria-label="과목별 공부 시간 비율">
          {subjectRows.length > 0 && totalSeconds > 0 ? (
            <>
              {subjectRows
                .filter((row) => row.seconds > 0)
                .map((row) => (
                  <span
                    key={row.subject}
                    style={{
                      width: `${(row.seconds / totalSeconds) * 100}%`,
                      backgroundColor: row.color,
                    }}
                  />
                ))}
              {unassignedSeconds > 0 && (
                <span
                  className="subject-total-segment-unassigned"
                  style={{ width: `${(unassignedSeconds / totalSeconds) * 100}%` }}
                  title="미지정 과목 또는 삭제된 과목"
                />
              )}
            </>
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
            onClick={openAddModal}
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

            return (
              <div className="subj-stat-row" key={subject}>
                <div className="subj-stat-top">
                  <div className="subj-stat-name-group">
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
                    <button
                      type="button"
                      className="subj-stat-edit"
                      aria-label={`${subject} 과목 이름 수정`}
                      title="과목 이름 수정"
                      onClick={() => startEditingSubject(subject, color)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="m14 4 6 6M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
                      </svg>
                    </button>
                  </div>
                  <div className="subj-stat-value">
                    <span>{formatHoursMinutes(seconds)}</span>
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
              </div>
            );
          })}
        </section>
      )}
      {modal !== null &&
        createPortal(
          <div
            className="modal-overlay open subject-modal-overlay"
            onMouseDown={closeModal}
          >
            <section
              className={`modal-card subject-modal-card${modal === "delete" ? " subject-delete-card" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="subject-modal-title"
              onMouseDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === "Escape") closeModal();
              }}
            >
              {modal === "delete" ? (
                <>
                  <header className="subject-modal-header">
                    <h2 id="subject-modal-title">과목을 삭제할까요?</h2>
                    <button
                      type="button"
                      className="subject-modal-close"
                      aria-label="닫기"
                      onClick={closeModal}
                    >
                      ×
                    </button>
                  </header>
                  <div className="subject-delete-target">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4.5 7h15M9 7V4.5h6V7m-8.5 0 1 13h9l1-13M10 10.5v6M14 10.5v6" />
                    </svg>
                    {editingSubject}
                  </div>
                  <p className="subject-modal-description">
                    삭제하면 과목 목록에서 제거돼요.
                  </p>
                  {formError && (
                    <p className="subject-modal-error" role="alert">
                      {formError}
                    </p>
                  )}
                  <div className="subject-modal-actions">
                    <button
                      type="button"
                      className="subject-modal-secondary"
                      onClick={() => {
                        setFormError("");
                        setModal("edit");
                      }}
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      className="subject-modal-danger"
                      onClick={confirmDeleteSubject}
                    >
                      삭제
                    </button>
                  </div>
                </>
              ) : (
                <form className="subject-modal-form" onSubmit={submitSubject}>
                  <header className="subject-modal-header">
                    <div>
                      <h2 id="subject-modal-title">
                        {modal === "add" ? "과목 추가" : "과목 수정"}
                      </h2>
                      <p className="subject-modal-description">
                        {modal === "add"
                          ? "공부 시간을 기록할 과목을 추가해요."
                          : "과목 이름과 표시 색상을 바꿀 수 있어요."}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="subject-modal-close"
                      aria-label="닫기"
                      onClick={closeModal}
                    >
                      ×
                    </button>
                  </header>
                  <div className="subject-modal-field">
                    <label htmlFor="subject-modal-name">과목명</label>
                    <input
                      id="subject-modal-name"
                      className="ux-input"
                      value={subjectDraft}
                      onChange={(event) => {
                        setSubjectDraft(event.target.value);
                        setFormError("");
                      }}
                      maxLength={24}
                      placeholder="예: 수학"
                      autoFocus
                    />
                  </div>
                  <fieldset className="subject-modal-field subject-color-field">
                    <legend>과목 색상</legend>
                    <div className="subject-color-palette">
                      {SUBJECT_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`subject-color-swatch${subjectColorDraft.toLowerCase() === color.toLowerCase() ? " selected" : ""}`}
                          style={{ backgroundColor: color }}
                          aria-label={`${color} 색상`}
                          aria-pressed={
                            subjectColorDraft.toLowerCase() === color.toLowerCase()
                          }
                          onClick={() => setSubjectColorDraft(color)}
                        >
                          {subjectColorDraft.toLowerCase() === color.toLowerCase() && (
                            <span aria-hidden="true">✓</span>
                          )}
                        </button>
                      ))}
                      <label
                        className={`subject-color-swatch subject-custom-swatch${SUBJECT_COLORS.some((color) => color.toLowerCase() === subjectColorDraft.toLowerCase()) ? "" : " selected"}`}
                        title="사용자 지정 색상"
                      >
                        <span aria-hidden="true">
                          <svg viewBox="0 0 24 24">
                            <path d="m14.5 4.5 5 5M17 3l4 4-2 2-4-4 2-2ZM14 5l5 5-9 9H5v-5l9-9Z" />
                          </svg>
                        </span>
                        <input
                          type="color"
                          value={subjectColorDraft}
                          aria-label="사용자 지정 색상 선택"
                          onChange={(event) => setSubjectColorDraft(event.target.value)}
                        />
                      </label>
                    </div>
                  </fieldset>
                  {formError && (
                    <p className="subject-modal-error" role="alert">
                      {formError}
                    </p>
                  )}
                  <div className="subject-modal-actions">
                    {modal === "edit" && (
                      <button
                        type="button"
                        className="subject-modal-delete-link"
                        onClick={() => {
                          setFormError("");
                          setModal("delete");
                        }}
                      >
                        삭제
                      </button>
                    )}
                    <span className="subject-modal-action-spacer" />
                    <button
                      type="button"
                      className="subject-modal-secondary"
                      onClick={closeModal}
                    >
                      취소
                    </button>
                    <button type="submit" className="subject-modal-primary">
                      {modal === "add" ? "등록" : "저장"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>,
          document.body,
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
        <button type="submit" className="todo-add-btn" aria-label="할 일 추가">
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
