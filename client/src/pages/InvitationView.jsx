import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import Swal from "sweetalert2";
import Countdown from "../components/Countdown";
import Gallery from "../components/Gallery";
import MusicPlayer from "../components/MusicPlayer";
import RsvpForm from "../components/RsvpForm";
import LocationMap from "../components/LocationMap";
import { CopyIcon } from "../components/ActionIcons";
import { getTemplateConfig } from "../data/templateThemes";
import { CATALOG_MODELS, buildWhatsAppOrderUrl } from "../data/catalogModels";
import { getInvitationBySlug, getPublicAssetUrl } from "../services/api";
import { copyTextToClipboard } from "../utils/clipboard";

function getHostsMonogram(hosts) {
  if (!Array.isArray(hosts)) return "";

  return hosts
    .map((host) => String(host || "").trim())
    .filter(Boolean)
    .slice(0, 2)
    .map((host) => [...host][0].toLocaleUpperCase("es-AR"))
    .join(" · ");
}

function GiftRegistrySection({ giftRegistry, theme }) {
  if (!giftRegistry || !giftRegistry.enabled) return null;

  const mutedClass = theme?.mutedClass || "text-muted";

  const copyValue = async (value, label) => {
    if (!value) return;
    const copied = await copyTextToClipboard(value);
    if (copied) {
      Swal.fire({
        icon: "success",
        title: "Copiado",
        text: `${label} copiado al portapapeles.`,
        timer: 1400,
        showConfirmButton: false,
      });
    } else {
      Swal.fire({
        icon: "info",
        title: "No se pudo copiar automáticamente",
        text: `${label}: ${value}`,
      });
    }
  };

  return (
    <div className={`${theme.cardClass} mt-4 invitation-section invitation-section--gifts`}>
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

function CardPriceSection({ cardPrice, theme, eventType }) {
  const amount = Number(cardPrice);
  const hasPrice = Number.isFinite(amount) && amount > 0;
  const isCardPriceEvent =
    eventType === "wedding" || eventType === "quinceanera";
  if (!hasPrice && !isCardPriceEvent) return null;

  const formattedAmount = hasPrice
    ? new Intl.NumberFormat("es-AR", {
        style: "currency",
        currency: "ARS",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount)
    : "A confirmar";

  return (
    <section
      className={`${theme.cardClass} mt-4 invitation-section invitation-section--card-price`}
      aria-labelledby="invitation-card-price-title"
    >
      <h2 id="invitation-card-price-title" className="h5 mb-2">
        Valor de la tarjeta
      </h2>
      <p className="invitation-card-price__amount mb-0">{formattedAmount}</p>
      <p className={`${theme.mutedClass || "text-muted"} small mb-0`}>
        {hasPrice ? "por persona" : "El valor se confirmará con los anfitriones."}
      </p>
    </section>
  );
}

function InvitationThankYou({ hostsText, title, monogram, eventType }) {
  const isWedding = eventType === "wedding";

  return (
    <footer
      className="invitation-thank-you"
      aria-label="Mensaje de agradecimiento"
    >
      {monogram && (
        <span className="invitation-thank-you__monogram" aria-hidden="true">
          {monogram}
        </span>
      )}
      <p className="invitation-thank-you__eyebrow mb-2">UN MENSAJE ESPECIAL</p>
      <h2 className="invitation-thank-you__title">
        {isWedding ? "Gracias por acompañarnos" : "Gracias por acompañarme"}
      </h2>
      <p className="invitation-thank-you__message">
        {isWedding
          ? "Nos alegra que nos acompañes a celebrar este día."
          : "Me alegra que me hayas acompañado en este momento."}
      </p>
      <p className="invitation-thank-you__signature mb-0">
        {hostsText || title}
      </p>
      <div className="mt-4 d-flex flex-column align-items-center gap-2 text-center opacity-75">
        <Link
          to="/"
          className="d-inline-flex flex-column align-items-center gap-1 text-decoration-none text-muted small"
        >
          <img
            src="/assets/brand/Logo1.png"
            alt="Chin Chin Digital Invitaciones"
            style={{ height: "36px", width: "auto" }}
          />
          <span>Creada con ❤️ por Chin Chin Digital Invitaciones</span>
        </Link>
        <span className="text-muted" style={{ fontSize: "0.72rem" }}>
          © {new Date().getFullYear()} Todos los derechos reservados
        </span>
      </div>
    </footer>
  );
}

function HeroCoverBanner({
  coverUrl,
  title,
  hostsText,
  monogram,
  formattedDate,
  immersive = false,
}) {
  const [failedCoverUrl, setFailedCoverUrl] = useState("");
  const imgError = failedCoverUrl === coverUrl;

  if (!coverUrl || imgError) return null;

  return (
    <div
      className={`invitation-cover position-relative overflow-hidden ${
        immersive ? "invitation-cover--immersive" : "rounded-3 mb-4"
      }`}
      style={
        immersive
          ? undefined
          : { minHeight: "320px", maxHeight: "460px" }
      }
    >
      <img
        src={coverUrl}
        alt={title || "Portada del evento"}
        onError={() => setFailedCoverUrl(coverUrl)}
        className="w-100 h-100 position-absolute top-0 start-0"
        style={{ objectFit: "cover" }}
      />
      <div
        className={`invitation-cover__content position-relative d-flex flex-column justify-content-end text-white p-4 p-md-5 ${
          immersive ? "invitation-cover__content--immersive" : ""
        }`}
        style={{
          minHeight: immersive ? "100%" : "320px",
          background:
            "linear-gradient(180deg, rgba(15, 23, 42, 0.08) 0%, rgba(15, 23, 42, 0.78) 100%)",
        }}
      >
        {monogram && (
          <div className="invitation-cover__monogram" aria-hidden="true">
            {monogram}
          </div>
        )}
        {formattedDate && (
          <div className="invitation-cover__date small text-uppercase mb-2">
            {formattedDate}
          </div>
        )}
        {immersive ? (
          <h1 className="invitation-cover__title display-5 fw-bold mb-1">
            {title}
          </h1>
        ) : (
          <h2 className="display-6 fw-bold mb-1">{title}</h2>
        )}
        {hostsText && <p className="lead mb-0 opacity-90">{hostsText}</p>}
        {immersive && (
          <a className="invitation-cover__scroll-link" href="#invitation-content">
            <span>Deslizá para descubrir</span>
            <span aria-hidden="true">↓</span>
          </a>
        )}
      </div>
    </div>
  );
}

function DemoEnvelope({ title, hostsText, formattedDate, onOpened }) {
  const [isOpening, setIsOpening] = useState(false);
  const finishedRef = useRef(false);

  const finishOpening = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onOpened();
  };

  useEffect(() => {
    if (!isOpening) return undefined;
    // Fallback for mobile WebViews that drop or throttle animationend.
    const fallbackTimer = window.setTimeout(finishOpening, 1600);
    return () => window.clearTimeout(fallbackTimer);
  });

  const handleAnimationEnd = (event) => {
    if (event.target === event.currentTarget) {
      finishOpening();
    }
  };

  return (
    <section
      className="demo-envelope-stage"
      aria-labelledby="demo-envelope-heading"
    >
      <div className="demo-envelope-stage__intro">
        <p className="demo-envelope-stage__eyebrow mb-2">
          UNA INVITACIÓN ESPECIAL
        </p>
        <h1 id="demo-envelope-heading" className="h3 mb-2">
          Tenés una invitación
        </h1>
        <p className="text-muted mb-0">Abrí el sobre para descubrirla.</p>
      </div>

      <div
        className={`demo-envelope${isOpening ? " demo-envelope--opening" : ""}`}
        onAnimationEnd={handleAnimationEnd}
      >
        <div className="demo-envelope__letter" aria-hidden="true">
          <span className="demo-envelope__letter-label">INVITACIÓN</span>
          <strong>{title || "Una celebración especial"}</strong>
          {hostsText && <span>{hostsText}</span>}
          {formattedDate && <span>{formattedDate}</span>}
        </div>
        <div className="demo-envelope__flap" aria-hidden="true" />
        <div className="demo-envelope__front" aria-hidden="true" />
        <div className="demo-envelope__seal" aria-hidden="true">
          ✦
        </div>
        <div className="demo-envelope__front-copy">
          <span className="demo-envelope__letter-label">PARA CELEBRAR</span>
          <h2>{title || "Una celebración especial"}</h2>
          {formattedDate && <span>{formattedDate}</span>}
        </div>
      </div>

      <button
        type="button"
        className="btn btn-warning btn-lg demo-envelope-stage__button"
        onClick={() => setIsOpening(true)}
        disabled={isOpening}
        aria-busy={isOpening}
      >
        {isOpening ? "Abriendo..." : "Abrir invitación"}
        <span aria-hidden="true" className="ms-2">
          →
        </span>
      </button>
    </section>
  );
}

export default function InvitationView() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [invitation, setInvitation] = useState(null);
  const [openedDemoSlug, setOpenedDemoSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [demoTopBarHeight, setDemoTopBarHeight] = useState(null);
  const demoTopBarRef = useRef(null);

  useEffect(() => {
    const node = demoTopBarRef.current;
    if (!node) return undefined;

    const updateHeight = () => {
      setDemoTopBarHeight(Math.ceil(node.getBoundingClientRect().height));
    };
    updateHeight();

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(node);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateHeight);
    return () => window.removeEventListener("resize", updateHeight);
  }, [invitation, loading]);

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
  const isEmbeddedPreview = searchParams.get("preview") === "1";
  const isDemoOpened = openedDemoSlug === invitation?.slug;
  const templateName = invitation?.templateId || theme.label;
  const eventTypeParam = eventData.eventType || "wedding";
  const requestUrl = `/solicitar?modelo=${encodeURIComponent(
    templateName
  )}&evento=${encodeURIComponent(eventTypeParam)}`;

  const demoCatalogMatch = isDemo
    ? CATALOG_MODELS.find((m) => m.demoSlug === invitation.slug)
    : null;

  const firstGalleryValue = Array.isArray(eventData.galleryImages)
    ? typeof eventData.galleryImages[0] === "string"
      ? eventData.galleryImages[0]
      : eventData.galleryImages[0]?.url || ""
    : "";
  const firstGalleryUrl = getPublicAssetUrl(firstGalleryValue);

  const resolvedCoverUrl =
    getPublicAssetUrl(eventData.coverImage) ||
    firstGalleryUrl.trim() ||
    (demoCatalogMatch?.coverImage || "").trim();
  const cardBackgroundUrl = getPublicAssetUrl(
    eventData.cardBackgroundImage ||
      (demoCatalogMatch?.cardBackgroundImage || "").trim()
  );
  const galleryImages = Array.isArray(eventData.galleryImages)
    ? eventData.galleryImages.map((image) =>
        typeof image === "string"
          ? getPublicAssetUrl(image)
          : image && typeof image === "object"
          ? { ...image, url: getPublicAssetUrl(image.url) }
          : image
      )
    : eventData.galleryImages;
  const galleryImagesForDisplay =
    firstGalleryUrl.trim() &&
    firstGalleryUrl.trim() === resolvedCoverUrl.trim() &&
    Array.isArray(galleryImages)
      ? galleryImages.slice(1)
      : galleryImages;

  const hostsText = Array.isArray(eventData.hosts)
    ? eventData.hosts.join(" & ")
    : "";
  const hostsMonogram = getHostsMonogram(eventData.hosts);
  const distinctHostsText = hostsText === eventData.title ? "" : hostsText;

  const formattedDate = eventData.eventDate
    ? new Date(eventData.eventDate).toLocaleDateString("es-AR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";
  const cardPrice = Number(eventData.cardPrice);
  const isWedding = eventData.eventType === "wedding";

  const shareMessage = isWedding
    ? `¡Te invitamos a ${
        eventData.title || "nuestra celebración"
      }! Mirá todos los detalles acá: ${window.location.origin}/${invitation.slug}`
    : `¡Te invito a ${
        eventData.title || "mi evento"
      }! Mirá todos los detalles acá: ${window.location.origin}/${invitation.slug}`;
  const shareWhatsAppUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  return (
    <div
      className={`inv-view ${theme.themeClass || ""} ${
        cardBackgroundUrl ? "inv-card-background" : ""
      }`}
      style={{
        ...theme.pageStyle,
        ...(demoTopBarHeight
          ? { "--demo-topbar-height": `${demoTopBarHeight}px` }
          : {}),
        "--inv-card-background-image": cardBackgroundUrl
          ? `url("${cardBackgroundUrl.replace(/"/g, "%22")}")`
          : "none",
      }}
    >
      {isDemo && !isEmbeddedPreview && (
        <div
          ref={demoTopBarRef}
          className="bg-dark text-white py-2 px-3 border-bottom border-secondary sticky-top invitation-demo-topbar"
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

      <main
        className={
          isDemo
            ? `invitation-demo-main${isDemoOpened ? "" : " invitation-demo-main--closed"}`
            : "container py-5"
        }
      >
        {isDraft && (
          <div
            className="alert alert-warning border-warning mb-4 d-flex flex-wrap justify-content-between align-items-center gap-2"
            role="alert"
          >
            <div>
              <strong>Vista previa en borrador:</strong> esta invitación aún no
              fue activada. Completá el pago para habilitar el envío por
              WhatsApp y la confirmación de invitados.
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/" className="btn btn-outline-dark btn-sm">
                ← Volver al catálogo
              </Link>
              <a
                href={buildWhatsAppOrderUrl({
                  modelName: templateName,
                  categoryLabel: eventData.eventType || "Consulta sobre borrador",
                  customMessage: `¡Hola! Tengo una consulta sobre mi borrador *${invitation.slug}* (${templateName}).`,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-success btn-sm"
              >
                Consultar por WhatsApp
              </a>
            </div>
          </div>
        )}

        {isDemo && !isDemoOpened ? (
          <DemoEnvelope
            title={eventData.title}
            hostsText={distinctHostsText}
            formattedDate={formattedDate}
            onOpened={() => setOpenedDemoSlug(invitation.slug)}
          />
        ) : (
          <>
            {isDemo && (
              <HeroCoverBanner
                coverUrl={resolvedCoverUrl}
                title={eventData.title}
                hostsText={distinctHostsText}
                monogram={hostsMonogram}
                formattedDate={formattedDate}
                immersive
              />
            )}

            <div
              id={isDemo ? "invitation-content" : undefined}
              className={
                isDemo ? "container invitation-demo-content py-4 py-lg-5" : ""
              }
            >
              {isDemo && (
                <MusicPlayer
                  musicUrl={eventData.musicUrl}
                  theme={theme}
                  hasTopBar={!isEmbeddedPreview}
                />
              )}

              {isDemo ? (
                <section
                  id="invitation-details"
                  className={`${theme.cardClass} mt-4 invitation-section invitation-section--details`}
                >
                  <h2 className="h5 mb-3">Detalles del evento</h2>
                  {eventData.welcomeMessage && (
                    <p className={mutedClass}>{eventData.welcomeMessage}</p>
                  )}
                  <div className="row g-3">
                    <div className="col-sm-6">
                      <div className="small text-uppercase fw-semibold mb-1">
                        Fecha
                      </div>
                      <div>{formattedDate || "Por confirmar"}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="small text-uppercase fw-semibold mb-1">
                        Dress Code
                      </div>
                      <div>{eventData.dressCode || "Elegante"}</div>
                    </div>
                  </div>
                </section>
              ) : (
                <div className={theme.cardClass}>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <span className={`${mutedClass} small`}>
                      {isDraft
                        ? `Vista previa • Código: ${invitation.slug}`
                        : `Slug: ${invitation.slug}`}
                    </span>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className={theme.badgeClass}>
                        Plantilla: {templateName}
                      </span>
                      {isActive && (
                        <a
                          href={shareWhatsAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-success btn-sm"
                        >
                          Compartir por WhatsApp
                        </a>
                      )}
                    </div>
                  </div>

                  <HeroCoverBanner
                    coverUrl={resolvedCoverUrl}
                    title={eventData.title}
                    hostsText={distinctHostsText}
                    monogram={hostsMonogram}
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
                      ? new Date(eventData.eventDate).toLocaleDateString(
                          "es-AR"
                        )
                      : "Por confirmar"}
                  </p>
                  <p className="mb-0">
                    <strong>Dress Code:</strong>{" "}
                    {eventData.dressCode || "Elegante"}
                  </p>
                </div>
              )}

              {!isDemo && (
                <MusicPlayer musicUrl={eventData.musicUrl} theme={theme} />
              )}
              <Countdown eventDate={eventData.eventDate} theme={theme} />
              <Gallery images={galleryImagesForDisplay} theme={theme} />
              <LocationMap
                locations={invitation.locations}
                theme={theme}
                eventDate={eventData.eventDate}
                eventTitle={eventData.title}
              />
              <CardPriceSection
                cardPrice={cardPrice}
                theme={theme}
                eventType={eventData.eventType}
              />
              <GiftRegistrySection
                giftRegistry={invitation.giftRegistry}
                theme={theme}
              />

              {isActive ? (
                <RsvpForm
                  slug={invitation.slug}
                  theme={theme}
                  eventType={eventData.eventType}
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
              <InvitationThankYou
                hostsText={hostsText}
                title={eventData.title}
                monogram={hostsMonogram}
                eventType={eventData.eventType}
              />
            </div>
          </>
        )}
      </main>
    </div>
  );
}