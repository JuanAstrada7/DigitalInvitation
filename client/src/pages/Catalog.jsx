import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CATALOG_MODELS,
  EVENT_CATEGORIES,
  buildWhatsAppOrderUrl,
} from "../data/catalogModels";

export default function Catalog() {
  const [selectedCategory, setSelectedCategory] = useState("all");

  const filteredModels =
    selectedCategory === "all"
      ? CATALOG_MODELS
      : CATALOG_MODELS.filter((m) => m.eventType === selectedCategory);

  return (
    <div style={{ backgroundColor: "#faf9f6", minHeight: "100vh" }}>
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
          {filteredModels.map((model) => {
            const isDarkPreview = model.bgPreview?.toLowerCase() === "#18141c";
            const isVintage = model.templateId === "Vintage";

            return (
              <div key={model.id} className="col-md-6 col-lg-3">
                <div className="card h-100 border shadow-sm">
                  <div
                    className="p-3 text-center border-bottom d-flex flex-column justify-content-center align-items-center"
                    style={{
                      backgroundColor: model.bgPreview,
                      minHeight: "190px",
                      color: model.accentColor,
                      fontFamily: isVintage
                        ? "Georgia, 'Times New Roman', serif"
                        : "inherit",
                    }}
                  >
                    <div
                      className="w-100 h-100 p-3 rounded d-flex flex-column justify-content-center align-items-center"
                      style={{
                        border: `1px solid ${
                          isDarkPreview
                            ? "rgba(255, 255, 255, 0.18)"
                            : "rgba(0, 0, 0, 0.12)"
                        }`,
                      }}
                    >
                      <span
                        className="badge rounded-pill mb-2 px-3 py-1"
                        style={{
                          backgroundColor: isDarkPreview
                            ? "rgba(255, 255, 255, 0.12)"
                            : "rgba(255, 255, 255, 0.85)",
                          color: isDarkPreview ? "#f8f4fb" : "#1f2937",
                          fontSize: "0.7rem",
                        }}
                      >
                        {model.categoryLabel}
                      </span>
                      <h3 className="h5 fw-bold mb-1">{model.name}</h3>
                      <span className="small opacity-75">
                        Estilo {model.templateId}
                      </span>
                    </div>
                  </div>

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
            );
          })}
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