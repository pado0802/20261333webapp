import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { computeCoverBox } from "../utils/backgroundImage";

type BackgroundImageEditorProps = {
  imageDataUrl: string;
  zoom: number;
  positionX: number;
  positionY: number;
  brightness: number;
  locked: boolean;
  onImageChange: (dataUrl: string) => void;
  onZoomChange: (zoom: number) => void;
  onPositionChange: (x: number, y: number) => void;
  onBrightnessChange: (brightness: number) => void;
  onLockedChange: (locked: boolean) => void;
  onClear: () => void;
};

type Gesture =
  | {
      mode: "pan";
      startX: number;
      startY: number;
      positionX: number;
      positionY: number;
    }
  | {
      mode: "pinch";
      startDistance: number;
      startMidX: number;
      startMidY: number;
      zoom: number;
      positionX: number;
      positionY: number;
    };

type PointerPoint = { x: number; y: number };

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function BackgroundImageEditor({
  imageDataUrl,
  zoom,
  positionX,
  positionY,
  brightness,
  locked,
  onImageChange,
  onZoomChange,
  onPositionChange,
  onBrightnessChange,
  onLockedChange,
  onClear,
}: BackgroundImageEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef(new Map<number, PointerPoint>());
  const gestureRef = useRef<Gesture | null>(null);
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [guideVisible, setGuideVisible] = useState(Boolean(imageDataUrl));
  const [error, setError] = useState("");
  const [smoothMove, setSmoothMove] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  useEffect(() => {
    function updateViewport() {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    }
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => {
      setFrameSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [imageDataUrl]);

  useEffect(() => {
    setGuideVisible(Boolean(imageDataUrl) && !locked);
  }, [imageDataUrl, locked]);

  const viewportRatio = clamp(viewport.width / Math.max(1, viewport.height), 0.5, 2.6);
  const box =
    imageSize.width > 0 &&
    imageSize.height > 0 &&
    frameSize.width > 0 &&
    frameSize.height > 0
      ? computeCoverBox(
          frameSize.width,
          frameSize.height,
          imageSize.width,
          imageSize.height,
          zoom,
          positionX,
          positionY,
        )
      : null;

  function chooseImage() {
    fileInputRef.current?.click();
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("이미지 파일을 선택해 주세요.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("이미지를 읽지 못했습니다.");
        return;
      }
      setError("");
      setGuideVisible(true);
      onImageChange(reader.result);
    };
    reader.onerror = () => {
      setError("이미지를 읽지 못했습니다.");
    };
    reader.readAsDataURL(file);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!imageDataUrl || locked || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setGuideVisible(false);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    beginGesture();
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(event.pointerId) || locked) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointersRef.current.values()];
    const gesture = gestureRef.current;
    if (!gesture || !box || !frameSize.width || !frameSize.height) return;

    if (gesture.mode === "pinch" && points.length >= 2 && imageSize.width && imageSize.height) {
      const distance = Math.max(10, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y));
      const midpointX = (points[0].x + points[1].x) / 2;
      const midpointY = (points[0].y + points[1].y) / 2;
      const nextZoom = clamp(Math.round(gesture.zoom * (distance / gesture.startDistance)), 30, 300);
      const nextBox = computeCoverBox(
        frameSize.width,
        frameSize.height,
        imageSize.width,
        imageSize.height,
        nextZoom,
        gesture.positionX,
        gesture.positionY,
      );
      const nextX = clamp(
        gesture.positionX - ((midpointX - gesture.startMidX) / nextBox.spanX) * 100,
        0,
        100,
      );
      const nextY = clamp(
        gesture.positionY - ((midpointY - gesture.startMidY) / nextBox.spanY) * 100,
        0,
        100,
      );
      onZoomChange(nextZoom);
      onPositionChange(Number(nextX.toFixed(2)), Number(nextY.toFixed(2)));
      return;
    }

    if (gesture.mode === "pan" && points.length === 1) {
      const nextX = clamp(
        gesture.positionX - ((points[0].x - gesture.startX) / box.spanX) * 100,
        0,
        100,
      );
      const nextY = clamp(
        gesture.positionY - ((points[0].y - gesture.startY) / box.spanY) * 100,
        0,
        100,
      );
      onPositionChange(Number(nextX.toFixed(2)), Number(nextY.toFixed(2)));
    }
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    beginGesture();
  }

  function beginGesture() {
    const points = [...pointersRef.current.values()];
    if (points.length >= 2) {
      gestureRef.current = {
        mode: "pinch",
        startDistance: Math.max(10, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)),
        startMidX: (points[0].x + points[1].x) / 2,
        startMidY: (points[0].y + points[1].y) / 2,
        zoom,
        positionX,
        positionY,
      };
    } else if (points.length === 1) {
      gestureRef.current = {
        mode: "pan",
        startX: points[0].x,
        startY: points[0].y,
        positionX,
        positionY,
      };
    } else {
      gestureRef.current = null;
    }
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (!imageDataUrl || locked) return;
    event.preventDefault();
    setGuideVisible(false);
    onZoomChange(clamp(zoom + (event.deltaY < 0 ? 8 : -8), 30, 300));
  }

  function resetPosition() {
    setSmoothMove(true);
    onPositionChange(50, 50);
    window.setTimeout(() => setSmoothMove(false), 240);
  }

  function resetZoom() {
    setSmoothMove(true);
    onZoomChange(100);
    window.setTimeout(() => setSmoothMove(false), 240);
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />
      {!imageDataUrl ? (
        <div>
          <button type="button" className="bg-attach-trigger-btn" onClick={chooseImage}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span>배경 이미지 첨부하기</span>
          </button>
        </div>
      ) : (
        <div className="bg-editor-stack">
          <div
            ref={frameRef}
            className={`bg-crop-frame${locked ? " is-locked" : ""}`}
            style={{ aspectRatio: `${viewportRatio.toFixed(4)} / 1` }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onWheel={handleWheel}
          >
            <img
              className={`bg-crop-preview-img${smoothMove ? " smooth-move" : ""}`}
              src={imageDataUrl}
              alt="배경 구도 미리보기"
              onLoad={(event) =>
                setImageSize({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })
              }
              style={{
                ...(box
                  ? {
                      width: `${box.renderW}px`,
                      height: `${box.renderH}px`,
                      transform: `translate3d(${box.offsetX}px, ${box.offsetY}px, 0)`,
                    }
                  : {}),
                filter: `brightness(${brightness / 100})`,
              }}
            />
            {guideVisible && !locked && (
              <div className="bg-drag-guide-overlay">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
                  <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
                  <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
                  <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
                </svg>
                <span className="bg-drag-guide-text">사진을 드래그하여 원하는 구도를 맞춰보세요.</span>
              </div>
            )}
          </div>

          <div className="bg-brightness-block" style={{ paddingTop: 2, borderTop: "none" }}>
            <div className="bg-brightness-head">
              <span>크기</span>
              <span className="bg-brightness-val">{zoom}%</span>
            </div>
            <input
              type="range"
              className="bg-charcoal-slider"
              min={30}
              max={300}
              step={1}
              value={zoom}
              disabled={locked}
              style={{ "--fill-pct": `${((zoom - 30) / 270) * 100}%` } as CSSProperties}
              onChange={(event) => {
                setGuideVisible(false);
                onZoomChange(Number(event.target.value));
              }}
              aria-label="배경 이미지 크기"
            />
          </div>

          <div className="bg-brightness-block">
            <div className="bg-brightness-head">
              <span>밝기</span>
              <span className="bg-brightness-val">{brightness}%</span>
            </div>
            <input
              type="range"
              className="bg-charcoal-slider"
              min={100}
              max={200}
              value={brightness}
              style={{ "--fill-pct": `${brightness - 100}%` } as CSSProperties}
              onChange={(event) => onBrightnessChange(Number(event.target.value))}
              aria-label="배경 이미지 밝기"
            />
          </div>

          <div className="bg-pos-control-grid three-col">
            <button type="button" className="ux-action-btn" disabled={locked} onClick={resetPosition}>위치 초기화</button>
            <button type="button" className="ux-action-btn" disabled={locked} onClick={resetZoom}>크기 초기화</button>
            <button
              type="button"
              className={`ux-action-btn${locked ? " locked-state" : ""}`}
              onClick={() => onLockedChange(!locked)}
            >
              {locked ? "사진 고정 해제" : "사진 고정"}
            </button>
          </div>
          <div className="bg-pos-control-grid">
            <button type="button" className="ux-action-btn" onClick={chooseImage}>이미지 변경</button>
            <button type="button" className="ux-action-btn" onClick={onClear}>이미지 삭제</button>
          </div>
        </div>
      )}
      {error && <div role="alert">{error}</div>}
    </>
  );
}
