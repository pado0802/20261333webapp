import { useState, type FormEvent } from "react";
import type { StudySession } from "../types";

type RecordsViewProps = {
  date: string;
  sessions: StudySession[];
  goalMinutes: number;
  onBack: () => void;
  onSelectDate: (date: string) => void;
  onSaveSession: (
    id: string | null,
    subject: string,
    startAt: number,
    endAt: number,
  ) => void;
  onDeleteSession: (id: string) => void;
};

function formatDuration(seconds: number) {
  const totalMinutes = Math.floor(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours > 0 ? `${hours}시간 ` : ""}${minutes}분`;
}

function formatHoursMinutesSeconds(seconds: number) {
  const totalSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function formatClock(timestamp: number) {
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestamp));
}

function localDateKey(timestamp: number) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function clockValue(timestamp: number) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function RecordsView({
  date,
  sessions,
  goalMinutes,
  onBack,
  onSelectDate,
  onSaveSession,
  onDeleteSession,
}: RecordsViewProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sessionDate, setSessionDate] = useState(date);
  const [subject, setSubject] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [error, setError] = useState("");
  const totalSeconds = sessions.reduce((total, item) => total + item.seconds, 0);
  const goalSeconds = Math.max(60, goalMinutes * 60);
  const goalPercent = Math.min(100, Math.round((totalSeconds / goalSeconds) * 100));
  const [year, month, day] = date.split("-");
  const subjectTotals = new Map<string, number>();
  sessions.forEach((session) => {
    subjectTotals.set(
      session.subject || "일반 학습",
      (subjectTotals.get(session.subject || "일반 학습") ?? 0) +
        session.seconds,
    );
  });
  const sortedSessions = sessions
    .slice()
    .sort((a, b) => a.startAt - b.startAt);

  function openEditor(session?: StudySession) {
    setEditingId(session?.id ?? null);
    setSessionDate(session ? localDateKey(session.startAt) : date);
    setSubject(session?.subject ?? "");
    setStartTime(session ? clockValue(session.startAt) : "09:00");
    setEndTime(session ? clockValue(session.endAt) : "10:00");
    setError("");
    setDialogOpen(true);
  }

  function saveSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = subject.trim();
    if (!name || !sessionDate || !startTime || !endTime) {
      setError("날짜, 과목, 시작 및 종료 시각을 입력해 주세요.");
      return;
    }

    const startAt = new Date(`${sessionDate}T${startTime}:00`).getTime();
    let endAt = new Date(`${sessionDate}T${endTime}:00`).getTime();
    if (endAt <= startAt) endAt += 24 * 60 * 60 * 1000;
    if (!Number.isFinite(startAt) || !Number.isFinite(endAt)) {
      setError("올바른 날짜와 시간을 입력해 주세요.");
      return;
    }

    onSaveSession(editingId, name, startAt, endAt);
    onSelectDate(sessionDate);
    setDialogOpen(false);
  }

  return (
    <>
      <section className="surface-panel">
        <div className="panel-header-row">
          <div>
            <div className="panel-title-lg">
              선택 날짜: {year}년 {month}월 {day}일
            </div>
            <div className="panel-sub-desc">
              총 공부시간 {formatDuration(totalSeconds)} ({formatHoursMinutesSeconds(totalSeconds)}) · 일일 목표 달성률 {goalPercent}%
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="ghost-pill-btn" onClick={onBack}>
              플래너로
            </button>
            <button
              type="button"
              className="accent-pill-btn"
              onClick={() => openEditor()}
            >
              + 세션 기록 직접 추가
            </button>
          </div>
        </div>

        <div className="detail-split-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: "0.86rem", fontWeight: 800, color: "var(--text-main)" }}>
              과목별 기록
            </div>
            {subjectTotals.size === 0 ? (
              <div className="panel-sub-desc">
                이 날짜에 기록된 과목별 공부 시간이 없습니다.
              </div>
            ) : (
              Array.from(subjectTotals.entries()).map(([name, seconds]) => (
                <div className="session-item-card" key={name}>
                  <strong style={{ fontSize: "0.84rem" }}>{name}</strong>
                  <span className="session-time-badge">{formatDuration(seconds)}</span>
                </div>
              ))
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: "0.86rem", fontWeight: 800, color: "var(--text-main)" }}>
              공부 세션 기록 (시작 ~ 종료)
            </div>
            {sortedSessions.length === 0 ? (
              <div className="panel-sub-desc">
                공부 세션 기록이 없습니다. 타이머로 공부하거나 [세션 기록 직접 추가]를 눌러보세요.
              </div>
            ) : (
              sortedSessions.map((session) => (
                <div className="session-item-card" key={session.id}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="session-time-badge">
                      {formatClock(session.startAt)} ~ {formatClock(session.endAt)}
                    </span>
                    <strong style={{ fontSize: "0.84rem" }}>
                      {session.subject || "일반 학습"}
                    </strong>
                    <span style={{ fontSize: "0.78rem", color: "var(--text-sub)" }}>
                      ({formatDuration(session.seconds)})
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="mini-chip-btn"
                      onClick={() => openEditor(session)}
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      className="mini-chip-btn"
                      onClick={() => onDeleteSession(session.id)}
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {dialogOpen && (
        <div
          className="modal-overlay open"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialogOpen(false);
          }}
        >
          <form className="modal-card" onSubmit={saveSession}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 16 }}>
                {editingId ? "공부 세션 기록 수정" : "공부 세션 기록 추가"}
              </strong>
              <button
                type="button"
                className="drawer-fold-btn"
                aria-label="세션 편집 닫기"
                onClick={() => setDialogOpen(false)}
              >
                ✕
              </button>
            </div>
            <label>
              <span style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                날짜
              </span>
              <input
                type="date"
                className="ux-input"
                value={sessionDate}
                onChange={(event) => setSessionDate(event.target.value)}
                required
              />
            </label>
            <label>
              <span style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                과목
              </span>
              <input
                className="ux-input"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                maxLength={24}
                required
              />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label>
                <span style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                  시작 시각
                </span>
                <input
                  type="time"
                  className="ux-input"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  required
                />
              </label>
              <label>
                <span style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                  종료 시각
                </span>
                <input
                  type="time"
                  className="ux-input"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  required
                />
              </label>
            </div>
            {error && <p role="alert" className="panel-sub-desc">{error}</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="ux-action-btn"
                onClick={() => setDialogOpen(false)}
              >
                취소
              </button>
              <button type="submit" className="ux-action-btn emphasis">
                저장하기
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
