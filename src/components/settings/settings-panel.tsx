"use client";

import { ArchiveRestore, Building2, Database, Download, PlugZap, ServerCog, Settings2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { createLocalDatabaseBackup, discoverSavedErpCompanies, resetDatabaseSelection, restoreLocalDatabaseBackup, saveErpSettings, testSavedErpConnection, type DatabaseResetTarget } from "@/lib/actions/settings-actions";
import { type DatabaseBackupFile } from "@/lib/database-backup";
import { type ErpCompanyOption } from "@/lib/erp-connection";
import { type MarketplaceGroup } from "@/lib/marketplaces";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

type ResetStat = {
  code: string;
  name: string;
  group: MarketplaceGroup;
  orderCount: number;
  productCount: number;
  catalogCount: number;
};

type SettingsTab = "system" | "database" | "erp";

type ErpSettingsView = {
  brand: string;
  version: string;
  sqlServerAddress: string;
  databaseName: string;
  defaultCompanyDatabase: string;
  defaultCompanyName: string;
  defaultPeriodCode: string;
  username: string;
  hasPassword: boolean;
};

const tabs: { key: SettingsTab; label: string; icon: typeof Settings2 }[] = [
  { key: "system", label: "Sistem Ayarları", icon: Settings2 },
  { key: "database", label: "Uygulama Veri Tabanı Ayarları", icon: Database },
  { key: "erp", label: "ERP Ayarları", icon: ServerCog }
];

export function SettingsPanel({
  resetStats,
  initialBackups,
  initialErpSettings
}: {
  resetStats: ResetStat[];
  initialBackups: DatabaseBackupFile[];
  initialErpSettings: ErpSettingsView;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<SettingsTab>("system");
  const [stats, setStats] = useState(resetStats);
  const [backups, setBackups] = useState(initialBackups);
  const [erpSettings, setErpSettings] = useState(initialErpSettings);
  const [erpCompanies, setErpCompanies] = useState<ErpCompanyOption[]>(
    initialErpSettings.defaultCompanyDatabase
      ? [
          {
            databaseName: initialErpSettings.defaultCompanyDatabase,
            companyName: initialErpSettings.defaultCompanyName,
            displayName: initialErpSettings.defaultCompanyName
              ? `${initialErpSettings.defaultCompanyDatabase} - ${initialErpSettings.defaultCompanyName}`
              : initialErpSettings.defaultCompanyDatabase
          }
        ]
      : []
  );
  const [erpPassword, setErpPassword] = useState("");
  const [selectedBackup, setSelectedBackup] = useState(initialBackups[0]?.name ?? "");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [selectedTargets, setSelectedTargets] = useState<DatabaseResetTarget[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    setStats(resetStats);
  }, [resetStats]);

  useEffect(() => {
    setBackups(initialBackups);
    setSelectedBackup((current) => (current && initialBackups.some((backup) => backup.name === current) ? current : initialBackups[0]?.name ?? ""));
  }, [initialBackups]);

  useEffect(() => {
    setErpSettings(initialErpSettings);
  }, [initialErpSettings]);

  const selectedStats = stats.filter((stat) => selectedPlatforms.includes(stat.code));
  const selectedOrderCount = selectedTargets.includes("orders") ? selectedStats.reduce((total, stat) => total + stat.orderCount, 0) : 0;
  const selectedProductCount = selectedTargets.includes("products") ? selectedStats.reduce((total, stat) => total + stat.productCount, 0) : 0;
  const selectedCatalogCount = selectedTargets.includes("products") ? selectedStats.reduce((total, stat) => total + stat.catalogCount, 0) : 0;
  const canReset = selectedPlatforms.length > 0 && selectedTargets.length > 0 && (selectedOrderCount > 0 || selectedProductCount > 0 || selectedCatalogCount > 0);
  const canTestErpConnection = Boolean(erpSettings.sqlServerAddress && erpSettings.username && erpSettings.hasPassword);
  const platformGroups = [
    { key: "MARKETPLACE", title: "Pazaryerleri", options: stats.filter((stat) => stat.group === "MARKETPLACE") },
    { key: "ECOMMERCE", title: "E-ticaret Platformları", options: stats.filter((stat) => stat.group === "ECOMMERCE") }
  ];
  const summary = useMemo(() => {
    if (!selectedPlatforms.length) return "Önce silinecek platformu seçin.";
    if (!selectedTargets.length) return "Ürünler, siparişler veya ikisini birlikte seçin.";

    const parts = [
      selectedTargets.includes("orders") ? `${selectedOrderCount.toLocaleString("tr-TR")} sipariş` : "",
      selectedTargets.includes("products") ? `${selectedProductCount.toLocaleString("tr-TR")} ürün` : "",
      selectedCatalogCount ? `${selectedCatalogCount.toLocaleString("tr-TR")} katalog kaydı` : ""
    ].filter(Boolean);

    return parts.length ? `${selectedStats.map((stat) => stat.name).join(", ")} için ${parts.join(", ")} silinecek.` : "Seçime uygun silinecek kayıt bulunmuyor.";
  }, [selectedCatalogCount, selectedOrderCount, selectedPlatforms.length, selectedProductCount, selectedStats, selectedTargets]);

  function togglePlatform(code: string) {
    setSelectedPlatforms((current) => (current.includes(code) ? current.filter((item) => item !== code) : [...current, code]));
  }

  function toggleTarget(target: DatabaseResetTarget) {
    setSelectedTargets((current) => (current.includes(target) ? current.filter((item) => item !== target) : [...current, target]));
  }

  function confirmReset() {
    const platformsToReset = selectedPlatforms;
    const targetsToReset = selectedTargets;

    startTransition(async () => {
      const result = await resetDatabaseSelection({
        marketplaceCodes: platformsToReset,
        targets: targetsToReset
      });
      setMessage(result.message);
      setConfirmOpen(false);
      if (result.ok) {
        setStats((current) =>
          current.map((stat) =>
            platformsToReset.includes(stat.code)
              ? {
                  ...stat,
                  orderCount: targetsToReset.includes("orders") ? 0 : stat.orderCount,
                  productCount: targetsToReset.includes("products") ? 0 : stat.productCount,
                  catalogCount: targetsToReset.includes("products") ? 0 : stat.catalogCount
                }
              : stat
          )
        );
        setSelectedPlatforms([]);
        setSelectedTargets([]);
      }
      router.refresh();
    });
  }

  function formatBackupSize(size: number) {
    return `${(size / 1024 / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB`;
  }

  function formatBackupDate(date: string) {
    return new Intl.DateTimeFormat("tr-TR", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(date));
  }

  function createBackup() {
    startTransition(async () => {
      const result = await createLocalDatabaseBackup();
      setMessage(result.message);
      setBackups(result.backups);
      setActiveTab("database");
      if (result.ok && result.backup) {
        setSelectedBackup(result.backup.name);
      }
      router.refresh();
    });
  }

  function confirmRestore() {
    const backupToRestore = selectedBackup;

    startTransition(async () => {
      const result = await restoreLocalDatabaseBackup(backupToRestore);
      setMessage(result.message);
      setBackups(result.backups);
      setRestoreConfirmOpen(false);
      setActiveTab("database");
      router.refresh();
    });
  }

  function saveErpSettingsForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await saveErpSettings(formData);
      setMessage(result.message);
      setActiveTab("erp");
      if (result.ok && result.settings) {
        setErpSettings(result.settings);
        setErpPassword("");
      }
      router.refresh();
    });
  }

  function testErpConnection() {
    startTransition(async () => {
      const result = await testSavedErpConnection();
      setMessage(result.message);
      setActiveTab("erp");
    });
  }

  function discoverErpCompanies() {
    startTransition(async () => {
      const result = await discoverSavedErpCompanies();
      setMessage(result.message);
      setActiveTab("erp");
      if (result.ok) {
        setErpCompanies(result.companies);
        setErpSettings((current) => {
          const selectedCompany = result.companies.find((company) => company.databaseName === current.defaultCompanyDatabase);
          return selectedCompany
            ? {
                ...current,
                defaultCompanyName: selectedCompany.companyName
              }
            : current;
        });
      }
    });
  }

  function selectDefaultCompany(databaseName: string) {
    const selectedCompany = erpCompanies.find((company) => company.databaseName === databaseName);
    setErpSettings((current) => ({
      ...current,
      defaultCompanyDatabase: databaseName,
      defaultCompanyName: selectedCompany?.companyName ?? ""
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto rounded-md border border-[var(--border)] bg-[var(--panel)] p-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              className={[
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition",
                isActive ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted)] hover:bg-[var(--panel-strong)] hover:text-[var(--foreground)]"
              ].join(" ")}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveTab(tab.key)}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {message ? <div className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3 text-sm text-[var(--primary)]">{message}</div> : null}

      {activeTab === "system" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <h2 className="text-base font-semibold">Sistem Ayarları</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">KDV oranları, platform kullanımı ve dosya işleme davranışları.</p>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <label className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-4">
                  <span className="block text-sm font-medium">Varsayılan KDV Oranı</span>
                  <span className="mt-1 block text-xs text-[var(--muted)]">Katalogda KDV oranı yoksa kullanılır.</span>
                  <div className="mt-3 flex items-center gap-2">
                    <input className="h-10 w-24 rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm" defaultValue="20" inputMode="decimal" />
                    <span className="text-sm text-[var(--muted)]">%</span>
                  </div>
                </label>
                <label className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-4">
                  <span className="block text-sm font-medium">Pazaryeri Algılama</span>
                  <span className="mt-1 block text-xs text-[var(--muted)]">Dosya başlıklarına göre adaptör otomatik seçilir.</span>
                  <select className="mt-3 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm" defaultValue="automatic">
                    <option value="automatic">Otomatik algıla</option>
                    <option value="manual">Kullanıcı seçsin</option>
                  </select>
                </label>
                <div className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-4">
                  <div className="text-sm font-medium">Yerel Depolama</div>
                  <div className="mt-1 text-xs text-[var(--muted)]">Siparişler SQLite veritabanında tutulur.</div>
                  <div className="mt-3 text-sm font-medium">prisma/dev.db</div>
                </div>
              </div>

              <fieldset className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                <legend className="px-1 text-xs font-medium uppercase text-[var(--muted)]">Kullanılan Platformlar</legend>
                <div className="grid gap-4 md:grid-cols-2">
                  {platformGroups.map((group) => (
                    <div key={group.key}>
                      <div className="mb-2 text-xs font-medium uppercase text-[var(--muted)]">{group.title}</div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {group.options.map((stat) => (
                          <label key={stat.code} className="flex items-start gap-2 rounded-md p-2 text-sm hover:bg-[var(--panel)]">
                            <input className="mt-1 h-4 w-4 accent-[var(--primary)]" type="checkbox" defaultChecked />
                            <span>
                              <span className="block font-medium">{stat.name}</span>
                              <span className="block text-xs text-[var(--muted)]">
                                {stat.orderCount.toLocaleString("tr-TR")} sipariş, {stat.productCount.toLocaleString("tr-TR")} ürün
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </fieldset>
            </CardBody>
          </Card>
        </div>
      ) : null}

      {activeTab === "database" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="rounded-md bg-[var(--panel-strong)] p-2 text-[var(--primary)]">
                  <ArchiveRestore size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold">Veri Tabanı Yedekleme</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">Yerel SQLite veritabanını proje klasöründeki data_backup klasörüne alır veya seçilen yedekten geri döner.</p>
                </div>
              </div>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="grid gap-3 lg:grid-cols-[1fr_1.4fr]">
                <div className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                  <div className="text-sm font-medium">Zaman Damgalı Yedek</div>
                  <div className="mt-1 text-sm text-[var(--muted)]">Dosya adı tarih ve saat bilgisiyle oluşturulur. Mevcut veritabanı değiştirilmez.</div>
                  <Button type="button" className="mt-3" disabled={isPending} onClick={createBackup}>
                    <Download size={16} />
                    Yedek Al
                  </Button>
                </div>

                <div className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                  <label className="text-sm font-medium" htmlFor="database-backup">
                    Yedekten Geri Dön
                  </label>
                  <select
                    id="database-backup"
                    className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm text-[var(--foreground)]"
                    value={selectedBackup}
                    disabled={!backups.length || isPending}
                    onChange={(event) => setSelectedBackup(event.target.value)}
                  >
                    {backups.length ? (
                      backups.map((backup) => (
                        <option key={backup.name} value={backup.name}>
                          {backup.name} - {formatBackupSize(backup.size)}
                        </option>
                      ))
                    ) : (
                      <option value="">Henüz yedek yok</option>
                    )}
                  </select>
                  <div className="mt-2 text-xs text-[var(--muted)]">
                    {selectedBackup
                      ? `Seçili yedek: ${formatBackupDate(backups.find((backup) => backup.name === selectedBackup)?.createdAt ?? new Date().toISOString())}`
                      : "Geri dönmek için önce yedek alın."}
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Button type="button" variant="danger" disabled={!selectedBackup || isPending} onClick={() => setRestoreConfirmOpen(true)}>
                      <ArchiveRestore size={16} />
                      Yedeği Geri Yükle
                    </Button>
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="rounded-md bg-[var(--panel-strong)] p-2 text-[var(--primary)]">
                  <Database size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold">Veri Tabanı Sıfırlama</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">Seçilen platformun ürün ve sipariş kayıtlarını toplu silmek için kullanılır.</p>
                </div>
              </div>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
                <fieldset className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                  <legend className="px-1 text-xs font-medium uppercase text-[var(--muted)]">Platform</legend>
                  <div className="grid gap-4 md:grid-cols-2">
                    {platformGroups.map((group) => (
                      <div key={group.key}>
                        <div className="mb-2 text-xs font-medium uppercase text-[var(--muted)]">{group.title}</div>
                        <div className="space-y-2">
                          {group.options.map((stat) => (
                            <label key={stat.code} className="flex items-start gap-2 rounded-md p-2 text-sm hover:bg-[var(--panel)]">
                              <input
                                className="mt-1 h-4 w-4 accent-[var(--primary)]"
                                type="checkbox"
                                checked={selectedPlatforms.includes(stat.code)}
                                onChange={() => togglePlatform(stat.code)}
                              />
                              <span className="min-w-0">
                                <span className="block font-medium">{stat.name}</span>
                                <span className="block text-xs text-[var(--muted)]">
                                  {stat.orderCount.toLocaleString("tr-TR")} sipariş, {stat.productCount.toLocaleString("tr-TR")} ürün
                                </span>
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                  <legend className="px-1 text-xs font-medium uppercase text-[var(--muted)]">Silinecek Veri</legend>
                  <div className="space-y-2">
                    <label className="flex items-start gap-2 rounded-md p-2 text-sm hover:bg-[var(--panel)]">
                      <input
                        className="mt-1 h-4 w-4 accent-[var(--primary)]"
                        type="checkbox"
                        checked={selectedTargets.includes("orders")}
                        onChange={() => toggleTarget("orders")}
                      />
                      <span>
                        <span className="block font-medium">Siparişler</span>
                        <span className="block text-xs text-[var(--muted)]">Sipariş kalemleri, toplamları ve aksiyon loglarıyla birlikte silinir.</span>
                      </span>
                    </label>
                    <label className="flex items-start gap-2 rounded-md p-2 text-sm hover:bg-[var(--panel)]">
                      <input
                        className="mt-1 h-4 w-4 accent-[var(--primary)]"
                        type="checkbox"
                        checked={selectedTargets.includes("products")}
                        onChange={() => toggleTarget("products")}
                      />
                      <span>
                        <span className="block font-medium">Ürünler</span>
                        <span className="block text-xs text-[var(--muted)]">Katalog ürünleri ve ilgili katalog aktarım kayıtları silinir.</span>
                      </span>
                    </label>
                  </div>
                </fieldset>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                <div>
                  <div className="text-sm font-medium">Silme Özeti</div>
                  <div className="mt-1 text-sm text-[var(--muted)]">{summary}</div>
                </div>
                <Button type="button" variant="danger" disabled={!canReset || isPending} onClick={() => setConfirmOpen(true)}>
                  <Trash2 size={16} />
                  Seçili Verileri Sil
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      ) : null}

      {activeTab === "erp" ? (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">ERP Ayarları</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Kullanılan ERP ve MS SQL bağlantı bilgileri.</p>
          </CardHeader>
          <CardBody className="space-y-4">
            <form className="space-y-4" onSubmit={saveErpSettingsForm}>
              <div className="grid gap-3 md:grid-cols-2">
              <label className="text-sm font-medium">
                ERP Markası
                <select
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="brand"
                  value={erpSettings.brand}
                  onChange={(event) => setErpSettings((current) => ({ ...current, brand: event.target.value }))}
                >
                  <option value="">Seçilmedi</option>
                  <option value="logo">Logo</option>
                  <option value="netsis">Netsis</option>
                  <option value="mikro">Mikro</option>
                  <option value="link">Link</option>
                  <option value="eta">ETA</option>
                  <option value="uyumsoft">Uyumsoft</option>
                  <option value="other">Diğer</option>
                </select>
              </label>
              <label className="text-sm font-medium">
                ERP Sürümü
                <input
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="version"
                  placeholder="Örn. 3.0, Tiger 3, GO Wings"
                  value={erpSettings.version}
                  onChange={(event) => setErpSettings((current) => ({ ...current, version: event.target.value }))}
                />
              </label>
              <label className="text-sm font-medium">
                MS SQL Sunucu / Instance
                <input
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="sqlServerAddress"
                  placeholder="SERVER\\SRVEXP veya 192.0.2.10"
                  value={erpSettings.sqlServerAddress}
                  onChange={(event) => setErpSettings((current) => ({ ...current, sqlServerAddress: event.target.value }))}
                />
              </label>
              <label className="text-sm font-medium">
                Bağlantıda Açılacak Veritabanı (Opsiyonel)
                <input
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="databaseName"
                  placeholder="Boş bırakılabilir"
                  value={erpSettings.databaseName}
                  onChange={(event) => setErpSettings((current) => ({ ...current, databaseName: event.target.value }))}
                />
                <span className="mt-1 block text-xs text-[var(--muted)]">
                  Bağlantı testi için zorunlu değildir. Varsayılan şirket seçimi aşağıdaki listeden yapılır.
                </span>
              </label>
              <label className="text-sm font-medium">
                Kullanıcı Adı
                <input
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="username"
                  autoComplete="username"
                  value={erpSettings.username}
                  onChange={(event) => setErpSettings((current) => ({ ...current, username: event.target.value }))}
                />
              </label>
              <label className="text-sm font-medium">
                Şifre
                <input
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={erpSettings.hasPassword ? "Kayıtlı şifre korunur" : ""}
                  value={erpPassword}
                  onChange={(event) => setErpPassword(event.target.value)}
                />
                <span className="mt-1 block text-xs text-[var(--muted)]">
                  {erpSettings.hasPassword ? "Boş bırakırsanız kayıtlı şifre korunur." : "Şifre veritabanında şifrelenmiş olarak saklanır."}
                </span>
              </label>
              <label className="text-sm font-medium">
                Varsayılan Şirket / Veritabanı
                <select
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="defaultCompanyDatabase"
                  value={erpSettings.defaultCompanyDatabase}
                  onChange={(event) => selectDefaultCompany(event.target.value)}
                >
                  <option value="">Seçilmedi</option>
                  {erpCompanies.map((company) => (
                    <option key={company.databaseName} value={company.databaseName}>
                      {company.displayName}
                    </option>
                  ))}
                </select>
                <input type="hidden" name="defaultCompanyName" value={erpSettings.defaultCompanyName} />
                <span className="mt-1 block text-xs text-[var(--muted)]">
                  Link Yeni Nesil için YNS ile başlayan şirket veritabanları listelenir; kısa ad GEN14CAR içindeki SirketKisaAdi alanından okunur.
                </span>
              </label>
              <label className="text-sm font-medium">
                Varsayılan Dönem Kodu
                <input
                  className="mt-2 h-10 w-full rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 text-sm"
                  name="defaultPeriodCode"
                  placeholder="Örn. 14"
                  value={erpSettings.defaultPeriodCode}
                  onChange={(event) => setErpSettings((current) => ({ ...current, defaultPeriodCode: event.target.value }))}
                />
                <span className="mt-1 block text-xs text-[var(--muted)]">Boş bırakılırsa aktarım sırasında dönem seçimi ayrıca istenebilir.</span>
              </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--panel-strong)] p-3">
                <div className="text-sm text-[var(--muted)]">ERP bağlantı bilgileri, varsayılan şirket ve dönem seçimi uygulama veritabanında tutulur; şifre düz metin olarak kaydedilmez.</div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" disabled={!canTestErpConnection || isPending} onClick={discoverErpCompanies}>
                    <Building2 size={16} />
                    Şirketleri Listele
                  </Button>
                  <Button type="button" variant="secondary" disabled={!canTestErpConnection || isPending} onClick={testErpConnection}>
                    <PlugZap size={16} />
                    Bağlantı Testi
                  </Button>
                  <Button type="submit" disabled={isPending}>
                    Ayarları Kaydet
                  </Button>
                </div>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {confirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5 shadow-xl">
            <h3 className="text-lg font-semibold">Veri tabanı sıfırlama onayı</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">{summary}</p>
            <div className="mt-3 rounded-md border border-[color-mix(in_srgb,var(--danger)_55%,var(--border))] p-3 text-sm text-[var(--danger)]">
              Bu işlem geri alınamaz. Seçilen kayıtlar kalıcı olarak silinecek.
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isPending} onClick={() => setConfirmOpen(false)}>
                Vazgeç
              </Button>
              <Button type="button" variant="danger" disabled={isPending} onClick={confirmReset}>
                Sil ve Sıfırla
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {restoreConfirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5 shadow-xl">
            <h3 className="text-lg font-semibold">Yedekten geri dönme onayı</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {selectedBackup} dosyası geri yüklenecek. Veritabanında mevcut veri varsa üzerine yazılacak ve içerideki kayıtlar seçilen yedekteki kayıtlarla değiştirilecek.
            </p>
            <div className="mt-3 rounded-md border border-[color-mix(in_srgb,var(--danger)_55%,var(--border))] p-3 text-sm text-[var(--danger)]">
              Bu işlem mevcut veritabanı dosyasını değiştirir. İşleme devam etmeden önce güncel yedek aldığınızdan emin olun.
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isPending} onClick={() => setRestoreConfirmOpen(false)}>
                Vazgeç
              </Button>
              <Button type="button" variant="danger" disabled={isPending} onClick={confirmRestore}>
                Onayla ve Geri Yükle
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
