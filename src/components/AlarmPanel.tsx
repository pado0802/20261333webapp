import { useEffect, useRef, useState, type UIEvent } from "react";
import {
  type Alarm,
  type AlarmRepeat,
  type AlarmSound,
  type CustomAlarmSound,
} from "../hooks/useAlarms";

type AlarmPanelProps = {
  alarms: Alarm[];
  selectedSound: AlarmSound;
  customSounds: CustomAlarmSound[];
  error: string;
  onAdd: (time: string, repeat: AlarmRepeat, label: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onRemove: (id: string) => void;
  onSelectSound: (sound: AlarmSound) => void;
  onAddCustomSound: (sound: CustomAlarmSound) => void;
  onRemoveCustomSound: (id: CustomAlarmSound["id"]) => void;
  onPreviewSound: () => void;
};

type WheelState = { period: "AM" | "PM"; hour: number; minute: number };
type WheelColumn = keyof WheelState;

const SOUND_OPTIONS: Array<[AlarmSound, string]> = [
  ["siren", "초강력 비상벨"],
  ["horn", "경적 알람"],
  ["laser", "고주파 펄스"],
  ["schoolbell", "대형 학교종"],
];

function getKoreaTime() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.hour}:${values.minute}`;
}

function wheelFromTime(time: string): WheelState {
  const [hour24, minute] = time.split(":").map(Number);
  return {
    period: hour24 >= 12 ? "PM" : "AM",
    hour: hour24 % 12 || 12,
    minute,
  };
}

function timeFromWheel(wheel: WheelState) {
  const hour24 = (wheel.hour % 12) + (wheel.period === "PM" ? 12 : 0);
  return `${String(hour24).padStart(2, "0")}:${String(wheel.minute).padStart(2, "0")}`;
}

export function AlarmPanel({
  alarms,
  selectedSound,
  customSounds,
  error,
  onAdd,
  onToggle,
  onRemove,
  onSelectSound,
  onAddCustomSound,
  onRemoveCustomSound,
  onPreviewSound,
}: AlarmPanelProps) {
  const [wheel, setWheel] = useState(() => wheelFromTime(getKoreaTime()));
  const [koreaTime, setKoreaTime] = useState(getKoreaTime);
  const [repeat, setRepeat] = useState<AlarmRepeat>("once");
  const [label, setLabel] = useState("");
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [timeConfirmed, setTimeConfirmed] = useState(false);
  const [fileError, setFileError] = useState("");
  const wheelColumnsRef = useRef<Record<WheelColumn, HTMLDivElement | null>>({
    period: null,
    hour: null,
    minute: null,
  });
  const scrollTimersRef = useRef<Partial<Record<WheelColumn, number>>>({});
  const soundFileInputRef = useRef<HTMLInputElement>(null);
  const time = timeFromWheel(wheel);

  useEffect(() => {
    function refreshKoreaTime() {
      const currentTime = getKoreaTime();
      setKoreaTime(currentTime);
      if (!timeConfirmed && !timePickerOpen) {
        setWheel(wheelFromTime(currentTime));
      }
    }

    refreshKoreaTime();
    const intervalId = window.setInterval(refreshKoreaTime, 60_000);
    return () => window.clearInterval(intervalId);
  }, [timeConfirmed, timePickerOpen]);

  useEffect(() => {
    if (!timePickerOpen) return;
    const frameId = window.requestAnimationFrame(() => {
      wheelColumnsRef.current.period?.scrollTo({
        top: (wheel.period === "AM" ? 0 : 1) * 36,
      });
      wheelColumnsRef.current.hour?.scrollTo({ top: (wheel.hour - 1) * 36 });
      wheelColumnsRef.current.minute?.scrollTo({ top: wheel.minute * 36 });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [timePickerOpen]);

  function selectWheel(column: WheelColumn, index: number) {
    setWheel((current) => {
      if (column === "period") {
        return { ...current, period: index === 0 ? "AM" : "PM" };
      }
      if (column === "hour") {
        return { ...current, hour: index + 1 };
      }
      return { ...current, minute: index };
    });
    wheelColumnsRef.current[column]?.scrollTo({
      top: index * 36,
      behavior: "smooth",
    });
  }

  function handleWheelScroll(column: WheelColumn, event: UIEvent<HTMLDivElement>) {
    const wheelElement = event.currentTarget;
    const previousTimer = scrollTimersRef.current[column];
    if (previousTimer !== undefined) window.clearTimeout(previousTimer);
    scrollTimersRef.current[column] = window.setTimeout(() => {
      const index = Math.round(wheelElement.scrollTop / 36);
      setWheel((current) => {
        if (column === "period") {
          return { ...current, period: index <= 0 ? "AM" : "PM" };
        }
        if (column === "hour") {
          return { ...current, hour: Math.max(1, Math.min(12, index + 1)) };
        }
        return { ...current, minute: Math.max(0, Math.min(59, index)) };
      });
    }, 50);
  }

  function addCustomSound(file: File) {
    if (!file.type.startsWith("audio/")) {
      setFileError("오디오 파일만 알람음으로 추가할 수 있습니다.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setFileError("알람음 파일을 읽지 못했습니다. 다시 시도해 주세요.");
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setFileError("알람음 파일 데이터를 읽지 못했습니다.");
        return;
      }
      const id: CustomAlarmSound["id"] = `custom-sound-${Date.now()}`;
      onAddCustomSound({
        id,
        name: file.name.replace(/\.[^/.]+$/, "").slice(0, 14),
        dataUrl: reader.result,
      });
      setFileError("");
    };
    reader.readAsDataURL(file);
  }

  function addAlarm() {
    if (!timeConfirmed || !time) return;
    onAdd(time, repeat, label);
    setLabel("");
    setRepeat("once");
    setTimeConfirmed(false);
    setTimePickerOpen(false);
    setWheel(wheelFromTime(getKoreaTime()));
  }

  return (
    <div className="drawer-pane active">
      <div className="alarm-main-card">
        <div className="ux-card-head">
          <span className="ux-card-title">알람 설정하기</span>
          <span className="ux-card-badge">대한민국 표준시 {koreaTime}</span>
        </div>

        <button
          type="button"
          className={`alarm-time-trigger-btn${timeConfirmed ? " configured" : ""}`}
          onClick={() => {
            if (!timeConfirmed) setWheel(wheelFromTime(getKoreaTime()));
            setTimePickerOpen((open) => !open);
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <span className="alarm-period-pill">{wheel.period === "AM" ? "오전" : "오후"}</span>
            <span className="alarm-big-clock-text">{String(wheel.hour).padStart(2, "0")}:{String(wheel.minute).padStart(2, "0")}</span>
          </div>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#4b5563" }}>
            {timeConfirmed ? "시간 변경 ▾" : "시간 설정 ▾"}
          </span>
        </button>

        <div className={`alarm-wheel-popover${timePickerOpen ? " open" : ""}`}>
          <label className="alarm-direct-time-row">
            <span>직접 시간 입력</span>
            <input
              type="time"
              className="alarm-direct-time-input"
              value={time}
              onChange={(event) => {
                const nextTime = event.currentTarget.value;
                if (/^([01]\d|2[0-3]):[0-5]\d$/.test(nextTime)) {
                  setWheel(wheelFromTime(nextTime));
                }
              }}
              aria-label="알람 시간 직접 입력"
            />
          </label>
          <div className="wheel-picker-columns">
            <div className="wheel-highlight-bar" />
            {([
              {
                column: "period" as const,
                values: ["AM", "PM"],
                labels: ["오전", "오후"],
                activeValue: wheel.period,
              },
              {
                column: "hour" as const,
                values: Array.from({ length: 12 }, (_, index) => String(index + 1)),
                labels: Array.from({ length: 12 }, (_, index) => `${String(index + 1).padStart(2, "0")}시`),
                activeValue: String(wheel.hour),
              },
              {
                column: "minute" as const,
                values: Array.from({ length: 60 }, (_, index) => String(index)),
                labels: Array.from({ length: 60 }, (_, index) => `${String(index).padStart(2, "0")}분`),
                activeValue: String(wheel.minute),
              },
            ]).map(({ column, values, labels, activeValue }) => (
              <div
                className="wheel-col"
                key={column}
                ref={(element) => { wheelColumnsRef.current[column] = element; }}
                onScroll={(event) => handleWheelScroll(column, event)}
              >
                {values.map((value, index) => (
                  <div
                    className={`wheel-opt${value === activeValue ? " active" : ""}`}
                    key={value}
                    onClick={() => selectWheel(column, index)}
                  >
                    {labels[index]}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <button
            type="button"
            className="ux-action-btn emphasis"
            style={{ height: 36 }}
            onClick={() => {
              setTimeConfirmed(true);
              setTimePickerOpen(false);
            }}
          >
            시간 선택 완료
          </button>
        </div>

        <div className={`alarm-sound-reveal-box${timeConfirmed ? " visible" : ""}`}>
          <div className="ux-card-head">
            <span style={{ fontSize: 13.5, fontWeight: 800 }}>알림음</span>
          </div>
          <div className="seg-group-2">
            {SOUND_OPTIONS.map(([sound, soundLabel]) => (
              <button
                key={sound}
                type="button"
                className={`seg-btn${selectedSound === sound ? " active" : ""}`}
                aria-pressed={selectedSound === sound}
                onClick={() => onSelectSound(sound)}
              >
                {soundLabel}
              </button>
            ))}
          </div>
          <div id="customAlarmSoundsWrap" style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {customSounds.map((sound) => (
              <div key={sound.id} style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                <button
                  type="button"
                  className={`seg-btn${selectedSound === sound.id ? " active" : ""}`}
                  aria-pressed={selectedSound === sound.id}
                  onClick={() => onSelectSound(sound.id)}
                >
                  {sound.name}
                </button>
                <button
                  type="button"
                  className="todo-del"
                  title="삭제"
                  aria-label={`${sound.name} 알람음 삭제`}
                  onClick={() => onRemoveCustomSound(sound.id)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <input
            ref={soundFileInputRef}
            type="file"
            accept="audio/*"
            style={{ display: "none" }}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) addCustomSound(file);
            }}
          />
          <div className="seg-group-2">
            <button type="button" className="ux-action-btn" onClick={onPreviewSound}>
              미리 듣기
            </button>
            <button type="button" className="ux-action-btn" onClick={() => soundFileInputRef.current?.click()}>
              소리 추가
            </button>
          </div>
        </div>

        <div className={`alarm-add-reveal-wrap${timeConfirmed ? " visible" : ""}`}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="text"
              className="ux-input"
              placeholder="알람 메모 (선택)"
              maxLength={24}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              aria-label="알람 메모"
              style={{ flex: 1 }}
            />
            <div className="seg-group-2" style={{ width: 116, flexShrink: 0 }}>
              {(["once", "daily"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`seg-btn${repeat === value ? " active" : ""}`}
                  aria-pressed={repeat === value}
                  onClick={() => setRepeat(value)}
                >
                  {value === "once" ? "한 번" : "매일"}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="ux-action-btn emphasis"
            onClick={addAlarm}
          >
            알람 추가
          </button>
        </div>

        {(error || fileError) && (
          <p role="alert" className="panel-sub-desc">{fileError || error}</p>
        )}

        <div style={{ height: 1, background: "rgba(17,19,24,0.08)", margin: "2px 0" }} />
        <div className="ux-card-head">
          <span style={{ fontSize: 13.5, fontWeight: 800 }}>등록된 알람</span>
        </div>
        <div className="alarm-list">
          {alarms.length === 0 ? (
            <div className="alarm-empty-msg">등록된 알람이 없습니다.</div>
          ) : (
            alarms.map((alarm) => (
              <div className="alarm-item-row" key={alarm.id}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <strong style={{ fontSize: 15, fontVariantNumeric: "tabular-nums" }}>
                      {alarm.time}
                    </strong>
                    <span className="ux-card-badge">
                      {alarm.repeat === "daily" ? "매일" : "한 번"}
                    </span>
                  </div>
                  {alarm.label && (
                    <span style={{ fontSize: 12.5, color: "#5c6372", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {alarm.label}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={alarm.enabled}
                      onChange={(event) => onToggle(alarm.id, event.target.checked)}
                      aria-label={`${alarm.time} 알람 ${alarm.enabled ? "끄기" : "켜기"}`}
                    />
                    <span className="switch-slider" />
                  </label>
                  <button
                    type="button"
                    className="todo-del"
                    title="삭제"
                    aria-label={`${alarm.time} 알람 삭제`}
                    onClick={() => onRemove(alarm.id)}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
