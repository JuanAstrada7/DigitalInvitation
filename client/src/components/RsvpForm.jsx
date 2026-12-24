import { useState } from "react";
import Swal from "sweetalert2";
import { createGuestRsvp } from "../services/api";

export default function RsvpForm({
  slug,
  theme,
  eventType,
  isDemo = false,
}) {
  const [fullName, setFullName] = useState("");
  const [attending, setAttending] = useState("yes");
  const [totalPeople, setTotalPeople] = useState("1");
  const [dietaryRestrictions, setDietaryRestrictions] = useState("");
  const [songRequest, setSongRequest] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const normalizedEventType = String(eventType || "wedding")
    .trim()
    .toLowerCase();
  const hideOptionalQuestions = [
    "birthday",
    "baptism",
    "bautismo",
    "communion",
    "comunion",
    "comunión",
  ].includes(normalizedEventType);

  function handleAttendingChange(e) {
    const nextValue = e.target.value;
    setAttending(nextValue);
    if (nextValue === "yes" && (Number(totalPeople) || 0) < 1) {
      setTotalPeople("1");
    }
  }

  function adjustTotalPeople(delta) {
    const current = Number(totalPeople) || 1;
    const next = Math.min(10, Math.max(1, current + delta));
    setTotalPeople(String(next));
  }

  function handleTotalPeopleChange(e) {
    const raw = e.target.value;
    if (raw === "") {
      setTotalPeople("");
      return;
    }
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setTotalPeople("");
      return;
    }
    const parsed = Math.min(10, Math.max(1, Number(digits)));
    setTotalPeople(String(parsed));
  }

  function handleTotalPeopleBlur() {
    if (totalPeople === "" || (Number(totalPeople) || 0) < 1) {
      setTotalPeople("1");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isDemo) return;

    if (!fullName.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Falta tu nombre",
        text: "Por favor ingresá tu nombre y apellido para confirmar.",
      });
      return;
    }

    const willAttend = attending === "yes";
    const parsedPeople = willAttend ? Math.max(1, Number(totalPeople) || 1) : 0;
    const companions = willAttend ? Math.max(0, parsedPeople - 1) : 0;

    const payload = {
      slug,
      fullName: fullName.trim(),
      attending: willAttend,
      companions,
      dietaryRestrictions: hideOptionalQuestions
        ? ""
        : dietaryRestrictions.trim(),
      songRequest: hideOptionalQuestions ? "" : songRequest.trim(),
      message: hideOptionalQuestions ? "" : message.trim(),
    };

    setSubmitting(true);
    try {
      await createGuestRsvp(payload);

      Swal.fire({
        icon: "success",
        title: "¡Confirmación enviada!",
        text: willAttend
          ? `Gracias ${payload.fullName}, registramos tu asistencia (${parsedPeople} persona/s).`
          : `Gracias ${payload.fullName}, registramos que no podrás asistir.`,
      });

      setFullName("");
      setAttending("yes");
      setTotalPeople("1");
      setDietaryRestrictions("");
      setSongRequest("");
      setMessage("");
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo registrar",
        text: err.message || "Ocurrió un error al enviar tu confirmación.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`${theme.cardClass} mt-4 invitation-section invitation-section--rsvp`}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h4 mb-0">Confirmá tu asistencia</h2>
        <span className={theme.badgeClass}>{theme.label}</span>
      </div>
      {isDemo && (
        <p className="small text-muted mb-3" role="status">
          Este formulario es solo una vista de ejemplo. Las respuestas no se
          envían ni se guardan.
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">Nombre y apellido *</label>
          <input
            type="text"
            className="form-control"
            placeholder="Ej. Juan Pérez"
            value={fullName}
            disabled={isDemo}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        <div className="row g-3 mb-3">
          <div className="col-md-6">
            <label className="form-label">¿Vas a asistir?</label>
            <select
              className="form-select"
              value={attending}
              disabled={isDemo}
              onChange={handleAttendingChange}
            >
              <option value="yes">Sí, ahí estaré</option>
              <option value="no">No podré asistir</option>
            </select>
          </div>

          <div className="col-md-6">
            <label htmlFor="rsvp-total-people" className="form-label">
              Cantidad total de personas (incluyéndote)
            </label>
            <div className="rsvp-stepper input-group">
              <button
                type="button"
                className="btn btn-outline-secondary rsvp-stepper__btn"
                aria-label="Restar una persona"
                disabled={
                  isDemo || attending !== "yes" || (Number(totalPeople) || 1) <= 1
                }
                onClick={() => adjustTotalPeople(-1)}
              >
                −
              </button>
              <input
                id="rsvp-total-people"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                className="form-control text-center rsvp-stepper__input"
                disabled={isDemo || attending !== "yes"}
                value={attending === "yes" ? totalPeople : "0"}
                onChange={handleTotalPeopleChange}
                onBlur={handleTotalPeopleBlur}
              />
              <button
                type="button"
                className="btn btn-outline-secondary rsvp-stepper__btn"
                aria-label="Sumar una persona"
                disabled={
                  isDemo ||
                  attending !== "yes" ||
                  (Number(totalPeople) || 1) >= 10
                }
                onClick={() => adjustTotalPeople(1)}
              >
                +
              </button>
            </div>
          </div>
        </div>

        {!hideOptionalQuestions && (
          <>
            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <label className="form-label">Restricciones alimentarias</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ej. Vegetariano, celíaco / sin TACC..."
                  value={dietaryRestrictions}
                  disabled={isDemo}
                  onChange={(e) => setDietaryRestrictions(e.target.value)}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">¿Qué canción no puede faltar?</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Opcional"
                  value={songRequest}
                  disabled={isDemo}
                  onChange={(e) => setSongRequest(e.target.value)}
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label">
                {normalizedEventType === "wedding"
                  ? "Mensaje para los anfitriones"
                  : "Mensaje para quien festeja"}
              </label>
              <textarea
                rows="2"
                className="form-control"
                placeholder="Opcional"
                value={message}
                disabled={isDemo}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
          </>
        )}

        <button
          type="submit"
          className={theme.btnClass}
          disabled={submitting || isDemo}
        >
          {isDemo
            ? "Envío desactivado en la demo"
            : submitting
            ? "Enviando..."
            : "Enviar confirmación"}
        </button>
      </form>
    </div>
  );
}