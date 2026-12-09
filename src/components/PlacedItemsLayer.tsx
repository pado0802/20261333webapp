import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import type { PlacedItem } from "../types";

type PointerMode = "move" | "scale" | "width" | "height" | "rotate";

type PointerAction = {
  id: string;
  mode: PointerMode;
  startX: number;
  startY: number;
  startGlobalX: number;
  startGlobalY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotate: number;
  centerX: number;
  centerY: number;
  angle: number;
  dragging: boolean;
};

type DragPreview = {
  id: string;
  src: string;
  isSticker: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
};

type PlacedItemsLayerProps = {
  items: PlacedItem[];
  active: boolean;
  onSelect: (id: string) => void;
  onDeselect: () => void;
  onUpdate: (id: string, patch: Partial<PlacedItem>) => void;
  onDrop: (id: string, globalX: number, globalY: number, width: number, height: number) => void;
  onDelete: (id: string) => void;
};

export function PlacedItemsLayer({
  items,
  active,
  onSelect,
  onDeselect,
  onUpdate,
  onDrop,
  onDelete,
}: PlacedItemsLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<PointerAction | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);
  const selectedId = items.find((item) => !item.locked)?.id ?? null;
  const deleteTarget = items.find((item) => item.id === deleteId);

  useEffect(() => {
    if (!active || !selectedId) return;
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (
        event.key !== "Backspace" ||
        target instanceof HTMLElement &&
          (target.matches("input, textarea, select, [contenteditable=true]") ||
            target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      setDeleteId(selectedId);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, selectedId]);

  function startPointer(
    event: PointerEvent<HTMLElement>,
    item: PlacedItem,
    mode: PointerMode,
  ) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(item.id);

    const element = event.currentTarget.closest(".placed-item");
    const rect = element?.getBoundingClientRect();
    const layerBounds = layerRef.current?.getBoundingClientRect();
    const centerX = rect ? rect.left + rect.width / 2 : event.clientX;
    const centerY = rect ? rect.top + rect.height / 2 : event.clientY;
    actionRef.current = {
      id: item.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      startGlobalX: (layerBounds?.left ?? 0) + item.x,
      startGlobalY: (layerBounds?.top ?? 0) + item.y,
      x: item.x,
      y: item.y,
      width: item.w,
      height: item.h,
      rotate: item.rotate,
      centerX,
      centerY,
      angle: Math.atan2(event.clientY - centerY, event.clientX - centerX),
      dragging: false,
    };
    if (element instanceof HTMLElement) {
      element.setPointerCapture(event.pointerId);
    }
    if (mode === "move" && event.pointerType === "touch") {
      longPressTimerRef.current = window.setTimeout(() => {
        actionRef.current = null;
        askDelete(item);
      }, 500);
    }
  }

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    const action = actionRef.current;
    if (!action) return;
    const dx = event.clientX - action.startX;
    const dy = event.clientY - action.startY;
    if (action.mode === "move" && !action.dragging && Math.hypot(dx, dy) < 4) {
      return;
    }
    action.dragging = true;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (action.mode === "move") {
      const item = items.find((placed) => placed.id === action.id);
      if (!item) return;
      setDraggingId(action.id);
      setDragPreview({
        id: action.id,
        src: item.src,
        isSticker: item.isSticker,
        x: action.startGlobalX + dx,
        y: action.startGlobalY + dy,
        w: action.width,
        h: action.height,
        rotate: action.rotate,
      });
      return;
    }

    if (action.mode === "scale") {
      const scale = Math.max(
        0.25,
        (action.width + dx - dy) / Math.max(1, action.width),
      );
      const width = Math.max(28, Math.round(action.width * scale));
      const height = Math.max(28, Math.round(action.height * scale));
      onUpdate(action.id, {
        x: Math.round(action.x + (action.width - width) / 2),
        y: Math.round(action.y + (action.height - height) / 2),
        w: width,
        h: height,
      });
    } else if (action.mode === "width") {
      onUpdate(action.id, { w: Math.max(28, Math.round(action.width + dx)) });
    } else if (action.mode === "height") {
      onUpdate(action.id, { h: Math.max(28, Math.round(action.height + dy)) });
    } else {
      const angle = Math.atan2(event.clientY - action.centerY, event.clientX - action.centerX);
      const degrees = action.rotate + ((angle - action.angle) * 180) / Math.PI;
      onUpdate(action.id, { rotate: ((degrees % 360) + 360) % 360 });
    }
  }

  function endPointer(event: PointerEvent<HTMLDivElement>, commit = true) {
    const action = actionRef.current;
    if (action?.mode === "move" && action.dragging) {
      if (commit) {
        onDrop(
          action.id,
          action.startGlobalX + event.clientX - action.startX,
          action.startGlobalY + event.clientY - action.startY,
          action.width,
          action.height,
        );
      }
      setDraggingId(null);
      setDragPreview(null);
    }
    actionRef.current = null;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function askDelete(item: PlacedItem) {
    setDeleteId(item.id);
  }

  return (
    <>
      <div
        ref={layerRef}
        className="placed-items-layer"
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) onDeselect();
        }}
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={`placed-item${item.isSticker ? " outlined" : ""}${item.id === selectedId ? " selected" : ""}${item.locked ? " locked" : ""}${item.id === draggingId ? " drag-source" : ""}`}
            data-item-id={item.id}
            style={{
              width: item.w,
              height: item.h,
              zIndex: item.zIndex,
              transform: `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0) rotate(${item.rotate}deg)`,
            }}
            onPointerMove={movePointer}
            onPointerUp={endPointer}
            onPointerCancel={(event) => endPointer(event, false)}
          >
            <div
              className="placed-item-hit"
              style={item.cutoutMask ? {
                WebkitMaskImage: `url("${item.cutoutMask}")`,
                maskImage: `url("${item.cutoutMask}")`,
                WebkitMaskSize: "100% 100%",
                maskSize: "100% 100%",
              } : undefined}
              onPointerDown={(event) => startPointer(event, item, "move")}
              onContextMenu={(event) => {
                event.preventDefault();
                askDelete(item);
              }}
            />
            <img
              src={item.src}
              alt={item.isSticker ? "부착된 스티커" : "부착된 사진"}
              draggable={false}
            />
            <div
              className="p-handle-tr"
              onPointerDown={(event) => startPointer(event, item, "scale")}
            >
              ↗
            </div>
            <div
              className="p-handle-r"
              onPointerDown={(event) => startPointer(event, item, "width")}
            />
            <div
              className="p-handle-b"
              onPointerDown={(event) => startPointer(event, item, "height")}
            />
            <div
              className="p-handle-rot"
              onPointerDown={(event) => startPointer(event, item, "rotate")}
            >
              ↻
            </div>
          </div>
        ))}
      </div>

      {dragPreview && createPortal(
        <div
          className={`placed-item placed-item-preview${dragPreview.isSticker ? " outlined" : ""}`}
          data-item-id={dragPreview.id}
          aria-hidden="true"
          style={{
            position: "fixed",
            left: 0,
            top: 0,
            width: dragPreview.w,
            height: dragPreview.h,
            zIndex: 9999,
            pointerEvents: "none",
            transform: `translate3d(${Math.round(dragPreview.x)}px, ${Math.round(dragPreview.y)}px, 0) rotate(${dragPreview.rotate}deg)`,
          }}
        >
          <img src={dragPreview.src} alt="" draggable={false} />
        </div>,
        document.body,
      )}

      {deleteTarget && createPortal(
        <div
          className="modal-overlay open"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDeleteId(null);
          }}
        >
          <div className="modal-card" style={{ width: 360, textAlign: "center" }}>
            <strong style={{ fontSize: 16 }}>
              {deleteTarget.isSticker
                ? "스티커를 삭제하시겠습니까?"
                : "사진을 삭제하시겠습니까?"}
            </strong>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <button
                type="button"
                className="ux-action-btn"
                onClick={() => setDeleteId(null)}
              >
                취소
              </button>
              <button
                type="button"
                className="ux-action-btn emphasis"
                style={{ background: "#ef4444", borderColor: "#ef4444" }}
                onClick={() => {
                  onDelete(deleteTarget.id);
                  setDeleteId(null);
                }}
              >
                삭제
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
