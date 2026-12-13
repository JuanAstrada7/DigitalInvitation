import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Swal from "sweetalert2";
import Countdown from "../components/Countdown";
import Gallery from "../components/Gallery";
import MusicPlayer from "../components/MusicPlayer";
import RsvpForm from "../components/RsvpForm";
import LocationMap from "../components/LocationMap";
import { CopyIcon } from "../components/ActionIcons";
import { getTemplateConfig } from "../data/templateThemes";
import { CATALOG_MODELS } from "../data/catalogModels";
import { getInvitationBySlug } from "../services/api";

function GiftRegistrySection({ giftRegistry, theme }) {
  if (!giftRegistry || !giftRegistry.enabled) return null;

  const mutedClass = theme?.mutedClass || "text-muted";

  const copyValue = async (value, label) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      Swal.fire({
        icon: "success",
        title: "Copiado",
        text: `${label} copiado al portapapeles.`,
        timer: 1400,
        showConfirmButton: false,
      });
    } catch {
      Swal.fire({
        icon: "info",
        title: "No se pudo copiar automáticamente",
        text: `${label}: ${value}`,
      });
    }
  };

  return (
    <div className={`${theme.cardClass} mt-4`}>
      <h2 className="h5 mb-2">Mesa de regalos</h2>
      {giftRegistry.message && (
        <p className={`${mutedClass} small mb-3`}>{giftRegistry.message}</p>
      )}
      <div className="d-flex flex-wrap gap-2">
        {giftRegistry.alias && (
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-2"
            onClick={() => copyValue(giftRegistry.alias, "Alias")}
          >
            <CopyIcon />
            Copiar Alias: <strong>{giftRegistry.alias}</strong>
          </button>
        )}
        {giftRegistry.cbu && (
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-2"
            onClick={() => copyValue(giftRegistry.cbu, "CBU / CVU")}
          >
            <CopyIcon />
            Copiar CBU: <strong>{giftRegistry.cbu}</strong>
          </button>
        )}
      </div>
    </div>
  );
}

function HeroCoverBanner({
  coverUrl,
  title,
  hostsText,
  formattedDate,
  showDetails = true,
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [coverUrl]);

  if (!coverUrl || imgError) return null;

  return (
    <div
      className="position-relative overflow-hidden rounded-3 mb-4"
      style={{ minHeight: showDetails ? "320px" : "240px", maxHeight: "460px" }}
    >
      <img
        src={coverUrl}
        alt={title || "Portada del evento"}
        onError={() => setImgError(true)}
        className="w-100 h-100 position-absolute top-0 start-0"
        style={{ objectFit: "cover" }}
      />
      {showDetails && (
        <div
          className="position-relative d-flex flex-column justify-content-end text-white p-4 p-md-5"
          style={{
            minHeight: "320px",
            background:
              "linear-gradient(180deg, rgba(15, 23, 42, 0.15) 0%, rgba(15, 23, 42, 0.82) 100%)",
          }}
        >
          {formattedDate && (
            <div
              className="small text-uppercase mb-1"
              style={{ letterSpacing: "0.1em", opacity: 0.9 }}
            >
              {formattedDate}
            </div>
          )}
          <h2 className="display-6 fw-bold mb-1">{title}</h2>
          {hostsText && <p className="lead mb-0 opacity-90">{hostsText}</p>}
        </div>
      )}
    </div>
  );
}

export default function InvitationView() {
  const { slug } = useParams();
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [enteredDemo, setEnteredDemo] = useState(false);
  const [musicPlaySignal, setMusicPlaySignal] = useState(0);

  useEffect(() => {
    setEnteredDemo(false);
    setMusicPlaySignal(0);
  }, [slug]);

  useEffect(() => {
    async function loadInvitation() {
      setLoading(true);
      setError("");
      try {
        const data = await getInvitationBySlug(slug);
        setInvitation(data);
      } catch (err) {
        const msg = err.message || "No se pudo cargar la invitación";
        setError(msg);
        Swal.fire({
          icon: "error",
          title: "Error al cargar",
          text: msg,
        });
      } finally {
        setLoading(false);
      }
    }

    if (slug) {
      loadInvitation();
    }
  }, [slug]);

  if (loading) {
    return (
      <div className="app-surface">
        <main className="container py-5">
          <div className="card border shadow-none rounded-0 p-4 p-md-5 bg-white">
            <p className="mb-0 text-muted">Cargando invitación...</p>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-surface">
        <main className="container py-5">
          <div className="card border shadow-none rounded-0 p-4 p-md-5 bg-white">
            <p className="mb-0 text-danger fw-semibold">Error: {error}</p>
          </div>
        </main>
      </div>
    );
  }

  const eventData = invitation?.eventData || {};
  const theme = getTemplateConfig(invitation?.templateId);
  const mutedClass = theme?.mutedClass || "text-muted";
  const isDraft = invitation?.status === "draft";
  const isActive = invitation?.status === "active";
  const isDemo = Boolean(invitation?.slug?.startsWith("demo-"));
  const templateName = invitation?.templateId || theme.label;
  const eventTypeParam = eventData.eventType || "wedding";
  const requestUrl = `/solicitar?modelo=${encodeURIComponent(
    templateName
  )}&evento=${encodeURIComponent(eventTypeParam)}`;

  const demoCatalogMatch = isDemo
    ? CATALOG_MODELS.find((m) => m.demoSlug === invitation.slug)
    : null;

  const firstGalleryUrl = Array.isArray(eventData.galleryImages)
    ? typeof eventData.galleryImages[0] === "string"
      ? eventData.galleryImages[0]
      : eventData.galleryImages[0]?.url || ""
    : "";

  const resolvedCoverUrl =
    (eventData.coverImage || "").trim() ||
    firstGalleryUrl.trim() ||
    (demoCatalogMatch?.coverImage || "").trim();

  const hostsText = Array.isArray(eventData.hosts)
    ? eventData.hosts.join(" & ")
    : "";
  const distinctHostsText = hostsText === eventData.title ? "" : hostsText;

  const formattedDate = eventData.eventDate
    ? new Date(eventData.eventDate).toLocaleDateString("es-AR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const handleEnterDemo = () => {
    setEnteredDemo(true);
    if (eventData.musicUrl) {
      setMusicPlaySignal((prev) => prev + 1);
    }
  };

  const shareOnWhatsApp = () => {
    const publicUrl = `${window.location.origin}/${invitation.slug}`;
    const text = `¡Te invito a ${
      eventData.title || "nuestro evento"
    }! Mirá todos los detalles acá: ${publicUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className={`inv-view ${theme.themeClass || ""}`} style={theme.pageStyle}>
      {isDemo && (
        <div
          className="bg-dark text-white py-2 px-3 border-bottom border-secondary sticky-top"
          style={{ zIndex: 1030 }}
        >
          <div className="container d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="d-flex align-items-center gap-2">
              <Link to="/" className="btn btn-outline-light btn-sm">
                ← Volver al catálogo
              </Link>
              <span className="small text-white-50 d-none d-sm-inline">
                Demo • Plantilla{" "}
                <strong className="text-white">{templateName}</strong>
              </span>
            </div>

            <Link to={requestUrl} className="btn btn-warning btn-sm fw-semibold">
              Solicitar este modelo
            </Link>
          </div>
        </div>
      )}

      <main className="container py-5">
        {isDemo && !enteredDemo ? (
          <div className={`${theme.cardClass} demo-intro text-center py-4 py-md-5`}>
            {resolvedCoverUrl && (
              <HeroCoverBanner
                coverUrl={resolvedCoverUrl}
                title={eventData.title}
                hostsText={distinctHostsText}
                formattedDate={formattedDate}
                showDetails={false}
              />
            )}
            <span className={theme.badgeClass}>
              Vista previa • {templateName}
            </span>
            <h1 className="mt-3 mb-2">{eventData.title}</h1>
            {distinctHostsText && (
              <p className="lead mb-3">{distinctHostsText}</p>
            )}
            {eventData.musicUrl && (
              <p className={`small mb-4 ${mutedClass}`}>
                Esta invitación incluye música de fondo para acompañar la
                experiencia.
              </p>
            )}
            <div className="d-flex justify-content-center">
              <button
                type="button"
                className={`${theme.btnClass} px-4 py-2`}
                onClick={handleEnterDemo}
              >
                Entrar a la invitación
              </button>
            </div>
          </div>
        ) : (
          <>
            {isDraft && (
              <div
                className="alert alert-warning border-warning mb-4"
                role="alert"
              >
                <strong>Vista previa en borrador:</strong> esta invitación aún no
                fue activada. Completá el pago para habilitar el envío por
                WhatsApp y la confirmación de invitados.
              </div>
            )}

            <div className={theme.cardClass}>
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <span className={`${mutedClass} small`}>
                  Slug: {invitation.slug}
                </span>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className={theme.badgeClass}>
                    Plantilla: {templateName}
                  </span>
                  {isActive && (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={shareOnWhatsApp}
                    >
                      Compartir por WhatsApp
                    </button>
                  )}
                </div>
              </div>

              <HeroCoverBanner
                coverUrl={resolvedCoverUrl}
                title={eventData.title}
                hostsText={distinctHostsText}
                formattedDate={formattedDate}
              />

              <h1 className="mt-2">{eventData.title}</h1>
              {distinctHostsText && (
                <p className="lead">{distinctHostsText}</p>
              )}
              {eventData.welcomeMessage && (
                <p className={mutedClass}>{eventData.welcomeMessage}</p>
              )}
              <p className="mb-1">
                <strong>Fecha:</strong>{" "}
                {eventData.eventDate
                  ? new Date(eventData.eventDate).toLocaleDateString("es-AR")
                  : "Por confirmar"}
              </p>
              <p className="mb-0">
                <strong>Dress Code:</strong> {eventData.dressCode || "Elegante"}
              </p>
            </div>

            <Countdown eventDate={eventData.eventDate} theme={theme} />
            <MusicPlayer
              musicUrl={eventData.musicUrl}
              theme={theme}
              playSignal={musicPlaySignal}
            />
            <Gallery images={eventData.galleryImages} theme={theme} />
            <LocationMap
              locations={invitation.locations}
              theme={theme}
              eventDate={eventData.eventDate}
              eventTitle={eventData.title}
            />
            <GiftRegistrySection
              giftRegistry={invitation.giftRegistry}
              theme={theme}
            />

            {isActive ? (
              <RsvpForm
                slug={invitation.slug}
                theme={theme}
                isDemo={isDemo}
              />
            ) : (
              <div className={`${theme.cardClass} mt-4`}>
                <p className={`mb-0 ${mutedClass} small`}>
                  El formulario para confirmar asistencia se habilita
                  automáticamente cuando la invitación esté activa.
                </p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}