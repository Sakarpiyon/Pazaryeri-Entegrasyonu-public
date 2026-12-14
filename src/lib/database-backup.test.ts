import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createDatabaseBackup, getDatabasePath, isSafeBackupFileName, listDatabaseBackups, restoreDatabaseBackup } from "@/lib/database-backup";

let tempRoot: string | undefined;
const originalDatabaseUrl = process.env.DATABASE_URL;

async function createTempProject() {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "pazaryeri-backup-"));
  await mkdir(path.join(tempRoot, "prisma"), { recursive: true });
  process.env.DATABASE_URL = "file:./dev.db";

  return tempRoot;
}

afterEach(async () => {
  process.env.DATABASE_URL = originalDatabaseUrl;

  if (tempRoot) {
    await rm(tempRoot, { recursive: true, force: true });
    tempRoot = undefined;
  }
});

describe("veritabanı yedekleme servisi", () => {
  it("SQLite veritabanını data_backup klasörüne zaman damgalı yedekler", async () => {
    const root = await createTempProject();
    await writeFile(path.join(root, "prisma", "dev.db"), "mevcut-veri");

    const backup = await createDatabaseBackup(root);
    const backups = await listDatabaseBackups(root);

    expect(isSafeBackupFileName(backup.name)).toBe(true);
    expect(backup.path).toContain(`${path.sep}data_backup${path.sep}`);
    expect(backups).toHaveLength(1);
    await expect(readFile(backup.path, "utf8")).resolves.toBe("mevcut-veri");
  });

  it("seçilen yedeği mevcut veritabanı dosyasının üzerine yazar", async () => {
    const root = await createTempProject();
    const databasePath = getDatabasePath(process.env.DATABASE_URL, root);
    await writeFile(databasePath, "ilk-veri");
    const backup = await createDatabaseBackup(root);
    await writeFile(databasePath, "sonradan-degisen-veri");

    await restoreDatabaseBackup(backup.name, root);

    await expect(readFile(databasePath, "utf8")).resolves.toBe("ilk-veri");
  });

  it("data_backup dışına çıkmaya çalışan dosya adını reddeder", async () => {
    const root = await createTempProject();
    await writeFile(path.join(root, "prisma", "dev.db"), "mevcut-veri");

    await expect(restoreDatabaseBackup("../dev.db", root)).rejects.toThrow("geçerli değil");
  });
});
