const API_URL = import.meta.env.DEV ? "" : (import.meta.env.VITE_API_URL ?? "");
const TOKEN_STORAGE_KEY = "invitaciones_admin_token";

export function getAdminToken() {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
}

export function setAdminToken(token) {
  if (token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
  } else {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function clearAdminToken() {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function clearTokenFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("token");

  const hashParams = new URLSearchParams(url.hash.slice(1));
  if (hashParams.has("token")) {
    hashParams.delete("token");
    url.hash = hashParams.toString();
  }

  window.history.replaceState(
    window.history.state,
    "",
    `${url.pathname}${url.search}${url.hash}`
  );
}

async function request(path, options = {}) {
  const { headers, requiresAuth = false, hostToken = "", ...restOptions } = options;
  const authHeaders = {};
  const token = (hostToken || getAdminToken()).trim();
  const isFormData =
    typeof FormData !== "undefined" && restOptions.body instanceof FormData;

  if (requiresAuth && token) {
    authHeaders.Authorization = `Bearer ${token}`;
    authHeaders["x-host-token"] = token;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...restOptions,
    headers: {
      ...(restOptions.body != null && !isFormData
        ? { "Content-Type": "application/json" }
        : {}),
      ...authHeaders,
      ...headers,
    },
  });

  let data = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  }

  if (!res.ok) {
    const fallbackMessage =
      res.status === 401
        ? "Sesión no autorizada. Ingresá tu clave o token de anfitrión."
        : res.status === 403
        ? "Acción no permitida para el estado actual de la invitación."
        : res.status === 404
        ? "Recurso no encontrado"
        : `Error HTTP ${res.status}`;
    throw new Error(data?.message || fallbackMessage);
  }

  return data;
}

export function getInvitationBySlug(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}`);
}

export function getInvitationForHost(slug, token = "") {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(
    `/api/invitations/${encodeURIComponent(cleanSlug)}/manage`,
    {
      requiresAuth: true,
      hostToken: token,
    }
  );
}

function createInvitationRequest(path, payload, images, requiresAuth = false) {
  const galleryFiles = images?.galleryImages || [];
  if (images?.coverImage || galleryFiles.length > 0) {
    const body = new FormData();
    body.append("payload", JSON.stringify(payload));
    if (images.coverImage) {
      body.append("coverImage", images.coverImage, images.coverImage.name);
    }
    galleryFiles.forEach((file) => {
      body.append("galleryImages", file, file.name);
    });

    return request(path, {
      method: "POST",
      body,
      requiresAuth,
    });
  }

  return request(path, {
    method: "POST",
    body: JSON.stringify(payload),
    requiresAuth,
  });
}

// Público: crea la invitación como borrador ('draft') antes de pagar
export function createInvitation(payload, images = null) {
  return createInvitationRequest("/api/invitations", payload, images);
}

// Protegido: crea un borrador manual desde el panel de administración
export function createAdminInvitation(payload, images = null) {
  return createInvitationRequest(
    "/api/invitations/admin",
    payload,
    images,
    true
  );
}

export function getPublicAssetUrl(url) {
  const cleanUrl = String(url || "").trim();
  if (!cleanUrl.startsWith("/api/images/")) {
    return cleanUrl;
  }

  return `${API_URL.replace(/\/+$/, "")}${cleanUrl}`;
}

// Activa una invitación tras confirmar el pago (requiere ADMIN_TOKEN)
export function activateInvitation(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}/activate`, {
    method: "PATCH",
    requiresAuth: true,
  });
}

export function expireInvitation(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}/expire`, {
    method: "PATCH",
    requiresAuth: true,
  });
}

export function reactivateInvitation(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}/reactivate`, {
    method: "PATCH",
    requiresAuth: true,
  });
}

export function archiveInvitation(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}/archive`, {
    method: "PATCH",
    requiresAuth: true,
  });
}

export function restoreInvitation(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}/restore`, {
    method: "PATCH",
    requiresAuth: true,
  });
}

export function purgeArchivedInvitation(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}`, {
    method: "DELETE",
    requiresAuth: true,
  });
}

export function updateOrderStatus(slug, orderStatus) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(
    `/api/invitations/${encodeURIComponent(cleanSlug)}/order-status`,
    {
      method: "PATCH",
      requiresAuth: true,
      body: JSON.stringify({ orderStatus }),
    }
  );
}

export function setInvitationPaymentAmount(slug, paymentAmount) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(
    `/api/invitations/${encodeURIComponent(cleanSlug)}/payment-amount`,
    {
      method: "PATCH",
      requiresAuth: true,
      body: JSON.stringify({ paymentAmount }),
    }
  );
}

// Actualiza datos de la invitación (requiere hostToken o ADMIN_TOKEN)
export function updateInvitation(slug, payload, token = "") {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(`/api/invitations/${encodeURIComponent(cleanSlug)}`, {
    method: "PUT",
    requiresAuth: true,
    hostToken: token,
    body: JSON.stringify(payload),
  });
}

// Público: registra confirmación RSVP en la colección Guest (solo si está activa)
export function createGuestRsvp(payload) {
  return request("/api/guests", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Protegido: obtiene invitados y resumen de asistencia/pagos del anfitrión
export function getGuestsBySlug(slug, token = "") {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  const activeToken = (token || getAdminToken()).trim();
  return request(`/api/guests/${encodeURIComponent(cleanSlug)}`, {
    requiresAuth: true,
    hostToken: activeToken,
  });
}

// Protegido: actualiza estado de pago de tarjeta de un invitado
export function updateGuestPayment(slug, guestId, paymentPayload, token = "") {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return request(
    `/api/guests/${encodeURIComponent(cleanSlug)}/${encodeURIComponent(guestId)}/payment`,
    {
      method: "PATCH",
      requiresAuth: true,
      hostToken: token,
      body: JSON.stringify(paymentPayload),
    }
  );
}

// URL directa para descargar CSV compatible con Excel
export function getGuestsExportUrl(slug) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  return `${API_URL}/api/guests/${encodeURIComponent(cleanSlug)}/export`;
}

export { API_URL };

// Protegido: lista solicitudes e invitaciones (requiere ADMIN_TOKEN)
export function listInvitations(
  status = "",
  adminToken = "",
  origin = "",
  orderStatus = "",
  page = 1,
  pageSize = 25
) {
  const queryParams = new URLSearchParams();
  if (status) queryParams.set("status", status);
  if (origin) queryParams.set("origin", origin);
  if (orderStatus) queryParams.set("orderStatus", orderStatus);
  queryParams.set("page", String(page));
  queryParams.set("pageSize", String(pageSize));
  const query = queryParams.toString() ? `?${queryParams.toString()}` : "";
  const activeToken = (adminToken || getAdminToken()).trim();

  return request(`/api/invitations${query}`, {
    requiresAuth: true,
    hostToken: activeToken,
    headers: activeToken ? { "x-admin-token": activeToken } : {},
  });
}

export function createPaymentPreference(slug) {
  return request("/api/payments/create-preference", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify({ slug }),
  });
}