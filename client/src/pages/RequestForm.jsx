import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { createInvitation, createPaymentPreference } from "../services/api";
import {
  CATALOG_MODELS,
  EVENT_CATEGORIES,
  buildWhatsAppOrderUrl,
} from "../data/catalogModels";
import { CopyIcon, WhatsAppIcon } from "../components/ActionIcons";
import { copyTextToClipboard } from "../utils/clipboard";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 3;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const FORM_EVENT_TYPES = EVENT_CATEGORIES.filter((cat) => cat.id !== "all");

const EVENT_COPY = {
  wedding: {
    label: "Casamiento",
    titlePlaceholder: "Ej. Nos Casamos • Camila & Tomás",
    hostsPlaceholder: "Ej. Camila & Tomás",
    hostsHelp: "Separá los nombres con &, «y» o coma para generar el monograma.",
    welcomePlaceholder:
      "Ej. Queremos compartir con ustedes este día tan especial...",
    firstLocationLabel: "Ceremonia / Iglesia",
    firstLocationPlaceholder: "Ej. Iglesia Sagrado Corazón, Av. Colón 123, Córdoba",
    secondLocationLabel: "Salón / Fiesta",
    secondLocationPlaceholder: "Ej. Quinta Los Álamos, Camino a Carlos Paz km 5",
    showCardPrice: true,
  },
  quinceanera: {
    label: "15 Años",
    titlePlaceholder: "Ej. Mis 15 • Valentina",
    hostsPlaceholder: "Ej. Valentina",
    hostsHelp: "Nombre de quien festeja (se usa en la portada y el monograma).",
    welcomePlaceholder:
      "Ej. Quiero compartir con vos una noche inolvidable...",
    firstLocationLabel: "Recepción / Ceremonia previa",
    firstLocationPlaceholder: "Ej. Iglesia o punto de encuentro, dirección y ciudad",
    secondLocationLabel: "Salón / Fiesta",
    secondLocationPlaceholder: "Ej. Salón Imperial, Av. Rafael Núñez 4500, Córdoba",
    showCardPrice: true,
  },
  communion: {
    label: "Comunión y Bautismo",
    titlePlaceholder: "Ej. Mi Primera Comunión • Martina",
    hostsPlaceholder: "Ej. Martina",
    hostsHelp: "Nombre de la protagonista o el protagonista del evento.",
    welcomePlaceholder:
      "Ej. Nos alegra invitarte a compartir este momento tan especial en familia...",
    firstLocationLabel: "Iglesia / Ceremonia",
    firstLocationPlaceholder: "Ej. Parroquia Nuestra Señora, dirección y ciudad",
    secondLocationLabel: "Almuerzo / Festejo",
    secondLocationPlaceholder: "Ej. Salón Familiar o domicilio, dirección y ciudad",
    showCardPrice: false,
  },
  birthday: {
    label: "Cumpleaños",
    titlePlaceholder: "Ej. ¡Festejamos mis 30!",
    hostsPlaceholder: "Ej. Mateo",
    hostsHelp: "Nombre de quien cumple años.",
    welcomePlaceholder:
      "Ej. ¡Vení a celebrar conmigo! Va a ser una noche genial...",
    firstLocationLabel: "Encuentro previo",
    firstLocationPlaceholder: "Ej. Punto de encuentro o actividad previa (opcional)",
    secondLocationLabel: "Lugar del festejo",
    secondLocationPlaceholder: "Ej. Salón, bar o casa, dirección y ciudad",
    showCardPrice: false,
  },
};

function getEventCopy(eventType) {
  return EVENT_COPY[eventType] || EVENT_COPY.wedding;
}

function generateSlugFromTitle(title) {
  const base = String(title || "evento")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 35);
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${base || "invitacion"}-${suffix}`;
}

function parseHostsList(rawHosts) {
  return String(rawHosts || "")
    .split(/\s*(?:&|,|\s+y\s+|\s+e\s+)\s*/i)
    .map((host) => host.trim())
    .filter(Boolean);
}

function isHeicFile(file) {
  const type = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function getImageFileError(file) {
  if (isHeicFile(file)) {
    return "Ese archivo está en formato HEIC (típico de iPhone). Elegí la foto desde la Fototeca o convertila a JPG, PNG o WebP.";
  }
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    return "Usá una imagen JPG, PNG o WebP.";
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "Cada foto puede pesar hasta 5 MB.";
  }
  return "";
}

function getImageFileKey(file) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function isDirectMp3Url(url) {
  return /^https?:\/\/.*\.mp3(\?.*)?$/i.test(url);
}

function findInitialModel(templateParam, eventParam) {
  const normalizedTemplate = String(templateParam || "").trim().toLowerCase();
  const normalizedEvent = String(eventParam || "").trim().toLowerCase();

  if (normalizedTemplate && normalizedEvent) {
    const exactMatch = CATALOG_MODELS.find(
      (model) =>
        model.templateId.toLowerCase() === normalizedTemplate &&
        model.eventType.toLowerCase() === normalizedEvent
    );
    if (exactMatch) return exactMatch;
  }

  if (normalizedTemplate) {
    const templateMatch = CATALOG_MODELS.find(
      (model) => model.templateId.toLowerCase() === normalizedTemplate
    );
    if (templateMatch) return templateMatch;
  }

  if (normalizedEvent) {
    const eventMatch = CATALOG_MODELS.find(
      (model) => model.eventType.toLowerCase() === normalizedEvent
    );
    if (eventMatch) return eventMatch;
  }

  return CATALOG_MODELS[0];
}

function countDigits(value) {
  return String(value || "").replace(/\D/g, "").length;
}

function formatPreviewDate(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleString("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function RequestBrandNavbar() {
  return (
    <nav className="navbar bg-white py-2 sticky-top catalog-navbar">
      <div className="container d-flex justify-content-between align-items-center gap-2">
        <Link className="navbar-brand" to="/" aria-label="Chin Chin Digital — Volver al catálogo">
          <img
            src="/assets/brand/Logo2.png"
            alt="Chin Chin Digital Invitaciones"
            className="catalog-navbar__logo"
          />
        </Link>
        <Link to="/" className="btn btn-outline-dark btn-sm">
          ← Volver al catálogo
        </Link>
      </div>
    </nav>
  );
}

export default function RequestForm() {
  const [searchParams] = useSearchParams();
  const hasExplicitModelParam = Boolean(searchParams.get("modelo"));

  const initialModel = useMemo(
    () => findInitialModel(searchParams.get("modelo"), searchParams.get("evento")),
    [searchParams]
  );

  const [selectedModelId, setSelectedModelId] = useState(initialModel.id);
  const [eventType, setEventType] = useState(initialModel.eventType);
  const [title, setTitle] = useState("");
  const [hostsText, setHostsText] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [dressCode, setDressCode] = useState("Elegante");
  const [cardPrice, setCardPrice] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");

  const [ceremonyPlace, setCeremonyPlace] = useState("");
  const [ceremonyTime, setCeremonyTime] = useState("");
  const [partyPlace, setPartyPlace] = useState("");
  const [partyTime, setPartyTime] = useState("");

  const [musicReference, setMusicReference] = useState("");
  const [productionNotesText, setProductionNotesText] = useState("");
  const [coverSource, setCoverSource] = useState("model");
  const [coverImageFile, setCoverImageFile] = useState(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
  const [galleryImageFiles, setGalleryImageFiles] = useState([]);
  const [giftAlias, setGiftAlias] = useState("");
  const [giftCbu, setGiftCbu] = useState("");
  const [giftMessage, setGiftMessage] = useState("");

  const [hostName, setHostName] = useState("");
  const [hostWhatsapp, setHostWhatsapp] = useState("");
  const [payingWithMp, setPayingWithMp] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const paymentStatus = searchParams.get("payment");
  const paymentSlug = searchParams.get("slug");

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const coverPreviewUrlRef = useRef("");
  const galleryPreviewUrlsRef = useRef(new Set());
  const galleryImageSequenceRef = useRef(0);
  const coverInputRef = useRef(null);

  const selectedModel =
    CATALOG_MODELS.find((model) => model.id === selectedModelId) ||
    CATALOG_MODELS.find((model) => model.eventType === eventType) ||
    CATALOG_MODELS[0];
  const templateId = selectedModel.templateId;
  const eventCopy = getEventCopy(eventType);

  const categoryModels = useMemo(
    () => CATALOG_MODELS.filter((model) => model.eventType === eventType),
    [eventType]
  );

  const isDarkPreview = selectedModel.bgPreview?.toLowerCase() === "#18141c";
  const activeCoverPreview =
    coverSource === "personal" ? coverPreviewUrl : selectedModel.coverImage;
  const trimmedMusicReference = musicReference.trim();
  const hasDirectMp3 = isDirectMp3Url(trimmedMusicReference);

  useEffect(
    () => () => {
      if (coverPreviewUrlRef.current) {
        URL.revokeObjectURL(coverPreviewUrlRef.current);
      }
      galleryPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    []
  );

  function clearFieldError(fieldName) {
    setFieldErrors((current) => {
      if (!current[fieldName]) return current;
      const next = { ...current };
      delete next[fieldName];
      return next;
    });
  }

  function handleSelectEventType(nextEventType) {
    setEventType(nextEventType);
    const matchesCategory = CATALOG_MODELS.filter(
      (model) => model.eventType === nextEventType
    );
    if (matchesCategory.length === 0) return;
    const stillValid = matchesCategory.some((model) => model.id === selectedModelId);
    if (!stillValid) {
      const sameTemplate = matchesCategory.find(
        (model) => model.templateId === selectedModel.templateId
      );
      setSelectedModelId((sameTemplate || matchesCategory[0]).id);
    }
  }

  function handleSelectModel(model) {
    setSelectedModelId(model.id);
    setEventType(model.eventType);
  }

  function handleCoverFileChange(event) {
    const file = event.currentTarget.files?.[0] || null;
    event.currentTarget.value = "";
    if (!file) return;

    const fileError = getImageFileError(file);
    if (fileError) {
      Swal.fire({
        icon: "warning",
        title: "No se pudo agregar la portada",
        text: fileError,
      });
      return;
    }

    if (coverPreviewUrlRef.current) {
      URL.revokeObjectURL(coverPreviewUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    coverPreviewUrlRef.current = previewUrl;
    setCoverImageFile(file);
    setCoverPreviewUrl(previewUrl);
    setCoverSource("personal");
    clearFieldError("coverImage");
  }

  function handleGalleryFilesChange(event) {
    const files = Array.from(event.currentTarget.files || []);
    event.currentTarget.value = "";
    if (files.length === 0) return;

    if (galleryImageFiles.length + files.length > MAX_GALLERY_IMAGES) {
      Swal.fire({
        icon: "warning",
        title: "La galería admite hasta tres fotos",
        text: `Ya seleccionaste ${galleryImageFiles.length}. Quitá alguna o elegí menos archivos.`,
      });
      return;
    }

    const invalidFile = files.find((file) => getImageFileError(file));
    if (invalidFile) {
      Swal.fire({
        icon: "warning",
        title: "No se pudieron agregar las fotos",
        text: getImageFileError(invalidFile),
      });
      return;
    }

    const existingImageKeys = new Set(
      galleryImageFiles.map((image) => getImageFileKey(image.file))
    );
    if (coverSource === "personal" && coverImageFile) {
      existingImageKeys.add(getImageFileKey(coverImageFile));
    }
    const hasDuplicate = files.some((file) => {
      const fileKey = getImageFileKey(file);
      if (existingImageKeys.has(fileKey)) return true;
      existingImageKeys.add(fileKey);
      return false;
    });
    if (hasDuplicate) {
      Swal.fire({
        icon: "warning",
        title: "Elegí fotos diferentes",
        text: "La portada no se repite en la galería y no se pueden agregar fotos duplicadas.",
      });
      return;
    }

    const addedImages = files.map((file) => ({
      id: `gallery-preview-${galleryImageSequenceRef.current++}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    addedImages.forEach((image) =>
      galleryPreviewUrlsRef.current.add(image.previewUrl)
    );
    setGalleryImageFiles((currentImages) => [...currentImages, ...addedImages]);
  }

  function removeGalleryImage(imageId) {
    const image = galleryImageFiles.find((item) => item.id === imageId);
    if (!image) return;

    URL.revokeObjectURL(image.previewUrl);
    galleryPreviewUrlsRef.current.delete(image.previewUrl);
    setGalleryImageFiles((currentImages) =>
      currentImages.filter((item) => item.id !== imageId)
    );
  }

  function selectModelCover() {
    if (coverPreviewUrlRef.current) {
      URL.revokeObjectURL(coverPreviewUrlRef.current);
      coverPreviewUrlRef.current = "";
    }
    setCoverSource("model");
    setCoverImageFile(null);
    setCoverPreviewUrl("");
    clearFieldError("coverImage");
  }

  function validateForm() {
    const errors = {};

    if (!title.trim()) {
      errors.title = "Escribí el título principal de la invitación.";
    }
    if (!eventDate) {
      errors.eventDate = "Indicá la fecha y hora del evento.";
    }
    if (coverSource === "personal" && !coverImageFile) {
      errors.coverImage = "Subí una foto propia o elegí la portada del modelo.";
    }
    if (!hostName.trim()) {
      errors.hostName = "Indicá tu nombre para poder contactarte.";
    }
    if (!hostWhatsapp.trim()) {
      errors.hostWhatsapp = "Indicá tu número de WhatsApp.";
    } else if (countDigits(hostWhatsapp) < 8) {
      errors.hostWhatsapp = "Revisá el número: ingresá al menos 8 dígitos.";
    }
    if (eventCopy.showCardPrice && cardPrice !== "") {
      const parsedPrice = Number(cardPrice);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        errors.cardPrice = "Ingresá un valor mayor o igual a 0.";
      }
    }

    return errors;
  }

  function focusFirstError(errors) {
    const fieldOrder = [
      ["title", "request-title"],
      ["eventDate", "request-event-date"],
      ["cardPrice", "request-card-price"],
      ["coverImage", "cover-source-personal"],
      ["hostName", "request-host-name"],
      ["hostWhatsapp", "request-host-whatsapp"],
    ];

    const firstMatch = fieldOrder.find(([key]) => Boolean(errors[key]));
    if (!firstMatch) return;
    const element = document.getElementById(firstMatch[1]);
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    element.focus({ preventScroll: true });
  }

  async function handleCopy(text, label) {
    if (!text) return;
    const copied = await copyTextToClipboard(text);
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
        title: "Copiá manualmente",
        text: `${label}: ${text}`,
      });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstError(errors);
      return;
    }

    const generatedSlug = generateSlugFromTitle(title);

    const locations = {};
    if (ceremonyPlace.trim() || ceremonyTime.trim()) {
      locations.ceremony = {
        title: eventCopy.firstLocationLabel,
        address: ceremonyPlace.trim(),
        ...(ceremonyTime.trim() ? { time: ceremonyTime.trim() } : {}),
      };
    }
    if (partyPlace.trim() || partyTime.trim()) {
      locations.party = {
        title: eventCopy.secondLocationLabel,
        address: partyPlace.trim(),
        ...(partyTime.trim() ? { time: partyTime.trim() } : {}),
      };
    }

    const trimmedAlias = giftAlias.trim();
    const trimmedCbu = giftCbu.trim();
    const trimmedGiftMessage = giftMessage.trim();
    const numericCardPrice =
      eventCopy.showCardPrice && cardPrice !== "" ? Number(cardPrice) : 0;

    const payload = {
      slug: generatedSlug,
      templateId,
      hostContact: {
        name: hostName.trim(),
        whatsapp: hostWhatsapp.trim(),
      },
      eventData: {
        eventType,
        title: title.trim(),
        hosts: parseHostsList(hostsText),
        eventDate: new Date(eventDate).toISOString(),
        dressCode: dressCode.trim() || "Elegante",
        welcomeMessage: welcomeMessage.trim(),
        musicUrl: hasDirectMp3 ? trimmedMusicReference : "",
        coverImage: coverSource === "model" ? selectedModel.coverImage : "",
        cardBackgroundImage: selectedModel.cardBackgroundImage || "",
        galleryImages: [],
        cardPrice: Number.isFinite(numericCardPrice) ? numericCardPrice : 0,
      },
      productionNotes: {
        musicReference: musicReference.trim(),
        photosReference: productionNotesText.trim(),
      },
      locations,
      giftRegistry: {
        enabled: Boolean(trimmedAlias || trimmedCbu || trimmedGiftMessage),
        alias: trimmedAlias,
        cbu: trimmedCbu,
        message: trimmedGiftMessage,
      },
    };

    setSubmitting(true);
    try {
      const res = await createInvitation(payload, {
        coverImage: coverSource === "personal" ? coverImageFile : null,
        galleryImages: galleryImageFiles.map((image) => image.file),
      });
      const inv = res.invitation || res;
      setCreatedOrder(inv);
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });

      Swal.fire({
        icon: "success",
        title: "¡Solicitud recibida!",
        text: "Guardamos tus datos. Revisaremos tu pedido y te contactaremos por WhatsApp para coordinar el demo.",
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo registrar el pedido",
        text: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  }

  const extraReferences = [
    musicReference.trim() ? `• Música: ${musicReference.trim()}` : "",
    `• Portada: ${
      coverSource === "personal" ? "foto propia seleccionada" : "del modelo"
    }`,
    galleryImageFiles.length
      ? `• Galería: ${galleryImageFiles.length} foto${
          galleryImageFiles.length === 1 ? "" : "s"
        } seleccionada${galleryImageFiles.length === 1 ? "" : "s"}`
      : "",
    productionNotesText.trim()
      ? `• Notas: ${productionNotesText.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const whatsappSummaryText = createdOrder
    ? `¡Hola! Acabo de enviar mi solicitud de invitación digital.\n• Código: ${
        createdOrder.slug
      }\n• Modelo: ${selectedModel.name} (${templateId})\n• Evento: ${title}\n• Nombre: ${hostName}${
        extraReferences ? `\n${extraReferences}` : ""
      }\nQuedo a la espera del demo para revisarlo.`
    : `¡Hola! Quiero pedir el modelo *${selectedModel.name}* (${templateId}).\n• Evento: ${
        title || eventCopy.label
      }\n• Fecha: ${eventDate ? formatPreviewDate(eventDate) : "A definir"}\n• Mi nombre: ${
        hostName || "A definir"
      }${extraReferences ? `\n${extraReferences}` : ""}`;

  const customDesignWhatsappUrl = buildWhatsAppOrderUrl({
    modelName: "Diseño a medida",
    categoryLabel: eventCopy.label,
    customMessage: `¡Hola! Me interesa un diseño a medida.\n• Evento: ${eventCopy.label}\n¿Me contás cómo trabajamos y un presupuesto?`,
  });

  const requiredChecklist = [
    { key: "title", label: "Título del evento", done: Boolean(title.trim()) },
    { key: "eventDate", label: "Fecha y hora", done: Boolean(eventDate) },
    { key: "hostName", label: "Tu nombre", done: Boolean(hostName.trim()) },
    {
      key: "hostWhatsapp",
      label: "Tu WhatsApp",
      done: countDigits(hostWhatsapp) >= 8,
    },
  ];
  const completedRequiredCount = requiredChecklist.filter((item) => item.done).length;
  const formattedPreviewDate = formatPreviewDate(eventDate);

  const draftPublicUrl =
    createdOrder && typeof window !== "undefined"
      ? `${window.location.origin}/${createdOrder.slug}`
      : "";

  return (
    <div className="app-surface catalog-page request-page">
      <RequestBrandNavbar />

      <main className="container py-4 py-lg-5 request-page__container">
        {createdOrder ? (
          <section className="request-success card border shadow-sm p-4 p-md-5 bg-white text-center mx-auto">
            <span className="badge rounded-pill request-success__badge mx-auto mb-3 px-3 py-2">
              Solicitud registrada
            </span>
            <h1 className="h3 fw-bold mb-2">
              ¡Recibimos los datos de tu invitación!
            </h1>
            <p className="text-muted mb-4 mx-auto request-success__lead">
              Guardamos tu borrador con el modelo{" "}
              <strong>{selectedModel.name}</strong>, tus datos y las fotos
              adjuntas. Todavía no está activa para compartir con tus invitados.
            </p>

            <div className="request-success__code-box mx-auto mb-4">
              <span className="small text-muted d-block mb-1">
                Código de tu borrador
              </span>
              <div className="d-flex flex-wrap align-items-center justify-content-center gap-2">
                <strong className="request-success__code">
                  {createdOrder.slug}
                </strong>
                <button
                  type="button"
                  className="btn btn-outline-dark btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() =>
                    handleCopy(createdOrder.slug, "Código de borrador")
                  }
                >
                  <CopyIcon />
                  Copiar código
                </button>
                {draftPublicUrl && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                    onClick={() =>
                      handleCopy(draftPublicUrl, "Enlace del borrador")
                    }
                  >
                    <CopyIcon />
                    Copiar enlace
                  </button>
                )}
              </div>
            </div>

            <div className="row g-3 text-start mb-4">
              <div className="col-md-4">
                <div className="request-success__step h-100">
                  <span className="catalog-process__number">01</span>
                  <h2 className="h6 fw-bold mb-1">Revisamos tus datos</h2>
                  <p className="small text-muted mb-0">
                    Controlamos textos, fotos, ubicaciones y detalles del evento.
                  </p>
                </div>
              </div>
              <div className="col-md-4">
                <div className="request-success__step h-100">
                  <span className="catalog-process__number">02</span>
                  <h2 className="h6 fw-bold mb-1">Te escribimos con el demo</h2>
                  <p className="small text-muted mb-0">
                    Coordinamos ajustes por WhatsApp y te mostramos la versión final.
                  </p>
                </div>
              </div>
              <div className="col-md-4">
                <div className="request-success__step h-100">
                  <span className="catalog-process__number">03</span>
                  <h2 className="h6 fw-bold mb-1">Confirmás y abonás</h2>
                  <p className="small text-muted mb-0">
                    Una vez aprobada, activamos el link y la confirmación de asistencia.
                  </p>
                </div>
              </div>
            </div>

            <div className="d-flex flex-wrap justify-content-center gap-2">
              <button
                type="button"
                className="btn btn-primary px-4"
                disabled={payingWithMp}
                onClick={async () => {
                  setPayingWithMp(true);
                  setPaymentError("");
                  try {
                    const pref = await createPaymentPreference(createdOrder.slug);
                    const checkoutUrl = pref.initPoint || pref.sandboxInitPoint;
                    if (checkoutUrl) {
                      window.location.href = checkoutUrl;
                    } else {
                      setPaymentError("No se pudo obtener el enlace de pago.");
                      setPayingWithMp(false);
                    }
                  } catch (err) {
                    setPaymentError(err.message || "Error al iniciar el pago.");
                    setPayingWithMp(false);
                  }
                }}
              >
                {payingWithMp ? "Redirigiendo..." : "Pagar con Mercado Pago"}
              </button>
              <Link
                to={`/${createdOrder.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-primary px-4"
              >
                Ver mi borrador ↗
              </Link>
              <a
                href={buildWhatsAppOrderUrl({
                  modelName: selectedModel.name,
                  categoryLabel: selectedModel.categoryLabel,
                  customMessage: whatsappSummaryText,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-success px-4 d-inline-flex align-items-center justify-content-center gap-2"
              >
                <WhatsAppIcon />
                Escribirnos por WhatsApp (opcional)
              </a>
              <Link to="/" className="btn btn-outline-dark px-4">
                Volver al catálogo
              </Link>
            </div>
            {paymentError && (
              <div className="alert alert-danger mt-3 mb-0 small" role="alert">
                {paymentError}
              </div>
            )}
          </section>
        ) : (
          <>
            {paymentStatus && (
              <div
                className={`alert ${
                  paymentStatus === "success"
                    ? "alert-success"
                    : paymentStatus === "pending"
                    ? "alert-warning"
                    : "alert-danger"
                } mb-4`}
                role="alert"
              >
                {paymentStatus === "success" && (
                  <>
                    <strong>¡Pago aprobado!</strong> Tu invitación{" "}
                    {paymentSlug ? (
                      <Link to={`/${paymentSlug}`} className="alert-link">
                        /{paymentSlug}
                      </Link>
                    ) : null}{" "}
                    ya está activa.
                  </>
                )}
                {paymentStatus === "pending" &&
                  "Tu pago está pendiente de acreditación. Apenas se confirme, tu invitación se activará automáticamente."}
                {paymentStatus === "failure" &&
                  "El pago no se completó. Puedes intentarlo nuevamente o escribirnos por WhatsApp."}
              </div>
            )}
            <header className="request-header mb-4">
              <span className="catalog-section-kicker">
                Solicitud de invitación
              </span>
              <h1 className="request-header__title mb-2">
                Personalizá tu invitación
              </h1>
              <p className="text-muted mb-0">
                Completá lo que tengas hoy; los campos con{" "}
                <strong>*</strong> son obligatorios. Después lo pulimos juntos
                en el demo antes de abonar.
              </p>
            </header>

            <div className="row g-4 align-items-start">
              <div className="col-lg-8">
                <form id="request-invitation-form" onSubmit={handleSubmit} noValidate>
                  {/* 1. Evento y modelo */}
                  <section className="request-section card border shadow-sm mb-4">
                    <div className="request-section__header">
                      <span className="request-section__step">1</span>
                      <div>
                        <h2 className="h5 fw-bold mb-0">Tipo de evento y modelo</h2>
                        <p className="small text-muted mb-0">
                          {hasExplicitModelParam
                            ? "Precargamos el modelo que elegiste, pero podés cambiarlo acá."
                            : "Filtrá por tipo de evento y tocá el estilo que más te guste."}
                        </p>
                      </div>
                    </div>

                    <div
                      className="catalog-category-filters d-flex gap-2 mb-3"
                      role="group"
                      aria-label="Filtrar modelos por tipo de evento"
                    >
                      {FORM_EVENT_TYPES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={eventType === cat.id}
                          className={`btn btn-sm catalog-category-filter ${
                            eventType === cat.id
                              ? "catalog-category-filter--active"
                              : ""
                          }`}
                          onClick={() => handleSelectEventType(cat.id)}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="row g-2 mb-3" role="group" aria-label="Modelos disponibles">
                      {categoryModels.map((model) => {
                        const isSelected = model.id === selectedModel.id;
                        return (
                          <div key={model.id} className="col-6 col-sm-4">
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              className={`request-model-option w-100 h-100 text-start ${
                                isSelected ? "request-model-option--selected" : ""
                              }`}
                              onClick={() => handleSelectModel(model)}
                            >
                              <div className="request-model-option__thumb">
                                <img src={model.coverImage} alt="" loading="lazy" />
                                {isSelected && (
                                  <span
                                    className="request-model-option__check"
                                    aria-hidden="true"
                                  >
                                    ✓
                                  </span>
                                )}
                              </div>
                              <div className="request-model-option__meta">
                                <strong className="d-block">{model.name}</strong>
                                <span className="small text-muted">
                                  {model.templateId}
                                </span>
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div
                      className={`request-selected-banner rounded p-3 d-flex flex-wrap justify-content-between align-items-center gap-3 ${
                        isDarkPreview ? "request-selected-banner--dark" : ""
                      }`}
                      style={{
                        backgroundColor: selectedModel.bgPreview,
                        color: isDarkPreview ? "#f8f4fb" : selectedModel.accentColor,
                      }}
                    >
                      <div>
                        <div className="small text-uppercase fw-semibold request-selected-banner__eyebrow">
                          Modelo seleccionado • {selectedModel.categoryLabel}
                        </div>
                        <div className="fw-bold fs-6">
                          {selectedModel.name}{" "}
                          <span className="fw-normal request-selected-banner__sub">
                            ({selectedModel.templateId})
                          </span>
                        </div>
                        <p className="small mb-0 mt-1 request-selected-banner__note">
                          El demo muestra datos de ejemplo; lo que escribas aquí
                          no se pierde.
                        </p>
                      </div>
                      <Link
                        to={`/${selectedModel.demoSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`btn btn-sm ${
                          isDarkPreview ? "btn-outline-light" : "btn-outline-dark"
                        }`}
                      >
                        Ver ejemplo ↗
                      </Link>
                    </div>

                    <p className="small text-muted mb-0 mt-2">
                      ¿Buscás algo totalmente distinto?{" "}
                      <a
                        href={customDesignWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="request-inline-link fw-semibold"
                      >
                        Consultá por un diseño a medida por WhatsApp
                      </a>
                      .
                    </p>
                  </section>

                  {/* 2. Datos principales */}
                  <section className="request-section card border shadow-sm mb-4">
                    <div className="request-section__header">
                      <span className="request-section__step">2</span>
                      <div>
                        <h2 className="h5 fw-bold mb-0">Datos principales</h2>
                        <p className="small text-muted mb-0">
                          La información central que aparece en la portada de tu
                          invitación.
                        </p>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <label htmlFor="request-title" className="form-label fw-semibold">
                          Título de la tarjeta <span className="text-danger">*</span>
                        </label>
                        <input
                          id="request-title"
                          type="text"
                          className={`form-control ${
                            fieldErrors.title ? "is-invalid" : ""
                          }`}
                          placeholder={eventCopy.titlePlaceholder}
                          value={title}
                          onChange={(e) => {
                            setTitle(e.target.value);
                            clearFieldError("title");
                          }}
                          required
                        />
                        {fieldErrors.title && (
                          <div className="invalid-feedback">{fieldErrors.title}</div>
                        )}
                      </div>

                      <div className="col-md-6">
                        <label htmlFor="request-hosts" className="form-label fw-semibold">
                          Protagonistas{" "}
                          <span className="text-muted fw-normal">(opcional)</span>
                        </label>
                        <input
                          id="request-hosts"
                          type="text"
                          className="form-control"
                          placeholder={eventCopy.hostsPlaceholder}
                          value={hostsText}
                          onChange={(e) => setHostsText(e.target.value)}
                        />
                        <div className="form-text">{eventCopy.hostsHelp}</div>
                      </div>

                      <div className="col-md-6">
                        <label
                          htmlFor="request-event-date"
                          className="form-label fw-semibold"
                        >
                          Fecha y hora del evento{" "}
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          id="request-event-date"
                          type="datetime-local"
                          className={`form-control ${
                            fieldErrors.eventDate ? "is-invalid" : ""
                          }`}
                          value={eventDate}
                          onChange={(e) => {
                            setEventDate(e.target.value);
                            clearFieldError("eventDate");
                          }}
                          required
                        />
                        {fieldErrors.eventDate ? (
                          <div className="invalid-feedback">
                            {fieldErrors.eventDate}
                          </div>
                        ) : (
                          <div className="form-text">
                            Se usa para la cuenta regresiva principal.
                          </div>
                        )}
                      </div>

                      <div className="col-md-6">
                        <label
                          htmlFor="request-dress-code"
                          className="form-label fw-semibold"
                        >
                          Código de vestimenta{" "}
                          <span className="text-muted fw-normal">(opcional)</span>
                        </label>
                        <input
                          id="request-dress-code"
                          type="text"
                          className="form-control"
                          placeholder="Ej. Elegante, Formal, Sport elegante"
                          value={dressCode}
                          onChange={(e) => setDressCode(e.target.value)}
                        />
                      </div>

                      {eventCopy.showCardPrice && (
                        <div className="col-md-6">
                          <label
                            htmlFor="request-card-price"
                            className="form-label fw-semibold"
                          >
                            Valor de la tarjeta en ARS{" "}
                            <span className="text-muted fw-normal">(opcional)</span>
                          </label>
                          <input
                            id="request-card-price"
                            type="number"
                            min="0"
                            step="100"
                            inputMode="numeric"
                            className={`form-control ${
                              fieldErrors.cardPrice ? "is-invalid" : ""
                            }`}
                            placeholder="Ej. 25000"
                            value={cardPrice}
                            onChange={(e) => {
                              setCardPrice(e.target.value);
                              clearFieldError("cardPrice");
                            }}
                          />
                          {fieldErrors.cardPrice ? (
                            <div className="invalid-feedback">
                              {fieldErrors.cardPrice}
                            </div>
                          ) : (
                            <div className="form-text">
                              Si lo dejás vacío, se mostrará «A confirmar».
                            </div>
                          )}
                        </div>
                      )}

                      <div className="col-12">
                        <label
                          htmlFor="request-welcome-message"
                          className="form-label fw-semibold"
                        >
                          Frase o mensaje de bienvenida{" "}
                          <span className="text-muted fw-normal">(opcional)</span>
                        </label>
                        <textarea
                          id="request-welcome-message"
                          rows="2"
                          className="form-control"
                          placeholder={eventCopy.welcomePlaceholder}
                          value={welcomeMessage}
                          onChange={(e) => setWelcomeMessage(e.target.value)}
                        />
                      </div>
                    </div>
                  </section>

                  {/* 3. Lugares y horarios */}
                  <section className="request-section card border shadow-sm mb-4">
                    <div className="request-section__header">
                      <span className="request-section__step">3</span>
                      <div>
                        <h2 className="h5 fw-bold mb-0">
                          Lugares y horarios{" "}
                          <span className="text-muted fw-normal small">
                            (opcional)
                          </span>
                        </h2>
                        <p className="small text-muted mb-0">
                          Incluí dirección y localidad para que el botón de mapa
                          y el enlace al calendario funcionen con precisión.
                        </p>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-8">
                        <label
                          htmlFor="request-ceremony-place"
                          className="form-label fw-semibold"
                        >
                          {eventCopy.firstLocationLabel}
                        </label>
                        <input
                          id="request-ceremony-place"
                          type="text"
                          className="form-control"
                          placeholder={eventCopy.firstLocationPlaceholder}
                          value={ceremonyPlace}
                          onChange={(e) => setCeremonyPlace(e.target.value)}
                        />
                      </div>
                      <div className="col-md-4">
                        <label
                          htmlFor="request-ceremony-time"
                          className="form-label fw-semibold"
                        >
                          Horario
                        </label>
                        <input
                          id="request-ceremony-time"
                          type="time"
                          className="form-control"
                          value={ceremonyTime}
                          onChange={(e) => setCeremonyTime(e.target.value)}
                        />
                      </div>

                      <div className="col-md-8">
                        <label
                          htmlFor="request-party-place"
                          className="form-label fw-semibold"
                        >
                          {eventCopy.secondLocationLabel}
                        </label>
                        <input
                          id="request-party-place"
                          type="text"
                          className="form-control"
                          placeholder={eventCopy.secondLocationPlaceholder}
                          value={partyPlace}
                          onChange={(e) => setPartyPlace(e.target.value)}
                        />
                      </div>
                      <div className="col-md-4">
                        <label
                          htmlFor="request-party-time"
                          className="form-label fw-semibold"
                        >
                          Horario
                        </label>
                        <input
                          id="request-party-time"
                          type="time"
                          className="form-control"
                          value={partyTime}
                          onChange={(e) => setPartyTime(e.target.value)}
                        />
                      </div>
                    </div>
                  </section>

                  {/* 4. Fotos, música y notas */}
                  <section className="request-section card border shadow-sm mb-4">
                    <div className="request-section__header">
                      <span className="request-section__step">4</span>
                      <div>
                        <h2 className="h5 fw-bold mb-0">
                          Fotos, música y notas{" "}
                          <span className="text-muted fw-normal small">
                            (opcional)
                          </span>
                        </h2>
                        <p className="small text-muted mb-0">
                          Las fotos admiten JPG, PNG o WebP hasta 5 MB y se
                          optimizan automáticamente sin metadatos. En iPhone,
                          elegilas desde la Fototeca (si subís un HEIC desde
                          Archivos, convertilo a JPG).
                        </p>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100 bg-white">
                          <h3 className="h6 fw-bold mb-2">Foto de portada</h3>
                          <div className="form-check mb-1">
                            <input
                              id="cover-source-model"
                              className="form-check-input"
                              type="radio"
                              name="coverSource"
                              checked={coverSource === "model"}
                              onChange={selectModelCover}
                              disabled={submitting}
                            />
                            <label
                              className="form-check-label"
                              htmlFor="cover-source-model"
                            >
                              Usar portada de {selectedModel.name}
                            </label>
                          </div>
                          <div className="form-check mb-2">
                            <input
                              id="cover-source-personal"
                              className="form-check-input"
                              type="radio"
                              name="coverSource"
                              checked={coverSource === "personal"}
                              onChange={() => setCoverSource("personal")}
                              disabled={submitting}
                            />
                            <label
                              className="form-check-label"
                              htmlFor="cover-source-personal"
                            >
                              Elegir una foto propia
                            </label>
                          </div>

                          {coverSource === "personal" && (
                            <div className="mb-2">
                              <input
                                ref={coverInputRef}
                                type="file"
                                className={`form-control form-control-sm ${
                                  fieldErrors.coverImage ? "is-invalid" : ""
                                }`}
                                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                onChange={handleCoverFileChange}
                                disabled={submitting}
                                aria-label="Adjuntar foto de portada"
                              />
                              {fieldErrors.coverImage ? (
                                <div className="invalid-feedback d-block">
                                  {fieldErrors.coverImage}
                                </div>
                              ) : (
                                coverImageFile && (
                                  <div className="d-flex align-items-center justify-content-between gap-2 mt-2">
                                    <span className="small text-muted text-truncate">
                                      {coverImageFile.name}
                                    </span>
                                    <button
                                      type="button"
                                      className="btn btn-outline-secondary btn-sm"
                                      onClick={() => coverInputRef.current?.click()}
                                      disabled={submitting}
                                    >
                                      Cambiar
                                    </button>
                                  </div>
                                )
                              )}
                            </div>
                          )}

                          {activeCoverPreview && (
                            <div className="ratio ratio-16x9 mt-2 overflow-hidden rounded bg-light">
                              <img
                                src={activeCoverPreview}
                                alt={
                                  coverSource === "personal"
                                    ? "Vista previa de la portada elegida"
                                    : `Portada del modelo ${selectedModel.name}`
                                }
                                className="w-100 h-100 object-fit-cover"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100 bg-white d-flex flex-column">
                          <label
                            htmlFor="gallery-image-files"
                            className="h6 fw-bold mb-1"
                          >
                            Fotos de galería (hasta 3)
                          </label>
                          <p className="small text-muted mb-2">
                            Elegí fotos distintas de la portada. No hace falta
                            completar las tres.
                          </p>
                          <input
                            id="gallery-image-files"
                            type="file"
                            className="form-control form-control-sm"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handleGalleryFilesChange}
                            disabled={
                              submitting ||
                              galleryImageFiles.length >= MAX_GALLERY_IMAGES
                            }
                          />
                          {galleryImageFiles.length > 0 && (
                            <div className="row g-2 mt-2">
                              {galleryImageFiles.map((image, index) => (
                                <div className="col-4" key={image.id}>
                                  <div className="ratio ratio-1x1 position-relative">
                                    <img
                                      src={image.previewUrl}
                                      alt={`Vista previa de foto ${index + 1} de galería`}
                                      className="w-100 h-100 object-fit-cover rounded"
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-light btn-sm position-absolute top-0 end-0 m-1 request-gallery-remove"
                                      onClick={() => removeGalleryImage(image.id)}
                                      disabled={submitting}
                                      aria-label={`Quitar foto ${index + 1} de galería`}
                                    >
                                      ×
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="form-text mt-auto pt-2">
                            {galleryImageFiles.length} de {MAX_GALLERY_IMAGES}{" "}
                            seleccionadas.
                          </div>
                        </div>
                      </div>

                      <div className="col-md-6">
                        <label
                          htmlFor="request-music"
                          className="form-label fw-semibold"
                        >
                          Canción o link de referencia
                        </label>
                        <input
                          id="request-music"
                          type="text"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          className="form-control"
                          placeholder='Ej. "Perfect — Ed Sheeran" o link de YouTube'
                          value={musicReference}
                          onChange={(e) => setMusicReference(e.target.value)}
                        />
                        {trimmedMusicReference ? (
                          hasDirectMp3 ? (
                            <div className="form-text text-success" aria-live="polite">
                              El enlace .mp3 se podrá reproducir en el borrador.
                            </div>
                          ) : (
                            <div
                              className="form-text text-warning-emphasis"
                              aria-live="polite"
                            >
                              Quedará como referencia para el armado. En el
                              borrador automático solo suenan enlaces directos
                              a archivos .mp3.
                            </div>
                          )
                        ) : (
                          <div className="form-text">
                            Escribí el tema que te gustaría; nosotros te ayudamos
                            a cargarlo en la versión final.
                          </div>
                        )}
                      </div>

                      <div className="col-md-6">
                        <label
                          htmlFor="request-notes"
                          className="form-label fw-semibold"
                        >
                          Notas para el armado
                        </label>
                        <textarea
                          id="request-notes"
                          rows="2"
                          className="form-control"
                          placeholder="Ej. Prefiero tonos más claros o te paso las fotos por WhatsApp..."
                          value={productionNotesText}
                          onChange={(e) => setProductionNotesText(e.target.value)}
                        />
                      </div>
                    </div>
                  </section>

                  {/* 5. Mesa de regalos */}
                  <section className="request-section card border shadow-sm mb-4">
                    <div className="request-section__header">
                      <span className="request-section__step">5</span>
                      <div>
                        <h2 className="h5 fw-bold mb-0">
                          Mesa de regalos{" "}
                          <span className="text-muted fw-normal small">
                            (opcional)
                          </span>
                        </h2>
                        <p className="small text-muted mb-0">
                          Cargá Alias, CBU/CVU o ambos; los invitados podrán
                          copiarlos con un toque.
                        </p>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <label
                          htmlFor="request-gift-alias"
                          className="form-label fw-semibold"
                        >
                          Alias
                        </label>
                        <input
                          id="request-gift-alias"
                          type="text"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          className="form-control"
                          placeholder="Ej. boda.camila.tomas"
                          value={giftAlias}
                          onChange={(e) => setGiftAlias(e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label
                          htmlFor="request-gift-cbu"
                          className="form-label fw-semibold"
                        >
                          CBU / CVU
                        </label>
                        <input
                          id="request-gift-cbu"
                          type="text"
                          inputMode="numeric"
                          className="form-control"
                          placeholder="Ej. 0000003100012345678901"
                          value={giftCbu}
                          onChange={(e) => setGiftCbu(e.target.value)}
                        />
                      </div>
                      <div className="col-12">
                        <label
                          htmlFor="request-gift-message"
                          className="form-label fw-semibold"
                        >
                          Mensaje de mesa de regalos
                        </label>
                        <input
                          id="request-gift-message"
                          type="text"
                          className="form-control"
                          placeholder="Ej. Tu presencia es nuestro mejor regalo..."
                          value={giftMessage}
                          onChange={(e) => setGiftMessage(e.target.value)}
                        />
                      </div>
                    </div>
                  </section>

                  {/* 6. Datos de contacto */}
                  <section className="request-section card border shadow-sm mb-4">
                    <div className="request-section__header">
                      <span className="request-section__step">6</span>
                      <div>
                        <h2 className="h5 fw-bold mb-0">
                          Tus datos de contacto
                        </h2>
                        <p className="small text-muted mb-0">
                          Los usamos únicamente para enviarte la vista previa y
                          coordinar el demo.
                        </p>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <label
                          htmlFor="request-host-name"
                          className="form-label fw-semibold"
                        >
                          Tu nombre <span className="text-danger">*</span>
                        </label>
                        <input
                          id="request-host-name"
                          type="text"
                          className={`form-control ${
                            fieldErrors.hostName ? "is-invalid" : ""
                          }`}
                          placeholder="Ej. Camila Gómez"
                          value={hostName}
                          onChange={(e) => {
                            setHostName(e.target.value);
                            clearFieldError("hostName");
                          }}
                          required
                        />
                        {fieldErrors.hostName && (
                          <div className="invalid-feedback">
                            {fieldErrors.hostName}
                          </div>
                        )}
                      </div>
                      <div className="col-md-6">
                        <label
                          htmlFor="request-host-whatsapp"
                          className="form-label fw-semibold"
                        >
                          Tu WhatsApp <span className="text-danger">*</span>
                        </label>
                        <input
                          id="request-host-whatsapp"
                          type="tel"
                          className={`form-control ${
                            fieldErrors.hostWhatsapp ? "is-invalid" : ""
                          }`}
                          placeholder="Ej. 351 123 4567"
                          value={hostWhatsapp}
                          onChange={(e) => {
                            setHostWhatsapp(e.target.value);
                            clearFieldError("hostWhatsapp");
                          }}
                          required
                        />
                        {fieldErrors.hostWhatsapp && (
                          <div className="invalid-feedback">
                            {fieldErrors.hostWhatsapp}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>

                  <div className="request-submit-panel">
                    <button
                      type="submit"
                      className="btn btn-primary w-100 py-3 fw-semibold"
                      disabled={submitting}
                    >
                      {submitting
                        ? "Enviando solicitud..."
                        : "Enviar solicitud para armar mi demo"}
                    </button>

                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-3 border-top">
                      <span className="small text-muted">
                        ¿Preferís mandar los datos por chat? No se guarda el
                        borrador ni se adjuntan fotos desde aquí.
                      </span>
                      <a
                        href={buildWhatsAppOrderUrl({
                          modelName: selectedModel.name,
                          categoryLabel: selectedModel.categoryLabel,
                          customMessage: whatsappSummaryText,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline-success btn-sm d-inline-flex align-items-center gap-2"
                      >
                        <WhatsAppIcon />
                        Continuar por WhatsApp
                      </a>
                    </div>
                  </div>
                </form>
              </div>

              <aside className="col-lg-4">
                <div className="request-summary card border shadow-sm">
                  <div className="request-summary__cover">
                    <img
                      src={activeCoverPreview}
                      alt={`Portada de ${selectedModel.name}`}
                    />
                    <div className="request-summary__overlay">
                      <span className="badge rounded-pill request-summary__badge mb-1">
                        {selectedModel.categoryLabel}
                      </span>
                      <strong className="d-block">
                        {title.trim() || selectedModel.name}
                      </strong>
                      {formattedPreviewDate && (
                        <small>{formattedPreviewDate}</small>
                      )}
                    </div>
                  </div>

                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                      <span className="small fw-semibold text-muted text-uppercase">
                        Resumen de tu pedido
                      </span>
                      <span className="badge rounded-pill text-bg-light border text-dark">
                        {completedRequiredCount}/{requiredChecklist.length} datos
                      </span>
                    </div>

                    <dl className="request-summary__list small mb-3">
                      <div className="d-flex justify-content-between gap-2">
                        <dt>Modelo</dt>
                        <dd>{selectedModel.name}</dd>
                      </div>
                      <div className="d-flex justify-content-between gap-2">
                        <dt>Evento</dt>
                        <dd>{eventCopy.label}</dd>
                      </div>
                      <div className="d-flex justify-content-between gap-2">
                        <dt>Portada</dt>
                        <dd>
                          {coverSource === "personal" && coverImageFile
                            ? "Foto propia"
                            : "Del modelo"}
                        </dd>
                      </div>
                      <div className="d-flex justify-content-between gap-2">
                        <dt>Galería</dt>
                        <dd>
                          {galleryImageFiles.length}{" "}
                          {galleryImageFiles.length === 1 ? "foto" : "fotos"}
                        </dd>
                      </div>
                    </dl>

                    <div className="request-summary__checklist mb-3">
                      {requiredChecklist.map((item) => (
                        <div
                          key={item.key}
                          className={`small d-flex align-items-center gap-2 ${
                            item.done ? "request-summary__check--done" : "text-muted"
                          }`}
                        >
                          <span aria-hidden="true">{item.done ? "✓" : "○"}</span>
                          <span>{item.label}</span>
                        </div>
                      ))}
                    </div>

                    <p className="small text-muted mb-0">
                      Revisás el demo personalizado antes de abonar.
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
