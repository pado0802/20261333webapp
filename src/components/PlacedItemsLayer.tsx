import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import type { PlacedItem } from "../types";

type PointerMode = "move" | "transform";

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
  startDistance: number;
  dragging: boolean;
};

type PlacementPreview = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
  opacity: number;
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
  opacity: number;
};

function constrainItemPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  rotate: number,
  workspaceSize?: { width: number; height: number },
) {
  if (!workspaceSize) return { x, y };

  const radians = (rotate * Math.PI) / 180;
  const rotatedWidth =
    Math.abs(width * Math.cos(radians)) +
    Math.abs(height * Math.sin(radians));
  const rotatedHeight =
    Math.abs(width * Math.sin(radians)) +
    Math.abs(height * Math.cos(radians));
  const minX = (rotatedWidth - width) / 2;
  const minY = (rotatedHeight - height) / 2;
  const maxX = workspaceSize.width - (rotatedWidth + width) / 2;
  const maxY = workspaceSize.height - (rotatedHeight + height) / 2;

  return {
    x:
      maxX < minX
        ? (workspaceSize.width - width) / 2
        : Math.max(minX, Math.min(maxX, x)),
    y:
      maxY < minY
        ? (workspaceSize.height - height) / 2
        : Math.max(minY, Math.min(maxY, y)),
  };
}

type PlacedItemsLayerProps = {
  items: PlacedItem[];
  active: boolean;
  placement?: PlacedItem | null;
  workspaceOrigin?: { x: number; y: number };
  workspaceSize?: { width: number; height: number };
  longPressMoves?: boolean;
  onSelect: (id: string) => void;
  onDeselect: () => void;
  onUpdate: (id: string, patch: Partial<PlacedItem>) => void;
  onInteractionChange?: (interacting: boolean) => void;
  onDrop: (id: string, globalX: number, globalY: number, width: number, height: number) => void;
  onPlace?: (item: PlacedItem, x: number, y: number) => void;
  onPlacementUpdate?: (patch: Partial<PlacedItem>) => void;
  onCancelPlacement?: () => void;
  onDelete: (id: string) => void;
};

export function PlacedItemsLayer({
  items,
  active,
  placement = null,
  workspaceOrigin = { x: 0, y: 0 },
  workspaceSize,
  longPressMoves = false,
  onSelect,
  onDeselect,
  onUpdate,
  onDrop,
  onPlace,
  onPlacementUpdate,
  onCancelPlacement,
  onDelete,
}: PlacedItemsLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<PointerAction | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);
  const [placementPreview, setPlacementPreview] = useState<PlacementPreview | null>(null);
  const isPlacing = active && placement !== null && onPlace !== undefined;
  const selectedId = items.find((item) => !item.locked)?.id ?? null;
  const deleteTarget = items.find((item) => item.id === deleteId);
  const activePreview =
    isPlacing && placement && placementPreview?.id === placement.id
      ? { ...placement, ...placementPreview }
      : null;

  useEffect(() => {
    if (!isPlacing || !placement) {
      setPlacementPreview(null);
      return;
    }

    const bounds = layerRef.current?.getBoundingClientRect();
    setPlacementPreview((previous) => {
      if (previous?.id === placement.id) {
        return {
          ...previous,
          x: Math.round(previous.x + (previous.w - placement.w) / 2),
          y: Math.round(previous.y + (previous.h - placement.h) / 2),
          w: placement.w,
          h: placement.h,
          rotate: placement.rotate,
          opacity: placement.opacity ?? 1,
        };
      }
      return {
        id: placement.id,
        ...constrainItemPosition(
          ((bounds?.width ?? placement.w) - placement.w) / 2 -
            workspaceOrigin.x,
          ((bounds?.height ?? placement.h) - placement.h) / 2 -
            workspaceOrigin.y,
          placement.w,
          placement.h,
          placement.rotate,
          workspaceSize,
        ),
        w: placement.w,
        h: placement.h,
        rotate: placement.rotate,
        opacity: placement.opacity ?? 1,
      };
    });
  }, [
    isPlacing,
    placement?.id,
    placement?.w,
    placement?.h,
    placement?.rotate,
    placement?.opacity,
    workspaceOrigin.x,
    workspaceOrigin.y,
    workspaceSize?.width,
    workspaceSize?.height,
  ]);

  useEffect(() => {
    if (!isPlacing) return;

    function handlePlacementKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || !onCancelPlacement) return;
      event.preventDefault();
      onCancelPlacement();
    }

    window.addEventListener("keydown", handlePlacementKeyDown);
    return () => window.removeEventListener("keydown", handlePlacementKeyDown);
  }, [isPlacing, onCancelPlacement]);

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
    selectItem = true,
  ) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (selectItem) onSelect(item.id);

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
      startGlobalX: (layerBounds?.left ?? 0) + workspaceOrigin.x + item.x,
      startGlobalY: (layerBounds?.top ?? 0) + workspaceOrigin.y + item.y,
      x: item.x,
      y: item.y,
      width: item.w,
      height: item.h,
      rotate: item.rotate,
      centerX,
      centerY,
      angle: Math.atan2(event.clientY - centerY, event.clientX - centerX),
      startDistance: Math.max(1, Math.hypot(event.clientX - centerX, event.clientY - centerY)),
      dragging: false,
    };
    if (element instanceof HTMLElement) {
      element.setPointerCapture(event.pointerId);
    }
    if (mode === "move" && event.pointerType === "touch") {
      longPressTimerRef.current = window.setTimeout(() => {
        const action = actionRef.current;
        if (!action || action.id !== item.id) return;
        if (longPressMoves) {
          action.dragging = true;
          setDraggingId(item.id);
          setDragPreview({
            id: item.id,
            src: item.src,
            isSticker: item.isSticker,
            x: action.startGlobalX,
            y: action.startGlobalY,
            w: action.width,
            h: action.height,
            rotate: action.rotate,
            opacity: item.opacity ?? 1,
          });
        } else {
          actionRef.current = null;
          askDelete(item);
        }
      }, 500);
    }
  }

  function updatePlacementPoint(event: PointerEvent<HTMLDivElement>) {
    if (!isPlacing || !placement || actionRef.current?.mode === "transform") return;
    const bounds = layerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const preview = placementPreview;
    const width = preview?.w ?? placement.w;
    const height = preview?.h ?? placement.h;
    const centerX = event.clientX - bounds.left - workspaceOrigin.x;
    const centerY = event.clientY - bounds.top - workspaceOrigin.y;
    const x = centerX - width / 2;
    const y = centerY - height / 2;
    const position = constrainItemPosition(
      x,
      y,
      width,
      height,
      preview?.rotate ?? placement.rotate,
      workspaceSize,
    );
    setPlacementPreview({
      id: placement.id,
      x: Math.round(position.x),
      y: Math.round(position.y),
      w: width,
      h: height,
      rotate: preview?.rotate ?? placement.rotate,
      opacity: placement.opacity ?? 1,
    });
  }

  function placeAtPointer(event: PointerEvent<HTMLDivElement>) {
    if (!isPlacing || !placement || !onPlace || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const bounds = layerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const preview = placementPreview;
    const width = preview?.w ?? placement.w;
    const height = preview?.h ?? placement.h;
    const position = constrainItemPosition(
      event.clientX - bounds.left - workspaceOrigin.x - width / 2,
      event.clientY - bounds.top - workspaceOrigin.y - height / 2,
      width,
      height,
      preview?.rotate ?? placement.rotate,
      workspaceSize,
    );
    const x = Math.round(position.x);
    const y = Math.round(position.y);
    onPlace({
      ...placement,
      x,
      y,
      w: width,
      h: height,
      rotate: preview?.rotate ?? placement.rotate,
      opacity: placement.opacity ?? 1,
    }, Math.round(x), Math.round(y));
    setPlacementPreview(null);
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
        opacity: item.opacity ?? 1,
      });
      return;
    }

    const distance = Math.hypot(
      event.clientX - action.centerX,
      event.clientY - action.centerY,
    );
    const scale = Math.max(0.25, distance / action.startDistance);
    const width = Math.max(28, Math.round(action.width * scale));
    const height = Math.max(28, Math.round(action.height * scale));
    const angle = Math.atan2(
      event.clientY - action.centerY,
      event.clientX - action.centerX,
    );
    const rawAngleDelta = angle - action.angle;
    const angleDelta = Math.atan2(Math.sin(rawAngleDelta), Math.cos(rawAngleDelta));
    const rotate = ((action.rotate + (angleDelta * 180) / Math.PI) % 360 + 360) % 360;
    const x = Math.round(action.x + (action.width - width) / 2);
    const y = Math.round(action.y + (action.height - height) / 2);

    if (isPlacing && placement?.id === action.id) {
      const position = constrainItemPosition(
        x,
        y,
        width,
        height,
        rotate,
        workspaceSize,
      );
      setPlacementPreview({
        id: action.id,
        x: Math.round(position.x),
        y: Math.round(position.y),
        w: width,
        h: height,
        rotate,
        opacity: placement.opacity ?? 1,
      });
    } else {
      onUpdate(action.id, { x, y, w: width, h: height, rotate });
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
        className={`placed-items-layer${isPlacing ? " placing-item" : ""}`}
        aria-label={isPlacing ? "배치할 위치를 선택하세요" : undefined}
        style={{
          width: workspaceSize?.width,
          height: workspaceSize?.height,
        }}
        onPointerMove={updatePlacementPoint}
        onPointerDown={isPlacing ? placeAtPointer : (event) => {
          if (event.target === event.currentTarget) onDeselect();
        }}
      >
        {activePreview && (
          <div
              className={`placed-item placed-item-preview placement-ghost${activePreview.isSticker ? " outlined" : ""}`}
              style={{
                left: 0,
                top: 0,
                width: activePreview.w,
                height: activePreview.h,
                zIndex: 999,
                transform: `translate3d(${Math.round(activePreview.x + workspaceOrigin.x)}px, ${Math.round(activePreview.y + workspaceOrigin.y)}px, 0) rotate(${activePreview.rotate}deg)`,
              }}
            >
              <img
                src={activePreview.src}
                alt=""
                draggable={false}
                style={{
                  opacity: activePreview.opacity ?? 1,
                  ...(activePreview.cutoutMask
                    ? {
                        WebkitMaskImage: `url("${activePreview.cutoutMask}")`,
                        maskImage: `url("${activePreview.cutoutMask}")`,
                        WebkitMaskSize: "100% 100%",
                        maskSize: "100% 100%",
                      }
                    : {}),
                }}
              />
              <label
                className="placed-item-controls"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <span>
                  투명도 {Math.round((activePreview.opacity ?? 1) * 100)}%
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={activePreview.opacity ?? 1}
                  aria-label="배치할 이미지 투명도"
                  onChange={(event) =>
                    onPlacementUpdate?.({
                      opacity: Number(event.target.value),
                    })
                  }
                />
              </label>
              <button
                type="button"
                className="p-handle-tr"
                aria-label={`${activePreview.isSticker ? "스티커" : "사진"} 크기와 회전 조절`}
                title="드래그하여 크기와 회전 조절"
                onPointerDown={(event) =>
                  startPointer(event, activePreview, "transform", false)
                }
              >
                ⤢
              </button>
          </div>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className={`placed-item${item.isSticker ? " outlined" : ""}${item.id === selectedId ? " selected" : ""}${item.locked ? " locked" : ""}${item.id === draggingId ? " drag-source" : ""}`}
            data-item-id={item.id}
            style={{
              width: item.w,
              height: item.h,
              zIndex: item.zIndex,
              transform: `translate3d(${Math.round(item.x + workspaceOrigin.x)}px, ${Math.round(item.y + workspaceOrigin.y)}px, 0) rotate(${item.rotate}deg)`,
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
              style={{ opacity: item.opacity ?? 1 }}
              onPointerDown={(event) => {
                if (item.locked) startPointer(event, item, "move");
              }}
            />
            <label
              className="placed-item-controls"
              onPointerDown={(event) => event.stopPropagation()}
            >
              <span>
                투명도 {Math.round((item.opacity ?? 1) * 100)}%
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={item.opacity ?? 1}
                aria-label="부착한 이미지 투명도"
                onChange={(event) =>
                  onUpdate(item.id, {
                    opacity: Number(event.target.value),
                  })
                }
              />
            </label>
            <button
              type="button"
              className="p-handle-tr"
              aria-label={`${item.isSticker ? "스티커" : "사진"} 크기와 회전 조절`}
              title="드래그하여 크기와 회전 조절"
              onPointerDown={(event) => startPointer(event, item, "transform")}
            >
              ⤢
            </button>
            <button
              type="button"
              className="p-handle-del"
              aria-label={`${item.isSticker ? "스티커" : "사진"} 삭제`}
              title="삭제"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => askDelete(item)}
            >
              ×
            </button>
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
          <img
            src={dragPreview.src}
            alt=""
            draggable={false}
            style={{ opacity: dragPreview.opacity }}
          />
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
