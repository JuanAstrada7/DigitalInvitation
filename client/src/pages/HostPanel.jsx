import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { copyTextToClipboard } from "../utils/clipboard";
import { CopyIcon, WhatsAppIcon } from "../components/ActionIcons";
import {
  getInvitationBySlug,
  getInvitationForHost,
  updateInvitation,
  getGuestsBySlug,
  updateGuestPayment,
  getGuestsExportUrl,
  getPublicAssetUrl,
  getAdminToken,
  clearTokenFromUrl,
} from "../services/api";

const PAYMENT_STATUS_OPTIONS = [
  { value: "pending", label: "Pendiente" },
  { value: "partial", label: "Señado" },
  { value: "paid", label: "Pagado" },
  { value: "exempt", label: "Sin cargo" },
];

function getStoredHostToken(slug) {
  if (!slug) return "";
  try {
    return sessionStorage.getItem(`host_token_${slug}`) || "";
  } catch {
    return "";
  }
}

function setStoredHostToken(slug, token) {
  if (!slug || !token) return;
  try {
    sessionStorage.setItem(`host_token_${slug}`, token);
  } catch {
    // ignore storage errors
  }
}

function clearStoredHostToken(slug) {
  if (!slug) return;
  try {
    sessionStorage.removeItem(`host_token_${slug}`);
  } catch {
    // ignore storage errors
  }
}

function toDatetimeLocalValue(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function normalizeGalleryArray(galleryImages) {
  if (!Array.isArray(galleryImages)) return [];
  return galleryImages
    .map((item) => (typeof item === "string" ? item.trim() : String(item?.url || "").trim()))
    .filter(Boolean);
}

function parseHostsList(rawHosts) {
  return String(rawHosts || "")
    .split(/\s*(?:&|,|\s+y\s+|\s+e\s+)\s*/i)
    .map((host) => host.trim())
    .filter(Boolean);
}

function getStatusBadgeInfo(status) {
  if (status === "active") {
    return { label: "Invitación activa", className: "text-bg-success" };
  }
  if (status === "expired") {
    return { label: "Invitación finalizada", className: "text-bg-secondary" };
  }
  if (status === "archived") {
    return { label: "Borrador archivado", className: "text-bg-dark" };
  }
  return { label: "Borrador en revisión", className: "text-bg-warning text-dark" };
}

function getLocationLabels(eventType) {
  if (eventType === "birthday") {
    return {
      firstTitle: "Encuentro previo",
      firstAddress: "Punto de encuentro / Previa (opcional)",
      firstMap: "Link Google Maps Encuentro (opcional)",
      secondTitle: "Lugar del festejo",
      secondAddress: "Salón / Lugar del festejo (nombre y dirección)",
      secondMap: "Link Google Maps Festejo (opcional)",
    };
  }
  if (eventType === "quinceanera") {
    return {
      firstTitle: "Recepción / Ceremonia previa",
      firstAddress: "Recepción / Ceremonia previa (opcional)",
      firstMap: "Link Google Maps Recepción (opcional)",
      secondTitle: "Salón / Fiesta",
      secondAddress: "Salón / Fiesta (nombre y dirección)",
      secondMap: "Link Google Maps Fiesta (opcional)",
    };
  }
  return {
    firstTitle: "Ceremonia / Iglesia",
    firstAddress: "Ceremonia / Iglesia (nombre y dirección)",
    firstMap: "Link Google Maps Ceremonia (opcional)",
    secondTitle: "Salón / Fiesta",
    secondAddress: "Salón / Fiesta (nombre y dirección)",
    secondMap: "Link Google Maps Fiesta (opcional)",
  };
}

function GuestPaymentRow({ guest, slug, token, onSaved }) {
  const initialStatus = guest.cardPayment?.status || "pending";
  const initialAmount = String(guest.cardPayment?.amountPaid ?? 0);
  const initialNotes = guest.cardPayment?.notes || "";

  const [status, setStatus] = useState(initialStatus);
  const [amountPaid, setAmountPaid] = useState(initialAmount);
  const [notes, setNotes] = useState(initialNotes);
  const [saving, setSaving] = useState(false);

  const isDirty =
    status !== initialStatus ||
    String(Number(amountPaid) || 0) !== String(Number(initialAmount) || 0) ||
    notes !== initialNotes;

  const totalPeople = guest.attending ? 1 + (Number(guest.companions) || 0) : 0;

  async function handleSavePayment() {
    setSaving(true);
    try {
      await updateGuestPayment(
        slug,
        guest._id,
        {
          status,
          amountPaid: Number(amountPaid) || 0,
          notes,
        },
        token
      );
      Swal.fire({
        icon: "success",
        title: "Pago guardado",
        text: `Actualizado para ${guest.fullName}`,
        timer: 1200,
        showConfirmButton: false,
      });
      if (onSaved) await onSaved();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error al guardar pago",
        text: err.message,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr className={isDirty ? "panel-row--dirty" : ""}>
      <td data-label="Invitado">
        <div className="fw-semibold d-flex flex-wrap align-items-center gap-1">
          <span>{guest.fullName}</span>
          {isDirty && (
            <span className="badge rounded-pill panel-unsaved-badge">
              Sin guardar
            </span>
          )}
        </div>
        {guest.dietaryRestrictions && (
          <div className="small text-warning-emphasis">
            Dieta: {guest.dietaryRestrictions}
          </div>
        )}
        {guest.songRequest && (
          <div className="small text-primary-emphasis">
            Canción: {guest.songRequest}
          </div>
        )}
        {guest.message && (
          <div className="small text-muted">"{guest.message}"</div>
        )}
      </td>
      <td data-label="Asistencia">
        <span
          className={`badge ${
            guest.attending ? "text-bg-success" : "text-bg-secondary"
          }`}
        >
          {guest.attending ? "Asiste" : "No asiste"}
        </span>
      </td>
      <td data-label="Personas">
        {guest.attending ? (
          <>
            {totalPeople}{" "}
            <span className="text-muted small">
              ({Number(guest.companions) || 0} acomp.)
            </span>
          </>
        ) : (
          0
        )}
      </td>
      <td data-label="Estado tarjeta" style={{ minWidth: "135px" }}>
        <select
          className="form-select form-select-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {PAYMENT_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </td>
      <td data-label="Abonado ($)" style={{ minWidth: "120px" }}>
        <input
          type="number"
          min="0"
          step="100"
          inputMode="numeric"
          className="form-control form-control-sm"
          value={amountPaid}
          onChange={(e) => setAmountPaid(e.target.value)}
        />
      </td>
      <td data-label="Notas" style={{ minWidth: "150px" }}>
        <input
          type="text"
          className="form-control form-control-sm"
          placeholder="Ej. Transferencia, efectivo..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </td>
      <td data-label="Acción">
        <button
          type="button"
          className={`btn btn-sm ${
            isDirty ? "btn-primary" : "btn-outline-dark"
          }`}
          disabled={saving}
          onClick={handleSavePayment}
        >
          {saving ? "..." : "Guardar"}
        </button>
      </td>
    </tr>
  );
}

export default function HostPanel() {
  const { slug } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fragmentToken = new URLSearchParams(location.hash.slice(1)).get("token");
  const queryToken = (
    searchParams.get("token") ||
    fragmentToken ||
    ""
  ).trim();

  const resolveInitialToken = () =>
    queryToken || getStoredHostToken(slug) || getAdminToken();

  const [invitation, setInvitation] = useState(null);
  const [guestsData, setGuestsData] = useState({ summary: null, guests: [] });
  const [guestsError, setGuestsError] = useState("");
  const [tokenError, setTokenError] = useState("");
  const [loading, setLoading] = useState(true);
  const [verifyingToken, setVerifyingToken] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const [guestSearch, setGuestSearch] = useState("");
  const [guestFilter, setGuestFilter] = useState("all");

  const [savedToken, setSavedToken] = useState(resolveInitialToken);
  const [tokenInput, setTokenInput] = useState(resolveInitialToken);
  const hasToken = Boolean(savedToken);

  // Edición de datos del evento por parte del anfitrión
  const [editTitle, setEditTitle] = useState("");
  const [editHostsText, setEditHostsText] = useState("");
  const [editEventDate, setEditEventDate] = useState("");
  const [editDressCode, setEditDressCode] = useState("");
  const [editCardPrice, setEditCardPrice] = useState(0);
  const [editWelcomeMessage, setEditWelcomeMessage] = useState("");
  const [editMusicUrl, setEditMusicUrl] = useState("");
  const [editGalleryImages, setEditGalleryImages] = useState([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState("");
  const [editGiftEnabled, setEditGiftEnabled] = useState(false);
  const [editGiftMessage, setEditGiftMessage] = useState("");
  const [editGiftAlias, setEditGiftAlias] = useState("");
  const [editGiftCbu, setEditGiftCbu] = useState("");

  // Ubicaciones en campos amigables (con horarios!)
  const [ceremonyAddress, setCeremonyAddress] = useState("");
  const [ceremonyTime, setCeremonyTime] = useState("");
  const [ceremonyMapUrl, setCeremonyMapUrl] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [partyTime, setPartyTime] = useState("");
  const [partyMapUrl, setPartyMapUrl] = useState("");

  const [savingEdit, setSavingEdit] = useState(false);

  const hydrateEditForm = useCallback((inv) => {
    if (!inv) return;
    const ev = inv.eventData || {};
    const gift = inv.giftRegistry || {};
    const loc = inv.locations || {};

    setEditTitle(ev.title || "");
    setEditHostsText(Array.isArray(ev.hosts) ? ev.hosts.join(" & ") : "");
    setEditEventDate(toDatetimeLocalValue(ev.eventDate));
    setEditDressCode(ev.dressCode || "");
    setEditCardPrice(ev.cardPrice ?? 0);
    setEditWelcomeMessage(ev.welcomeMessage || "");
    setEditMusicUrl(ev.musicUrl || "");
    setEditGalleryImages(normalizeGalleryArray(ev.galleryImages));
    setNewGalleryUrl("");
    setEditGiftEnabled(Boolean(gift.enabled));
    setEditGiftMessage(gift.message || "");
    setEditGiftAlias(gift.alias || "");
    setEditGiftCbu(gift.cbu || "");

    setCeremonyAddress(loc.ceremony?.address || "");
    setCeremonyTime(loc.ceremony?.time || "");
    setCeremonyMapUrl(loc.ceremony?.mapUrl || "");
    setPartyAddress(loc.party?.address || "");
    setPartyTime(loc.party?.time || "");
    setPartyMapUrl(loc.party?.mapUrl || "");
  }, []);

  const loadGuests = useCallback(
    async (tokenToUse) => {
      if (!slug || !tokenToUse) {
        setGuestsData({ summary: null, guests: [] });
        setGuestsError("");
        return { ok: false, error: "" };
      }
      try {
        const data = await getGuestsBySlug(slug, tokenToUse);
        setGuestsData({
          summary: data.summary || null,
          guests: Array.isArray(data.guests) ? data.guests : [],
        });
        setGuestsError("");
        return { ok: true, error: "" };
      } catch (err) {
        const msg =
          err.message ||
          "No se pudieron cargar las confirmaciones. Verificá tu clave de anfitrión.";
        setGuestsData({ summary: null, guests: [] });
        setGuestsError(msg);
        return { ok: false, error: msg };
      }
    },
    [slug]
  );

  useEffect(() => {
    const activeToken = queryToken || getStoredHostToken(slug) || getAdminToken();
    if (queryToken) {
      setStoredHostToken(slug, queryToken);
      clearTokenFromUrl();
    }

    let active = true;
    async function loadHostData() {
      try {
        if (activeToken) {
          try {
            const inv = await getInvitationForHost(slug, activeToken);
            if (!active) return;
            setInvitation(inv);
            hydrateEditForm(inv);
            setTokenError("");
            await loadGuests(activeToken);
          } catch (hostErr) {
            // If stored token fails, fall back cleanly to public view and show error.
            const publicInv = await getInvitationBySlug(slug);
            if (!active) return;
            setInvitation(publicInv);
            hydrateEditForm(publicInv);
            setSavedToken("");
            clearStoredHostToken(slug);
            setTokenError(
              hostErr.message || "La clave guardada no es válida o expiró."
            );
          }
        } else {
          const inv = await getInvitationBySlug(slug);
          if (!active) return;
          setInvitation(inv);
          hydrateEditForm(inv);
          setGuestsData({ summary: null, guests: [] });
          setGuestsError("");
        }
      } catch (err) {
        if (!active) return;
        setInvitation(null);
        Swal.fire({
          icon: "error",
          title: "No se pudo cargar tu invitación",
          text: err.message,
        });
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadHostData();
    return () => {
      active = false;
    };
  }, [slug, queryToken, hydrateEditForm, loadGuests]);

  async function handleSaveToken(e) {
    e.preventDefault();
    const clean = tokenInput.trim();
    if (!clean) return;

    setVerifyingToken(true);
    setTokenError("");
    try {
      const inv = await getInvitationForHost(slug, clean);
      setStoredHostToken(slug, clean);
      setSavedToken(clean);
      setInvitation(inv);
      hydrateEditForm(inv);
      await loadGuests(clean);
      Swal.fire({
        icon: "success",
        title: "Acceso habilitado",
        text: "Ya podés ver confirmaciones, registrar pagos y editar tu evento.",
        timer: 1300,
        showConfirmButton: false,
      });
    } catch (err) {
      setTokenError(err.message || "Clave de anfitrión inválida.");
      Swal.fire({
        icon: "error",
        title: "No se pudo validar tu clave",
        text: err.message || "Revisá que hayas copiado la clave completa.",
      });
    } finally {
      setVerifyingToken(false);
    }
  }

  function handleClearToken() {
    clearStoredHostToken(slug);
    setSavedToken("");
    setTokenInput("");
    setTokenError("");
    setGuestsError("");
    setGuestsData({ summary: null, guests: [] });
  }

  function handleAddGalleryUrl() {
    const trimmed = newGalleryUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      Swal.fire({
        icon: "warning",
        title: "Enlace inválido",
        text: "Ingresá una URL que empiece con https:// o http://.",
      });
      return;
    }
    if (editGalleryImages.includes(trimmed)) {
      setNewGalleryUrl("");
      return;
    }
    setEditGalleryImages((current) => [...current, trimmed]);
    setNewGalleryUrl("");
  }

  function handleRemoveGalleryImage(urlToRemove) {
    setEditGalleryImages((current) =>
      current.filter((url) => url !== urlToRemove)
    );
  }

  async function handleUpdateEvent(e) {
    e.preventDefault();
    if (!slug) return;

    const locationLabels = getLocationLabels(invitation?.eventData?.eventType);
    const currentLocations = invitation?.locations || {};
    const updatedLocations = { ...currentLocations };

    if (ceremonyAddress.trim() || ceremonyMapUrl.trim() || ceremonyTime.trim()) {
      updatedLocations.ceremony = {
        ...currentLocations.ceremony,
        title: currentLocations.ceremony?.title || locationLabels.firstTitle,
        address: ceremonyAddress.trim(),
        mapUrl: ceremonyMapUrl.trim(),
        time: ceremonyTime.trim(),
      };
    } else {
      delete updatedLocations.ceremony;
    }

    if (partyAddress.trim() || partyMapUrl.trim() || partyTime.trim()) {
      updatedLocations.party = {
        ...currentLocations.party,
        title: currentLocations.party?.title || locationLabels.secondTitle,
        address: partyAddress.trim(),
        mapUrl: partyMapUrl.trim(),
        time: partyTime.trim(),
      };
    } else {
      delete updatedLocations.party;
    }

    const payload = {
      eventData: {
        title: editTitle.trim(),
        hosts: parseHostsList(editHostsText),
        eventDate: editEventDate ? new Date(editEventDate).toISOString() : undefined,
        dressCode: editDressCode.trim(),
        cardPrice: Number(editCardPrice) || 0,
        welcomeMessage: editWelcomeMessage.trim(),
        musicUrl: editMusicUrl.trim(),
        galleryImages: editGalleryImages,
      },
      giftRegistry: {
        enabled: editGiftEnabled,
        message: editGiftMessage.trim(),
        alias: editGiftAlias.trim(),
        cbu: editGiftCbu.trim(),
      },
      locations: updatedLocations,
    };

    setSavingEdit(true);
    try {
      const updated = await updateInvitation(slug, payload, savedToken);
      setInvitation(updated);
      hydrateEditForm(updated);
      Swal.fire({
        icon: "success",
        title: "Cambios guardados",
        text: "Los datos de tu invitación ya están actualizados.",
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudieron guardar los cambios",
        text: err.message,
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDownloadCsv() {
    if (!slug || !savedToken) return;
    setExportingCsv(true);
    try {
      const url = getGuestsExportUrl(slug);
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${savedToken}`,
          "x-host-token": savedToken,
        },
      });
      if (!res.ok) throw new Error("No se pudo descargar el archivo CSV");
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `invitados-${slug}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error al exportar",
        text: `${err.message}. Si estás abriendo el panel dentro de WhatsApp o Instagram, probá abrirlo en Chrome o Safari.`,
      });
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleCopyInvitationLink() {
    const publicUrl = `${window.location.origin}/${slug}`;
    const copied = await copyTextToClipboard(publicUrl);
    if (copied) {
      Swal.fire({
        icon: "success",
        title: "Enlace copiado",
        text: publicUrl,
        timer: 1500,
        showConfirmButton: false,
      });
    } else {
      Swal.fire({
        icon: "info",
        title: "Copiá tu enlace manualmente",
        text: publicUrl,
      });
    }
  }

  const guestsList = useMemo(() => guestsData.guests || [], [guestsData.guests]);

  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return guestsList.filter((guest) => {
      if (guestFilter === "attending" && !guest.attending) return false;
      if (guestFilter === "declined" && guest.attending) return false;
      if (guestFilter === "paid" && guest.cardPayment?.status !== "paid") {
        return false;
      }
      if (
        guestFilter === "pending" &&
        !["pending", "partial"].includes(guest.cardPayment?.status || "pending")
      ) {
        return false;
      }
      if (!q) return true;
      return [
        guest.fullName,
        guest.dietaryRestrictions,
        guest.songRequest,
        guest.message,
      ].some((val) => String(val || "").toLowerCase().includes(q));
    });
  }, [guestsList, guestFilter, guestSearch]);

  if (loading) {
    return (
      <div className="app-surface catalog-page panel-page py-5">
        <div className="container text-center text-muted">
          Cargando panel del evento...
        </div>
      </div>
    );
  }

  if (!invitation) {
    return (
      <div className="app-surface catalog-page panel-page py-5">
        <div className="container text-center">
          <h1 className="h4 mb-2">Invitación no encontrada</h1>
          <Link to="/" className="btn btn-primary btn-sm">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const summary = guestsData.summary;
  const statusBadge = getStatusBadgeInfo(invitation.status);
  const locationLabels = getLocationLabels(invitation.eventData?.eventType);
  const cardPriceValue = Number(invitation.eventData?.cardPrice) || 0;
  const totalCollectedValue = Number(summary?.totalCollected || 0);
  const estimatedTotal =
    cardPriceValue > 0 ? (Number(summary?.totalPeople) || 0) * cardPriceValue : 0;
  const estimatedPending = Math.max(0, estimatedTotal - totalCollectedValue);

  const isWedding = invitation.eventData?.eventType === "wedding";
  const publicUrl = `${window.location.origin}/${invitation.slug}`;
  const shareTitle =
    invitation.eventData?.title ||
    (isWedding ? "nuestra celebración" : "mi evento");
  const shareText = isWedding
    ? `¡Te invitamos a ${shareTitle}! Confirmá tu asistencia acá: ${publicUrl}`
    : `¡Te invito a ${shareTitle}! Confirmá tu asistencia acá: ${publicUrl}`;
  const shareWhatsAppUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const showCardPriceField =
    ["wedding", "quinceanera"].includes(invitation.eventData?.eventType) ||
    cardPriceValue > 0;
  const trimmedMusicUrl = editMusicUrl.trim();
  const isDirectMp3 = /^https?:\/\/.*\.mp3(\?.*)?$/i.test(trimmedMusicUrl);

  return (
    <div className="app-surface catalog-page panel-page">
      <nav className="navbar bg-white py-2 sticky-top catalog-navbar">
        <div className="container d-flex justify-content-between align-items-center gap-2">
          <Link className="navbar-brand" to="/" aria-label="Chin Chin Digital — Ir al catálogo">
            <img
              src="/assets/brand/Logo2.png"
              alt="Chin Chin Digital Invitaciones"
              className="catalog-navbar__logo"
            />
          </Link>
          <div className="d-flex align-items-center gap-2">
            <Link to="/" className="btn btn-outline-dark btn-sm">
              ← Inicio
            </Link>
          </div>
        </div>
      </nav>

      <main className="container py-4 py-lg-5">
        <header className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
          <div>
            <span className={`badge mb-2 ${statusBadge.className}`}>
              {statusBadge.label}
            </span>
            <h1 className="h3 fw-bold mb-1">
              {invitation.eventData?.title || invitation.slug}
            </h1>
            <p className="text-muted mb-0">
              Panel de anfitrión • Confirmaciones, pagos de tarjeta y datos del
              evento
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
              onClick={handleCopyInvitationLink}
            >
              <CopyIcon />
              Copiar link
            </button>
            {invitation.status === "active" && (
              <a
                href={shareWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-success btn-sm d-inline-flex align-items-center gap-1"
              >
                <WhatsAppIcon />
                Compartir por WhatsApp
              </a>
            )}
            {invitation.status !== "expired" && (
              <Link
                to={`/${invitation.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
              >
                Ver invitación
              </Link>
            )}
          </div>
        </header>

        {!hasToken && (
          <div className="card border shadow-sm p-4 mb-4 request-section">
            <h2 className="h6 fw-bold mb-1">Ingresá tu clave de anfitrión</h2>
            <p className="text-muted small mb-3">
              Con tu clave podés ver quiénes confirmaron, registrar pagos de
              tarjeta y editar tu invitación.
            </p>
            {tokenError && (
              <div className="alert alert-danger small py-2 mb-3" role="alert">
                {tokenError}
              </div>
            )}
            <form className="row g-2" onSubmit={handleSaveToken}>
              <div className="col-sm-8 col-md-9">
                <input
                  type="password"
                  className="form-control"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Pegá tu clave de anfitrión..."
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                />
              </div>
              <div className="col-sm-4 col-md-3 d-grid">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={verifyingToken}
                >
                  {verifyingToken ? "Verificando..." : "Ingresar al panel"}
                </button>
              </div>
            </form>
          </div>
        )}

        {hasToken && (
          <div className="d-flex justify-content-end mb-3">
            <button
              type="button"
              className="btn btn-link btn-sm text-muted p-0"
              onClick={handleClearToken}
            >
              Cerrar sesión de este navegador
            </button>
          </div>
        )}

        {hasToken && guestsError && (
          <div className="alert alert-danger d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4" role="alert">
            <span>{guestsError}</span>
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => loadGuests(savedToken)}
            >
              Reintentar
            </button>
          </div>
        )}

        {hasToken && summary && (
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card h-100">
                <div className="small text-muted">Total personas</div>
                <div className="fs-3 fw-bold text-primary">
                  {summary.totalPeople ?? 0}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card h-100">
                <div className="small text-muted">Tarjetas pagadas</div>
                <div className="fs-3 fw-bold text-success">
                  {summary.cardsPaid ?? 0}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card h-100">
                <div className="small text-muted">Pendientes / Señadas</div>
                <div className="fs-3 fw-bold text-warning-emphasis">
                  {(summary.cardsPending ?? 0) + (summary.cardsPartial ?? 0)}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card h-100">
                <div className="small text-muted">Total cobrado</div>
                <div className="fs-3 fw-bold panel-kpi-value">
                  ${totalCollectedValue.toLocaleString("es-AR")}
                </div>
                {cardPriceValue > 0 && (
                  <small className="text-muted">
                    Saldo est.: ${estimatedPending.toLocaleString("es-AR")}
                  </small>
                )}
              </div>
            </div>
          </div>
        )}

        {hasToken && (
          <div className="card border shadow-sm p-3 p-md-4 mb-4 request-section">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 className="h5 fw-bold mb-0">
                Confirmaciones y pagos de tarjeta ({guestsList.length})
              </h2>
              <button
                type="button"
                className="btn btn-outline-success btn-sm"
                disabled={exportingCsv || guestsList.length === 0}
                onClick={handleDownloadCsv}
              >
                {exportingCsv ? "Generando CSV..." : "Descargar planilla (CSV)"}
              </button>
            </div>

            {guestsList.length > 0 && (
              <div className="row g-2 mb-3 align-items-center">
                <div className="col-md-5">
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    placeholder="Buscar invitado, dieta o canción..."
                    value={guestSearch}
                    onChange={(e) => setGuestSearch(e.target.value)}
                  />
                </div>
                <div className="col-md-7">
                  <div className="d-flex flex-wrap gap-1">
                    {[
                      { id: "all", label: "Todos" },
                      { id: "attending", label: "Asisten" },
                      { id: "declined", label: "No asisten" },
                      { id: "paid", label: "Pagados" },
                      { id: "pending", label: "Pendientes" },
                    ].map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        className={`btn btn-sm catalog-category-filter ${
                          guestFilter === chip.id
                            ? "catalog-category-filter--active"
                            : ""
                        }`}
                        onClick={() => setGuestFilter(chip.id)}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {guestsList.length === 0 ? (
              <p className="text-muted mb-0">
                Todavía no hay confirmaciones de invitados registradas.
              </p>
            ) : filteredGuests.length === 0 ? (
              <p className="text-muted mb-0">
                No hay invitados que coincidan con ese filtro.
              </p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0 panel-table">
                  <thead>
                    <tr>
                      <th>Invitado</th>
                      <th>Asistencia</th>
                      <th>Personas</th>
                      <th>Estado tarjeta</th>
                      <th>Abonado ($)</th>
                      <th>Notas</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGuests.map((g) => (
                      <GuestPaymentRow
                        key={`${g._id}:${g.cardPayment?.status || "pending"}:${g.cardPayment?.amountPaid ?? 0}:${g.cardPayment?.notes || ""}`}
                        guest={g}
                        slug={invitation.slug}
                        token={savedToken}
                        onSaved={() => loadGuests(savedToken)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {hasToken && invitation.status === "expired" && (
          <div className="alert alert-secondary" role="status">
            El enlace público está desactivado. Podés seguir consultando y
            descargando las confirmaciones registradas.
          </div>
        )}

        {hasToken && invitation.status !== "expired" && (
          <div className="card border shadow-sm p-3 p-md-4 request-section">
            <h2 className="h5 fw-bold mb-1">Editar datos de mi invitación</h2>
            <p className="small text-muted mb-3">
              Desde acá podés actualizar la información del evento. El modelo y
              el diseño no se modifican desde este panel.
            </p>
            <div className="alert alert-info small" role="status">
              {invitation.status === "active"
                ? "Al guardar, los cambios se publican de inmediato en tu invitación."
                : "Al guardar, los cambios se reflejan en la vista previa. La invitación seguirá en borrador hasta que el administrador la active."}
            </div>

            <form onSubmit={handleUpdateEvent}>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label htmlFor="host-edit-title" className="form-label fw-semibold">
                    Título del evento
                  </label>
                  <input
                    id="host-edit-title"
                    type="text"
                    className="form-control"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="host-edit-hosts" className="form-label fw-semibold">
                    Protagonistas / Anfitriones
                  </label>
                  <input
                    id="host-edit-hosts"
                    type="text"
                    className="form-control"
                    placeholder="Separá con &, «y» o coma"
                    value={editHostsText}
                    onChange={(e) => setEditHostsText(e.target.value)}
                  />
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className={showCardPriceField ? "col-md-4" : "col-md-6"}>
                  <label htmlFor="host-edit-date" className="form-label fw-semibold">
                    Fecha y hora
                  </label>
                  <input
                    id="host-edit-date"
                    type="datetime-local"
                    className="form-control"
                    value={editEventDate}
                    onChange={(e) => setEditEventDate(e.target.value)}
                  />
                </div>
                <div className={showCardPriceField ? "col-md-4" : "col-md-6"}>
                  <label htmlFor="host-edit-dress" className="form-label fw-semibold">
                    Dress Code
                  </label>
                  <input
                    id="host-edit-dress"
                    type="text"
                    className="form-control"
                    value={editDressCode}
                    onChange={(e) => setEditDressCode(e.target.value)}
                  />
                </div>
                {showCardPriceField && (
                  <div className="col-md-4">
                    <label htmlFor="host-edit-price" className="form-label fw-semibold">
                      Valor tarjeta ($)
                    </label>
                    <input
                      id="host-edit-price"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      className="form-control"
                      value={editCardPrice}
                      onChange={(e) => setEditCardPrice(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label htmlFor="host-edit-welcome" className="form-label fw-semibold">
                  Mensaje de bienvenida
                </label>
                <textarea
                  id="host-edit-welcome"
                  rows="2"
                  className="form-control"
                  value={editWelcomeMessage}
                  onChange={(e) => setEditWelcomeMessage(e.target.value)}
                />
              </div>

              <div className="mb-3">
                <label htmlFor="host-edit-music" className="form-label fw-semibold">
                  Enlace de música (opcional)
                </label>
                <input
                  id="host-edit-music"
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="form-control"
                  placeholder="URL directa a un archivo .mp3"
                  value={editMusicUrl}
                  onChange={(e) => setEditMusicUrl(e.target.value)}
                />
                {trimmedMusicUrl && !isDirectMp3 && (
                  <div className="form-text text-warning-emphasis">
                    Para que suene en la invitación, usá un enlace directo a un
                    archivo .mp3 (los links de YouTube o Spotify no se reproducen).
                  </div>
                )}
              </div>

              {/* Galería protegida con miniaturas */}
              <div className="border rounded p-3 mb-3 bg-light">
                <div className="fw-semibold mb-1">Fotos de galería</div>
                <p className="small text-muted mb-2">
                  Tocá «Quitar» para eliminar una foto de la invitación o pegá un
                  enlace externo opcional.
                </p>
                {editGalleryImages.length > 0 && (
                  <div className="row g-2 mb-3">
                    {editGalleryImages.map((url, index) => (
                      <div className="col-4 col-sm-3 col-md-2" key={url}>
                        <div className="ratio ratio-1x1 position-relative host-gallery-thumb">
                          <img
                            src={getPublicAssetUrl(url)}
                            alt={`Foto ${index + 1} de la galería`}
                            className="w-100 h-100 object-fit-cover rounded"
                            loading="lazy"
                          />
                          <button
                            type="button"
                            className="btn btn-light btn-sm position-absolute top-0 end-0 m-1 request-gallery-remove"
                            aria-label={`Quitar foto ${index + 1}`}
                            onClick={() => handleRemoveGalleryImage(url)}
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="input-group input-group-sm">
                  <input
                    type="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="form-control"
                    placeholder="Agregar enlace de foto (https://...)"
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={handleAddGalleryUrl}
                  >
                    Agregar
                  </button>
                </div>
              </div>

              {/* Ubicaciones con horarios */}
              <div className="border rounded p-3 mb-3 bg-light">
                <div className="fw-semibold mb-2">Ubicaciones y horarios</div>
                <div className="row g-2 mb-2">
                  <div className="col-md-5">
                    <input
                      type="text"
                      className="form-control"
                      placeholder={locationLabels.firstAddress}
                      value={ceremonyAddress}
                      onChange={(e) => setCeremonyAddress(e.target.value)}
                    />
                  </div>
                  <div className="col-md-2">
                    <input
                      type="time"
                      className="form-control"
                      aria-label={`Horario ${locationLabels.firstTitle}`}
                      value={ceremonyTime}
                      onChange={(e) => setCeremonyTime(e.target.value)}
                    />
                  </div>
                  <div className="col-md-5">
                    <input
                      type="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="form-control"
                      placeholder={locationLabels.firstMap}
                      value={ceremonyMapUrl}
                      onChange={(e) => setCeremonyMapUrl(e.target.value)}
                    />
                  </div>
                </div>
                <div className="row g-2">
                  <div className="col-md-5">
                    <input
                      type="text"
                      className="form-control"
                      placeholder={locationLabels.secondAddress}
                      value={partyAddress}
                      onChange={(e) => setPartyAddress(e.target.value)}
                    />
                  </div>
                  <div className="col-md-2">
                    <input
                      type="time"
                      className="form-control"
                      aria-label={`Horario ${locationLabels.secondTitle}`}
                      value={partyTime}
                      onChange={(e) => setPartyTime(e.target.value)}
                    />
                  </div>
                  <div className="col-md-5">
                    <input
                      type="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="form-control"
                      placeholder={locationLabels.secondMap}
                      value={partyMapUrl}
                      onChange={(e) => setPartyMapUrl(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="border rounded p-3 mb-3 bg-light">
                <div className="form-check form-switch mb-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="hostGiftSwitch"
                    checked={editGiftEnabled}
                    onChange={(e) => setEditGiftEnabled(e.target.checked)}
                  />
                  <label
                    className="form-check-label fw-semibold"
                    htmlFor="hostGiftSwitch"
                  >
                    Mostrar Mesa de regalos
                  </label>
                </div>
                <div className="row g-2">
                  <div className="col-md-4">
                    <input
                      type="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="form-control"
                      placeholder="Alias"
                      value={editGiftAlias}
                      onChange={(e) => setEditGiftAlias(e.target.value)}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="text"
                      inputMode="numeric"
                      className="form-control"
                      placeholder="CBU / CVU"
                      value={editGiftCbu}
                      onChange={(e) => setEditGiftCbu(e.target.value)}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Mensaje de regalo"
                      value={editGiftMessage}
                      onChange={(e) => setEditGiftMessage(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingEdit}
              >
                {savingEdit
                  ? "Guardando..."
                  : invitation.status === "active"
                  ? "Guardar y publicar cambios"
                  : "Guardar cambios en borrador"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
