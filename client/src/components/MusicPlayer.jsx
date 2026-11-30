import { useEffect, useRef, useState } from "react";

export default function MusicPlayer({ musicUrl, theme, playSignal = 0 }) {
  const [hasError, setHasError] = useState(false);
  const audioRef = useRef(null);

  const cleanUrl = typeof musicUrl === "string" ? musicUrl.trim() : "";

  useEffect(() => {
    setHasError(false);
  }, [cleanUrl]);

  useEffect(() => {
    if (!playSignal || !audioRef.current || hasError || !cleanUrl) return;
    audioRef.current.load();
    const playPromise = audioRef.current.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Si el navegador bloquea autoplay, el usuario puede darle play manual
      });
    }
  }, [playSignal, hasError, cleanUrl]);

  if (!cleanUrl || hasError) return null;

  const cardClass = theme?.cardClass || "card border-0 shadow-sm p-4";
  const mutedClass = theme?.mutedClass || "text-muted";

  return (
    <div className={`${cardClass} mt-4`}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div>
          <h2 className="h5 mb-0">Música del evento</h2>
          <p className={`small mb-0 ${mutedClass}`}>
            La música de fondo acompaña la experiencia; dale play si no se
            inició automáticamente.
          </p>
        </div>
        <span className={`small ${mutedClass}`}>Reproductor de audio</span>
      </div>
      <audio
        ref={audioRef}
        controls
        preload="none"
        src={cleanUrl}
        className="w-100"
        onError={() => setHasError(true)}
      >
        Tu navegador no soporta reproducción de audio.
      </audio>
    </div>
  );
}