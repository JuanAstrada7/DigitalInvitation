import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CATALOG_MODELS,
  EVENT_CATEGORIES,
  buildWhatsAppOrderUrl,
} from "../data/catalogModels";
import { WhatsAppIcon } from "../components/ActionIcons";

const HERO_PREVIEW_MODELS = ["wedding", "quinceanera", "communion"]
  .map((eventType) => CATALOG_MODELS.find((model) => model.eventType === eventType))
  .filter(Boolean);

function ModelCoverPreview({ model }) {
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

      <span className="catalog-preview__note">Vista previa en celular</span>
    </div>
  );
}

export default function Catalog() {
  const [selectedCategory, setSelectedCategory] = useState("all");

  const filteredModels =
    selectedCategory === "all"
      ? CATALOG_MODELS
      : CATALOG_MODELS.filter((m) => m.eventType === selectedCategory);

  return (
    <div className="app-surface catalog-page">
      <nav className="navbar navbar-expand-lg bg-white py-2 sticky-top catalog-navbar">
        <div className="container">
          <Link
            className="navbar-brand"
            to="/"
            onClick={() => window.scrollTo({ top: 0, left: 0, behavior: "smooth" })}
          >
            <img
              src="/assets/brand/Logo2.png"
              alt="Chin Chin Digital Invitaciones"
              className="catalog-navbar__logo"
            />
          </Link>
          <div className="d-flex align-items-center gap-2">
            <a href="#modelos" className="nav-link d-none d-md-inline">
              Modelos
            </a>
            <a href="#como-funciona" className="nav-link d-none d-md-inline">
              Cómo funciona
            </a>
            <Link to="/solicitar" className="btn btn-primary btn-sm">
              Empezar
            </Link>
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
                    <img src={model.coverImage} alt="" />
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
                <ModelCoverPreview model={model} />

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
        </div>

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
    </div>
  );
}