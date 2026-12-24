import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CATALOG_MODELS,
  EVENT_CATEGORIES,
  buildWhatsAppOrderUrl,
} from "../data/catalogModels";
import { WhatsAppIcon } from "../components/ActionIcons";

const HERO_PREVIEW_MODELS = ["wedding", "quinceanera", "communion"]
  .map((eventType) => CATALOG_MODELS.find((model) => model.eventType === eventType))
  .filter(Boolean);

const CUSTOM_PREVIEW_INTERVAL_MS = 3200;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function scrollToTop() {
  window.scrollTo({
    top: 0,
    left: 0,
    behavior: prefersReducedMotion() ? "auto" : "smooth",
  });
}

function CustomDesignCard({ selectedCategory, models }) {
  const previewModels = models.filter((model) => Boolean(model.coverImage));
  const rotationPool =
    previewModels.length > 0
      ? previewModels
      : CATALOG_MODELS.filter((model) => Boolean(model.coverImage));

  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event) => setReducedMotion(event.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (reducedMotion || rotationPool.length <= 1) {
      return undefined;
    }
    const intervalId = window.setInterval(() => {
      setActiveIndex((current) => current + 1);
    }, CUSTOM_PREVIEW_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [reducedMotion, rotationPool.length]);

  const currentIdx = rotationPool.length > 0 ? activeIndex % rotationPool.length : 0;
  const activeModel = rotationPool[currentIdx];

  const categoryLabel =
    selectedCategory === "all"
      ? "A definir"
      : EVENT_CATEGORIES.find((cat) => cat.id === selectedCategory)?.label ||
        "A definir";

  const whatsappUrl = buildWhatsAppOrderUrl({
    modelName: "Diseño a medida",
    categoryLabel,
    customMessage: `¡Hola! Me interesa un diseño a medida.\n• Evento: ${categoryLabel}\n¿Me contás cómo trabajamos y un presupuesto?`,
  });

  return (
    <div className="col-md-6 col-lg-4">
      <article className="card h-100 overflow-hidden catalog-model-card catalog-model-card--custom">
        <div className="catalog-preview catalog-preview--custom">
          <div className="catalog-preview__badges">
            <span className="catalog-custom-card__badge badge rounded-pill px-2 py-1">
              A medida
            </span>
            <span className="catalog-custom-card__style-badge badge rounded-pill px-2 py-1">
              Varios estilos
            </span>
          </div>

          <div className="catalog-preview__device" aria-hidden="true">
            <div className="catalog-preview__screen">
              {rotationPool.map((model, index) => (
                <img
                  key={model.id}
                  src={model.coverImage}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={`catalog-preview__screen-image ${
                    index === currentIdx
                      ? "catalog-preview__screen-image--active"
                      : ""
                  }`}
                />
              ))}
              {activeModel && (
                <div className="catalog-preview__screen-copy">
                  <span>Referencia</span>
                  <strong>{activeModel.templateId}</strong>
                </div>
              )}
            </div>
          </div>

          <span className="catalog-preview__note">
            Referencia visual de estilos
          </span>
        </div>

        <div className="card-body d-flex flex-column">
          <h3 className="h5 fw-bold mb-2">¿Buscás algo único?</h3>
          <div className="small fw-semibold mb-1 catalog-custom-card__highlight">
            Diseño a medida
          </div>
          <p className="small text-muted mb-3">
            Se define según tu evento y tus preferencias: paleta, tipografía,
            secciones y estilo propio.
          </p>

          <ul className="catalog-model-card__features catalog-custom-card__features list-unstyled small mb-3">
            <li className="mb-1">Pensado para tu evento</li>
            <li className="mb-1">Estética y secciones a elección</li>
            <li className="mb-1">Presupuesto según el alcance</li>
          </ul>

          <div className="mt-auto d-grid gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-sm d-inline-flex align-items-center justify-content-center gap-2"
              aria-label={`Consultar presupuesto para un diseño a medida por WhatsApp (${categoryLabel})`}
            >
              <WhatsAppIcon />
              Consultar presupuesto
            </a>
            <span className="catalog-custom-card__note text-center">
              Coordinamos tu idea por WhatsApp sin compromiso
            </span>
          </div>
        </div>
      </article>
    </div>
  );
}

function ModelCoverPreview({ model, onPreview }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(model.coverImage) && !imgFailed;
  const isDarkPreview = model.bgPreview?.toLowerCase() === "#18141c";
  const templateClass = model.templateId.toLowerCase();

  return (
    <div
      className={`catalog-preview catalog-preview--${templateClass}`}
      style={{
        "--preview-background": model.bgPreview,
      }}
    >
      <div className="catalog-preview__badges">
        <span
          className="catalog-preview__category-badge badge rounded-pill px-2 py-1"
          style={{
            backgroundColor: isDarkPreview ? "rgba(0, 0, 0, 0.45)" : "#ffffff",
            color: isDarkPreview ? "#ffffff" : "#1f2937",
            fontSize: "0.7rem",
          }}
        >
          {model.categoryLabel}
        </span>
        <span
          className="catalog-preview__template-badge badge rounded-pill px-2 py-1"
          style={{
            backgroundColor: isDarkPreview
              ? "rgba(255, 255, 255, 0.16)"
              : "rgba(0, 0, 0, 0.06)",
            color: isDarkPreview ? "#f8fafc" : model.accentColor,
            fontSize: "0.68rem",
          }}
        >
          {model.templateId}
        </span>
      </div>

      <button
        type="button"
        className="catalog-preview__device-button"
        aria-label={`Explorar demo interactiva de ${model.name}`}
        onClick={() => onPreview(model)}
      >
        <div className="catalog-preview__device" aria-hidden="true">
          <div
            className={`catalog-preview__screen ${
              showImage ? "" : "catalog-preview__screen--placeholder"
            }`}
          >
            {showImage ? (
              <img
                src={model.coverImage}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <div className="catalog-preview__placeholder" />
            )}
            <div
              className={`catalog-preview__screen-copy ${
                showImage ? "" : "catalog-preview__screen-copy--placeholder"
              }`}
            >
              <span>{model.sampleCouple || model.categoryLabel}</span>
              <strong>{model.templateId}</strong>
            </div>
          </div>
        </div>
      </button>

      <span className="catalog-preview__note">Tocá para explorar la demo</span>
    </div>
  );
}

export default function Catalog() {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewModel, setPreviewModel] = useState(null);
  const previewDialogRef = useRef(null);
  const navbarRef = useRef(null);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    const handlePointerDown = (event) => {
      if (navbarRef.current && !navbarRef.current.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [mobileMenuOpen]);

  const openModelPreview = (model) => {
    const isNarrowMobile =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 575.98px)").matches;
    const canShowNativeDialog =
      typeof window !== "undefined" &&
      typeof window.HTMLDialogElement === "function" &&
      typeof window.HTMLDialogElement.prototype.showModal === "function";

    if (isNarrowMobile || !canShowNativeDialog || !previewDialogRef.current) {
      navigate(`/${model.demoSlug}`);
      return;
    }

    setPreviewModel(model);
    previewDialogRef.current.showModal();
  };

  const closeModelPreview = () => {
    if (previewDialogRef.current?.open) {
      previewDialogRef.current.close();
    }
  };

  const whatsappContactUrl = buildWhatsAppOrderUrl({
    modelName: "A definir",
    categoryLabel: "Consulta general",
  });

  const filteredModels =
    selectedCategory === "all"
      ? CATALOG_MODELS
      : CATALOG_MODELS.filter((m) => m.eventType === selectedCategory);

  return (
    <div className="app-surface catalog-page">
      <nav
        ref={navbarRef}
        className="navbar navbar-expand-md bg-white py-2 sticky-top catalog-navbar"
      >
        <div className="container">
          <Link
            className="navbar-brand"
            to="/"
            onClick={() => {
              setMobileMenuOpen(false);
              scrollToTop();
            }}
          >
            <img
              src="/assets/brand/Logo2.png"
              alt="Chin Chin Digital Invitaciones"
              className="catalog-navbar__logo"
            />
          </Link>
          <div className="catalog-navbar__actions d-flex align-items-center gap-2">
            <div className="d-none d-md-flex align-items-center gap-2">
              <a href="#modelos" className="nav-link">
                Modelos
              </a>
              <a href="#como-funciona" className="nav-link">
                Cómo funciona
              </a>
              <a href="#preguntas-frecuentes" className="nav-link">
                Preguntas frecuentes
              </a>
            </div>
            <Link to="/solicitar" className="btn btn-primary btn-sm">
              Empezar
            </Link>
            <button
              type="button"
              className="catalog-navbar__toggle d-md-none"
              aria-label={
                mobileMenuOpen
                  ? "Cerrar menú de navegación"
                  : "Abrir menú de navegación"
              }
              aria-expanded={mobileMenuOpen}
              aria-controls="catalog-mobile-menu"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>
          </div>
          <div
            id="catalog-mobile-menu"
            className="catalog-navbar__mobile-menu d-md-none"
            hidden={!mobileMenuOpen}
          >
            <a href="#modelos" onClick={() => setMobileMenuOpen(false)}>
              Modelos
            </a>
            <a href="#como-funciona" onClick={() => setMobileMenuOpen(false)}>
              Cómo funciona
            </a>
            <a
              href="#preguntas-frecuentes"
              onClick={() => setMobileMenuOpen(false)}
            >
              Preguntas frecuentes
            </a>
          </div>
        </div>
      </nav>

      <header className="catalog-hero">
        <div className="container">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-lg-6">
              <span className="catalog-hero__eyebrow">
                Momentos únicos, invitaciones a tu estilo
              </span>
              <h1 className="catalog-hero__title">
                Una invitación que da ganas de abrir y compartir
              </h1>
              <p className="catalog-hero__description">
                Elegí un diseño, mirá la demo y compartí todos los detalles en
                un solo link.
              </p>
              <div className="catalog-hero__actions d-flex gap-2">
                <a href="#modelos" className="btn btn-primary px-4">
                  Explorar modelos
                </a>
                <a
                  href={buildWhatsAppOrderUrl({
                    modelName: "A definir",
                    categoryLabel: "Consulta general",
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline-dark px-4 d-inline-flex align-items-center justify-content-center gap-2"
                >
                  <span className="catalog-whatsapp-icon">
                    <WhatsAppIcon />
                  </span>
                  Consultar por WhatsApp
                </a>
              </div>
              <div className="catalog-hero__benefits">
                <span>Demo antes de abonar</span>
                <span>Confirmación de asistencia</span>
                <span>Apta para celulares</span>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="catalog-hero-art" aria-hidden="true">
                {HERO_PREVIEW_MODELS.map((model, index) => (
                  <div
                    key={model.id}
                    className={`catalog-hero-art__card catalog-hero-art__card--${index + 1}`}
                  >
                    <img src={model.coverImage} alt="" loading="lazy" decoding="async" />
                    <div className="catalog-hero-art__caption">
                      <span>{model.name}</span>
                      <small>{model.categoryLabel}</small>
                    </div>
                  </div>
                ))}
                <div className="catalog-hero-art__note">
                  <span className="catalog-hero-art__note-icon">✓</span>
                  <span>
                    <strong>Todo en un link</strong>
                    <small>Detalles, mapa y confirmación</small>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main id="modelos" className="container py-4 py-lg-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <span className="catalog-section-kicker">
              Diseños para cada ocasión
            </span>
            <h2 className="catalog-section-title mb-1">Elegí tu estilo</h2>
            <p className="catalog-models__intro text-muted mb-0">
              Abrí una demo para ver cómo se siente cada invitación.
            </p>
            <p className="small text-muted mb-0 mt-1">
              {filteredModels.length}{" "}
              {filteredModels.length === 1
                ? "modelo disponible"
                : "modelos disponibles"}
            </p>
          </div>

          <div
            className="catalog-category-filters d-flex gap-2"
            role="group"
            aria-label="Filtrar modelos por evento"
          >
            {EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={selectedCategory === cat.id}
                className={`btn btn-sm catalog-category-filter ${
                  selectedCategory === cat.id
                    ? "catalog-category-filter--active"
                    : ""
                }`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="row g-4">
          {filteredModels.map((model) => (
            <div key={model.id} className="col-md-6 col-lg-4">
              <div
                className={`card h-100 border shadow-sm overflow-hidden catalog-model-card catalog-model-card--${model.templateId.toLowerCase()}`}
                style={{ "--model-accent": model.accentColor }}
              >
                <ModelCoverPreview model={model} onPreview={openModelPreview} />

                <div className="card-body d-flex flex-column">
                  <h3 className="h5 fw-bold mb-2">{model.name}</h3>
                  {model.highlight && (
                    <div className="small fw-semibold text-dark mb-1">
                      {model.highlight}
                    </div>
                  )}
                  <p className="small text-muted mb-3">{model.tagline}</p>

                  <ul className="catalog-model-card__features list-unstyled small mb-3">
                    {model.features.slice(0, 3).map((feat) => (
                      <li key={feat} className="mb-1">
                        {feat}
                      </li>
                    ))}
                    {model.features.length > 3 && (
                      <li className="catalog-model-card__more-features">
                        +{model.features.length - 3} más en la demo
                      </li>
                    )}
                  </ul>

                  <div className="mt-auto d-grid gap-2">
                    <Link
                      to={`/${model.demoSlug}`}
                      className="btn btn-dark btn-sm"
                    >
                      Ver demo en vivo
                    </Link>
                    <Link
                      to={`/solicitar?modelo=${encodeURIComponent(
                        model.templateId
                      )}&evento=${encodeURIComponent(model.eventType)}`}
                      className="btn btn-outline-dark btn-sm"
                    >
                      Solicitar este modelo
                    </Link>
                    <a
                      href={buildWhatsAppOrderUrl({
                        modelName: model.name,
                        categoryLabel: model.categoryLabel,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-link btn-sm text-success text-decoration-none fw-semibold d-inline-flex align-items-center justify-content-center gap-1"
                      aria-label={`Consultar por WhatsApp sobre ${model.name}`}
                    >
                      <WhatsAppIcon />
                      Consultar por WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
          <CustomDesignCard
            selectedCategory={selectedCategory}
            models={filteredModels}
          />
        </div>

        <dialog
          ref={previewDialogRef}
          className="model-preview-dialog"
          aria-labelledby="model-preview-dialog-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeModelPreview();
            }
          }}
          onClose={() => setPreviewModel(null)}
        >
          {previewModel && (
            <>
              <div className="model-preview-dialog__header">
                <h2
                  id="model-preview-dialog-title"
                  className="model-preview-dialog__title"
                >
                  Vista previa de {previewModel.name}
                </h2>
                <div className="model-preview-dialog__actions">
                  <Link
                    to={`/${previewModel.demoSlug}`}
                    className="btn btn-dark btn-sm"
                    onClick={closeModelPreview}
                  >
                    Abrir demo completa
                  </Link>
                  <button
                    type="button"
                    className="model-preview-dialog__close"
                    aria-label={`Cerrar vista previa de ${previewModel.name}`}
                    onClick={closeModelPreview}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
              </div>
              <iframe
                className="model-preview-dialog__frame"
                src={`/${previewModel.demoSlug}?preview=1`}
                title={`Invitación interactiva: ${previewModel.name}`}
              />
            </>
          )}
        </dialog>

        <section id="como-funciona" className="catalog-process mt-5">
          <div className="catalog-process__heading text-center mb-4">
            <span className="catalog-section-kicker">
              Simple y sin sorpresas
            </span>
            <h2 className="catalog-section-title mb-2">
              De la demo a tu invitación en 3 pasos
            </h2>
            <p className="text-muted mb-0">
              Revisás tu diseño personalizado antes de confirmar el pedido.
            </p>
          </div>
          <div className="row g-3">
            <div className="col-md-4">
              <article className="catalog-process__step h-100">
                <span className="catalog-process__number">01</span>
                <h3>Explorá los modelos</h3>
                <p>
                  Elegí una categoría y recorré las demos desde el celular o la
                  computadora.
                </p>
              </article>
            </div>
            <div className="col-md-4">
              <article className="catalog-process__step h-100">
                <span className="catalog-process__number">02</span>
                <h3>Contanos los detalles</h3>
                <p>
                  Completá la solicitud con la plantilla elegida o escribinos
                  por WhatsApp.
                </p>
              </article>
            </div>
            <div className="col-md-4">
              <article className="catalog-process__step h-100">
                <span className="catalog-process__number">03</span>
                <h3>Revisá tu demo</h3>
                <p>
                  Te compartimos una vista previa personalizada para que
                  revises los datos antes de abonar.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section
          id="preguntas-frecuentes"
          className="catalog-faq mt-5"
          aria-labelledby="catalog-faq-title"
        >
          <div className="catalog-process__heading text-center mb-4">
            <span className="catalog-section-kicker">Antes de empezar</span>
            <h2 id="catalog-faq-title" className="catalog-section-title mb-2">
              Preguntas frecuentes
            </h2>
          </div>
          <div className="catalog-faq__list">
            <details className="catalog-faq__item">
              <summary>¿Qué incluye cada invitación?</summary>
              <p className="catalog-faq__answer">
                Las opciones varían según el modelo. En cada ficha podés revisar
                sus características y abrir un demo antes de solicitarlo.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Cuánto cuesta crear mi invitación?</summary>
              <p className="catalog-faq__answer">
                El presupuesto depende del modelo elegido o de si se trata de un
                diseño a medida. Te confirmamos el valor y las opciones de pago
                antes de avanzar con el pedido.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Cómo solicito mi invitación?</summary>
              <p className="catalog-faq__answer">
                Elegí un modelo y completá el formulario con los datos del
                evento. La solicitud queda como borrador; después revisamos la
                información y te contactamos por WhatsApp.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Puedo revisar el demo antes de pagar?</summary>
              <p className="catalog-faq__answer">
                Sí. Nos comunicamos para coordinar los detalles y compartirte
                una vista previa personalizada antes del pago.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Qué datos necesito para solicitarla?</summary>
              <p className="catalog-faq__answer">
                Para empezar, elegí el modelo y prepará el título y la fecha del
                evento. Después coordinamos los demás detalles y recursos que
                quieras incluir.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Cuándo pueden confirmar asistencia mis invitados?</summary>
              <p className="catalog-faq__answer">
                La confirmación se habilita cuando la invitación está activa.
                Desde entonces, tus invitados pueden responder en el enlace
                público.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Mis invitados tienen que instalar una aplicación?</summary>
              <p className="catalog-faq__answer">
                No. La invitación se abre desde un enlace en el navegador del
                celular o la computadora.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Puedo actualizar los datos después?</summary>
              <p className="catalog-faq__answer">
                Con el acceso al panel podés actualizar los datos del evento y
                consultar las confirmaciones. El modelo y el diseño no se
                modifican desde ese panel.
              </p>
            </details>
            <details className="catalog-faq__item">
              <summary>¿Qué puedo hacer desde el panel del anfitrión?</summary>
              <p className="catalog-faq__answer">
                Podés consultar las respuestas de tus invitados, revisar el
                resumen de asistencia y registrar pagos de tarjeta.
              </p>
            </details>
          </div>
        </section>

        <section className="catalog-cta mt-4 p-4 p-md-5 text-center">
          <span className="catalog-section-kicker">¿Tenés dudas?</span>
          <h2 className="h4 fw-bold mb-2">
            Te ayudamos a elegir la invitación ideal
          </h2>
          <p className="text-muted small mb-4 mx-auto">
            Según el modelo, podés incluir confirmación de asistencia,
            ubicaciones, galería y mesa de regalos, todo desde un mismo link.
          </p>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            <Link to="/solicitar" className="btn btn-primary px-4">
              Empezar mi solicitud
            </Link>
            <a
              href={buildWhatsAppOrderUrl({
                modelName: "A definir",
                categoryLabel: "Asesoramiento",
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline-success px-4 d-inline-flex align-items-center justify-content-center gap-2"
            >
              <WhatsAppIcon />
              Hablar por WhatsApp
            </a>
          </div>
        </section>
      </main>
      <footer className="catalog-footer">
        <div className="container d-flex flex-column flex-md-row justify-content-between align-items-center gap-3">
          <Link
            to="/"
            className="catalog-footer__brand"
            aria-label="Chin Chin Digital — Volver al inicio"
            onClick={scrollToTop}
          >
            <span>Chin Chin Digital</span>
            <span className="catalog-footer__brand-arrow" aria-hidden="true">
              ↑
            </span>
          </Link>
          <nav
            className="catalog-footer__links d-flex flex-wrap justify-content-center gap-3"
            aria-label="Navegación del pie de página"
          >
            <a href="#modelos">Modelos</a>
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#preguntas-frecuentes">Preguntas frecuentes</a>
          </nav>
          <a
            className="catalog-footer__contact"
            href={whatsappContactUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Contacto por WhatsApp
          </a>
          <small className="catalog-footer__copyright">
            © {new Date().getFullYear()} Chin Chin Digital. Todos los derechos
            reservados.
          </small>
        </div>
      </footer>
    </div>
  );
}