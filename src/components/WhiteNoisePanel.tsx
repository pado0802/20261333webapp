import type { WhiteNoiseType } from "../hooks/useWhiteNoise";

type WhiteNoisePanelProps = {
  activeType: WhiteNoiseType | null;
  volume: number;
  error: string;
  onPlay: (type: WhiteNoiseType) => void;
  onVolumeChange: (volume: number) => void;
  onStop: () => void;
};

const SOUNDS: ReadonlyArray<[WhiteNoiseType, string]> = [
  ["rain", "빗소리"],
  ["fireplace", "바람 소리"],
  ["library", "도서관"],
];

export function WhiteNoisePanel({
  activeType,
  volume,
  error,
  onPlay,
  onVolumeChange,
  onStop,
}: WhiteNoisePanelProps) {
  return (
    <div className="drawer-pane active">
      <div className="ux-card">
        <div className="ux-card-head">
          <span className="ux-card-title">집중 백색소음</span>
          <span className="ux-card-badge">
            {activeType
              ? `${SOUNDS.find(([type]) => type === activeType)?.[1]} 재생 중`
              : "꺼짐"}
          </span>
        </div>
        <p style={{ fontSize: 13, color: "#5d6475", lineHeight: 1.45 }}>
          집중력을 향상시켜주는 백색소음을 재생합니다.
        </p>
        <div className="seg-group-3">
          {SOUNDS.map(([type, label]) => (
            <button
              key={type}
              type="button"
              className={`seg-btn${activeType === type ? " active" : ""}`}
              aria-pressed={activeType === type}
              onClick={() => onPlay(type)}
            >
              {label}
            </button>
          ))}
        </div>
        <label style={{ marginTop: 24 }}>
          <div className="ux-card-head" style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>음량 조절</span>
            <span className="ux-card-badge">{volume}%</span>
          </div>
          <input
            type="range"
            className="ux-slider"
            min={5}
            max={100}
            value={volume}
            onChange={(event) => onVolumeChange(Number(event.target.value))}
            aria-label="백색소음 음량"
          />
        </label>
        {error && <p role="alert" className="panel-sub-desc">{error}</p>}
        <button type="button" className="ux-action-btn" onClick={onStop}>
          백색소음 끄기
        </button>
      </div>
    </div>
  );
}
