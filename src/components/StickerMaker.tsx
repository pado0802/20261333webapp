import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import type { Sticker } from "../types";

export type StickerMakerResult = {
  sticker: Sticker;
  isSticker: boolean;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  cutoutMask: string | null;
};

type StickerMakerProps = {
  imageDataUrl: string;
  onClose: () => void;
  onCreate: (result: StickerMakerResult) => void;
};

type PixelColor = [number, number, number];

function sampleEdgeColors(data: Uint8ClampedArray, width: number, height: number) {
  const samples: PixelColor[] = [];
  const addPixel = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(width - 1, x));
    const cy = Math.max(0, Math.min(height - 1, y));
    const index = (cy * width + cx) * 4;
    if (data[index + 3] > 20) {
      samples.push([data[index], data[index + 1], data[index + 2]]);
    }
  };
  const stepX = Math.max(1, Math.floor(width / 28));
  const stepY = Math.max(1, Math.floor(height / 28));
  for (let x = 0; x < width; x += stepX) {
    addPixel(x, 0);
    addPixel(x, 1);
    addPixel(x, height - 1);
    addPixel(x, height - 2);
  }
  for (let y = 0; y < height; y += stepY) {
    addPixel(0, y);
    addPixel(1, y);
    addPixel(width - 1, y);
    addPixel(width - 2, y);
  }
  if (samples.length === 0) return [[data[0], data[1], data[2]]] as PixelColor[];

  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  for (const [r, g, b] of samples) {
    const key = `${Math.round(r / 14)},${Math.round(g / 14)},${Math.round(b / 14)}`;
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bucket.count += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }
  return Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((bucket) => [
      bucket.r / bucket.count,
      bucket.g / bucket.count,
      bucket.b / bucket.count,
    ] as PixelColor);
}

function colorDistance(r: number, g: number, b: number, backgrounds: PixelColor[]) {
  let minimum = Infinity;
  for (const [br, bg, bb] of backgrounds) {
    const dr = (r - br) * 0.299;
    const dg = (g - bg) * 0.587;
    const db = (b - bb) * 0.114;
    minimum = Math.min(minimum, Math.sqrt(dr * dr + dg * dg + db * db) * 2.2);
  }
  return minimum;
}

function makeBorderedCanvas(source: HTMLCanvasElement, border: number) {
  const padding = border + 2;
  const output = document.createElement("canvas");
  output.width = source.width + padding * 2;
  output.height = source.height + padding * 2;
  const outputContext = output.getContext("2d");
  if (!outputContext) throw new Error("스티커 미리보기를 만들지 못했습니다.");
  if (border <= 0) {
    output.width = source.width;
    output.height = source.height;
    outputContext.drawImage(source, 0, 0);
    return output;
  }

  const silhouette = document.createElement("canvas");
  silhouette.width = output.width;
  silhouette.height = output.height;
  const silhouetteContext = silhouette.getContext("2d");
  if (!silhouetteContext) throw new Error("스티커 테두리를 만들지 못했습니다.");
  silhouetteContext.drawImage(source, padding, padding);
  silhouetteContext.globalCompositeOperation = "source-in";
  silhouetteContext.fillStyle = "#ffffff";
  silhouetteContext.fillRect(0, 0, silhouette.width, silhouette.height);

  for (let radius = 1; radius <= border; radius += 1) {
    for (let step = 0; step < 36; step += 1) {
      const angle = (step / 36) * Math.PI * 2;
      outputContext.drawImage(
        silhouette,
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
      );
    }
  }
  outputContext.drawImage(source, padding, padding);
  return output;
}

function trimTransparentCanvas(source: HTMLCanvasElement) {
  const context = source.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("스티커 이미지를 읽지 못했습니다.");
  const data = context.getImageData(0, 0, source.width, source.height).data;
  let minX = source.width;
  let minY = source.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      if (data[(y * source.width + x) * 4 + 3] > 8) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { canvas: source, width: source.width, height: source.height, mask: null };
  }

  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const trimmedContext = canvas.getContext("2d", { willReadFrequently: true });
  if (!trimmedContext) throw new Error("스티커 미리보기를 만들지 못했습니다.");
  trimmedContext.drawImage(source, minX, minY, width, height, 0, 0, width, height);

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskContext = maskCanvas.getContext("2d");
  if (!maskContext) throw new Error("스티커 영역을 확인하지 못했습니다.");
  const maskImage = maskContext.createImageData(width, height);
  const trimmedData = trimmedContext.getImageData(0, 0, width, height).data;
  for (let index = 0; index < width * height; index += 1) {
    if (trimmedData[index * 4 + 3] > 8) {
      maskImage.data[index * 4 + 3] = 255;
    }
  }
  maskContext.putImageData(maskImage, 0, 0);
  return {
    canvas,
    width,
    height,
    mask: maskCanvas.toDataURL("image/png"),
  };
}

export function StickerMaker({ imageDataUrl, onClose, onCreate }: StickerMakerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImageRef = useRef<HTMLImageElement | null>(null);
  const workingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const paintingRef = useRef(false);
  const panningRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 480, height: 320 });
  const [step, setStep] = useState(1);
  const [completed, setCompleted] = useState<Record<number, boolean>>({});
  const [tool, setTool] = useState<"none" | "eyedropper" | "erase" | "restore">("none");
  const [tolerance, setTolerance] = useState(36);
  const [brushSize, setBrushSize] = useState(24);
  const [border, setBorder] = useState(7);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function pushHistory() {
    const working = workingCanvasRef.current;
    const context = working?.getContext("2d", { willReadFrequently: true });
    if (!working || !context) return;
    historyRef.current.push(context.getImageData(0, 0, working.width, working.height));
    if (historyRef.current.length > 24) historyRef.current.shift();
  }

  function renderCanvas() {
    const working = workingCanvasRef.current;
    const canvas = canvasRef.current;
    if (!working || !canvas) return;
    const display = step === 3 && border > 0 ? makeBorderedCanvas(working, border) : working;
    if (canvas.width !== display.width) canvas.width = display.width;
    if (canvas.height !== display.height) canvas.height = display.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(display, 0, 0);
  }

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      sourceImageRef.current = image;
      const ratio = Math.min(540 / image.width, 360 / image.height, 1.5);
      const width = Math.max(120, Math.round(image.width * ratio));
      const height = Math.max(120, Math.round(image.height * ratio));
      const working = document.createElement("canvas");
      working.width = width;
      working.height = height;
      const context = working.getContext("2d", { willReadFrequently: true });
      if (!context) {
        setError("이미지를 편집할 수 없습니다.");
        return;
      }
      context.drawImage(image, 0, 0, width, height);
      workingCanvasRef.current = working;
      setCanvasSize({ width, height });
      historyRef.current = [];
      pushHistory();
      setRevision((value) => value + 1);
      requestAnimationFrame(() => {
        const stage = stageRef.current;
        if (!stage) return;
        const scale = Math.min(1, (stage.clientWidth - 36) / width, (stage.clientHeight - 36) / height);
        setZoom(Math.max(0.4, scale));
      });
    };
    image.onerror = () => setError("이미지를 불러오지 못했습니다. 다시 선택해 주세요.");
    image.src = imageDataUrl;
  }, [imageDataUrl]);

  useEffect(() => {
    renderCanvas();
  }, [revision, step, border, canvasSize]);

  function resetCanvas() {
    const source = sourceImageRef.current;
    if (!source) return;
    const ratio = Math.min(540 / source.width, 360 / source.height, 1.5);
    const width = Math.max(120, Math.round(source.width * ratio));
    const height = Math.max(120, Math.round(source.height * ratio));
    const working = document.createElement("canvas");
    working.width = width;
    working.height = height;
    const context = working.getContext("2d", { willReadFrequently: true });
    if (!context) {
      setError("이미지를 초기화할 수 없습니다.");
      return;
    }
    context.drawImage(source, 0, 0, width, height);
    workingCanvasRef.current = working;
    setCanvasSize({ width, height });
    setBorder(7);
    historyRef.current = [];
    pushHistory();
    setCompleted({});
    setStep(1);
    setTool("none");
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setError("");
    setRevision((value) => value + 1);
  }

  function undo() {
    if (historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const previous = historyRef.current[historyRef.current.length - 1];
    if (!previous) return;
    const working = document.createElement("canvas");
    working.width = previous.width;
    working.height = previous.height;
    const context = working.getContext("2d");
    if (!context) return;
    context.putImageData(previous, 0, 0);
    workingCanvasRef.current = working;
    setCanvasSize({ width: working.width, height: working.height });
    setRevision((value) => value + 1);
  }

  function removeBackground(seed?: [number, number]) {
    const working = workingCanvasRef.current;
    const context = working?.getContext("2d", { willReadFrequently: true });
    if (!working || !context) return;
    setLoading(true);
    requestAnimationFrame(() => {
      window.setTimeout(() => {
        try {
          const width = working.width;
          const height = working.height;
          const imageData = context.getImageData(0, 0, width, height);
          const data = imageData.data;
          const backgrounds = seed
            ? (() => {
                const index = (seed[1] * width + seed[0]) * 4;
                return [[data[index], data[index + 1], data[index + 2]] as PixelColor];
              })()
            : sampleEdgeColors(data, width, height);
          const total = width * height;
          const visited = new Uint8Array(total);
          const background = new Uint8Array(total);
          const soft = new Float32Array(total);
          const queue = new Int32Array(total);
          let head = 0;
          let tail = 0;
          const hardThreshold = tolerance * 1.12;
          const softThreshold = tolerance * 1.52;
          const enqueue = (index: number) => {
            if (index < 0 || index >= total || visited[index]) return;
            const pixel = index * 4;
            if (data[pixel + 3] === 0) {
              visited[index] = 1;
              background[index] = 1;
              queue[tail++] = index;
              return;
            }
            const distance = colorDistance(data[pixel], data[pixel + 1], data[pixel + 2], backgrounds);
            if (distance <= hardThreshold) {
              visited[index] = 1;
              background[index] = 1;
              queue[tail++] = index;
            } else if (distance <= softThreshold) {
              visited[index] = 1;
              soft[index] = Math.max(soft[index], (distance - hardThreshold) / Math.max(1, softThreshold - hardThreshold));
              queue[tail++] = index;
            }
          };

          if (seed) {
            const index = seed[1] * width + seed[0];
            visited[index] = 1;
            background[index] = 1;
            queue[tail++] = index;
          } else {
            for (let x = 0; x < width; x += 1) {
              enqueue(x);
              enqueue((height - 1) * width + x);
            }
            for (let y = 0; y < height; y += 1) {
              enqueue(y * width);
              enqueue(y * width + width - 1);
            }
          }

          while (head < tail) {
            const index = queue[head++];
            const x = index % width;
            const y = Math.floor(index / width);
            if (x > 0) enqueue(index - 1);
            if (x < width - 1) enqueue(index + 1);
            if (y > 0) enqueue(index - width);
            if (y < height - 1) enqueue(index + width);
          }

          for (let index = 0; index < total; index += 1) {
            const pixel = index * 4;
            if (background[index]) data[pixel + 3] = 0;
            else if (soft[index] > 0 && soft[index] < 1) {
              data[pixel + 3] = Math.round(data[pixel + 3] * soft[index]);
            }
          }
          for (let y = 1; y < height - 1; y += 1) {
            for (let x = 1; x < width - 1; x += 1) {
              const index = y * width + x;
              const pixel = index * 4;
              if (data[pixel + 3] === 0 || data[pixel + 3] >= 225) continue;
              let red = 0;
              let green = 0;
              let blue = 0;
              let count = 0;
              for (const neighbour of [index - 1, index + 1, index - width, index + width]) {
                const offset = neighbour * 4;
                if (data[offset + 3] < 225) continue;
                red += data[offset];
                green += data[offset + 1];
                blue += data[offset + 2];
                count += 1;
              }
              if (count > 0) {
                data[pixel] = Math.round(data[pixel] * 0.5 + (red / count) * 0.5);
                data[pixel + 1] = Math.round(data[pixel + 1] * 0.5 + (green / count) * 0.5);
                data[pixel + 2] = Math.round(data[pixel + 2] * 0.5 + (blue / count) * 0.5);
              }
            }
          }
          context.putImageData(imageData, 0, 0);
          setCompleted((previous) => ({ ...previous, 1: true }));
          pushHistory();
          setRevision((value) => value + 1);
          setError("");
        } catch (processingError) {
          console.error("Could not remove the sticker background.", processingError);
          setError("배경을 제거하지 못했습니다. 이미지나 제거 범위를 확인해 주세요.");
        } finally {
          setLoading(false);
        }
      }, 25);
    });
  }

  function canvasPoint(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvas.width - 1, Math.round((event.clientX - rect.left) * canvas.width / rect.width))),
      y: Math.max(0, Math.min(canvas.height - 1, Math.round((event.clientY - rect.top) * canvas.height / rect.height))),
    };
  }

  function paintAt(x: number, y: number) {
    const working = workingCanvasRef.current;
    const context = working?.getContext("2d");
    if (!working || !context) return;
    const previous = lastPointRef.current;
    const distance = previous ? Math.hypot(x - previous.x, y - previous.y) : 0;
    const count = previous ? Math.ceil(distance / Math.max(1.5, brushSize * 0.22)) : 1;
    for (let stepIndex = 0; stepIndex <= count; stepIndex += 1) {
      const ratio = count === 0 ? 1 : stepIndex / count;
      const px = previous ? previous.x + (x - previous.x) * ratio : x;
      const py = previous ? previous.y + (y - previous.y) * ratio : y;
      context.save();
      context.beginPath();
      context.arc(px, py, brushSize / 2, 0, Math.PI * 2);
      if (tool === "erase") {
        context.globalCompositeOperation = "destination-out";
        context.fill();
      } else {
        context.clip();
        const source = sourceImageRef.current;
        if (source) context.drawImage(source, 0, 0, working.width, working.height);
      }
      context.restore();
    }
    lastPointRef.current = { x, y };
    setCompleted((previous) => ({ ...previous, 2: true }));
    setRevision((value) => value + 1);
  }

  function handleCanvasPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (step === 1 && tool === "eyedropper") {
      event.preventDefault();
      const point = canvasPoint(event);
      removeBackground([point.x, point.y]);
      setTool("none");
      return;
    }
    if (step !== 2 || (tool !== "erase" && tool !== "restore")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    paintingRef.current = true;
    lastPointRef.current = null;
    const point = canvasPoint(event);
    paintAt(point.x, point.y);
  }

  function handleCanvasPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!paintingRef.current) return;
    const point = canvasPoint(event);
    paintAt(point.x, point.y);
  }

  function handleCanvasPointerUp() {
    if (paintingRef.current) pushHistory();
    paintingRef.current = false;
    lastPointRef.current = null;
  }

  function handleStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.target === canvasRef.current || (event.target as HTMLElement).closest(".sm-floating-zoom-bar")) return;
    panningRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    const origin = panningRef.current;
    if (origin) {
      setPan({ x: origin.panX + event.clientX - origin.x, y: origin.panY + event.clientY - origin.y });
    }
  }

  function handleStagePointerUp() {
    panningRef.current = null;
  }

  function changeStep(nextStep: number) {
    setCompleted((previous) => ({ ...previous, [step]: true }));
    setStep(Math.max(1, Math.min(3, nextStep)));
    setTool("none");
  }

  function createSticker() {
    const working = workingCanvasRef.current;
    if (!working) return;
    try {
      const output = makeBorderedCanvas(working, border);
      const trimmed = trimTransparentCanvas(output);
      const source = trimmed.canvas.toDataURL("image/png");
      const aspect = trimmed.width / Math.max(1, trimmed.height);
      const maxDimension = 132;
      const width = aspect >= 1 ? maxDimension : Math.max(48, Math.round(maxDimension * aspect));
      const height = aspect >= 1 ? Math.max(48, Math.round(maxDimension / aspect)) : maxDimension;
      onCreate({
        sticker: {
          id: `stk-${Date.now()}`,
          name: "내 스티커",
          src: source,
          hasBakedBorder: border > 0,
          borderWidth: border,
          naturalWidth: trimmed.width,
          naturalHeight: trimmed.height,
          cutoutMask: trimmed.mask,
        },
        isSticker: border === 0,
        width,
        height,
        naturalWidth: trimmed.width,
        naturalHeight: trimmed.height,
        cutoutMask: trimmed.mask,
      });
      onClose();
    } catch (createError) {
      console.error("Could not create the sticker.", createError);
      setError("스티커를 만들지 못했습니다. 편집 내용을 확인해 주세요.");
    }
  }

  const hint = step === 1
    ? tool === "eyedropper"
      ? "제거할 배경의 색상을 직접 클릭하여 제거해 주세요."
      : "자동 배경 제거 또는 배경 스포이드를 선택해 보세요."
    : step === 2
      ? tool === "restore"
        ? "복원 브러시 · 되살릴 영역을 문질러 주세요."
        : tool === "erase"
          ? "지우기 브러시 · 지울 영역을 문질러 주세요."
          : "지우기 또는 복원 브러시를 선택해 주세요."
      : border > 0
        ? `스티커 외곽 흰색 테두리 (${border}px)`
        : "흰색 테두리 없음 (0px)";

  return createPortal(
    <div
      className="modal-overlay open"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="large-modal-card sticker-maker-card" role="dialog" aria-modal="true" aria-labelledby="smModalTitle">
        <div className="sm-header">
          <div className="sm-title-group"><strong className="sm-title-text" id="smModalTitle">스티커 편집</strong></div>
          <div className="sm-header-actions">
            <button type="button" className="sm-top-icon-btn" onClick={undo} disabled={historyRef.current.length <= 1} title="되돌리기" aria-label="되돌리기">↶</button>
            <button type="button" className="sm-top-icon-btn" onClick={resetCanvas} title="초기화" aria-label="초기화">↻</button>
            <button type="button" className="sm-top-icon-btn" onClick={onClose} title="닫기" aria-label="닫기">✕</button>
          </div>
        </div>

        <div className="sm-stage-wrap">
          <div
            ref={stageRef}
            className="modal-stage-box"
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onWheel={(event) => {
              event.preventDefault();
              setZoom((value) => Math.max(0.4, Math.min(4, value + (event.deltaY < 0 ? 0.12 : -0.12))));
            }}
          >
            <div className="sm-canvas-pan-layer" style={{ transform: `translate3d(${pan.x}px,${pan.y}px,0) scale(${zoom})` }}>
              <canvas
                ref={canvasRef}
                width={canvasSize.width}
                height={canvasSize.height}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                style={{ cursor: step === 1 && tool === "eyedropper" || step === 2 ? "crosshair" : "default" }}
              />
            </div>
            {loading && (
              <div className="sm-loading-overlay active" aria-live="polite">
                <div className="sm-spinner" />
                <span>배경을 제거하는 중...</span>
              </div>
            )}
            <div className="sm-floating-zoom-bar" aria-label="확대·축소 컨트롤">
              <button type="button" className="sm-zoom-btn" title="축소" aria-label="축소" onClick={() => setZoom((value) => Math.max(0.4, value - 0.25))}>−</button>
              <span className="sm-zoom-pct-label">{Math.round(zoom * 100)}%</span>
              <button type="button" className="sm-zoom-btn" title="확대" aria-label="확대" onClick={() => setZoom((value) => Math.min(4, value + 0.25))}>+</button>
              <button
                type="button"
                className="sm-zoom-btn"
                title="화면 맞춤"
                aria-label="화면 맞춤"
                onClick={() => {
                  const stage = stageRef.current;
                  if (stage) setZoom(Math.max(0.4, Math.min(1, (stage.clientWidth - 36) / canvasSize.width, (stage.clientHeight - 36) / canvasSize.height)));
                  setPan({ x: 0, y: 0 });
                }}
              >
                ⛶
              </button>
            </div>
          </div>
        </div>

        <div className="sm-step-stepper" role="tablist" aria-label="스티커 편집 단계">
          {[1, 2, 3].map((stepNumber) => (
            <button
              type="button"
              key={stepNumber}
              className={`sm-step-item-btn${step === stepNumber ? " active" : ""}${completed[stepNumber] && step !== stepNumber ? " done" : ""}`}
              role="tab"
              aria-selected={step === stepNumber}
              onClick={() => changeStep(stepNumber)}
            >
              <span className="sm-step-progress-line" />
              <span className="sm-step-label-row">{stepNumber}. {["배경 제거", "브러시 편집", "스티커 테두리"][stepNumber - 1]}</span>
            </button>
          ))}
        </div>

        <div className="sm-step-panel">
          <div className={`sm-tool-pane${step === 1 ? " active" : ""}`}>
            <div className="sm-step1-grid">
              <button
                type="button"
                className={`sm-step1-card${tool === "none" && completed[1] ? " active-method" : ""}`}
                onClick={() => {
                  setTool("none");
                  removeBackground();
                }}
              >
                <span className="sm-step1-card-title">✦ <span>자동 배경 제거</span></span>
                <span className="sm-step1-card-desc">사진의 배경을 자동으로 제거</span>
              </button>
              <button
                type="button"
                className={`sm-step1-card${tool === "eyedropper" ? " active-method" : ""}`}
                title="제거할 배경의 색상을 직접 클릭하여 제거"
                onClick={() => setTool((current) => current === "eyedropper" ? "none" : "eyedropper")}
              >
                <span className="sm-step1-card-title">✎ <span>배경 스포이드</span></span>
                <span className="sm-step1-card-desc">제거할 배경의 색상을 직접 클릭하여 제거</span>
              </button>
            </div>
            <div className="sm-tol-card">
              <div className="sm-tol-header">
                <div className="sm-tol-title-wrap">
                  <span className="sm-tol-title">색상 비슷한 범위 조절</span>
                  <span className="sm-tol-guide">수치가 낮을수록 선택한 색과 거의 똑같은 부분만 지우고, 높을수록 비슷한 명암·색조까지 넓게 함께 지워요.</span>
                </div>
                <span className="sm-slider-val">{tolerance}</span>
              </div>
              <input className="sm-theme-slider" type="range" min={5} max={110} value={tolerance} onChange={(event) => setTolerance(Number(event.target.value))} />
              <div className="sm-tol-scale-labels"><span>비슷한 색만 살짝 (5)</span><span>보통 (36)</span><span>비슷한 색 넓게 (110)</span></div>
            </div>
          </div>
          <div className={`sm-tool-pane${step === 2 ? " active" : ""}`}>
            <div className="sm-btn-pair">
              <button type="button" className={`sm-mode-btn${tool === "erase" ? " active" : ""}`} onClick={() => setTool("erase")}>지우기</button>
              <button type="button" className={`sm-mode-btn${tool === "restore" ? " active" : ""}`} onClick={() => setTool("restore")}>복원</button>
            </div>
            <div className="sm-slider-row">
              <div className="sm-slider-head"><span>브러시 크기</span><span className="sm-slider-val">{brushSize}px</span></div>
              <input className="sm-theme-slider" type="range" min={3} max={72} value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} />
            </div>
          </div>
          <div className={`sm-tool-pane${step === 3 ? " active" : ""}`}>
            <div className="sm-slider-row">
              <div className="sm-slider-head"><span>흰색 테두리 두께</span><span className="sm-slider-val">{border}px</span></div>
              <input className="sm-theme-slider" type="range" min={0} max={24} step={1} value={border} onChange={(event) => setBorder(Number(event.target.value))} />
            </div>
            <span style={{ fontSize: 11.5, color: "var(--text-sub)" }}>0px로 설정하면 스티커 외곽 흰색 테두리가 사라집니다.</span>
          </div>
        </div>
        <div className="sm-mode-hint">{hint}</div>
        {error && <p role="alert" className="panel-sub-desc">{error}</p>}
        <div className="sm-footer-nav">
          <div className="sm-nav-left">
            <button type="button" className="sm-sec-btn" disabled={step <= 1} onClick={() => changeStep(step - 1)}>이전</button>
            <button type="button" className="sm-sec-btn" onClick={resetCanvas}>초기화</button>
          </div>
          <div className="sm-nav-right">
            {step < 3
              ? <button type="button" className="sm-accent-btn" onClick={() => changeStep(step + 1)}>다음</button>
              : <button type="button" className="sm-accent-btn" onClick={createSticker}>스티커 만들기</button>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
