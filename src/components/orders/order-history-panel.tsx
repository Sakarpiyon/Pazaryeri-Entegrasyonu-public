"use client";

import { Plus, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

type OrderHistoryPanelProps = {
  initialQuery?: string;
  defaultOpen?: boolean;
  filters: ReactNode;
  children: ReactNode;
};

export function OrderHistoryPanel({ initialQuery = "", defaultOpen = false, filters, children }: OrderHistoryPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [query, setQuery] = useState(initialQuery);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const description = useMemo(() => {
    if (query.trim().length > 0 && query.trim().length < 3) {
      return "Akıllı arama 3 karakterden sonra sonuçları getirir.";
    }

    return "Sipariş numarası, müşteri, ürün bilgisi veya tarihe göre arama yapılır.";
  }, [query]);

  useEffect(() => {
    const normalizedQuery = query.trim();
    const timeout = window.setTimeout(() => {
      const currentQuery = searchParams.get("q") ?? "";

      if (normalizedQuery.length > 0 && normalizedQuery.length < 3) {
        if (!currentQuery) return;
      } else if (normalizedQuery === currentQuery) {
        return;
      }

      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("page");

      if (normalizedQuery.length >= 3) {
        nextParams.set("q", normalizedQuery);
      } else {
        nextParams.delete("q");
      }

      const nextUrl = nextParams.toString() ? `${pathname}?${nextParams.toString()}#gecmis-siparisler` : `${pathname}#gecmis-siparisler`;
      startTransition(() => {
        router.replace(nextUrl, { scroll: false });
      });
    }, 450);

    return () => window.clearTimeout(timeout);
  }, [pathname, query, router, searchParams]);

  return (
    <Card>
      <CardHeader>
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <button
              className="min-w-0 flex-1 text-left"
              type="button"
              onClick={() => setIsOpen((current) => !current)}
              aria-expanded={isOpen}
              aria-controls="kayitli-siparisler-filtre-paneli"
            >
              <h2 className="text-base font-semibold">Kayıtlı Siparişler</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
            </button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsOpen((current) => !current)}
              title={isOpen ? "Filtreleri kapat" : "Filtreleri aç"}
              aria-label={isOpen ? "Filtreleri kapat" : "Filtreleri aç"}
              aria-expanded={isOpen}
              aria-controls="kayitli-siparisler-filtre-paneli"
            >
              {isOpen ? <X size={16} /> : <Plus size={16} />}
            </Button>
          </div>
          <div className="flex w-full gap-2">
            <input
              className="h-10 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--panel-strong)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              name="q"
              placeholder="Sipariş, müşteri veya ürün ara"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
      </CardHeader>
      <CardBody>
        {isOpen ? (
          <div id="kayitli-siparisler-filtre-paneli" className="mb-4">
            {filters}
          </div>
        ) : null}
        {children}
      </CardBody>
    </Card>
  );
}
