import { LocationIcon } from "./ActionIcons";

function normalizeLocations(locations) {
  if (!locations) return [];
  if (Array.isArray(locations)) {
    return locations.filter(
      (item) => item && (item.name || item.address || item.title)
    );
  }
  if (typeof locations === "object") {
    return Object.entries(locations)
      .filter(
        ([, val]) =>
          val && typeof val === "object" && (val.name || val.address || val.title)
      )
      .map(([key, val]) => ({
        key,
        title:
          val.title ||
          (key === "ceremony" ? "Ceremonia" : key === "party" ? "Fiesta" : key),
        ...val,
      }));
  }
  return [];
}

function formatGoogleCalendarDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function resolveCalendarDates({ loc, eventDate }) {
  const baseDate = eventDate ? new Date(eventDate) : null;
  if (!baseDate || Number.isNaN(baseDate.getTime())) return null;

  const start = new Date(baseDate.getTime());
  if (typeof loc.time === "string" && /^\d{1,2}:\d{2}$/.test(loc.time.trim())) {
    const [hours, minutes] = loc.time.trim().split(":").map(Number);
    start.setHours(hours, minutes, 0, 0);
  }

  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const startStr = formatGoogleCalendarDate(start);
  const endStr = formatGoogleCalendarDate(end);
  if (!startStr || !endStr) return null;

  return { startStr, endStr };
}

function buildGoogleCalendarUrl({ loc, eventDate, eventTitle }) {
  const dates = resolveCalendarDates({ loc, eventDate });
  if (!dates) return null;

  const placeLabel = loc.title || loc.name || "";
  const text = encodeURIComponent(
    [eventTitle, placeLabel].filter(Boolean).join(" — ") || "Evento"
  );
  const details = encodeURIComponent(
    [placeLabel, loc.time ? `Horario: ${loc.time}` : ""]
      .filter(Boolean)
      .join(" | ")
  );
  const location = encodeURIComponent(loc.address || loc.name || "");

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${dates.startStr}/${dates.endStr}&details=${details}&location=${location}`;
}

function downloadIcsEvent({ loc, eventDate, eventTitle }) {
  const dates = resolveCalendarDates({ loc, eventDate });
  if (!dates || typeof window === "undefined") return;

  const placeLabel = loc.title || loc.name || "";
  const summary = [eventTitle, placeLabel].filter(Boolean).join(" — ") || "Evento";
  const description = [placeLabel, loc.time ? `Horario: ${loc.time}` : ""]
    .filter(Boolean)
    .join(" | ");
  const location = loc.address || loc.name || "";
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}@chinchindigital`;
  const nowStr = formatGoogleCalendarDate(new Date());

  const icsLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Chin Chin Digital//Invitaciones//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${nowStr}`,
    `DTSTART:${dates.startStr}`,
    `DTEND:${dates.endStr}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    description ? `DESCRIPTION:${escapeIcsText(description)}` : "",
    location ? `LOCATION:${escapeIcsText(location)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  const blob = new Blob([`${icsLines.join("\r\n")}\r\n`], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "evento.ics";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function LocationMap({
  locations,
  theme,
  eventDate = "",
  eventTitle = "",
}) {
  const items = normalizeLocations(locations);
  if (items.length === 0) return null;

  const mutedClass = theme?.mutedClass || "text-muted";

  return (
    <div className={`${theme.cardClass} mt-4 invitation-section invitation-section--locations`}>
      <h2 className="h5 mb-3">Ubicaciones</h2>
      <div className="row g-3">
        {items.map((loc, idx) => {
          const query = encodeURIComponent(
            loc.address || loc.name || loc.title || ""
          );
          const mapLink =
            loc.mapUrl ||
            (query
              ? `https://www.google.com/maps/search/?api=1&query=${query}`
              : null);
          const calendarLink = buildGoogleCalendarUrl({
            loc,
            eventDate,
            eventTitle,
          });

          return (
            <div className="col-md-6" key={loc.key || loc._id || idx}>
              <div className="border rounded p-3 h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="fw-semibold">
                    {loc.title || loc.name || `Lugar ${idx + 1}`}
                  </div>
                  {loc.name && loc.title && (
                    <div className="small">{loc.name}</div>
                  )}
                  {loc.address && (
                    <div className={`small ${mutedClass} mt-1`}>
                      {loc.address}
                    </div>
                  )}
                  {loc.time && (
                    <div className={`small ${mutedClass} mt-1`}>
                      Horario: {loc.time}
                    </div>
                  )}
                </div>

                {(mapLink || calendarLink) && (
                  <div className="mt-3 d-flex flex-wrap gap-2">
                    {mapLink && (
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${theme.btnClass} d-inline-flex align-items-center gap-2`}
                      >
                        <LocationIcon />
                        ¿Cómo llegar?
                      </a>
                    )}
                    {calendarLink && (
                      <>
                        <a
                          href={calendarLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center location-action-btn"
                        >
                          Agendar
                        </a>
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center location-action-btn"
                          onClick={() =>
                            downloadIcsEvent({ loc, eventDate, eventTitle })
                          }
                        >
                          iPhone / .ics
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}