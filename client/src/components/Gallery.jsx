import { useEffect, useRef, useState } from "react";

function normalizeImages(images) {
  if (!Array.isArray(images)) return [];
  return images
    .map((item, idx) => {
      if (typeof item === "string" && item.trim()) {
        return { id: idx, url: item.trim(), caption: "" };
      }
      if (item && typeof item === "object" && item.url) {
        return {
          id: item._id || idx,
          url: String(item.url).trim(),
          caption: item.caption ? String(item.caption).trim() : "",
        };
      }
      return null;
    })
    .filter(Boolean);
}

function supportsNativeDialog() {
  return (
    typeof window !== "undefined" &&
    typeof window.HTMLDialogElement === "function" &&
    typeof window.HTMLDialogElement.prototype.showModal === "function"
  );
}

export default function Gallery({ images, theme }) {
  const photos = normalizeImages(images);
  const dialogRef = useRef(null);
  const [activePhoto, setActivePhoto] = useState(null);
  const [useFallbackModal, setUseFallbackModal] = useState(false);

  useEffect(() => {
    if (!useFallbackModal || !activePhoto) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setActivePhoto(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [useFallbackModal, activePhoto]);

  if (photos.length === 0) return null;

  const mutedClass = theme?.mutedClass || "text-muted";

  const openPhoto = (photo) => {
    setActivePhoto(photo);
    if (supportsNativeDialog() && dialogRef.current) {
      setUseFallbackModal(false);
      dialogRef.current.showModal();
    } else {
      setUseFallbackModal(true);
    }
  };

  const closePhoto = () => {
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
    setActivePhoto(null);
    setUseFallbackModal(false);
  };

  const lightboxContent = activePhoto ? (
    <div className="gallery-lightbox__content">
      <button
        type="button"
        className="gallery-lightbox__close"
        aria-label="Cerrar foto ampliada"
        onClick={closePhoto}
      >
        <span aria-hidden="true">×</span>
      </button>
      <img
        src={activePhoto.url}
        alt={activePhoto.caption || "Foto del evento ampliada"}
        className="gallery-lightbox__image"
      />
      {activePhoto.caption && (
        <p className="gallery-lightbox__caption">{activePhoto.caption}</p>
      )}
    </div>
  ) : null;

  return (
    <div className={`${theme.cardClass} mt-4 invitation-section invitation-section--gallery`}>
      <h2 className="h5 mb-3">Galería</h2>
      <div className="row g-3">
        {photos.map((photo, index) => (
          <div className="col-12 col-sm-6 col-md-4" key={photo.id}>
            <figure className="mb-0 h-100">
              <button
                type="button"
                className="gallery-thumbnail"
                onClick={() => openPhoto(photo)}
                aria-label={`Ampliar foto ${index + 1}${
                  photo.caption ? `: ${photo.caption}` : ""
                }`}
              >
                <img
                  src={photo.url}
                  alt={photo.caption || `Foto ${index + 1} del evento`}
                  className="gallery-image"
                  loading="lazy"
                  decoding="async"
                />
              </button>
              {photo.caption && (
                <figcaption className={`small ${mutedClass} mt-2`}>
                  {photo.caption}
                </figcaption>
              )}
            </figure>
          </div>
        ))}
      </div>
      <dialog
        ref={dialogRef}
        className="gallery-lightbox"
        aria-label={activePhoto?.caption || "Foto ampliada"}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closePhoto();
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          closePhoto();
        }}
        onClose={() => setActivePhoto(null)}
      >
        {!useFallbackModal && lightboxContent}
      </dialog>
      {useFallbackModal && activePhoto && (
        <div
          className="gallery-lightbox gallery-lightbox--fallback"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.caption || "Foto ampliada"}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closePhoto();
            }
          }}
        >
          {lightboxContent}
        </div>
      )}
    </div>
  );
}
