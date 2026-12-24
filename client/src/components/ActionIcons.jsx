function ActionIcon({ children }) {
  return (
    <svg
      className="action-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function WhatsAppIcon() {
  return (
    <ActionIcon>
      <path d="M20.25 11.5a8.25 8.25 0 0 1-12.08 7.3L4 19.75l.97-4.05A8.25 8.25 0 1 1 20.25 11.5Z" />
      <path d="M8.94 8.5c.25-.56.48-.56.73-.56h.38c.18 0 .37.06.49.34l.73 1.67c.09.21.05.4-.1.58l-.55.64a.47.47 0 0 0-.07.53c.46.82 1.13 1.5 1.95 1.95.2.11.39.1.54-.08l.62-.7c.17-.18.38-.21.6-.1l1.65.78c.23.1.34.23.35.41 0 .28-.16.88-.51 1.2-.35.35-.89.53-1.49.53-1.08 0-2.56-.62-4-1.92-1.48-1.33-2.53-2.98-2.53-4.28 0-.68.3-1.12.77-1.52Z" />
    </ActionIcon>
  );
}

export function LocationIcon() {
  return (
    <ActionIcon>
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </ActionIcon>
  );
}

export function CopyIcon() {
  return (
    <ActionIcon>
      <rect x="8" y="8" width="12" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </ActionIcon>
  );
}

export function PlayIcon() {
  return (
    <svg
      className="action-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg
      className="action-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <rect x="6" y="4.5" width="4.5" height="15" rx="1.2" />
      <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.2" />
    </svg>
  );
}
