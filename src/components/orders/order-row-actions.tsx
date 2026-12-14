"use client";

import { Eye, FileDown, Mail, Printer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function OrderRowActions({
  orderId,
  orderNumber,
  customerEmail,
  returnTo
}: {
  orderId: string;
  orderNumber: string;
  customerEmail?: string | null;
  returnTo?: string;
}) {
  const detailHref = returnTo ? `/siparisler/${orderId}?returnTo=${encodeURIComponent(returnTo)}` : `/siparisler/${orderId}`;

  return (
    <div className="flex shrink-0 flex-wrap gap-1.5 lg:justify-end">
      <Button asChild variant="ghost" className="h-7 w-7 px-0" title="Önizle" aria-label="Önizle">
        <Link href={detailHref}>
          <Eye size={15} />
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="h-7 w-7 px-0"
        title="Yazdır"
        aria-label="Yazdır"
        onClick={() => window.open(`/siparisler/${orderId}?print=1`, "_blank", "noopener,noreferrer")}
      >
        <Printer size={15} />
      </Button>
      <Button asChild variant="ghost" className="h-7 w-7 px-0" title="PDF indir" aria-label="PDF indir">
        <a href={`/api/orders/${orderId}/pdf`}>
          <FileDown size={15} />
        </a>
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="h-7 w-7 px-0"
        title="E-posta"
        aria-label="E-posta"
        onClick={() => {
          window.location.href = `mailto:${customerEmail ?? ""}?subject=Sipariş ${orderNumber}&body=Merhaba,%0D%0A%0D%0ASipariş ${orderNumber} için bilgi paylaşımı ekte/sonraki mesajda iletilecektir.`;
        }}
      >
        <Mail size={15} />
      </Button>
    </div>
  );
}
