"use client";

import { Plus, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { analyzeOrderUpload, parseAndSaveOrders } from "@/lib/actions/order-actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export function FileUpload() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();
  const [messageType, setMessageType] = useState<"success" | "warning">("success");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [analysis, setAnalysis] = useState<{
    platformName: string;
    orderCount: number;
    duplicateOrderNumbers: string[];
    warnings: string[];
  } | null>(null);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(undefined), 6500);
    return () => window.clearTimeout(timeout);
  }, [message]);

  function isSupportedFile(file: File) {
    return /\.(xlsx|xls)$/i.test(file.name);
  }

  function rejectUnsupportedFile(file: File) {
    setMessage(`Desteklenmeyen dosya tipi: ${file.name}. Lütfen .xlsx veya .xls uzantılı Excel dosyası seçin.`);
    setMessageType("warning");
    setWarnings([]);
  }

  function submit(files: File[]) {
    const unsupported = files.find((file) => !isSupportedFile(file));
    if (unsupported) {
      rejectUnsupportedFile(unsupported);
      return;
    }

    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    startTransition(async () => {
      const result = await analyzeOrderUpload(formData);
      if (!result.ok) {
        setMessage(result.message);
        setMessageType("warning");
        setWarnings(result.warnings ?? []);
        return;
      }
      setPendingFiles(files);
      setAnalysis({
        platformName: result.platformName,
        orderCount: result.orderCount,
        duplicateOrderNumbers: result.duplicateOrderNumbers,
        warnings: result.warnings ?? []
      });
    });
  }

  function confirmUpload(duplicateMode: "skip" | "overwrite") {
    const formData = new FormData();
    pendingFiles.forEach((file) => formData.append("files", file));
    formData.set("duplicateMode", duplicateMode);
    startTransition(async () => {
      const result = await parseAndSaveOrders(formData);
      setMessage(result.message);
      setMessageType(result.ok ? "success" : "warning");
      setWarnings(result.warnings ?? []);
      setPendingFiles([]);
      setAnalysis(null);
      if (result.ok && result.uploadIds?.length) {
        router.push(`/?recent=1&uploadIds=${encodeURIComponent(result.uploadIds.join(","))}#gecmis-siparisler`);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <Card
        onDragEnter={(event) => {
          event.preventDefault();
          setIsOpen(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setIsOpen(true);
        }}
      >
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <button
              className="min-w-0 flex-1 text-left"
              type="button"
              onClick={() => setIsOpen((current) => !current)}
              aria-expanded={isOpen}
              aria-controls="siparis-yukleme-paneli"
            >
              <h2 className="text-base font-semibold">Sipariş Dosyası Yükle</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">Desteklenen platform Excel dosyaları otomatik algılanır ve siparişlere ayrılır.</p>
            </button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsOpen((current) => !current)}
              disabled={isPending}
              title={isOpen ? "Yükleme alanını kapat" : "Yükleme alanını aç"}
              aria-label={isOpen ? "Yükleme alanını kapat" : "Yükleme alanını aç"}
              aria-expanded={isOpen}
              aria-controls="siparis-yukleme-paneli"
            >
              {isOpen ? <X size={16} /> : <Plus size={16} />}
            </Button>
          </div>
        </CardHeader>
        {isOpen ? (
          <CardBody id="siparis-yukleme-paneli">
            <div
              className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--panel-strong)] p-6 text-center"
              onDragOver={(event) => {
                event.preventDefault();
                setIsOpen(true);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setIsOpen(true);
                const files = Array.from(event.dataTransfer.files);
                if (files.length) submit(files);
              }}
            >
              <Upload className="mb-3 text-[var(--primary)]" size={28} />
              <span className="text-sm font-medium">Excel dosyasını buraya sürükle veya seç</span>
              <span className="mt-1 text-xs text-[var(--muted)]">Birden fazla .xlsx dosyası desteklenir</span>
              <Button className="mt-4" type="button" disabled={isPending} onClick={() => inputRef.current?.click()}>
                <Upload size={16} />
                Dosya Ekle
              </Button>
              <input
                ref={inputRef}
                className="sr-only"
                type="file"
                accept=".xlsx,.xls"
                multiple
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? []);
                  if (files.length) submit(files);
                  event.currentTarget.value = "";
                }}
              />
            </div>
            {message ? <p className="mt-3 text-sm text-[var(--primary)]">{message}</p> : null}
            {warnings.length ? (
              <div className="mt-3 rounded-md border border-[color-mix(in_srgb,var(--warning)_45%,var(--border))] p-3 text-sm text-[var(--warning)]">
                {warnings.map((warning) => (
                  <div key={warning}>{warning}</div>
                ))}
              </div>
            ) : null}
          </CardBody>
        ) : null}
      </Card>
      {message ? (
        <div
          className={
            messageType === "success"
              ? "fixed bottom-4 right-4 z-50 w-[min(520px,calc(100vw-32px))] rounded-lg border border-[color-mix(in_srgb,var(--primary)_45%,var(--border))] bg-[var(--panel)] p-4 text-sm font-medium text-[var(--foreground)] shadow-lg"
              : "fixed bottom-4 right-4 z-50 w-[min(520px,calc(100vw-32px))] rounded-lg border border-[color-mix(in_srgb,var(--warning)_65%,var(--border))] bg-[var(--panel)] p-4 text-sm font-medium text-[var(--warning)] shadow-lg"
          }
          role="status"
        >
          {message}
        </div>
      ) : null}
      {analysis ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5 shadow-xl">
            <h3 className="text-lg font-semibold">Sipariş aktarımı onayı</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {analysis.platformName} platformundan gelen {analysis.orderCount} sipariş sisteme yüklenecek. Onaylıyor musunuz?
            </p>
            {analysis.duplicateOrderNumbers.length ? (
              <div className="mt-3 rounded-md border border-[color-mix(in_srgb,var(--warning)_45%,var(--border))] p-3 text-sm text-[var(--warning)]">
                Yüklemek istediğiniz {analysis.duplicateOrderNumbers.length} sipariş sistemde kayıtlı: {analysis.duplicateOrderNumbers.slice(0, 8).join(", ")}
                {analysis.duplicateOrderNumbers.length > 8 ? ", ..." : ""}. Nasıl devam etmek istiyorsunuz?
              </div>
            ) : null}
            {analysis.warnings.length ? (
              <div className="mt-3 space-y-1 text-sm text-[var(--warning)]">
                {analysis.warnings.map((warning) => (
                  <div key={warning}>{warning}</div>
                ))}
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isPending}
                onClick={() => {
                  setAnalysis(null);
                  setPendingFiles([]);
                }}
              >
                Vazgeç
              </Button>
              {analysis.duplicateOrderNumbers.length ? (
                <Button type="button" disabled={isPending} onClick={() => confirmUpload("overwrite")}>
                  Üzerine Yaz ve Güncelle
                </Button>
              ) : (
                <Button type="button" disabled={isPending} onClick={() => confirmUpload("skip")}>
                  Yükle
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
