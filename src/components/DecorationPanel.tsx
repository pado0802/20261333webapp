import { useRef, useState, type ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { DEFAULT_STICKERS } from "../data/defaultStickers";
import type { PlacedItem, Sticker } from "../types";
import { StickerMaker, type StickerMakerResult } from "./StickerMaker";
import type { ThemeColors } from "./SettingsPanel";

export type SavedDecorationPreset = {
  id: string;
  name: string;
  themeId: string;
  colors: ThemeColors;
  fontScale: number;
  fontFamily: string;
  cardTransparency: number;
  cardRadius: number;
  backgroundImageDataUrl?: string;
  backgroundZoom?: number;
  backgroundPositionX?: number;
  backgroundPositionY?: number;
  backgroundBrightness?: number;
  backgroundLocked?: boolean;
  directBaseColor?: boolean;
  placedItems?: PlacedItem[];
};

type DecorationPanelProps = {
  userStickers: Sticker[];
  savedPresets: SavedDecorationPreset[];
  onAddPhotoToBoard: (src: string) => void;
  onAddSticker: (sticker: Sticker) => void;
  onCreateSticker: (result: StickerMakerResult) => void;
  onRemoveSticker: (id: string) => void;
  onAddToBoard: (sticker: Sticker) => void;
  onSavePreset: (name: string) => void;
  onApplyPreset: (preset: SavedDecorationPreset) => void;
  onRemovePreset: (id: string) => void;
};

export function DecorationPanel({
  userStickers,
  savedPresets,
  onAddPhotoToBoard,
  onAddSticker,
  onCreateSticker,
  onRemoveSticker,
  onAddToBoard,
  onSavePreset,
  onApplyPreset,
  onRemovePreset,
}: DecorationPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [plannerPhoto, setPlannerPhoto] = useState("");
  const [plannerPhotoOpen, setPlannerPhotoOpen] = useState(false);
  const [stickerMakerImage, setStickerMakerImage] = useState("");
  const [stickerToDelete, setStickerToDelete] = useState<Sticker | null>(null);

  function uploadSticker(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("이미지 파일만 스티커로 추가할 수 있습니다.");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setError("이미지를 읽지 못했습니다. 다시 시도해 주세요.");
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("이미지 데이터를 읽지 못했습니다.");
        return;
      }
      setStickerMakerImage(reader.result);
      setError("");
    };
    reader.readAsDataURL(file);
  }

  function uploadPhotoToBoard(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("이미지 파일만 플래너에 추가할 수 있습니다.");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setError("사진을 읽지 못했습니다. 다시 시도해 주세요.");
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("사진 데이터를 읽지 못했습니다.");
        return;
      }
      setPlannerPhoto(reader.result);
      setPlannerPhotoOpen(true);
      setError("");
    };
    reader.readAsDataURL(file);
  }

  function savePreset() {
    if (savedPresets.length >= 9) {
      setError("꾸미기는 최대 9개까지 저장할 수 있습니다.");
      return;
    }
    onSavePreset(`꾸미기 ${savedPresets.length + 1}`);
    setError("");
  }

  return (
    <div className="drawer-pane active">
      <div className="ux-card">
        <div className="ux-card-head">
          <span className="ux-card-title">저장한 꾸미기</span>
          <span className="ux-card-badge">{savedPresets.length} / 9</span>
        </div>
        <button
          type="button"
          className="ux-action-btn emphasis"
          onClick={savePreset}
        >
          지금 꾸민 것 저장
        </button>
        <div className="saved-preset-list">
          {savedPresets.map((preset) => (
            <div className="saved-preset-row" key={preset.id}>
              <button
                type="button"
                className="preset-dot-btn"
                style={{ background: preset.colors.background }}
                aria-label={`${preset.name} 꾸미기 적용`}
                onClick={() => onApplyPreset(preset)}
              />
              <input
                className="preset-name-input"
                readOnly
                value={preset.name}
                aria-label={`${preset.name} 꾸미기 이름`}
                onClick={() => onApplyPreset(preset)}
              />
              <button
                type="button"
                className="todo-del"
                aria-label={`${preset.name} 꾸미기 삭제`}
                onClick={() => onRemovePreset(preset.id)}
              >
                ✕
              </button>
            </div>
          ))}
          {savedPresets.length === 0 && (
            <p className="panel-sub-desc">현재 테마를 저장해 두고 다시 적용할 수 있습니다.</p>
          )}
        </div>
      </div>

      <div className="ux-card">
        <div className="ux-card-head">
          <span className="ux-card-title">사진 불러오기</span>
        </div>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          onChange={uploadPhotoToBoard}
          style={{ display: "none" }}
        />
        <button
          type="button"
          className="ux-action-btn"
          onClick={() => photoInputRef.current?.click()}
        >
          + 사진 파일 불러오기
        </button>
      </div>

      <div className="ux-card">
        <div className="ux-card-head">
          <span className="ux-card-title">스티커 제작</span>
          <span className="sticker-cutout-tip">* 누끼는 DE : LOG에서 딸 수 있어요!</span>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={uploadSticker}
          style={{ display: "none" }}
        />
        <button
          type="button"
          className="ux-action-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          + 사진 파일 불러오기
        </button>

        <div className="sticker-section-block">
          <div className="sticker-section-label">
            <span>기본 스티커</span>
            <span className="ux-card-badge">8개</span>
          </div>
          <div className="sticker-tray-scroll">
            <div className="sticker-tray-grid">
              {DEFAULT_STICKERS.map((sticker) => (
                <button
                  type="button"
                  className="diary-mini-sticker-btn"
                  key={sticker.id}
                  title={`${sticker.name} 붙이기`}
                  aria-label={sticker.name}
                  onClick={() => onAddToBoard(sticker)}
                >
                  <img src={sticker.src} alt="" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sticker-section-block">
          <div className="sticker-section-label">
            <span>내 스티커</span>
            <span className="ux-card-badge">{userStickers.length}개</span>
          </div>
          <div className="sticker-tray-scroll">
            <div className="sticker-tray-grid">
              {userStickers.map((sticker) => (
                <div key={sticker.id} style={{ position: "relative" }}>
                  <button
                    type="button"
                    className="diary-mini-sticker-btn"
                    title={`${sticker.name} 붙이기`}
                    aria-label={sticker.name}
                    onClick={() => onAddToBoard(sticker)}
                  >
                    <img src={sticker.src} alt="" />
                  </button>
                  <button
                    type="button"
                    className="todo-del"
                    aria-label={`${sticker.name} 스티커 삭제`}
                    onClick={() => setStickerToDelete(sticker)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            {userStickers.length === 0 && (
              <p className="panel-sub-desc">직접 만든 내 스티커가 여기에 표시됩니다.</p>
            )}
          </div>
        </div>
        {error && <p role="alert" className="panel-sub-desc">{error}</p>}
      </div>
      {plannerPhotoOpen && createPortal(
        <div
          className="modal-overlay open"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPlannerPhotoOpen(false);
          }}
        >
          <div className="large-modal-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 16 }}>사진 플래너에 첨부하기</strong>
              <button
                type="button"
                className="drawer-fold-btn"
                aria-label="사진 미리보기 닫기"
                onClick={() => setPlannerPhotoOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-stage-box">
              <img src={plannerPhoto} alt="불러온 사진 미리보기" />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                className="ux-action-btn"
                onClick={() => photoInputRef.current?.click()}
              >
                사진 다시 고르기
              </button>
              <button
                type="button"
                className="ux-action-btn emphasis"
                onClick={() => {
                  onAddPhotoToBoard(plannerPhoto);
                  setPlannerPhotoOpen(false);
                  setPlannerPhoto("");
                }}
              >
                첨부하기
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
      {stickerToDelete && createPortal(
        <div
          className="modal-overlay open"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setStickerToDelete(null);
          }}
        >
          <div className="modal-card" style={{ width: 360, textAlign: "center" }}>
            <strong style={{ fontSize: 16 }}>스티커를 삭제하시겠습니까?</strong>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <button
                type="button"
                className="ux-action-btn"
                onClick={() => setStickerToDelete(null)}
              >
                취소
              </button>
              <button
                type="button"
                className="ux-action-btn emphasis"
                style={{ background: "#ef4444", borderColor: "#ef4444" }}
                onClick={() => {
                  onRemoveSticker(stickerToDelete.id);
                  setStickerToDelete(null);
                }}
              >
                삭제
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
      {stickerMakerImage && (
        <StickerMaker
          imageDataUrl={stickerMakerImage}
          onClose={() => setStickerMakerImage("")}
          onCreate={(result) => {
            onAddSticker(result.sticker);
            onCreateSticker(result);
          }}
        />
      )}
    </div>
  );
}
