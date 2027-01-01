import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { CATALOG_MODELS } from "../data/catalogModels";
import { copyTextToClipboard } from "../utils/clipboard";
import { CopyIcon, WhatsAppIcon } from "../components/ActionIcons";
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
  setInvitationPaymentAmount,
  listInvitations,
  createPaymentPreference,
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

function isDemoInvitation(invitation) {
  return invitation.origin === "demo" || invitation.slug?.startsWith("demo-");
}

function getInvitationOriginLabel(invitation) {
  if (isDemoInvitation(invitation)) return ORIGIN_LABELS.demo;
  return ORIGIN_LABELS[invitation.origin] || ORIGIN_LABELS.unclassified;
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

function parseHostsList(rawHosts) {
  return String(rawHosts || "")
    .split(/\s*(?:&|,|\s+y\s+|\s+e\s+)\s*/i)
    .map((host) => host.trim())
    .filter(Boolean);
}

function buildClientWhatsAppUrl(rawPhone, text = "") {
  let digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (!digits.startsWith("54")) {
    digits = digits.replace(/^0+/, "");
    digits = `549${digits}`;
  }
  return text
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${digits}`;
}

function formatEventDate(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildHostPanelUrl(inv) {
  if (!inv?.slug) return "";
  const tokenPart = inv.hostToken
    ? `#token=${encodeURIComponent(inv.hostToken)}`
    : "";
  return `${window.location.origin}/panel/${inv.slug}${tokenPart}`;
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
  const [paymentAmountDraft, setPaymentAmountDraft] = useState(null);
  const [savingPaymentAmount, setSavingPaymentAmount] = useState(false);
  const [creatingPaymentLink, setCreatingPaymentLink] = useState(false);
  const [paymentLink, setPaymentLink] = useState("");

  const [savedToken, setSavedToken] = useState(() => queryToken || getAdminToken());
  const [adminTokenInput, setAdminTokenInput] = useState(
    () => queryToken || getAdminToken()
  );
  const hasAdminToken = Boolean(savedToken);

  const [ordersList, setOrdersList] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [originFilter, setOriginFilter] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingOrders, setLoadingOrders] = useState(
    () => Boolean(queryToken || getAdminToken())
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const paymentAmountInput =
    paymentAmountDraft?.slug === invitation?.slug &&
    paymentAmountDraft?.savedAmount === String(invitation?.paymentAmount ?? "")
      ? paymentAmountDraft.value
      : invitation?.paymentAmount == null
      ? ""
      : String(invitation.paymentAmount);

  // Crear borrador manual (usando los 11 modelos reales de CATALOG_MODELS)
  const [slug, setSlug] = useState("");
  const [selectedModelId, setSelectedModelId] = useState(CATALOG_MODELS[0].id);
  const [eventType, setEventType] = useState(CATALOG_MODELS[0].eventType);
  const [title, setTitle] = useState("");
  const [hostsText, setHostsText] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [dressCode, setDressCode] = useState("Elegante");
  const [cardPrice, setCardPrice] = useState(0);
  const [hostName, setHostName] = useState("");
  const [hostWhatsapp, setHostWhatsapp] = useState("");
  const [draftOrigin, setDraftOrigin] = useState("manual-client");
  const [creating, setCreating] = useState(false);

  const selectedDraftModel =
    CATALOG_MODELS.find((model) => model.id === selectedModelId) ||
    CATALOG_MODELS[0];

  useEffect(() => {
    if (queryToken) {
      setAdminToken(queryToken);
      clearTokenFromUrl();
    }
  }, [queryToken]);

  async function fetchAdminOrders({
    tokenToUse = savedToken,
    filter = statusFilter,
    source = originFilter,
    orderStage = orderStatusFilter,
    pageToUse = currentPage,
  } = {}) {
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
      if (result?.page && result.page !== pageToUse) {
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

  const filteredOrdersList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ordersList;
    return ordersList.filter((item) => {
      const haystacks = [
        item.slug,
        item.eventData?.title,
        item.hostContact?.name,
        item.hostContact?.whatsapp,
        item.templateId,
      ];
      return haystacks.some((val) => String(val || "").toLowerCase().includes(q));
    });
  }, [ordersList, searchQuery]);

  const pageSummaryCounts = useMemo(() => {
    return ordersList.reduce(
      (acc, item) => {
        if (item.status === "draft") acc.drafts += 1;
        if (item.status === "active") acc.active += 1;
        if (item.orderStatus === "new") acc.newOrders += 1;
        return acc;
      },
      { drafts: 0, active: 0, newOrders: 0 }
    );
  }, [ordersList]);

  const hasActiveFilters = Boolean(
    statusFilter !== "all" || originFilter || orderStatusFilter || searchQuery.trim()
  );

  function resetAllFilters() {
    setLoadingOrders(true);
    setStatusFilter("all");
    setOriginFilter("");
    setOrderStatusFilter("");
    setSearchQuery("");
    setCurrentPage(1);
  }

  async function selectInvitation(targetOrItem, shouldScroll = false) {
    setPaymentAmountDraft(null);
    setPaymentLink("");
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
      title: "Clave guardada",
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
    setSelectedSlug("");
    setPaymentLink("");
    setPaymentAmountDraft(null);
  }

  async function copyHostPanelLink(inv) {
    const url = buildHostPanelUrl(inv);
    if (!url) return;
    const copied = await copyTextToClipboard(url);
    if (copied) {
      Swal.fire({
        icon: "success",
        title: "Link del anfitrión copiado",
        text: url,
        timer: 1800,
        showConfirmButton: false,
      });
    } else {
      Swal.fire({
        icon: "info",
        title: "Copiá el enlace manualmente",
        text: url,
      });
    }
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
      templateId: selectedDraftModel.templateId,
      hostContact: {
        name: hostName.trim(),
        whatsapp: hostWhatsapp.trim(),
      },
      origin: draftOrigin,
      eventData: {
        eventType,
        title: title.trim(),
        hosts: parseHostsList(hostsText),
        eventDate: new Date(eventDate).toISOString(),
        dressCode: dressCode.trim() || "Elegante",
        cardPrice: Number(cardPrice) || 0,
        coverImage: selectedDraftModel.coverImage || "",
        cardBackgroundImage: selectedDraftModel.cardBackgroundImage || "",
      },
    };

    setCreating(true);
    try {
      const res = await createAdminInvitation(payload);
      const createdInv = res.invitation || res;
      setPaymentLink("");
      setPaymentAmountDraft(null);
      setInvitation(createdInv);
      setSelectedSlug(createdInv.slug);

      const hostLink = buildHostPanelUrl(createdInv);

      const result = await Swal.fire({
        icon: "success",
        title: "Borrador creado",
        text: `Demo listo para revisar (${createdInv.slug}). Link del anfitrión: ${hostLink}`,
        showCancelButton: true,
        confirmButtonText: "Copiar link anfitrión",
        cancelButtonText: "Cerrar",
      });
      if (result.isConfirmed) {
        await copyHostPanelLink(createdInv);
      }

      setSlug("");
      setTitle("");
      setHostsText("");
      setEventDate("");
      setHostName("");
      setHostWhatsapp("");
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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
      await fetchAdminOrders();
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

  async function handleSavePaymentAmount(e) {
    e.preventDefault();
    if (!invitation?.slug) return;

    setSavingPaymentAmount(true);
    setPaymentLink("");
    try {
      const updated = await setInvitationPaymentAmount(
        invitation.slug,
        Number(paymentAmountInput)
      );
      setInvitation(updated);
      await fetchAdminOrders();
      Swal.fire({
        icon: "success",
        title: "Importe acordado guardado",
        timer: 1100,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo guardar el importe",
        text: err.message,
      });
    } finally {
      setSavingPaymentAmount(false);
    }
  }

  async function handleGeneratePaymentLink() {
    if (!invitation?.slug) return;

    setCreatingPaymentLink(true);
    try {
      const preference = await createPaymentPreference(invitation.slug);
      const checkoutUrl = preference.initPoint || preference.sandboxInitPoint;
      if (!checkoutUrl) {
        throw new Error("Mercado Pago no devolvió un enlace de pago.");
      }
      setPaymentLink(checkoutUrl);
      setInvitation((current) =>
        current
          ? {
              ...current,
              paymentAmountLockedAt:
                preference.paymentAmountLockedAt || new Date().toISOString(),
            }
          : current
      );
      await fetchAdminOrders();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo generar el enlace de pago",
        text: err.message,
      });
    } finally {
      setCreatingPaymentLink(false);
    }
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
  const quoteWhatsAppUrl =
    paymentLink && invitation?.hostContact?.whatsapp
      ? buildClientWhatsAppUrl(
          invitation.hostContact.whatsapp,
          `¡Hola ${invitation.hostContact?.name || ""}! Te compartimos la cotización acordada para ${
            invitation.eventData?.title || invitation.slug
          }: ${new Intl.NumberFormat("es-AR", {
            style: "currency",
            currency: "ARS",
            maximumFractionDigits: 2,
          }).format(Number(invitation.paymentAmount))}. Podés completar el pago de forma segura en Mercado Pago: ${paymentLink}`
        )
      : "";

  const selectedLocations = invitation?.locations || {};
  const locationEntries = Object.entries(selectedLocations).filter(
    ([, loc]) => loc && (loc.address || loc.time || loc.title)
  );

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
            <span className="badge rounded-pill panel-role-badge d-none d-sm-inline-flex">
              Admin
            </span>
            <Link to="/" className="btn btn-outline-dark btn-sm">
              Ver catálogo
            </Link>
          </div>
        </div>
      </nav>

      <main className="container py-4 py-lg-5">
        <header className="mb-4 d-flex flex-wrap justify-content-between align-items-end gap-3">
          <div>
            <span className="catalog-section-kicker">Panel interno</span>
            <h1 className="h3 fw-bold mb-1">
              Administración de Pedidos e Invitaciones
            </h1>
            <p className="text-muted mb-0">
              Revisá solicitudes, creá borradores, activá tras el pago y compartí
              el panel al cliente.
            </p>
          </div>

          {hasAdminToken && (
            <div className="panel-session-bar d-inline-flex align-items-center gap-2">
              <span className="badge rounded-pill text-bg-success">
                Sesión admin activa
              </span>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={handleClearAdminToken}
              >
                Salir
              </button>
            </div>
          )}
        </header>

        {/* Acceso cuando no hay token */}
        {!hasAdminToken && (
          <div className="card border shadow-sm p-4 mb-4 request-section">
            <h2 className="h6 fw-bold mb-1">Acceso de administrador</h2>
            <p className="small text-muted mb-3">
              Ingresá tu clave `ADMIN_TOKEN` para gestionar pedidos e invitaciones.
            </p>
            <form className="row g-2 align-items-center" onSubmit={handleSaveAdminToken}>
              <div className="col-sm-8 col-md-9">
                <input
                  type="password"
                  className="form-control"
                  placeholder="Ingresá ADMIN_TOKEN..."
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={adminTokenInput}
                  onChange={(e) => setAdminTokenInput(e.target.value)}
                />
              </div>
              <div className="col-sm-4 col-md-3 d-grid">
                <button type="submit" className="btn btn-primary">
                  Ingresar
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Resumen rápido */}
        {hasAdminToken && (
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card">
                <div className="small text-muted">Total en filtro</div>
                <div className="fs-3 fw-bold panel-kpi-value">{totalOrders}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card">
                <div className="small text-muted">Nuevos (pág.)</div>
                <div className="fs-3 fw-bold text-primary">
                  {pageSummaryCounts.newOrders}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card">
                <div className="small text-muted">Borradores (pág.)</div>
                <div className="fs-3 fw-bold text-warning-emphasis">
                  {pageSummaryCounts.drafts}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card border shadow-sm p-3 text-center panel-kpi-card">
                <div className="small text-muted">Activas (pág.)</div>
                <div className="fs-3 fw-bold text-success">
                  {pageSummaryCounts.active}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bandeja de pedidos */}
        {hasAdminToken && (
          <div className="card border shadow-sm p-3 p-md-4 mb-4 request-section">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h2 className="h5 fw-bold mb-0">
                  Bandeja de pedidos e invitaciones ({totalOrders})
                </h2>
                {loadingOrders && (
                  <small className="text-muted">Actualizando...</small>
                )}
              </div>

              <div className="d-flex flex-wrap gap-1 align-items-center">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary me-1"
                  disabled={loadingOrders}
                  onClick={() => fetchAdminOrders()}
                >
                  ↻ Refrescar
                </button>
                {[
                  { id: "all", label: "Todas" },
                  { id: "draft", label: "Borradores" },
                  { id: "active", label: "Activas" },
                  { id: "expired", label: "Finalizadas" },
                  { id: "archived", label: "Archivadas" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`btn btn-sm catalog-category-filter ${
                      statusFilter === tab.id
                        ? "catalog-category-filter--active"
                        : ""
                    }`}
                    onClick={() => {
                      setLoadingOrders(true);
                      setStatusFilter(tab.id);
                      setCurrentPage(1);
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="row g-2 mb-3 align-items-end">
              <div className="col-md-4">
                <label className="form-label small mb-1" htmlFor="admin-search">
                  Buscar (evento, cliente, slug o WhatsApp)
                </label>
                <input
                  id="admin-search"
                  type="search"
                  className="form-control form-control-sm"
                  placeholder="Ej. Camila, boda-..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="col-sm-6 col-md-3">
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
              <div className="col-sm-6 col-md-3">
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
              <div className="col-md-2 d-grid">
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={resetAllFilters}
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            </div>

            {searchQuery.trim() && totalOrders > ORDERS_PAGE_SIZE && (
              <p className="small text-muted mb-2">
                La búsqueda filtra sobre los resultados de esta página ({ordersList.length}).
              </p>
            )}

            {filteredOrdersList.length === 0 ? (
              <p className="text-muted mb-0">
                No hay solicitudes para mostrar con estos filtros.
              </p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0 panel-table">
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
                    {filteredOrdersList.map((item) => {
                      const waLink = buildClientWhatsAppUrl(
                        item.hostContact?.whatsapp
                      );
                      const isSelected = selectedSlug === item.slug;
                      return (
                        <tr
                          key={item._id || item.slug}
                          className={isSelected ? "panel-table__row--selected" : ""}
                        >
                          <td data-label="Evento">
                            <div className="fw-semibold">
                              {item.eventData?.title || item.slug}
                            </div>
                            <small className="text-muted">
                              /{item.slug} • {item.templateId}
                            </small>
                          </td>
                          <td data-label="Cliente">
                            {item.hostContact?.name || "—"}
                          </td>
                          <td data-label="WhatsApp">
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
                          <td data-label="Origen">
                            <span className="badge text-bg-light border text-dark">
                              {getInvitationOriginLabel(item)}
                            </span>
                          </td>
                          <td data-label="Invitación">
                            <span
                              className={`badge ${getInvitationStatusClass(
                                item.status
                              )}`}
                            >
                              {getInvitationStatusLabel(item.status)}
                            </span>
                          </td>
                          <td data-label="Seguimiento">
                            <span className="badge text-bg-light border text-dark">
                              {ORDER_STATUS_LABELS[item.orderStatus] ||
                                ORDER_STATUS_LABELS.unclassified}
                            </span>
                          </td>
                          <td data-label="Acciones" className="text-end">
                            <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-dark"
                                onClick={() => selectInvitation(item, true)}
                              >
                                Ver ficha
                              </button>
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
                              {item.status === "archived" && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-success"
                                  onClick={() => handleRestore(item)}
                                >
                                  Restaurar
                                </button>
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

        {/* Ficha completa del pedido seleccionado */}
        {invitation && (
          <div ref={actionRef} className="card border shadow-sm p-3 p-md-4 mb-4 request-section">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
              <div>
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <span
                    className={`badge ${getInvitationStatusClass(
                      invitation.status
                    )}`}
                  >
                    {getInvitationStatusLabel(invitation.status)}
                  </span>
                  <span className="badge text-bg-light border text-dark">
                    {getInvitationOriginLabel(invitation)}
                  </span>
                  <span className="badge text-bg-light border text-dark">
                    {invitation.templateId}
                  </span>
                </div>
                <h2 className="h5 fw-bold mb-0">
                  {invitation.eventData?.title || invitation.slug}
                </h2>
                <small className="text-muted">/{invitation.slug}</small>
              </div>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => {
                  setInvitation(null);
                  setSelectedSlug("");
                }}
              >
                Cerrar ficha
              </button>
            </div>

            {/* Datos operativos completos del pedido */}
            <div className="panel-detail-grid row g-2 small mb-3">
              <div className="col-sm-6 col-lg-3">
                <div className="panel-detail-item">
                  <span className="text-muted d-block">Cliente</span>
                  <strong>{invitation.hostContact?.name || "—"}</strong>
                </div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="panel-detail-item">
                  <span className="text-muted d-block">WhatsApp</span>
                  {selectedWaUrl ? (
                    <a
                      href={selectedWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-success fw-semibold text-decoration-none"
                    >
                      {invitation.hostContact.whatsapp} ↗
                    </a>
                  ) : (
                    <strong>—</strong>
                  )}
                </div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="panel-detail-item">
                  <span className="text-muted d-block">Fecha y hora</span>
                  <strong>{formatEventDate(invitation.eventData?.eventDate)}</strong>
                </div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="panel-detail-item">
                  <span className="text-muted d-block">Dress code / Tarjeta</span>
                  <strong>
                    {invitation.eventData?.dressCode || "Elegante"}
                    {Number(invitation.eventData?.cardPrice) > 0
                      ? ` • $${Number(invitation.eventData.cardPrice).toLocaleString("es-AR")}`
                      : ""}
                  </strong>
                </div>
              </div>
              {locationEntries.length > 0 && (
                <div className="col-12">
                  <div className="panel-detail-item">
                    <span className="text-muted d-block mb-1">Ubicaciones</span>
                    {locationEntries.map(([key, loc]) => (
                      <div key={key}>
                        <strong>{loc.title || key}:</strong>{" "}
                        {loc.address || "Dirección pendiente"}
                        {loc.time ? ` (${loc.time} hs)` : ""}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {invitation.giftRegistry?.enabled && (
                <div className="col-12">
                  <div className="panel-detail-item">
                    <span className="text-muted d-block mb-1">Mesa de regalos</span>
                    {invitation.giftRegistry.alias && (
                      <div>
                        <strong>Alias:</strong> {invitation.giftRegistry.alias}
                      </div>
                    )}
                    {invitation.giftRegistry.cbu && (
                      <div>
                        <strong>CBU / CVU:</strong> {invitation.giftRegistry.cbu}
                      </div>
                    )}
                    {invitation.giftRegistry.message && (
                      <div className="text-muted">
                        {invitation.giftRegistry.message}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {(invitation.productionNotes?.musicReference ||
              invitation.productionNotes?.photosReference) && (
              <div className="panel-detail-item small mb-3">
                <div className="fw-semibold text-muted mb-1">
                  Notas de armado del cliente
                </div>
                {invitation.productionNotes?.musicReference && (
                  <div>
                    <strong>Música:</strong>{" "}
                    {invitation.productionNotes.musicReference}
                  </div>
                )}
                {invitation.productionNotes?.photosReference && (
                  <div>
                    <strong>Notas / Fotos:</strong>{" "}
                    {invitation.productionNotes.photosReference}
                  </div>
                )}
              </div>
            )}

            {hasAdminToken &&
              invitation.status === "draft" &&
              !invitation.isPaid &&
              invitation.origin !== "test" &&
              !isDemoInvitation(invitation) && (
                <section className="alert alert-info mb-3" aria-labelledby="payment-quote-title">
                  <h3 id="payment-quote-title" className="h6 fw-bold">
                    Cotización y pago
                  </h3>
                  <p className="small mb-3">
                    Guardá el importe que acordaste con el cliente. Después
                    generá el enlace de Mercado Pago para enviárselo.
                  </p>
                  <form
                    className="row g-2 align-items-end"
                    onSubmit={handleSavePaymentAmount}
                  >
                    <div className="col-sm-6 col-md-4">
                      <label
                        className="form-label small fw-semibold"
                        htmlFor="agreed-payment-amount"
                      >
                        Importe acordado (ARS)
                      </label>
                      <input
                        id="agreed-payment-amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        inputMode="decimal"
                        className="form-control"
                        value={paymentAmountInput}
                        disabled={
                          savingPaymentAmount ||
                          Boolean(invitation.paymentAmountLockedAt)
                        }
                        onChange={(e) =>
                          setPaymentAmountDraft({
                            slug: invitation.slug,
                            savedAmount: String(invitation.paymentAmount ?? ""),
                            value: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    {!invitation.paymentAmountLockedAt && (
                      <div className="col-auto">
                        <button
                          type="submit"
                          className="btn btn-outline-primary"
                          disabled={savingPaymentAmount || !paymentAmountInput}
                        >
                          {savingPaymentAmount
                            ? "Guardando..."
                            : "Guardar importe"}
                        </button>
                      </div>
                    )}
                  </form>
                  {invitation.paymentAmountLockedAt && (
                    <p className="small text-muted mt-2 mb-0">
                      El importe quedó bloqueado al generar el primer enlace de
                      pago para evitar diferencias en una compra pendiente.
                    </p>
                  )}
                  {Number(invitation.paymentAmount) > 0 && (
                    <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
                      <strong>
                        Cotización:{" "}
                        {new Intl.NumberFormat("es-AR", {
                          style: "currency",
                          currency: "ARS",
                          maximumFractionDigits: 2,
                        }).format(Number(invitation.paymentAmount))}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={
                          creatingPaymentLink ||
                          savingPaymentAmount ||
                          Number(invitation.paymentAmount) <= 0 ||
                          Number(paymentAmountInput) !==
                            Number(invitation.paymentAmount)
                        }
                        onClick={handleGeneratePaymentLink}
                      >
                        {creatingPaymentLink
                          ? "Generando enlace..."
                          : paymentLink
                          ? "Generar otro enlace"
                          : "Generar enlace de Mercado Pago"}
                      </button>
                      {paymentLink && (
                        <>
                          <a
                            href={paymentLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline-primary btn-sm"
                          >
                            Abrir enlace
                          </a>
                          {quoteWhatsAppUrl && (
                            <a
                              href={quoteWhatsAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-outline-success btn-sm"
                            >
                              Enviar cotización por WhatsApp
                            </a>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </section>
              )}

            {/* Acciones principales */}
            <div className="d-flex flex-wrap gap-2 pt-3 border-top">
              {selectedWaUrl &&
                ["draft", "active"].includes(invitation.status) && (
                  <a
                    href={selectedWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-success btn-sm d-inline-flex align-items-center gap-1"
                  >
                    <WhatsAppIcon />
                    {invitation.status === "active"
                      ? "Enviar invitación"
                      : "Enviar demo"}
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
              {["draft", "active", "expired"].includes(invitation.status) && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                    onClick={() => copyHostPanelLink(invitation)}
                  >
                    <CopyIcon />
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

            {/* Seguimiento del pedido */}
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
                    Es independiente de si la invitación está en borrador o activa;
                    cerrarlo no desactiva el enlace público.
                  </small>
                </div>
              )}

            {/* Acciones de ciclo de vida / destructivas separadas */}
            {hasAdminToken && (
              <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top">
                {invitation.status === "active" && !isDemoInvitation(invitation) && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={changingVisibility}
                    onClick={() => handleFinalizeInvitation(invitation.slug)}
                  >
                    {changingVisibility ? "Finalizando..." : "Finalizar invitación"}
                  </button>
                )}
                {invitation.status === "expired" && !isDemoInvitation(invitation) && (
                  <button
                    type="button"
                    className="btn btn-outline-success btn-sm"
                    disabled={changingVisibility}
                    onClick={() => handleReactivateInvitation(invitation.slug)}
                  >
                    {changingVisibility ? "Reactivando..." : "Reactivar invitación"}
                  </button>
                )}
                {invitation.status === "draft" && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => handleArchive(invitation)}
                  >
                    Archivar borrador
                  </button>
                )}
                {invitation.status === "archived" && (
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
                {invitation.status === "purging" && (
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => handlePurge(invitation)}
                  >
                    Reintentar borrado
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Crear borrador manual */}
        {hasAdminToken && (
          <div className="card border shadow-sm p-3 p-md-4 request-section">
            <h2 className="h5 fw-bold mb-1">Crear borrador manual</h2>
            <p className="small text-muted mb-3">
              Elegí un modelo real para conservar su portada y fondo. Podés
              archivarlo o eliminarlo después si es de prueba.
            </p>
            <form onSubmit={handleCreateDraft}>
              <div className="row g-3 mb-3">
                <div className="col-md-4">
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
                <div className="col-md-4">
                  <label className="form-label" htmlFor="draft-model">
                    Modelo
                  </label>
                  <select
                    id="draft-model"
                    className="form-select"
                    value={selectedModelId}
                    onChange={(e) => {
                      const nextModel = CATALOG_MODELS.find(
                        (model) => model.id === e.target.value
                      );
                      setSelectedModelId(e.target.value);
                      if (nextModel) setEventType(nextModel.eventType);
                    }}
                  >
                    {CATALOG_MODELS.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name} ({model.categoryLabel} • {model.templateId})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="draft-event-type">
                    Tipo de evento
                  </label>
                  <select
                    id="draft-event-type"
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
                <div className="col-md-4">
                  <label className="form-label" htmlFor="draft-slug">
                    Slug *
                  </label>
                  <input
                    id="draft-slug"
                    type="text"
                    className="form-control"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Ej. boda-camila-y-tomas"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="draft-title">
                    Título del evento *
                  </label>
                  <input
                    id="draft-title"
                    type="text"
                    className="form-control"
                    placeholder="Ej. Boda Camila & Tomás"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="draft-hosts">
                    Anfitriones
                  </label>
                  <input
                    id="draft-hosts"
                    type="text"
                    className="form-control"
                    placeholder="Ej. Camila y Tomás"
                    value={hostsText}
                    onChange={(e) => setHostsText(e.target.value)}
                  />
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="draft-date">
                    Fecha y hora *
                  </label>
                  <input
                    id="draft-date"
                    type="datetime-local"
                    className="form-control"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="draft-dress">
                    Dress Code
                  </label>
                  <input
                    id="draft-dress"
                    type="text"
                    className="form-control"
                    value={dressCode}
                    onChange={(e) => setDressCode(e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="draft-price">
                    Valor tarjeta ($)
                  </label>
                  <input
                    id="draft-price"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    className="form-control"
                    value={cardPrice}
                    onChange={(e) => setCardPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="draft-host-name">
                    Nombre del cliente
                  </label>
                  <input
                    id="draft-host-name"
                    type="text"
                    className="form-control"
                    placeholder="Ej. Camila"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="draft-host-wa">
                    WhatsApp del cliente
                  </label>
                  <input
                    id="draft-host-wa"
                    type="tel"
                    className="form-control"
                    placeholder="Ej. 351 123 4567"
                    value={hostWhatsapp}
                    onChange={(e) => setHostWhatsapp(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={creating || loadingInv}
              >
                {creating ? "Creando borrador..." : "Crear borrador"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
