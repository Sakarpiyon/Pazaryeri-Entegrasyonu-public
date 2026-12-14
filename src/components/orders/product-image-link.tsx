"use client";

import { useState, type MouseEvent, type ReactNode } from "react";

let productPreviewWindow: Window | null = null;
type PreviewPosition = { x: number; y: number };

function isAbsoluteUrl(value?: string | null) {
  return Boolean(value && /^https?:\/\//i.test(value));
}

function normalizeProductUrl(value?: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.hostname.endsWith("trendyol.com") && !url.pathname.startsWith("/pd/")) {
      url.pathname = `/pd${url.pathname}`;
      return url.toString();
    }

    return url.toString();
  } catch {
    return value;
  }
}

function openMinimalProductWindow(url: string) {
  const width = Math.min(1180, window.screen.availWidth - 80);
  const height = Math.min(820, window.screen.availHeight - 80);
  const left = Math.max(0, Math.round((window.screen.availWidth - width) / 2));
  const top = Math.max(0, Math.round((window.screen.availHeight - height) / 2));
  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    "popup=yes",
    "toolbar=no",
    "menubar=no",
    "location=no",
    "status=no",
    "scrollbars=yes",
    "resizable=yes"
  ].join(",");

  if (productPreviewWindow && !productPreviewWindow.closed) {
    productPreviewWindow.location.href = url;
    productPreviewWindow.focus();
    return;
  }

  productPreviewWindow = window.open(url, "pazaryeri-urun-onizleme", features);
  productPreviewWindow?.focus();
}

export function ProductStoreLink({
  productUrl,
  productName,
  children,
  className
}: {
  productUrl?: string | null;
  productName: string;
  children: ReactNode;
  className?: string;
}) {
  const normalizedProductUrl = normalizeProductUrl(productUrl);
  const canOpenProduct = isAbsoluteUrl(normalizedProductUrl);

  if (!canOpenProduct) {
    return <span className={className}>{children}</span>;
  }

  return (
    <button
      className={`min-w-0 max-w-full truncate text-left transition hover:text-[var(--primary)] hover:underline ${className ?? ""}`}
      type="button"
      title={`${productName} ürününü aç`}
      onClick={() => {
        if (normalizedProductUrl) openMinimalProductWindow(normalizedProductUrl);
      }}
    >
      {children}
    </button>
  );
}

export function ProductImageLink({ imageUrl, productUrl, productName }: { imageUrl?: string | null; productUrl?: string | null; productName: string }) {
  const normalizedProductUrl = normalizeProductUrl(productUrl);
  const canOpenProduct = isAbsoluteUrl(normalizedProductUrl);
  const image = imageUrl || null;
  const [previewPosition, setPreviewPosition] = useState<PreviewPosition | null>(null);

  function updatePreviewPosition(event: MouseEvent<HTMLElement>) {
    if (!image) return;

    const previewWidth = 360;
    const previewHeight = 360;
    const gap = 18;
    const margin = 12;
    const availableWidth = window.innerWidth - previewWidth - margin;
    const availableHeight = window.innerHeight - previewHeight - margin;
    const x = Math.max(margin, Math.min(event.clientX + gap, availableWidth));
    const y = Math.max(margin, Math.min(event.clientY + gap, availableHeight));
    setPreviewPosition({ x, y });
  }

  const content = image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="h-full w-full object-contain" src={image} alt={productName} />
  ) : (
    <span className="text-[10px] font-medium text-[var(--muted)]">Görsel</span>
  );

  const preview = image && previewPosition ? (
    <div
      className="pointer-events-none fixed z-50 rounded-lg border border-[var(--border)] bg-[var(--panel)] p-2 shadow-2xl"
      style={{ left: previewPosition.x, top: previewPosition.y, width: 360, height: 360 }}
      role="presentation"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="h-full w-full rounded-md object-contain" src={image} alt="" />
    </div>
  ) : null;

  if (!canOpenProduct) {
    return (
      <>
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[var(--border)] bg-[var(--panel)]"
          onMouseEnter={updatePreviewPosition}
          onMouseMove={updatePreviewPosition}
          onMouseLeave={() => setPreviewPosition(null)}
        >
          {content}
        </div>
        {preview}
      </>
    );
  }

  return (
    <>
      <button
        className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[var(--border)] bg-[var(--panel)] transition hover:border-[var(--primary)]"
        type="button"
        title={`${productName} ürününü aç`}
        onMouseEnter={updatePreviewPosition}
        onMouseMove={updatePreviewPosition}
        onMouseLeave={() => setPreviewPosition(null)}
        onClick={() => {
          if (normalizedProductUrl) openMinimalProductWindow(normalizedProductUrl);
        }}
      >
        {content}
      </button>
      {preview}
    </>
  );
}
