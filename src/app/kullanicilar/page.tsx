import { AppShell } from "@/components/app-shell";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

const roles = [
  ["Admin", "Kullanıcı, katalog ve sistem ayarlarını yönetir."],
  ["Operatör", "Sipariş yükler, not ekler, çıktı ve gönderim işlemlerini yürütür."],
  ["Görüntüleyici", "Siparişleri arar, filtreler ve önizler."]
];

export default function UsersPage() {
  return (
    <AppShell title="Kullanıcılar" description="Yerel çok kullanıcılı yapı ve rol bazlı erişim yönetimi.">
      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold">Roller</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">İlk sürüm için rol modeli hazır; kullanıcı yönetimi ekranı bu modülde genişletilecek.</p>
        </CardHeader>
        <CardBody>
          <div className="grid gap-3 md:grid-cols-3">
            {roles.map(([title, description]) => (
              <div key={title} className="rounded-md bg-[var(--panel-strong)] p-4">
                <div className="font-medium">{title}</div>
                <div className="mt-1 text-sm text-[var(--muted)]">{description}</div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>
    </AppShell>
  );
}
