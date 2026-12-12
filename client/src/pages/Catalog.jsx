import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CATALOG_MODELS,
  EVENT_CATEGORIES,
  buildWhatsAppOrderUrl,
} from "../data/catalogModels";

function ModelCoverPreview({ model }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(model.coverImage) && !imgFailed;
  const isDarkPreview = model.bgPreview?.toLowerCase() === "#18141c";
  const templateClass = model.templateId.toLowerCase();

  return (
    <div
      className={`catalog-preview catalog-preview--${templateClass} position-relative overflow-hidden border-bottom`}
      style={{
        "--preview-border": showImage
          ? "rgba(255, 255, 255, 0.55)"
          : model.accentColor,
        backgroundColor: model.bgPreview,
        minHeight: "225px",
        color: showImage ? "#ffffff" : model.accentColor,
      }}
    >
      {showImage && (
        <>
          <img
            src={model.coverImage}
            alt={`Vista previa ${model.name}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="position-absolute top-0 start-0 w-100 h-100"
            style={{ objectFit: "cover" }}
          />
          <div
            className="position-absolute top-0 start-0 w-100 h-100"
            style={{
              background:
                "linear-gradient(180deg, rgba(15, 23, 42, 0.28) 0%, rgba(15, 23, 42, 0.78) 100%)",
            }}
          />
        </>
      )}

      <div
        className="position-relative d-flex flex-column justify-content-between h-100 p-3 text-center"
        style={{ minHeight: "225px" }}
      >
        <div className="d-flex justify-content-between align-items-center gap-2">
          <span
            className="catalog-preview__category-badge badge rounded-pill px-2 py-1"
            style={{
              backgroundColor:
                showImage || isDarkPreview
                  ? "rgba(0, 0, 0, 0.45)"
                  : "rgba(255, 255, 255, 0.9)",
              color: showImage || isDarkPreview ? "#ffffff" : "#1f2937",
              border: "1px solid rgba(255, 255, 255, 0.25)",
              fontSize: "0.7rem",
            }}
          >
            {model.categoryLabel}
          </span>
          <span
            className="catalog-preview__template-badge badge rounded-pill px-2 py-1"
            style={{
              backgroundColor:
                showImage || isDarkPreview
                  ? "rgba(255, 255, 255, 0.16)"
                  : "rgba(0, 0, 0, 0.06)",
              color: showImage || isDarkPreview ? "#f8fafc" : model.accentColor,
              fontSize: "0.68rem",
            }}
          >
            {model.templateId}
          </span>
        </div>

        <div
          className="catalog-preview__title-panel my-2 p-3 rounded"
          style={{
            backgroundColor: showImage
              ? "rgba(15, 23, 42, 0.22)"
              : "rgba(255, 255, 255, 0.35)",
            backdropFilter: showImage ? "blur(2px)" : "none",
          }}
        >
          {model.sampleCouple && (
            <div
              className="small text-uppercase mb-1"
              style={{ letterSpacing: "0.08em", fontSize: "0.68rem", opacity: 0.9 }}
            >
              {model.sampleCouple}
            </div>
          )}
          <h3 className="h5 fw-bold mb-1">{model.name}</h3>
          <div className="small" style={{ opacity: 0.85, fontSize: "0.75rem" }}>
            Invitación interactiva
          </div>
        </div>

        <div
          className="small"
          style={{
            fontSize: "0.72rem",
            opacity: 0.9,
          }}
        >
          Vista previa del diseño
        </div>
      </div>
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
    <div className="app-surface">
      <nav className="navbar navbar-expand-lg bg-white border-bottom py-3 sticky-top">
        <div className="container">
          <Link className="navbar-brand fw-bold" to="/">
            Invitaciones Digitales
          </Link>
          <div className="d-flex gap-2">
            <Link to="/solicitar" className="btn btn-dark btn-sm">
              Hacer mi pedido
            </Link>
            <Link to="/dashboard" className="btn btn-outline-secondary btn-sm">
              Panel
            </Link>
          </div>
        </div>
      </nav>

      <header className="py-5 bg-white border-bottom">
        <div className="container text-center" style={{ maxWidth: "780px" }}>
          <span className="badge text-bg-light border text-dark mb-3 px-3 py-2">
            Casamientos • 15 Años • Comuniones • Bautismos • Cumpleaños
          </span>
          <h1 className="display-6 fw-bold mb-3">
            Tu invitación web lista para compartir por WhatsApp
          </h1>
          <p className="lead text-muted mb-4">
            Probá cada modelo en vivo, elegí tu estilo y enviános tus datos. Te
            armamos una demo personalizada antes de abonar, con confirmación de
            asistencia integrada y panel de invitados.
          </p>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            <a href="#modelos" className="btn btn-dark px-4">
              Explorar modelos
            </a>
            <a
              href={buildWhatsAppOrderUrl({
                modelName: "A definir",
                categoryLabel: "Consulta general",
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-success px-4"
            >
              Consultar por WhatsApp
            </a>
          </div>
        </div>
      </header>

      <section className="py-4 border-bottom bg-light">
        <div className="container">
          <div className="row g-3 text-center">
            <div className="col-md-4">
              <div className="p-3 bg-white rounded border h-100">
                <div className="fw-bold mb-1">1. Probá la demo</div>
                <p className="small text-muted mb-0">
                  Recorré la invitación real con música, cuenta regresiva,
                  mapas y galería desde el celular o la PC.
                </p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="p-3 bg-white rounded border h-100">
                <div className="fw-bold mb-1">2. Enviá tus datos</div>
                <p className="small text-muted mb-0">
                  Completá el formulario con la plantilla ya cargada o
                  escribinos directo por WhatsApp.
                </p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="p-3 bg-white rounded border h-100">
                <div className="fw-bold mb-1">3. Revisá y compartí</div>
                <p className="small text-muted mb-0">
                  Validás tu vista previa antes de pagar y recibís tu link final
                  con RSVP y panel de anfitriones.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main id="modelos" className="container py-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2 className="h4 mb-1">Modelos disponibles</h2>
            <p className="small text-muted mb-0">
              {filteredModels.length}{" "}
              {filteredModels.length === 1
                ? "modelo disponible"
                : "modelos disponibles"}
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`btn btn-sm ${
                  selectedCategory === cat.id ? "btn-dark" : "btn-outline-dark"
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
                  {model.highlight && (
                    <div className="small fw-semibold text-dark mb-1">
                      {model.highlight}
                    </div>
                  )}
                  <p className="small text-muted mb-3">{model.tagline}</p>

                  <ul className="list-unstyled small mb-4">
                    {model.features.map((feat) => (
                      <li key={feat} className="mb-1">
                        ✓ {feat}
                      </li>
                    ))}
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
                      className="btn btn-link btn-sm text-success text-decoration-none fw-semibold"
                    >
                      Consultar por WhatsApp →
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <section className="mt-5 p-4 p-md-5 bg-white border rounded text-center">
          <h2 className="h5 fw-bold mb-2">
            Todo lo que necesitás en un solo link
          </h2>
          <p
            className="text-muted small mb-4 mx-auto"
            style={{ maxWidth: "640px" }}
          >
            Cada invitación incluye confirmación de asistencia integrada (RSVP)
            para tus invitados, ubicaciones con mapa, mesa de regalos y acceso
            a tu panel para organizar respuestas sin depender de formularios
            externos.
          </p>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            <Link to="/solicitar" className="btn btn-dark px-4">
              Empezar mi solicitud
            </Link>
            <a
              href={buildWhatsAppOrderUrl({
                modelName: "A definir",
                categoryLabel: "Asesoramiento",
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline-success px-4"
            >
              Hablar por WhatsApp
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}