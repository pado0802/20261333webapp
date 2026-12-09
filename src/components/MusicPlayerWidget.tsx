import { useState } from "react";

export type MusicPlatform = "youtube" | "spotify";

type MusicPlayerWidgetProps = {
  platform: MusicPlatform;
  youtubeId: string;
  spotifyPath: string;
  onPlatformChange: (platform: MusicPlatform) => void;
  onYoutubeIdChange: (id: string) => void;
  onSpotifyPathChange: (path: string) => void;
};

export function MusicPlayerWidget({
  platform,
  youtubeId,
  spotifyPath,
  onPlatformChange,
  onYoutubeIdChange,
  onSpotifyPathChange,
}: MusicPlayerWidgetProps) {
  const [draft, setDraft] = useState("");

  function applyUrl() {
    const raw = draft.trim();
    if (!raw) return;

    if (platform === "youtube") {
      const match = raw.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
      onYoutubeIdChange(match?.[1] ?? raw);
      setDraft("");
      return;
    }

    const match = raw.match(/(?:track|playlist|album)\/[A-Za-z0-9]+/);
    if (match) {
      onSpotifyPathChange(match[0]);
      setDraft("");
    }
  }

  const embedUrl =
    platform === "youtube"
      ? `https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?rel=0&modestbranding=1&playsinline=1`
      : `https://open.spotify.com/embed/${spotifyPath}?utm_source=generator&theme=0`;

  return (
    <>
      <div className="music-tabs">
        <button
          type="button"
          className={`m-tab${platform === "youtube" ? " active" : ""}`}
          onClick={() => {
            onPlatformChange("youtube");
            setDraft("");
          }}
        >
          YouTube
        </button>
        <button
          type="button"
          className={`m-tab${platform === "spotify" ? " active" : ""}`}
          onClick={() => {
            onPlatformChange("spotify");
            setDraft("");
          }}
        >
          Spotify
        </button>
      </div>
      <div className="music-input-row">
        <input
          type="text"
          className="ux-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") applyUrl();
          }}
          placeholder={
            platform === "youtube"
              ? "YouTube 링크 붙여넣기"
              : "Spotify 음악 링크 붙여넣기"
          }
          aria-label="음악 링크"
        />
        <button
          type="button"
          className="t-btn music-play-btn"
          onClick={applyUrl}
          aria-label="재생"
          title="재생"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
      </div>
      <div className="music-frame-wrap">
        <iframe
          src={embedUrl}
          title={platform === "youtube" ? "YouTube 음악 플레이어" : "Spotify 음악 플레이어"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </>
  );
}
