import { useMemo, useState, type FormEvent } from "react";
import { BarChart2, Calendar, ChevronDown, Clock, X } from "lucide-react";
import type { StudySession } from "../types";

type RecordsViewProps = {
  date: string;
  month: string;
  sessions: StudySession[];
  subjectColors: Record<string, string>;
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
  const totalMinutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours > 0 ? `${hours}시간 ` : ""}${minutes}분`;
}

function formatHMS(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = value % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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

function dateHeading(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "short" }).format(
    new Date(year, month - 1, day),
  );
  return `${month}월 ${day}일 (${weekday})`;
}

export function RecordsView({
  date,
  month,
  sessions,
  subjectColors,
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
  const [subjectFilter, setSubjectFilter] = useState("전체 과목");

  const [year, monthNumber] = month.split("-").map(Number);
  const monthPrefix = `${year}-${String(monthNumber).padStart(2, "0")}`;
  const monthSessions = useMemo(
    () => sessions.filter((session) => session.date.startsWith(monthPrefix)),
    [sessions, monthPrefix],
  );
  const totalSeconds = monthSessions.reduce((sum, session) => sum + session.seconds, 0);
  const subjectTotals = new Map<string, number>();
  const dailyTotals = new Map<string, number>();
  monthSessions.forEach((session) => {
    const name = session.subject || "일반 학습";
    subjectTotals.set(name, (subjectTotals.get(name) ?? 0) + session.seconds);
    dailyTotals.set(session.date, (dailyTotals.get(session.date) ?? 0) + session.seconds);
  });

  const sortedSubjects = Array.from(subjectTotals.entries()).sort((a, b) => b[1] - a[1]);
  const activeDates = Array.from(dailyTotals.keys()).sort();
  const topSubject = sortedSubjects[0];
  const topSubjectSeconds = topSubject?.[1] ?? 0;
  const topSubjectPercent = totalSeconds > 0 ? Math.round((topSubjectSeconds / totalSeconds) * 100) : 0;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const goalPercent = Math.min(100, Math.round((activeDates.length / daysInMonth) * 100));

  const previousMonth = new Date(year, monthNumber - 2, 1);
  const previousPrefix = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, "0")}`;
  const previousSeconds = sessions
    .filter((session) => session.date.startsWith(previousPrefix))
    .reduce((sum, session) => sum + session.seconds, 0);
  const differencePercent =
    previousSeconds > 0 ? Math.round(((totalSeconds - previousSeconds) / previousSeconds) * 100) : null;
  const averageSeconds = activeDates.length > 0 ? Math.round(totalSeconds / activeDates.length) : 0;

  let longestStreak = 0;
  let currentStreak = 0;
  let previousTimestamp = 0;
  activeDates.forEach((activeDate) => {
    const timestamp = new Date(`${activeDate}T12:00:00`).getTime();
    if (previousTimestamp > 0 && timestamp - previousTimestamp === 86400000) {
      currentStreak += 1;
    } else {
      currentStreak = 1;
    }
    longestStreak = Math.max(longestStreak, currentStreak);
    previousTimestamp = timestamp;
  });

  const filteredSessions = monthSessions
    .filter((session) => subjectFilter === "전체 과목" || (session.subject || "일반 학습") === subjectFilter)
    .sort((a, b) => b.startAt - a.startAt);
  const groupedSessions = new Map<string, StudySession[]>();
  filteredSessions.forEach((session) => {
    const key = session.date;
    groupedSessions.set(key, [...(groupedSessions.get(key) ?? []), session]);
  });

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
    if (endAt <= startAt) endAt += 86400000;
    if (!Number.isFinite(startAt) || !Number.isFinite(endAt)) {
      setError("올바른 날짜와 시간을 입력해 주세요.");
      return;
    }
    onSaveSession(editingId, name, startAt, endAt);
    onSelectDate(sessionDate);
    setDialogOpen(false);
  }

  const maxDailySeconds = Math.max(
    1,
    ...Array.from({ length: daysInMonth }, (_, index) =>
      dailyTotals.get(`${monthPrefix}-${String(index + 1).padStart(2, "0")}`) ?? 0,
    ),
  );

  return (
    <>
      <div className="records-report-shell">
        <div className="records-report-header">
          <div className="records-report-title">{year}년 {monthNumber}월 공부 기록</div>
          <div className="records-report-actions">
            <div className="calendar-segment-tabs" role="tablist" aria-label="캘린더 화면 전환">
              <button type="button" role="tab" aria-selected="false" onClick={() => onBack()}>
                캘린더
              </button>
              <button type="button" className="active" role="tab" aria-selected="true">
                공부 기록
              </button>
            </div>
            <button type="button" className="records-add-button" onClick={() => openEditor()}>
              세션 추가
            </button>
          </div>
        </div>

        <div className="records-kpi-grid">
          <div className="records-kpi-card">
            <div className="records-kpi-icon"><Clock size={18} strokeWidth={1.75} /></div>
            <div>
              <div className="records-kpi-label">이번 달 총 공부 시간</div>
              <div className="records-kpi-value">{formatDuration(totalSeconds)}</div>
              <div className="records-kpi-sub">
                {differencePercent === null
                  ? `일평균 ${formatDuration(averageSeconds)}`
                  : `${differencePercent >= 0 ? "전달 대비 +" : "전달 대비 "}${differencePercent}% · 일평균 ${formatDuration(averageSeconds)}`}
              </div>
            </div>
          </div>
          <div className="records-kpi-card">
            <div className="records-kpi-icon"><Calendar size={18} strokeWidth={1.75} /></div>
            <div>
              <div className="records-kpi-label">학습 일수 / 연속 기록</div>
              <div className="records-kpi-value">{activeDates.length}일 <span>/ {longestStreak}일 연속</span></div>
              <div className="records-kpi-sub"><span className="records-goal-badge">{goalPercent}% 달성</span></div>
            </div>
          </div>
          <div className="records-kpi-card">
            <div className="records-kpi-icon"><BarChart2 size={18} strokeWidth={1.75} /></div>
            <div>
              <div className="records-kpi-label">가장 집중한 과목</div>
              <div className="records-kpi-value">{topSubject?.[0] ?? "기록 없음"}</div>
              <div className="records-kpi-sub">{topSubject ? `${formatDuration(topSubjectSeconds)} · ${topSubjectPercent}%` : "이번 달 세션이 없습니다"}</div>
            </div>
          </div>
        </div>

        <div className="records-visual-grid">
          <div className="records-visual-card">
            <div className="records-section-title">과목별 공부 비중</div>
            <div className="records-subject-list">
              {sortedSubjects.map(([name, seconds]) => {
                const percent = totalSeconds > 0 ? Math.round((seconds / totalSeconds) * 100) : 0;
                return (
                  <div className="records-subject-row" key={name}>
                    <div className="records-subject-meta">
                      <span className="records-subject-dot" style={{ background: subjectColors[name] ?? "#94A3B8" }} />
                      <strong>{name}</strong>
                      <span>{formatDuration(seconds)}</span>
                      <b>{percent}%</b>
                    </div>
                    <div className="records-progress-track">
                      <div
                        className="records-progress-fill"
                        style={{
                          width: `${percent}%`,
                          background: subjectColors[name] ?? "#94A3B8",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {sortedSubjects.length === 0 && <div className="records-empty">과목 기록이 없습니다.</div>}
            </div>
          </div>

          <div className="records-visual-card">
            <div className="records-section-title">일별 학습 추이</div>
            <div className="records-bar-chart" aria-label="월별 일일 공부 시간 막대 차트">
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const dateKey = `${monthPrefix}-${String(day).padStart(2, "0")}`;
                const seconds = dailyTotals.get(dateKey) ?? 0;
                const height = seconds > 0 ? Math.max(8, Math.round((seconds / maxDailySeconds) * 100)) : 3;
                return (
                  <div
                    className="records-bar-column"
                    key={dateKey}
                    title={`${day}일 · ${formatDuration(seconds)}`}
                  >
                    <div className="records-bar-tooltip">{day}일 · {formatDuration(seconds)}</div>
                    <div className="records-bar" style={{ height: `${height}%` }} />
                    {(day === 1 || day % 5 === 0 || day === daysInMonth) && (
                      <span className="records-bar-label">{day}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="records-timeline-card">
          <div className="records-timeline-header">
            <div className="records-section-title">세션 타임라인</div>
            <label className="records-subject-filter">
              <select
                value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value)}
                aria-label="과목 필터"
              >
                <option>전체 과목</option>
                {Array.from(subjectTotals.keys()).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              <ChevronDown size={14} strokeWidth={1.75} />
            </label>
          </div>

          <div className="records-timeline">
            {Array.from(groupedSessions.entries())
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([groupDate, items]) => {
                const daySeconds = items.reduce((sum, session) => sum + session.seconds, 0);
                return (
                  <div className="records-date-group" key={groupDate}>
                    <div className="records-date-heading">
                      <strong>{dateHeading(groupDate)}</strong>
                      <span>총 {formatDuration(daySeconds)}</span>
                    </div>
                    {items
                      .sort((a, b) => b.startAt - a.startAt)
                      .map((session) => (
                        <div className="records-session-row" key={session.id}>
                          <div className="records-session-main">
                            <span
                              className="records-subject-dot"
                              style={{ background: subjectColors[session.subject] ?? "#94A3B8" }}
                            />
                            <span className="records-session-subject">{session.subject || "일반 학습"}</span>
                            <span className="records-session-memo">공부 세션 기록</span>
                          </div>
                          <div className="records-session-meta">
                            <span>{formatClock(session.startAt)} ~ {formatClock(session.endAt)}</span>
                            <strong>{formatHMS(session.seconds)}</strong>
                            <button type="button" onClick={() => openEditor(session)}>수정</button>
                            <button type="button" onClick={() => onDeleteSession(session.id)}>삭제</button>
                          </div>
                        </div>
                      ))}
                  </div>
                );
              })}
            {groupedSessions.size === 0 && <div className="records-empty">선택한 과목의 공부 기록이 없습니다.</div>}
          </div>
        </div>
      </div>

      {dialogOpen && (
        <div
          className="modal-overlay open"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialogOpen(false);
          }}
        >
          <form className="modal-card" onSubmit={saveSession}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>{editingId ? "공부 세션 기록 수정" : "공부 세션 기록 추가"}</strong>
              <button type="button" className="drawer-fold-btn" aria-label="닫기" onClick={() => setDialogOpen(false)}>
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>
            <label>
              <span>날짜</span>
              <input type="date" className="ux-input" value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} required />
            </label>
            <label>
              <span>과목</span>
              <input className="ux-input" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={24} required />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label><span>시작 시각</span><input type="time" className="ux-input" value={startTime} onChange={(event) => setStartTime(event.target.value)} required /></label>
              <label><span>종료 시각</span><input type="time" className="ux-input" value={endTime} onChange={(event) => setEndTime(event.target.value)} required /></label>
            </div>
            {error && <p role="alert" className="panel-sub-desc">{error}</p>}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="ux-action-btn" onClick={() => setDialogOpen(false)}>취소</button>
              <button type="submit" className="ux-action-btn emphasis">저장하기</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
