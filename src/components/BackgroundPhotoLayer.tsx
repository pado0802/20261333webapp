import { useEffect, useState } from "react";
import { computeCoverBox } from "../utils/backgroundImage";

type BackgroundPhotoLayerProps = {
  src: string;
  zoom: number;
  positionX: number;
  positionY: number;
  brightness: number;
};

export function BackgroundPhotoLayer({
  src,
  zoom,
  positionX,
  positionY,
  brightness,
}: BackgroundPhotoLayerProps) {
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    function updateViewport() {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    }

    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  const box =
    imageSize.width > 0 && imageSize.height > 0
      ? computeCoverBox(
          viewport.width,
          viewport.height,
          imageSize.width,
          imageSize.height,
          zoom,
          positionX,
          positionY,
        )
      : null;

  return (
    <div className="bg-photo-layer has-image" aria-hidden="true">
      <img
        className="bg-photo-img"
        src={src}
        alt=""
        onLoad={(event) =>
          setImageSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          })
        }
        style={
          box
            ? {
                width: `${box.renderW}px`,
                height: `${box.renderH}px`,
                transform: `translate3d(${box.offsetX}px, ${box.offsetY}px, 0)`,
                filter: `brightness(${brightness / 100})`,
              }
            : { filter: `brightness(${brightness / 100})` }
        }
      />
    </div>
  );
}
