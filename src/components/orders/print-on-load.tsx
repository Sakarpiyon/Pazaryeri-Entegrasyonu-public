"use client";

import { useEffect } from "react";

export function PrintOnLoad({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (enabled) {
      window.setTimeout(() => window.print(), 350);
    }
  }, [enabled]);

  return null;
}
