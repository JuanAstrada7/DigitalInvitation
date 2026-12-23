import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { createInvitation } from "../services/api";
import { TEMPLATE_OPTIONS } from "../data/templateThemes";
import { CATALOG_MODELS, buildWhatsAppOrderUrl } from "../data/catalogModels";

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

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 3;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function getImageFileError(file) {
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

export default function RequestForm() {
  const [searchParams] = useSearchParams();
  const initialTemplate = searchParams.get("modelo") || "Vintage";
  const initialEvent = searchParams.get("evento") || "wedding";

  const [templateId, setTemplateId] = useState(initialTemplate);
  const [eventType, setEventType] = useState(initialEvent);
  const [title, setTitle] = useState("");
  const [hostsText, setHostsText] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [dressCode, setDressCode] = useState("Elegante");
  const [welcomeMessage, setWelcomeMessage] = useState("");

  const [ceremonyPlace, setCeremonyPlace] = useState("");
  const [partyPlace, setPartyPlace] = useState("");

  const [musicReference, setMusicReference] = useState("");
  const [coverSource, setCoverSource] = useState("model");
  const [coverImageFile, setCoverImageFile] = useState(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
  const [galleryImageFiles, setGalleryImageFiles] = useState([]);
  const [giftAlias, setGiftAlias] = useState("");
  const [giftMessage, setGiftMessage] = useState("");

  const [hostName, setHostName] = useState("");
  const [hostWhatsapp, setHostWhatsapp] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const coverPreviewUrlRef = useRef("");
  const galleryPreviewUrlsRef = useRef(new Set());
  const galleryImageSequenceRef = useRef(0);

  const trimmedMusicReference = musicReference.trim();
  const hasDirectMp3 = isDirectMp3Url(trimmedMusicReference);

  const normalizedTemplate = String(templateId || "").trim().toLowerCase();
  const selectedModel =
    CATALOG_MODELS.find(
      (m) =>
        String(m.templateId || "").trim().toLowerCase() === normalizedTemplate &&
        m.eventType === eventType
    ) ||
    CATALOG_MODELS.find(
      (m) =>
        String(m.templateId || "").trim().toLowerCase() === normalizedTemplate
    ) ||
    CATALOG_MODELS[0];

  const isDarkPreview = selectedModel.bgPreview?.toLowerCase() === "#18141c";
  const activeCoverPreview =
    coverSource === "personal" ? coverPreviewUrl : selectedModel.coverImage;

  useEffect(
    () => () => {
      if (coverPreviewUrlRef.current) {
        URL.revokeObjectURL(coverPreviewUrlRef.current);
      }
      galleryPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    []
  );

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
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (coverSource === "personal" && !coverImageFile) {
      Swal.fire({
        icon: "warning",
        title: "Elegí una foto para la portada",
        text: "Subí una imagen o seleccioná la portada del modelo.",
      });
      return;
    }

    if (!title.trim() || !eventDate || !hostName.trim() || !hostWhatsapp.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Completá los datos principales",
        text: "Necesitamos el título del evento, la fecha, tu nombre y tu WhatsApp para enviarte el demo.",
      });
      return;
    }

    const generatedSlug = generateSlugFromTitle(title);

    const locations = {};
    if (ceremonyPlace.trim()) {
      locations.ceremony = {
        title: "Ceremonia",
        address: ceremonyPlace.trim(),
      };
    }
    if (partyPlace.trim()) {
      locations.party = {
        title: "Fiesta",
        address: partyPlace.trim(),
      };
    }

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
        hosts: hostsText
          .split("&")
          .map((h) => h.trim())
          .filter(Boolean),
        eventDate: new Date(eventDate).toISOString(),
        dressCode: dressCode.trim() || "Elegante",
        welcomeMessage: welcomeMessage.trim(),
        musicUrl: hasDirectMp3 ? trimmedMusicReference : "",
        coverImage: coverSource === "model" ? selectedModel.coverImage : "",
        cardBackgroundImage: selectedModel.cardBackgroundImage || "",
        galleryImages: [],
      },
      productionNotes: {
        musicReference: musicReference.trim(),
      },
      locations,
      giftRegistry: {
        enabled: Boolean(giftAlias.trim() || giftMessage.trim()),
        alias: giftAlias.trim(),
        message: giftMessage.trim(),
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
        title || "A definir"
      }\n• Fecha: ${eventDate || "A definir"}\n• Mi nombre: ${hostName || ""}${
        extraReferences ? `\n${extraReferences}` : ""
      }`;

  return (
    <div className="app-surface">
      <nav className="navbar bg-white border-bottom py-3">
        <div className="container">
          <Link className="navbar-brand fw-bold" to="/">
            ← Volver al catálogo
          </Link>
        </div>
      </nav>

      <main className="container py-5" style={{ maxWidth: "820px" }}>
        {createdOrder ? (
          <div className="card border shadow-sm p-4 p-md-5 bg-white text-center">
            <span className="badge text-bg-success mx-auto mb-3 px-3 py-2">
              Solicitud registrada
            </span>
            <h1 className="h3 mb-2">¡Recibimos los datos de tu invitación!</h1>
            <p className="text-muted mb-3">
              Guardamos tu solicitud correctamente. La vista previa{" "}
              <strong>{createdOrder.slug}</strong> muestra tus datos, la portada
              elegida y las fotos adjuntas. Todavía no está activa para compartir
              con tus invitados; la confirmación de asistencia se habilita al
              activarla.
            </p>
            <p className="text-muted small mb-4">
              Revisaremos la información y te contactaremos por WhatsApp para
              coordinar los últimos detalles y pasarte el demo final antes del
              pago. Si preferís escribirnos ahora, podés hacerlo desde el botón.
            </p>

            <div className="d-flex flex-wrap justify-content-center gap-2">
              <a
                href={buildWhatsAppOrderUrl({
                  modelName: selectedModel.name,
                  categoryLabel: selectedModel.categoryLabel,
                  customMessage: whatsappSummaryText,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-success px-4"
              >
                Escribirnos por WhatsApp (opcional)
              </a>
              <Link
                to={`/${createdOrder.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-dark px-4"
              >
                Ver mi borrador ↗
              </Link>
            </div>
          </div>
        ) : (
          <div className="card border shadow-sm p-4 p-md-5 bg-white">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h1 className="h4 mb-1">Personalizá tu invitación</h1>
                <p className="text-muted small mb-0">
                  Completá lo que tengas hoy; después lo pulimos juntos en el demo
                  antes de abonar.
                </p>
              </div>
              <a
                href={buildWhatsAppOrderUrl({
                  modelName: selectedModel.name,
                  categoryLabel: selectedModel.categoryLabel,
                  customMessage: whatsappSummaryText,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-success btn-sm"
              >
                Continuar por WhatsApp
              </a>
            </div>
            <p className="text-muted small mb-3">
              Se abrirá un mensaje con los datos escritos; esta opción no registra
              la solicitud ni adjunta las fotos. Si seguís por WhatsApp, tendrás
              que enviar las imágenes en ese chat.
            </p>

            <div
              className="p-3 rounded border mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3"
              style={{
                backgroundColor: selectedModel.bgPreview,
                color: isDarkPreview ? "#f8f4fb" : selectedModel.accentColor,
              }}
            >
              <div>
                <div className="small text-uppercase fw-semibold opacity-75">
                  Modelo seleccionado • {selectedModel.categoryLabel}
                </div>
                <div className="fw-bold fs-6">
                  {selectedModel.name}{" "}
                  <span className="fw-normal opacity-75">
                    (Plantilla {selectedModel.templateId})
                  </span>
                </div>
              </div>
              <Link
                to={`/${selectedModel.demoSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`btn btn-sm ${
                  isDarkPreview ? "btn-outline-light" : "btn-outline-dark"
                }`}
              >
                Ver ejemplo del modelo ↗
              </Link>
              <p className="text-muted small mb-0 w-100">
                Es un demo genérico. Tus datos no se envían a esa pestaña y
                permanecen en este formulario.
              </p>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label">Plantilla elegida</label>
                  <select
                    className="form-select"
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                  >
                    {TEMPLATE_OPTIONS.map((tpl) => {
                      const matchingModel = CATALOG_MODELS.find(
                        (m) =>
                          m.templateId.toLowerCase() === tpl.id.toLowerCase()
                      );
                      return (
                        <option key={tpl.id} value={tpl.id}>
                          {matchingModel
                            ? `${tpl.label} — ${matchingModel.name}`
                            : tpl.label}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="col-md-6">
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
                  <label className="form-label">Título de la tarjeta *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. Nos Casamos • Camila & Tomás"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">
                    Protagonistas (separados por &)
                  </label>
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
                  <label className="form-label">Fecha y hora del evento *</label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">
                    Código de vestimenta (Dress Code)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. Elegante, Formal, Sport elegante"
                    value={dressCode}
                    onChange={(e) => setDressCode(e.target.value)}
                  />
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label">
                    Lugar de Ceremonia / Iglesia (opcional)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Nombre y dirección"
                    value={ceremonyPlace}
                    onChange={(e) => setCeremonyPlace(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Salón / Fiesta</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Nombre del salón y dirección"
                    value={partyPlace}
                    onChange={(e) => setPartyPlace(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label">Frase o mensaje de bienvenida</label>
                <textarea
                  rows="2"
                  className="form-control"
                  placeholder={
                    eventType === "wedding"
                      ? "Ej. Queremos compartir con ustedes este momento tan especial..."
                      : "Ej. Quiero compartir con vos este momento tan especial..."
                  }
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                />
              </div>

              <div className="row g-3 mb-3">
                <div className="col-12">
                  <h2 className="h6 mb-0">Fotos y música para la vista previa</h2>
                </div>
                <div className="col-md-6">
                  <label className="form-label">
                    Música (opcional)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="URL pública directa a un archivo .mp3"
                    value={musicReference}
                    onChange={(e) => setMusicReference(e.target.value)}
                  />
                  {trimmedMusicReference &&
                    (hasDirectMp3 ? (
                      <div className="form-text text-success" aria-live="polite">
                        El MP3 se podrá reproducir desde el borrador al pulsar
                        Play.
                      </div>
                    ) : (
                      <div className="form-text text-warning-emphasis" aria-live="polite">
                        Este dato quedará como referencia para el armado; solo
                        los enlaces directos a archivos MP3 aparecen en el
                        borrador. Los enlaces de YouTube no se reproducen aquí.
                      </div>
                    ))}
                </div>
                <div className="col-md-6">
                  <div className="border rounded p-3 h-100">
                    <h3 className="h6 mb-2">
                      Foto de portada
                    </h3>
                    <p className="form-text">
                      Elegí una foto propia o conservá la portada del modelo.
                    </p>
                    <div className="form-check">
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
                      <input
                        type="file"
                        className="form-control form-control-sm"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        onChange={handleCoverFileChange}
                        disabled={submitting}
                        aria-label="Adjuntar foto de portada"
                      />
                    )}
                    {coverSource === "personal" && !coverImageFile && (
                      <div className="form-text text-warning-emphasis">
                        Seleccioná una imagen para usarla como portada.
                      </div>
                    )}
                    {activeCoverPreview && (
                      <div className="ratio ratio-16x9 mt-3 overflow-hidden rounded bg-light">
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
                    <div className="form-text">
                      JPG, PNG o WebP; máximo 5 MB. La imagen se optimiza a WebP
                      y se eliminan sus metadatos. La vista previa del encuadre
                      es aproximada.
                    </div>
                  </div>
                </div>
                <div className="col-12">
                  <div className="border rounded p-3">
                    <label htmlFor="gallery-image-files" className="form-label fw-semibold">
                      Fotos de galería (opcional, hasta 3)
                    </label>
                    <input
                      id="gallery-image-files"
                      type="file"
                      className="form-control"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleGalleryFilesChange}
                      disabled={
                        submitting ||
                        galleryImageFiles.length >= MAX_GALLERY_IMAGES
                      }
                    />
                    <div className="form-text">
                      Adjuntá hasta tres imágenes adicionales. No es necesario
                      completar todos los espacios. Elegí fotos distintas de la
                      portada. JPG, PNG o WebP; máximo 5 MB por foto. Se
                      optimizan a WebP y se eliminan sus metadatos.
                    </div>
                    {galleryImageFiles.length > 0 && (
                      <div className="row g-2 mt-1">
                        {galleryImageFiles.map((image, index) => (
                          <div className="col-4 col-md-3" key={image.id}>
                            <div className="ratio ratio-1x1 position-relative">
                              <img
                                src={image.previewUrl}
                                alt={`Vista previa de foto ${index + 1} de galería`}
                                className="w-100 h-100 object-fit-cover rounded"
                              />
                              <button
                                type="button"
                                className="btn btn-light btn-sm position-absolute top-0 end-0 m-1"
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
                  </div>
                </div>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label">
                    Alias / CBU para mesa de regalos (opcional)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. boda.camila.tomas"
                    value={giftAlias}
                    onChange={(e) => setGiftAlias(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">
                    Mensaje de mesa de regalos (opcional)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. Tu presencia es nuestro mejor regalo..."
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                  />
                </div>
              </div>

              <hr className="my-4" />
              <h2 className="h6 mb-3">
                Tus datos de contacto para enviarte el demo
              </h2>

              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label">Tu nombre *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. Camila Gómez"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Tu WhatsApp *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. 351 123 4567"
                    value={hostWhatsapp}
                    onChange={(e) => setHostWhatsapp(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-dark w-100 py-2"
                disabled={submitting}
              >
                {submitting
                  ? "Enviando solicitud..."
                  : "Enviar solicitud para armar mi demo"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}