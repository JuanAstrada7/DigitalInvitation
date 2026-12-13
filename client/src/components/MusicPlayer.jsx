import { useState } from "react";

export default function MusicPlayer({ musicUrl, theme }) {
  const cleanUrl = typeof musicUrl === "string" ? musicUrl.trim() : "";
  const [failedUrl, setFailedUrl] = useState("");
  const hasError = failedUrl === cleanUrl;

  if (!cleanUrl || hasError) return null;

  const cardClass = theme?.cardClass || "card border-0 shadow-sm p-4";
  const mutedClass = theme?.mutedClass || "text-muted";

  return (
    <div className={`${cardClass} mt-4 invitation-section invitation-section--music`}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div>
          <h2 className="h5 mb-0">Música del evento</h2>
          <p className={`small mb-0 ${mutedClass}`}>
            La música no comienza sola. Dale play cuando quieras escucharla.
          </p>
        </div>
        <span className={`small ${mutedClass}`}>Reproducción manual</span>
      </div>
      <audio
        controls
        preload="none"
        src={cleanUrl}
        className="w-100"
        onError={() => setFailedUrl(cleanUrl)}
      >
        Tu navegador no soporta reproducción de audio.
      </audio>
    </div>
  );
}