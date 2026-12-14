import { AppShell } from "@/components/app-shell";
import { FileUpload } from "@/components/orders/file-upload";
import { OrderHistory } from "@/components/orders/order-history";

export default async function Home({
  searchParams
}: {
  searchParams: Promise<{
    q?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: string;
    uploadId?: string;
    uploadIds?: string;
    recent?: string;
    platforms?: string | string[];
    erpStatus?: string;
    sortBy?: string;
    sortDir?: string;
  }>;
}) {
  const { q, dateFrom, dateTo, page, uploadId, uploadIds, recent, platforms, erpStatus, sortBy, sortDir } = await searchParams;
  const pageNumber = Number(page ?? "1");
  const resolvedUploadIds = uploadIds ?? uploadId;
  const platformParam = Array.isArray(platforms) ? platforms.join(",") : platforms;

  return (
    <AppShell>
      <div className="space-y-4">
        <section id="siparis-yukle">
          <FileUpload />
        </section>
        <section id="gecmis-siparisler">
          <OrderHistory
            query={q}
            dateFrom={dateFrom}
            dateTo={dateTo}
            platforms={platformParam}
            erpStatus={erpStatus}
            uploadIds={resolvedUploadIds}
            recent={recent === "1"}
            sortBy={sortBy}
            sortDir={sortDir}
            page={Number.isFinite(pageNumber) ? pageNumber : 1}
          />
        </section>
      </div>
    </AppShell>
  );
}
