import { Database, PackageSearch, Settings, Users } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "./ui/theme-toggle";

const nav = [
  { label: "Siparişler", icon: PackageSearch, href: "/" },
  { label: "Katalog", icon: Database, href: "/katalog" },
  { label: "Kullanıcılar", icon: Users, href: "/kullanicilar" },
  { label: "Ayarlar", icon: Settings, href: "/ayarlar" }
];

export function AppShell({
  children,
  title = "Sipariş Operasyonları",
  description = "Excel yükle, doğrula, önizle, arşivle ve çıktı al.",
  actions
}: {
  children: React.ReactNode;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[var(--background)]">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-[var(--border)] bg-[var(--panel)] p-4 lg:block">
          <div className="mb-8">
            <div className="text-lg font-semibold">Pazaryeri Entegrasyonu</div>
            <div className="mt-1 text-sm text-[var(--muted)]">Yerel operasyon paneli</div>
          </div>
          <nav className="space-y-1">
            {nav.map((item) => (
              <Link
                key={item.label}
                className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm text-[var(--foreground)] hover:bg-[var(--panel-strong)]"
                href={item.href}
                title={item.label}
              >
                <item.icon size={16} />
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>
        <section className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--background)_92%,transparent)] px-4 py-3 backdrop-blur">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold">{title}</h1>
                <p className="text-sm text-[var(--muted)]">{description}</p>
              </div>
              <div className="flex items-center gap-2">
                {actions}
                <ThemeToggle />
              </div>
            </div>
          </header>
          <div className="mx-auto w-full max-w-7xl flex-1 p-4">{children}</div>
        </section>
      </div>
    </main>
  );
}
