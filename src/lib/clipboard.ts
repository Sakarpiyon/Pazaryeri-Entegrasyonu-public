type ClipboardWriter = Pick<Clipboard, "writeText">;

type ClipboardEnvironment = {
  clipboard?: ClipboardWriter | null;
  document?: Document;
  isSecureContext?: boolean;
};

export async function copyTextToClipboard(value: string, environment: ClipboardEnvironment = {}) {
  const clipboard =
    environment.clipboard ?? (typeof navigator !== "undefined" ? navigator.clipboard : undefined);
  const isSecureContext =
    environment.isSecureContext ?? (typeof window !== "undefined" ? window.isSecureContext : false);

  if (clipboard?.writeText && isSecureContext) {
    await clipboard.writeText(value);
    return;
  }

  const activeDocument =
    environment.document ?? (typeof document !== "undefined" ? document : undefined);

  if (!activeDocument) {
    throw new Error("Kopyalama desteklenmiyor.");
  }

  const textarea = activeDocument.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  activeDocument.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  try {
    const copied = activeDocument.execCommand("copy");
    if (!copied) throw new Error("Kopyalama desteklenmiyor.");
  } finally {
    activeDocument.body.removeChild(textarea);
  }
}
