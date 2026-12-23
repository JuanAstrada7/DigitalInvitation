import { useRef, useState } from "react";

export default function MusicPlayer({ musicUrl, theme, hasTopBar = false }) {
  const cleanUrl = typeof musicUrl === "string" ? musicUrl.trim() : "";
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [failedUrl, setFailedUrl] = useState("");
  const hasError = failedUrl === cleanUrl;

  if (!cleanUrl) return null;

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audio.paused) {
      audio.pause();
      return;
    }

    setFailedUrl("");
    try {
      await audio.play();
    } catch {
      setIsPlaying(false);
      setFailedUrl(cleanUrl);
    }
  };

  return (
    <aside
      className={`invitation-music-player${
        hasTopBar ? " invitation-music-player--below-topbar" : ""
      } ${theme?.themeClass || ""}`}
      aria-label="Reproductor de música del evento"
    >
      <button
        type="button"
        className="invitation-music-player__toggle"
        aria-label={isPlaying ? "Pausar música" : "Reproducir música"}
        aria-pressed={isPlaying}
        onClick={togglePlayback}
      >
        <span className="invitation-music-player__icon" aria-hidden="true">
          {isPlaying ? "Ⅱ" : "▶"}
        </span>
      </button>
      <span className="invitation-music-player__hint" aria-hidden="true">
        Música
      </span>
      <audio
        ref={audioRef}
        className="invitation-music-player__audio"
        src={cleanUrl}
        preload="none"
        aria-hidden="true"
        tabIndex="-1"
        onPlay={() => {
          setIsPlaying(true);
          setFailedUrl("");
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false);
          setFailedUrl(cleanUrl);
        }}
      />
      {hasError && (
        <span className="invitation-music-player__error" role="status">
          No se pudo reproducir la música. Revisá que el archivo esté disponible.
        </span>
      )}
    </aside>
  );
}
