import { useState } from "react";
import { createPortal } from "react-dom";

type FocusModeSetupProps = {
  onClose: () => void;
  onStart: (minutes: number) => void;
};

const PRESET_MINUTES = [25, 30, 50, 90];

export function FocusModeSetup({ onClose, onStart }: FocusModeSetupProps) {
  const [minutes, setMinutes] = useState(30);

  return createPortal(
    <div className="modal-overlay open" onMouseDown={onClose}>
      <section
        className="modal-card focus-setup-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-setup-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <strong id="focus-setup-title" style={{ fontSize: 16.5, display: "block" }}>
              집중 모드 시작
            </strong>
            <span style={{ fontSize: 13, color: "#5c6372" }}>
              브라우저 전체 화면으로 몰입 세션을 시작합니다.
            </span>
          </div>
          <button
            type="button"
            className="drawer-fold-btn"
            aria-label="집중 모드 설정 닫기"
            onClick={onClose}
            style={{ width: 36, height: 36, fontSize: 16 }}
          >
            ✕
          </button>
        </div>
        <div
          style={{
            padding: "14px 16px",
            borderRadius: 14,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            fontSize: 14,
            lineHeight: 1.6,
            fontWeight: 600,
          }}
        >
          안내: 브라우저 안에서 전체 화면으로 전환됩니다. 다른 앱으로의 이동을 막지는 않으며,
          종료 버튼이나 Esc 키로 언제든 나갈 수 있습니다. 종료 시 공부 시간과 과목별 세션
          기록에 반영됩니다.
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="ux-card-head">
            <span style={{ fontSize: 14.5, fontWeight: 800 }}>빠른 시간 선택</span>
          </div>
          <div className="focus-preset-row" aria-label="집중 시간 선택">
            {PRESET_MINUTES.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`focus-preset-chip${minutes === preset ? " active" : ""}`}
                onClick={() => setMinutes(preset)}
              >
                {preset}분
              </button>
            ))}
          </div>
        </div>
        <label>
          <div className="ux-card-head" style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 14.5, fontWeight: 800 }}>직접 시간 입력 (분)</span>
          </div>
          <input
            type="number"
            className="ux-input"
            min={1}
            max={240}
            value={minutes}
            aria-label="집중 시간(분)"
            onChange={(event) =>
              setMinutes(Math.min(240, Math.max(1, Number(event.target.value) || 1)))
            }
            style={{ height: 42, fontSize: 15, fontWeight: 700 }}
          />
        </label>
        <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
          <button
            type="button"
            className="ux-action-btn"
            onClick={onClose}
            style={{ height: 44, fontSize: 14.5 }}
          >
            취소
          </button>
          <button
            type="button"
            className="ux-action-btn emphasis"
            onClick={() => onStart(minutes)}
            style={{ height: 44, fontSize: 14.5 }}
          >
            집중 모드 시작하기
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

type FocusModeOverlayProps = {
  subject: string;
  remainingSeconds: number;
  elapsedSeconds: number;
  warning: string;
  onFinish: () => void;
};

export function FocusModeOverlay({
  subject,
  remainingSeconds,
  elapsedSeconds,
  warning,
  onFinish,
}: FocusModeOverlayProps) {
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const elapsedRemainder = elapsedSeconds % 60;

  return createPortal(
    <section className="focus-lockdown-screen active" aria-labelledby="focus-screen-title">
      <div className="lockdown-pill">집중 모드 실행 중 · 공부 시간 자동 기록 및 세션 저장 연동</div>
      <div
        className={`lockdown-tab-alert${warning ? " visible" : ""}`}
        role="status"
      >
        {warning}
      </div>
      <div className="lockdown-subj" id="focus-screen-title">
        현재 과목: {subject}
      </div>
      <div className="lockdown-clock" aria-live="polite">
        {formatClock(remainingSeconds)}
      </div>
      <div style={{ fontSize: 14, color: "#94a3b8" }}>
        이번 집중 세션 누적: {elapsedMinutes}분 {elapsedRemainder}초
      </div>
      <div className="lockdown-abort-box">
        <button className="lockdown-abort-btn" type="button" onClick={onFinish}>
          집중 완료 및 세션 저장
        </button>
      </div>
    </section>,
    document.body,
  );
}

function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
