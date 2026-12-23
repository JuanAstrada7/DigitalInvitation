import { useId, useState } from "react";

function getYouTubePlaylistEmbedUrl(sourceUrl) {
  try {
    const url = new URL(sourceUrl);
    const supportedHosts = [
      "music.youtube.com",
      "youtube.com",
      "www.youtube.com",
    ];
    const playlistId = url.searchParams.get("list");

    if (!supportedHosts.includes(url.hostname) || !playlistId) return "";

    const embedUrl = new URL(
      "https://www.youtube-nocookie.com/embed/videoseries"
    );
    embedUrl.searchParams.set("list", playlistId);
    return embedUrl.toString();
  } catch {
    return "";
  }
}

export default function MusicPlayer({ musicUrl, theme, hasTopBar = false }) {
  const cleanUrl = typeof musicUrl === "string" ? musicUrl.trim() : "";
  const [failedUrl, setFailedUrl] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasOpenedControls, setHasOpenedControls] = useState(false);
  const controlsId = useId();
  const youtubeEmbedUrl = getYouTubePlaylistEmbedUrl(cleanUrl);
  const hasError = failedUrl === cleanUrl;

  if (!cleanUrl) return null;

  return (
    <aside
      className={`invitation-music-player${
        isExpanded ? " is-expanded" : ""
      }${hasTopBar ? " invitation-music-player--below-topbar" : ""} ${
        theme?.themeClass || ""
      }`}
      aria-label="Reproductor de música del evento"
    >
      <div className="invitation-music-player__header">
        {isExpanded && (
          <span className="invitation-music-player__label">
            Música del evento
          </span>
        )}
        <button
          type="button"
          className="invitation-music-player__toggle"
          aria-controls={controlsId}
          aria-expanded={isExpanded}
          aria-label={
            isExpanded
              ? "Minimizar controles de música"
              : "Abrir controles de música"
          }
          onClick={() => {
            if (!isExpanded) setHasOpenedControls(true);
            setIsExpanded(!isExpanded);
          }}
        >
          <span aria-hidden="true">{isExpanded ? "−" : "♪"}</span>
          {!isExpanded && <span>Música</span>}
        </button>
      </div>
      <div
        id={controlsId}
        className="invitation-music-player__controls"
        hidden={!isExpanded}
      >
        {youtubeEmbedUrl ? (
          hasOpenedControls && (
            <iframe
              className="invitation-music-player__youtube"
              src={youtubeEmbedUrl}
              title="Lista de reproducción de YouTube Music"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="encrypted-media; picture-in-picture; web-share"
              allowFullScreen
            />
          )
        ) : hasError ? (
          <p className="invitation-music-player__error mb-0" role="status">
            No se pudo cargar la música. Revisá el enlace o la conexión.
          </p>
        ) : (
          <audio
            controls
            preload="none"
            src={cleanUrl}
            aria-label="Controles de música"
            onError={() => setFailedUrl(cleanUrl)}
          >
            Tu navegador no soporta reproducción de audio.
          </audio>
        )}
      </div>
    </aside>
  );
}