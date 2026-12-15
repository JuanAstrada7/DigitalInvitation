import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { TEMPLATE_OPTIONS } from "../data/templateThemes";
import {
  getInvitationBySlug,
  getInvitationForHost,
  createAdminInvitation,
  activateInvitation,
  expireInvitation,
  reactivateInvitation,
  archiveInvitation,
  restoreInvitation,
  purgeArchivedInvitation,
  updateOrderStatus,
  listInvitations,
  getAdminToken,
  setAdminToken,
  clearAdminToken,
  clearTokenFromUrl,
} from "../services/api";

const ORIGIN_LABELS = {
  "web-request": "Solicitud web",
  "manual-client": "Cliente manual",
  test: "Prueba",
  demo: "Demo",
  unclassified: "Sin clasificar",
};

const ORDER_STATUS_LABELS = {
  new: "Nuevo pedido",
  in_progress: "En preparación",
  demo_sent: "Demo enviado",
  awaiting_payment: "Esperando pago",
  completed: "Pagado y activado",
  closed: "Cerrado",
  not_applicable: "No aplica",
  unclassified: "Sin clasificar",
};

const ORDER_STATUS_OPTIONS = [
  "new",
  "in_progress",
  "demo_sent",
  "awaiting_payment",
  "completed",
  "closed",
  "unclassified",
];
const ORDERS_PAGE_SIZE = 25;

function getInvitationStatusLabel(status) {
  if (status === "active") return "Activa";
  if (status === "expired") return "Finalizada";
  if (status === "archived") return "Archivada";
  if (status === "purging") return "Eliminación pendiente";
  return "Borrador";
}

function getInvitationStatusClass(status) {
  if (status === "active") return "text-bg-success";
  if (status === "expired") return "text-bg-secondary";
  if (status === "archived") return "text-bg-dark";
  if (status === "purging") return "text-bg-danger";
  return "text-bg-warning text-dark";
}

function getInvitationOriginLabel(invitation) {
  if (isDemoInvitation(invitation)) return ORIGIN_LABELS.demo;
  return ORIGIN_LABELS[invitation.origin] || ORIGIN_LABELS.unclassified;
}

function isDemoInvitation(invitation) {
  return invitation.origin === "demo" || invitation.slug?.startsWith("demo-");
}

function getOrderStatusOptions(invitation) {
  const options =
    invitation.status === "active"
      ? ["completed", "closed"]
      : ORDER_STATUS_OPTIONS.filter((status) => status !== "completed");
  const currentStatus = ORDER_STATUS_LABELS[invitation.orderStatus]
    ? invitation.orderStatus
    : "unclassified";
  if (!options.includes(currentStatus)) {
    options.unshift(currentStatus);
  }
  return options;
}

function buildClientWhatsAppUrl(rawPhone, text = "") {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  const formatted = digits.startsWith("54") ? digits : `549${digits}`;
  return text
    ? `https://wa.me/${formatted}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${formatted}`;
}

export default function Dashboard() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fragmentToken = new URLSearchParams(location.hash.slice(1)).get("token");
  const queryToken = (
    searchParams.get("token") ||
    fragmentToken ||
    ""
  ).trim();
  const actionRef = useRef(null);

  const [selectedSlug, setSelectedSlug] = useState("");
  const [invitation, setInvitation] = useState(null);
  const [loadingInv, setLoadingInv] = useState(false);
  const [activating, setActivating] = useState(false);
  const [changingVisibility, setChangingVisibility] = useState(false);
  const [updatingOrderStatus, setUpdatingOrderStatus] = useState(false);

  const [savedToken, setSavedToken] = useState(() => queryToken || getAdminToken());
  const [adminTokenInput, setAdminTokenInput] = useState(
    () => queryToken || getAdminToken()
  );
  const hasAdminToken = Boolean(savedToken);

  const [ordersList, setOrdersList] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [originFilter, setOriginFilter] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("");
  const [loadingOrders, setLoadingOrders] = useState(
    () => Boolean(queryToken || getAdminToken())
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);

  // Crear borrador (antes del pago)
  const [slug, setSlug] = useState("");
  const [templateId, setTemplateId] = useState("Vintage");
  const [eventType, setEventType] = useState("wedding");
  const [title, setTitle] = useState("");
  const [hostsText, setHostsText] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [dressCode, setDressCode] = useState("Elegante");
  const [cardPrice, setCardPrice] = useState(0);
  const [hostName, setHostName] = useState("");
  const [hostWhatsapp, setHostWhatsapp] = useState("");
  const [draftOrigin, setDraftOrigin] = useState("manual-client");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (queryToken) {
      setAdminToken(queryToken);
      clearTokenFromUrl();
    }
  }, [queryToken]);

  async function fetchAdminOrders(
    tokenToUse = savedToken,
    filter = statusFilter,
    source = originFilter,
    orderStage = orderStatusFilter,
    pageToUse = currentPage
  ) {
    if (!tokenToUse) {
      setOrdersList([]);
      setTotalOrders(0);
      return;
    }
    setLoadingOrders(true);
    try {
      const result = await listInvitations(
        filter,
        tokenToUse,
        source,
        orderStage,
        pageToUse,
        ORDERS_PAGE_SIZE
      );
      const normalized = Array.isArray(result?.items) ? result.items : [];
      setOrdersList(normalized);
      setTotalOrders(Number(result?.total) || 0);
      if (result?.page && result.page !== currentPage) {
        setCurrentPage(result.page);
      }
      if (selectedSlug) {
        const refreshed = normalized.find((i) => i.slug === selectedSlug);
        if (refreshed) setInvitation(refreshed);
      }
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudieron cargar las solicitudes",
        text: err.message,
      });
    } finally {
      setLoadingOrders(false);
    }
  }

  useEffect(() => {
    if (!savedToken) return undefined;

    let active = true;
    async function loadOrders() {
      try {
        const result = await listInvitations(
          statusFilter,
          savedToken,
          originFilter,
          orderStatusFilter,
          currentPage,
          ORDERS_PAGE_SIZE
        );
        if (!active) return;

        const normalized = Array.isArray(result?.items) ? result.items : [];
        setOrdersList(normalized);
        setTotalOrders(Number(result?.total) || 0);
        if (result?.page && result.page !== currentPage) {
          setCurrentPage(result.page);
        }
      } catch (err) {
        if (!active) return;
        Swal.fire({
          icon: "error",
          title: "No se pudieron cargar las solicitudes",
          text: err.message,
        });
      } finally {
        if (active) setLoadingOrders(false);
      }
    }

    void loadOrders();
    return () => {
      active = false;
    };
  }, [savedToken, statusFilter, originFilter, orderStatusFilter, currentPage]);

  async function selectInvitation(targetOrItem, shouldScroll = false) {
    if (targetOrItem && typeof targetOrItem === "object") {
      setSelectedSlug(targetOrItem.slug);
      setInvitation(targetOrItem);
      if (shouldScroll) {
        actionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    const cleanSlug = String(targetOrItem || "").trim().toLowerCase();
    if (!cleanSlug) return;
    setSelectedSlug(cleanSlug);
    setLoadingInv(true);
    try {
      const inv = savedToken
        ? await getInvitationForHost(cleanSlug, savedToken)
        : await getInvitationBySlug(cleanSlug);
      setInvitation(inv);
      if (shouldScroll) {
        actionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch (err) {
      setInvitation(null);
      Swal.fire({
        icon: "error",
        title: "Error al consultar",
        text: err.message,
      });
    } finally {
      setLoadingInv(false);
    }
  }

  function handleSaveAdminToken(e) {
    e.preventDefault();
    const clean = adminTokenInput.trim();
    if (!clean) return;
    setAdminToken(clean);
    setSavedToken(clean);
    setTotalOrders(0);
    setLoadingOrders(true);
    Swal.fire({
      icon: "success",
      title: "Token guardado",
      text: "Bandeja de administración habilitada.",
      timer: 1200,
      showConfirmButton: false,
    });
  }

  function handleClearAdminToken() {
    clearAdminToken();
    setSavedToken("");
    setAdminTokenInput("");
    setOrdersList([]);
    setTotalOrders(0);
    setLoadingOrders(false);
    setInvitation(null);
  }

  async function handleCreateDraft(e) {
    e.preventDefault();
    if (!slug.trim() || !title.trim() || !eventDate) {
      Swal.fire({
        icon: "warning",
        title: "Datos incompletos",
        text: "Completá slug, título y fecha del evento.",
      });
      return;
    }

    const payload = {
      slug: slug.trim().toLowerCase(),
      templateId,
      hostContact: {
        name: hostName.trim(),
        whatsapp: hostWhatsapp.trim(),
      },
      origin: draftOrigin,
      eventData: {
        eventType,
        title: title.trim(),
        hosts: hostsText
          .split("&")
          .map((h) => h.trim())
          .filter(Boolean),
        eventDate: new Date(eventDate).toISOString(),
        dressCode: dressCode.trim() || "Elegante",
        cardPrice: Number(cardPrice) || 0,
      },
    };

    setCreating(true);
    try {
      const res = await createAdminInvitation(payload);
      const createdInv = res.invitation || res;
      setInvitation(createdInv);
      setSelectedSlug(createdInv.slug);

      const hostLink = createdInv.hostToken
        ? `${window.location.origin}/panel/${createdInv.slug}#token=${encodeURIComponent(createdInv.hostToken)}`
        : `${window.location.origin}/panel/${createdInv.slug}`;

      Swal.fire({
        icon: "success",
        title: "Borrador creado",
        html: `
          <p class="mb-2">Demo listo para revisar antes de cobrar.</p>
          <p class="small text-muted mb-0">Link del anfitrión: <code>${hostLink}</code></p>
        `,
      });

      setSlug("");
      setTitle("");
      setHostsText("");
      setEventDate("");
      setHostName("");
      setHostWhatsapp("");
      await fetchAdminOrders(savedToken, statusFilter, originFilter);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo crear el borrador",
        text: err.message,
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleActivate(targetSlug = invitation?.slug) {
    if (!targetSlug) return;
    setActivating(true);
    try {
      const res = await activateInvitation(targetSlug);
      const updated = res.invitation || { ...invitation, status: "active" };
      if (invitation?.slug === targetSlug) {
        setInvitation(updated);
      }
      await fetchAdminOrders(savedToken, statusFilter);
      Swal.fire({
        icon: "success",
        title: "Invitación activada",
        text: `/${targetSlug} ya está activa para compartir.`,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo activar",
        text: err.message,
      });
    } finally {
      setActivating(false);
    }
  }

  async function handleFinalizeInvitation(targetSlug) {
    const result = await Swal.fire({
      icon: "warning",
      title: "¿Finalizar esta invitación?",
      text: "Se desactivarán el enlace público y las nuevas confirmaciones. Los datos y las confirmaciones existentes se conservan; podés reactivarla después.",
      showCancelButton: true,
      confirmButtonText: "Finalizar invitación",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#6c757d",
    });
    if (!result.isConfirmed) return;

    setChangingVisibility(true);
    try {
      const response = await expireInvitation(targetSlug);
      if (invitation?.slug === targetSlug) {
        setInvitation(response.invitation);
      }
      await fetchAdminOrders(
        savedToken,
        statusFilter,
        originFilter,
        orderStatusFilter
      );
      Swal.fire({
        icon: "success",
        title: "Invitación finalizada",
        text: "El enlace público quedó desactivado; la información se conservó.",
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo finalizar la invitación",
        text: err.message,
      });
    } finally {
      setChangingVisibility(false);
    }
  }

  async function handleReactivateInvitation(targetSlug) {
    const result = await Swal.fire({
      icon: "question",
      title: "¿Reactivar esta invitación?",
      text: "El enlace público volverá a estar disponible y podrá recibir confirmaciones.",
      showCancelButton: true,
      confirmButtonText: "Reactivar invitación",
      cancelButtonText: "Cancelar",
    });
    if (!result.isConfirmed) return;

    setChangingVisibility(true);
    try {
      const response = await reactivateInvitation(targetSlug);
      if (invitation?.slug === targetSlug) {
        setInvitation(response.invitation);
      }
      await fetchAdminOrders(
        savedToken,
        statusFilter,
        originFilter,
        orderStatusFilter
      );
      Swal.fire({
        icon: "success",
        title: "Invitación reactivada",
        text: `/${targetSlug} vuelve a estar disponible.`,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo reactivar la invitación",
        text: err.message,
      });
    } finally {
      setChangingVisibility(false);
    }
  }

  async function handleArchive(target) {
    const result = await Swal.fire({
      icon: "warning",
      title: "¿Archivar este borrador?",
      text: "Dejará de aparecer entre los pedidos activos y no podrá abrirse públicamente. Podés restaurarlo después.",
      showCancelButton: true,
      confirmButtonText: "Archivar borrador",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#6c757d",
    });
    if (!result.isConfirmed) return;

    try {
      const response = await archiveInvitation(target.slug);
      if (invitation?.slug === target.slug) {
        setInvitation(response.invitation);
      }
      await fetchAdminOrders(savedToken, statusFilter, originFilter);
      Swal.fire({
        icon: "success",
        title: "Borrador archivado",
        text: "Podés encontrarlo en el filtro Archivadas y restaurarlo cuando quieras.",
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo archivar",
        text: err.message,
      });
    }
  }

  async function handleRestore(target) {
    try {
      const response = await restoreInvitation(target.slug);
      if (invitation?.slug === target.slug) {
        setInvitation(response.invitation);
      }
      await fetchAdminOrders(savedToken, statusFilter, originFilter);
      Swal.fire({
        icon: "success",
        title: "Borrador restaurado",
        text: "Volvió a la bandeja de borradores.",
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo restaurar",
        text: err.message,
      });
    }
  }

  async function handlePurge(target) {
    const result = await Swal.fire({
      icon: "warning",
      title:
        target.status === "purging"
          ? "¿Reintentar el borrado?"
          : "¿Eliminar definitivamente este borrador?",
      text: "Esta acción no se puede deshacer. Solo se eliminan borradores archivados, no pagados y sin confirmaciones vinculadas.",
      showCancelButton: true,
      confirmButtonText: "Eliminar definitivamente",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#b02a37",
    });
    if (!result.isConfirmed) return;

    try {
      await purgeArchivedInvitation(target.slug);
      if (invitation?.slug === target.slug) {
        setInvitation(null);
        setSelectedSlug("");
      }
      await fetchAdminOrders(
        savedToken,
        statusFilter,
        originFilter,
        orderStatusFilter
      );
      Swal.fire({
        icon: "success",
        title: "Borrador eliminado",
        text: "Se eliminaron sus datos y las fotos asociadas.",
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo completar el borrado",
        text: err.message,
      });
      await fetchAdminOrders(
        savedToken,
        statusFilter,
        originFilter,
        orderStatusFilter
      );
    }
  }

  async function handleOrderStatusChange(orderStatus) {
    if (!invitation?.slug) return;
    if (orderStatus === "closed") {
      const result = await Swal.fire({
        icon: "question",
        title: "¿Cerrar el seguimiento de este pedido?",
        text: "La invitación no se eliminará ni cambiará de estado.",
        showCancelButton: true,
        confirmButtonText: "Cerrar pedido",
        cancelButtonText: "Seguir abierto",
      });
      if (!result.isConfirmed) return;
    }

    setUpdatingOrderStatus(true);
    try {
      const updated = await updateOrderStatus(invitation.slug, orderStatus);
      setInvitation(updated);
      await fetchAdminOrders(
        savedToken,
        statusFilter,
        originFilter,
        orderStatusFilter
      );
      Swal.fire({
        icon: "success",
        title: "Seguimiento actualizado",
        timer: 1100,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo actualizar el seguimiento",
        text: err.message,
      });
    } finally {
      setUpdatingOrderStatus(false);
    }
  }

  function copyHostPanelLink(inv) {
    if (!inv?.slug) return;
    const tokenPart = inv.hostToken
      ? `#token=${encodeURIComponent(inv.hostToken)}`
      : "";
    const url = `${window.location.origin}/panel/${inv.slug}${tokenPart}`;
    navigator.clipboard?.writeText(url);
    Swal.fire({
      icon: "success",
      title: "Link del anfitrión copiado",
      text: url,
      timer: 1800,
      showConfirmButton: false,
    });
  }

  const selectedWaUrl = invitation?.hostContact?.whatsapp
    ? buildClientWhatsAppUrl(
        invitation.hostContact.whatsapp,
        `¡Hola ${invitation.hostContact?.name || ""}! ${
          invitation.status === "active"
            ? "Ya está lista tu invitación"
            : "Ya tenemos listo el demo de tu invitación"
        } (${
          invitation.eventData?.title || invitation.slug
        }): ${window.location.origin}/${invitation.slug}`
      )
    : "";

  return (
    <div className="app-surface py-5">
      <div className="container">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
          <div>
            <h1 className="h3 mb-1">Administración de Pedidos e Invitaciones</h1>
            <p className="text-muted mb-0">
              Revisá solicitudes, creá borradores, activá tras el pago y compartí el panel al cliente
            </p>
          </div>
          <Link to="/" className="btn btn-outline-dark btn-sm">
            Ver catálogo
          </Link>
        </div>

        {/* Token de administrador */}
        <div className="card border-0 shadow-sm p-4 mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <h2 className="h6 mb-0">Acceso de administrador</h2>
            <span
              className={`badge ${
                hasAdminToken ? "text-bg-success" : "text-bg-warning text-dark"
              }`}
            >
              {hasAdminToken ? "ADMIN_TOKEN activo" : "Sin clave"}
            </span>
          </div>
          <form className="row g-2 align-items-center" onSubmit={handleSaveAdminToken}>
            <div className="col-sm-7 col-md-8">
              <input
                type="password"
                className="form-control"
                placeholder="Ingresá ADMIN_TOKEN..."
                value={adminTokenInput}
                onChange={(e) => setAdminTokenInput(e.target.value)}
              />
            </div>
            <div className="col-sm-5 col-md-4 d-flex gap-2">
              <button type="submit" className="btn btn-dark flex-fill">
                Guardar clave
              </button>
              {hasAdminToken && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={handleClearAdminToken}
                >
                  Salir
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Bandeja de pedidos */}
        {hasAdminToken && (
          <div className="card border-0 shadow-sm p-4 mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h2 className="h5 mb-0">
                  Bandeja de pedidos e invitaciones ({totalOrders})
                </h2>
                {loadingOrders && (
                  <small className="text-muted">Actualizando...</small>
                )}
              </div>

              <div className="d-flex flex-wrap gap-1">
                <button
                  type="button"
                  className={`btn btn-sm ${
                    statusFilter === "all" ? "btn-dark" : "btn-outline-dark"
                  }`}
                  onClick={() => {
                    setLoadingOrders(true);
                    setStatusFilter("all");
                    setCurrentPage(1);
                  }}
                >
                  Todas
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    statusFilter === "draft" ? "btn-dark" : "btn-outline-dark"
                  }`}
                  onClick={() => {
                    setLoadingOrders(true);
                    setStatusFilter("draft");
                    setCurrentPage(1);
                  }}
                >
                  Borradores
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    statusFilter === "active" ? "btn-dark" : "btn-outline-dark"
                  }`}
                  onClick={() => {
                    setLoadingOrders(true);
                    setStatusFilter("active");
                    setCurrentPage(1);
                  }}
                >
                  Activas
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    statusFilter === "expired" ? "btn-dark" : "btn-outline-dark"
                  }`}
                  onClick={() => {
                    setLoadingOrders(true);
                    setStatusFilter("expired");
                    setCurrentPage(1);
                  }}
                >
                  Finalizadas
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    statusFilter === "archived"
                      ? "btn-dark"
                      : "btn-outline-dark"
                  }`}
                  onClick={() => {
                    setLoadingOrders(true);
                    setStatusFilter("archived");
                    setCurrentPage(1);
                  }}
                >
                  Archivadas
                </button>
              </div>
            </div>

            <div className="row g-2 mb-3">
              <div className="col-sm-6 col-md-4">
                <label className="form-label small mb-1" htmlFor="origin-filter">
                  Origen
                </label>
                <select
                  id="origin-filter"
                  className="form-select form-select-sm"
                  value={originFilter}
                  onChange={(e) => {
                    setLoadingOrders(true);
                    setOriginFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="">Todos los orígenes</option>
                  {Object.entries(ORIGIN_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-sm-6 col-md-4">
                <label
                  className="form-label small mb-1"
                  htmlFor="order-status-filter"
                >
                  Seguimiento del pedido
                </label>
                <select
                  id="order-status-filter"
                  className="form-select form-select-sm"
                  value={orderStatusFilter}
                  onChange={(e) => {
                    setLoadingOrders(true);
                    setOrderStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="">Todas las etapas</option>
                  {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {ordersList.length === 0 ? (
              <p className="text-muted mb-0">
                No hay solicitudes para mostrar en este filtro.
              </p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Evento</th>
                      <th>Cliente</th>
                      <th>WhatsApp</th>
                      <th>Origen</th>
                      <th>Invitación</th>
                      <th>Seguimiento</th>
                      <th className="text-end">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordersList.map((item) => {
                      const waLink = buildClientWhatsAppUrl(
                        item.hostContact?.whatsapp
                      );
                      return (
                        <tr key={item._id || item.slug}>
                          <td>
                            <div className="fw-semibold">
                              {item.eventData?.title || item.slug}
                            </div>
                            <small className="text-muted">
                              /{item.slug} • {item.templateId}
                            </small>
                          </td>
                          <td>{item.hostContact?.name || "—"}</td>
                          <td>
                            {waLink ? (
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-success text-decoration-none fw-semibold"
                              >
                                {item.hostContact.whatsapp} ↗
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>
                            <span className="badge text-bg-light border text-dark">
                              {getInvitationOriginLabel(item)}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`badge ${getInvitationStatusClass(
                                item.status
                              )}`}
                            >
                              {getInvitationStatusLabel(item.status)}
                            </span>
                          </td>
                          <td>
                            <span className="badge text-bg-light border text-dark">
                              {ORDER_STATUS_LABELS[item.orderStatus] ||
                                ORDER_STATUS_LABELS.unclassified}
                            </span>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex flex-wrap gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-dark"
                                onClick={() => selectInvitation(item, true)}
                              >
                                Ver ficha
                              </button>
                              {item.status === "draft" && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary"
                                  onClick={() => handleArchive(item)}
                                >
                                  Archivar
                                </button>
                              )}
                              {item.status === "archived" && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-success"
                                    onClick={() => handleRestore(item)}
                                  >
                                    Restaurar
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger"
                                    onClick={() => handlePurge(item)}
                                  >
                                    Eliminar definitivamente
                                  </button>
                                </>
                              )}
                              {item.status === "purging" && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handlePurge(item)}
                                >
                                  Reintentar borrado
                                </button>
                              )}
                              {["draft", "active", "expired"].includes(
                                item.status
                              ) && (
                                <Link
                                  to={`/panel/${item.slug}${
                                    item.hostToken
                                      ? `#token=${encodeURIComponent(item.hostToken)}`
                                      : ""
                                  }`}
                                  className="btn btn-sm btn-outline-primary"
                                >
                                  Panel cliente
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {totalOrders > ORDERS_PAGE_SIZE && (
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
                <small className="text-muted">
                  Mostrando {(currentPage - 1) * ORDERS_PAGE_SIZE + 1}–
                  {Math.min(currentPage * ORDERS_PAGE_SIZE, totalOrders)} de{" "}
                  {totalOrders}
                </small>
                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-dark"
                    disabled={currentPage <= 1 || loadingOrders}
                    onClick={() => {
                      setLoadingOrders(true);
                      setCurrentPage((page) => page - 1);
                    }}
                  >
                    Anterior
                  </button>
                  <small>
                    Página {currentPage} de{" "}
                    {Math.max(1, Math.ceil(totalOrders / ORDERS_PAGE_SIZE))}
                  </small>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-dark"
                    disabled={
                      currentPage >=
                        Math.ceil(totalOrders / ORDERS_PAGE_SIZE) ||
                      loadingOrders
                    }
                    onClick={() => {
                      setLoadingOrders(true);
                      setCurrentPage((page) => page + 1);
                    }}
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Ficha rápida del pedido seleccionado */}
        {invitation && (
          <div ref={actionRef} className="card border-0 shadow-sm p-4 mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <span
                  className={`badge me-2 ${getInvitationStatusClass(
                    invitation.status
                  )}`}
                >
                  {getInvitationStatusLabel(invitation.status)}
                </span>
                <span className="badge text-bg-light border text-dark me-2">
                  {getInvitationOriginLabel(invitation)}
                </span>
                <strong>{invitation.eventData?.title || invitation.slug}</strong>{" "}
                <span className="text-muted small">
                  (/{invitation.slug} • {invitation.templateId})
                </span>
              </div>

              <div className="d-flex flex-wrap gap-2">
                {selectedWaUrl &&
                  ["draft", "active"].includes(invitation.status) && (
                    <a
                      href={selectedWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-success btn-sm"
                    >
                      {invitation.status === "active"
                        ? "Enviar invitación por WhatsApp"
                        : "Enviar demo por WhatsApp"}
                    </a>
                  )}
                {invitation.status === "draft" && hasAdminToken && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={activating}
                    onClick={() => handleActivate(invitation.slug)}
                  >
                    {activating ? "Activando..." : "Activar tras pago"}
                  </button>
                )}
                {invitation.status === "active" &&
                  hasAdminToken &&
                  !isDemoInvitation(invitation) && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      disabled={changingVisibility}
                      onClick={() =>
                        handleFinalizeInvitation(invitation.slug)
                      }
                    >
                      {changingVisibility
                        ? "Finalizando..."
                        : "Finalizar invitación"}
                    </button>
                  )}
                {invitation.status === "expired" &&
                  hasAdminToken &&
                  !isDemoInvitation(invitation) && (
                    <button
                      type="button"
                      className="btn btn-outline-success btn-sm"
                      disabled={changingVisibility}
                      onClick={() =>
                        handleReactivateInvitation(invitation.slug)
                      }
                    >
                      {changingVisibility
                        ? "Reactivando..."
                        : "Reactivar invitación"}
                    </button>
                  )}
                {invitation.status === "draft" && hasAdminToken && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => handleArchive(invitation)}
                  >
                    Archivar borrador
                  </button>
                )}
                {invitation.status === "archived" && hasAdminToken && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline-success btn-sm"
                      onClick={() => handleRestore(invitation)}
                    >
                      Restaurar borrador
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => handlePurge(invitation)}
                    >
                      Eliminar definitivamente
                    </button>
                  </>
                )}
                {invitation.status === "purging" && hasAdminToken && (
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => handlePurge(invitation)}
                  >
                    Reintentar borrado
                  </button>
                )}
                {["draft", "active", "expired"].includes(
                  invitation.status
                ) && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => copyHostPanelLink(invitation)}
                    >
                      Copiar link anfitrión
                    </button>
                    {["draft", "active"].includes(invitation.status) && (
                      <Link
                        to={`/${invitation.slug}`}
                        className="btn btn-dark btn-sm"
                      >
                        Abrir demo / invitación
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>

            {hasAdminToken &&
              !["test", "demo"].includes(invitation.origin) &&
              !isDemoInvitation(invitation) &&
              !["archived", "purging"].includes(invitation.status) && (
                <div className="mt-3 pt-3 border-top">
                  <label
                    className="form-label small fw-semibold"
                    htmlFor="order-status-control"
                  >
                    Seguimiento del pedido
                  </label>
                  <select
                    id="order-status-control"
                    className="form-select form-select-sm"
                    value={
                      ORDER_STATUS_LABELS[invitation.orderStatus]
                        ? invitation.orderStatus
                        : "unclassified"
                    }
                    disabled={updatingOrderStatus}
                    onChange={(e) => handleOrderStatusChange(e.target.value)}
                  >
                    {getOrderStatusOptions(invitation).map((status) => (
                      <option key={status} value={status}>
                        {ORDER_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                  <small className="text-muted">
                    Este seguimiento describe el pedido y es independiente de si
                    la invitación está en borrador o activa; cerrarlo no desactiva
                    el enlace público.
                  </small>
                </div>
              )}

            {(invitation.productionNotes?.musicReference ||
              invitation.productionNotes?.photosReference) && (
              <div className="mt-3 pt-3 border-top small">
                <div className="fw-semibold text-muted mb-1">
                  Notas de armado del cliente:
                </div>
                {invitation.productionNotes?.musicReference && (
                  <div>
                    <strong>Música:</strong>{" "}
                    {invitation.productionNotes.musicReference}
                  </div>
                )}
                {invitation.productionNotes?.photosReference && (
                  <div>
                    <strong>Fotos / Drive:</strong>{" "}
                    {invitation.productionNotes.photosReference}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Crear borrador rápido */}
        {hasAdminToken ? (
          <div className="card border-0 shadow-sm p-4">
            <h2 className="h5 mb-2">Crear borrador manual</h2>
            <p className="small text-muted mb-3">
              Elegí si es para un cliente o una prueba. Ambos quedan guardados en
              la bandeja y podés archivarlos después.
            </p>
            <form onSubmit={handleCreateDraft}>
            <div className="mb-3">
              <label className="form-label" htmlFor="draft-origin">
                Este borrador es para
              </label>
              <select
                id="draft-origin"
                className="form-select"
                value={draftOrigin}
                onChange={(e) => setDraftOrigin(e.target.value)}
              >
                <option value="manual-client">Un cliente</option>
                <option value="test">Una prueba</option>
              </select>
            </div>
            <div className="row g-3 mb-3">
              <div className="col-md-4">
                <label className="form-label">Slug *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ej. boda-camila-y-tomas"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label">Plantilla</label>
                <select
                  className="form-select"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  {TEMPLATE_OPTIONS.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label">Tipo de evento</label>
                <select
                  className="form-select"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                >
                  <option value="wedding">Casamiento</option>
                  <option value="quinceanera">15 Años</option>
                  <option value="communion">Comunión / Bautismo</option>
                  <option value="birthday">Cumpleaños / Otro</option>
                </select>
              </div>
            </div>

            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <label className="form-label">Título del evento *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ej. Boda Camila & Tomás"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Anfitriones (separados por &)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ej. Camila & Tomás"
                  value={hostsText}
                  onChange={(e) => setHostsText(e.target.value)}
                />
              </div>
            </div>

            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <label className="form-label">Fecha y hora *</label>
                <input
                  type="datetime-local"
                  className="form-control"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label">Dress Code</label>
                <input
                  type="text"
                  className="form-control"
                  value={dressCode}
                  onChange={(e) => setDressCode(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label">Valor tarjeta ($)</label>
                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={cardPrice}
                  onChange={(e) => setCardPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-md-6">
                <label className="form-label">Nombre del cliente</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ej. Camila"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">WhatsApp del cliente</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ej. 5493510000000"
                  value={hostWhatsapp}
                  onChange={(e) => setHostWhatsapp(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-dark"
              disabled={creating || loadingInv}
            >
              {creating ? "Creando borrador..." : "Crear borrador"}
            </button>
            </form>
          </div>
        ) : (
          <p className="text-muted small">
            Ingresá la clave de administrador para crear borradores manuales.
          </p>
        )}
      </div>
    </div>
  );
}