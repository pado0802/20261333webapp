export type CoverBox = {
  renderW: number;
  renderH: number;
  spanX: number;
  spanY: number;
  offsetX: number;
  offsetY: number;
};

export function computeCoverBox(
  boxW: number,
  boxH: number,
  imgW: number,
  imgH: number,
  zoomPct: number,
  posPctX: number,
  posPctY: number,
): CoverBox {
  const baseScale = Math.max(boxW / imgW, boxH / imgH);
  const totalScale = baseScale * (zoomPct / 100);
  const renderW = imgW * totalScale;
  const renderH = imgH * totalScale;
  const spanX = Math.max(boxW * 0.45, Math.abs(renderW - boxW));
  const spanY = Math.max(boxH * 0.45, Math.abs(renderH - boxH));
  const centerOffsetX = (boxW - renderW) / 2;
  const centerOffsetY = (boxH - renderH) / 2;
  const offsetX = centerOffsetX - ((posPctX - 50) / 50) * (spanX / 2);
  const offsetY = centerOffsetY - ((posPctY - 50) / 50) * (spanY / 2);

  return { renderW, renderH, spanX, spanY, offsetX, offsetY };
}
