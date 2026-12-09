import { useRef, useState, type ChangeEvent, type PointerEvent } from "react";
import type { Sticker } from "../types";

export type DiaryDecoration = {
  id: string;
  src: string;
  isSticker: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type DiaryEntry = {
  title: string;
  content: string;
  decos?: DiaryDecoration[];
  updatedAt?: number;
};

type DecorationDrag = {
  id: string;
  mode: "move" | "resize";
  startX: number;
  startY: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

type DiaryViewProps = {
  date: string;
  entries: Record<string, DiaryEntry>;
  stickers: Sticker[];
  onSelectDate: (date: string) => void;
  onChangeEntry: (date: string, entry: DiaryEntry) => void;
  onDeleteEntry: (date: string) => void;
  onAddDecoration: (date: string, src: string, isSticker: boolean) => void;
  onUpdateDecoration: (
    date: string,
    id: string,
    patch: Partial<DiaryDecoration>,
  ) => void;
  onClearDecorations: (date: string) => void;
  onBackToPlanner: () => void;
};

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function DiaryView({
  date,
  entries,
  stickers,
  onSelectDate,
  onChangeEntry,
  onDeleteEntry,
  onAddDecoration,
  onUpdateDecoration,
  onClearDecorations,
  onBackToPlanner,
}: DiaryViewProps) {
  const currentEntry = entries[date] ?? { title: "", content: "", decos: [] };
  const [year, month, day] = date.split("-");
  const decorations = currentEntry.decos ?? [];
  const savedDates = Object.keys(entries)
    .filter((entryDate) => {
      const entry = entries[entryDate];
      return (
        entry.title.trim() ||
        entry.content.trim() ||
        (entry.decos?.length ?? 0) > 0
      );
    })
    .sort((a, b) => b.localeCompare(a));
  const photoInputRef = useRef<HTMLInputElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DecorationDrag | null>(null);
  const [photoError, setPhotoError] = useState("");

  function updateEntry(patch: Partial<DiaryEntry>) {
    onChangeEntry(date, {
      ...currentEntry,
      ...patch,
      updatedAt: Date.now(),
    });
  }

  function addPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("이미지 파일만 일기에 붙일 수 있습니다.");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setPhotoError("사진을 읽지 못했습니다. 다시 시도해 주세요.");
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setPhotoError("사진 데이터를 읽지 못했습니다.");
        return;
      }
      onAddDecoration(date, reader.result, false);
      setPhotoError("");
    };
    reader.readAsDataURL(file);
  }

  function beginDecorationPointer(
    event: PointerEvent<HTMLElement>,
    decoration: DiaryDecoration,
    mode: DecorationDrag["mode"],
  ) {
    if (event.button !== 0 || !layerRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = {
      id: decoration.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      x: decoration.x,
      y: decoration.y,
      w: decoration.w,
      h: decoration.h,
    };
    layerRef.current.setPointerCapture(event.pointerId);
  }

  function moveDecoration(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const layer = layerRef.current;
    if (!drag || !layer) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (drag.mode === "move") {
      onUpdateDecoration(date, drag.id, {
        x: Math.max(0, Math.min(layer.clientWidth - drag.w, drag.x + deltaX)),
        y: Math.max(0, Math.min(layer.clientHeight - drag.h, drag.y + deltaY)),
      });
      return;
    }
    onUpdateDecoration(date, drag.id, {
      w: Math.max(36, Math.min(280, drag.w + deltaX)),
      h: Math.max(36, Math.min(240, drag.h + deltaY)),
    });
  }

  function endDecorationPointer() {
    dragRef.current = null;
  }

  return (
    <div className="diary-layout-grid">
      <aside className="surface-panel diary-history-panel">
        <div className="panel-header-row">
          <div>
            <div className="panel-title-lg" style={{ fontSize: "0.98rem" }}>
              썼던 일기 모아보기
            </div>
            <div className="panel-sub-desc">총 {savedDates.length}편의 일기</div>
          </div>
          <button
            type="button"
            className="accent-pill-btn"
            style={{ height: 30, padding: "0 10px", fontSize: "0.75rem" }}
            onClick={() => onSelectDate(localDateKey())}
          >
            오늘 일기
          </button>
        </div>
        <input
          type="date"
          className="ux-input"
          value={date}
          aria-label="일기 날짜"
          onChange={(event) => onSelectDate(event.target.value)}
        />
        <div className="diary-history-list">
          {savedDates.length === 0 ? (
            <div className="panel-sub-desc">
              아직 작성된 일기가 없습니다. 오늘의 첫 일기를 남겨보세요!
            </div>
          ) : (
            savedDates.map((savedDate) => {
              const entry = entries[savedDate];
              return (
                <button
                  type="button"
                  className={`diary-history-card${savedDate === date ? " active" : ""}`}
                  key={savedDate}
                  aria-current={savedDate === date ? "date" : undefined}
                  onClick={() => onSelectDate(savedDate)}
                >
                  <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: "0.8rem" }}>{savedDate}</strong>
                    <span className="panel-sub-desc" style={{ fontSize: "0.68rem" }}>
                      {savedDate === localDateKey() ? "오늘" : ""}
                      {(entry.decos?.length ?? 0) > 0
                        ? ` · 데코 ${entry.decos?.length}`
                        : ""}
                    </span>
                  </span>
                  <span style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                    {entry.title || "(제목 없음)"}
                  </span>
                  <span className="panel-sub-desc" style={{ fontSize: "0.74rem" }}>
                    {entry.content}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <section className="surface-panel" style={{ flex: 1, minWidth: 0 }}>
        <div className="panel-header-row">
          <div>
            <div className="panel-title-lg">
              {`${year}년 ${month}월 ${day}일 일기`}
            </div>
            <div className="panel-sub-desc">
              일기장 위에 글과 스티커, 사진을 원하는 위치에 자유롭게 배치해 보세요.
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="ghost-pill-btn"
              style={{ height: 34, fontSize: "0.78rem" }}
              onClick={() => onDeleteEntry(date)}
            >
              일기 삭제
            </button>
            <button
              type="button"
              className="ghost-pill-btn"
              style={{ height: 34, fontSize: "0.78rem" }}
              onClick={onBackToPlanner}
            >
              플래너로
            </button>
          </div>
        </div>

        <input
          type="text"
          className="ux-input"
          value={currentEntry.title}
          onChange={(event) => updateEntry({ title: event.target.value })}
          maxLength={60}
          placeholder="오늘의 한 줄 제목..."
          style={{ fontSize: "0.92rem", height: 38 }}
          aria-label="일기 제목"
        />

        <div className="diary-deco-bar">
          <div className="diary-sticker-strip">
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-sub)" }}>
              스티커
            </span>
            {stickers.map((sticker) => (
              <button
                type="button"
                className="diary-mini-sticker-btn"
                key={sticker.id}
                title={`${sticker.name} 붙이기`}
                aria-label={`${sticker.name} 붙이기`}
                onClick={() => onAddDecoration(date, sticker.src, true)}
              >
                <img src={sticker.src} alt="" />
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={addPhoto}
              style={{ display: "none" }}
            />
            <button
              type="button"
              className="mini-chip-btn"
              style={{ height: 30 }}
              onClick={() => photoInputRef.current?.click()}
            >
              + 사진 붙이기
            </button>
            <button
              type="button"
              className="mini-chip-btn"
              style={{ height: 30 }}
              onClick={() => onClearDecorations(date)}
            >
              스티커·사진 비우기
            </button>
          </div>
        </div>
        {photoError && <p role="alert" className="panel-sub-desc">{photoError}</p>}

        <div className="diary-unified-canvas">
          <textarea
            className="diary-unified-textarea"
            value={currentEntry.content}
            onChange={(event) => updateEntry({ content: event.target.value })}
            placeholder="오늘 공부한 내용과 기분, 내일 할 일을 자유롭게 적어보세요..."
            aria-label="일기 내용"
          />
          <div
            ref={layerRef}
            className="diary-free-deco-layer"
            onPointerMove={moveDecoration}
            onPointerUp={endDecorationPointer}
            onPointerCancel={endDecorationPointer}
          >
            {decorations.map((decoration) => (
              <div
                key={decoration.id}
                className={`diary-deco-node${decoration.isSticker ? " sticker-outline" : ""}`}
                style={{
                  left: decoration.x,
                  top: decoration.y,
                  width: decoration.w,
                  height: decoration.h,
                }}
                onPointerDown={(event) =>
                  beginDecorationPointer(event, decoration, "move")
                }
              >
                <img src={decoration.src} alt="일기 꾸미기" draggable={false} />
                <button
                  type="button"
                  className="diary-deco-del"
                  aria-label="꾸미기 삭제"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() =>
                    onChangeEntry(date, {
                      ...currentEntry,
                      decos: decorations.filter((item) => item.id !== decoration.id),
                      updatedAt: Date.now(),
                    })
                  }
                >
                  ✕
                </button>
                <button
                  type="button"
                  className="diary-deco-resize"
                  aria-label="꾸미기 크기 조절"
                  onPointerDown={(event) =>
                    beginDecorationPointer(event, decoration, "resize")
                  }
                >
                  ↘
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
