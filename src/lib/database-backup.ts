import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";

const BACKUP_EXTENSION = ".db";

export type DatabaseBackupFile = {
  name: string;
  path: string;
  size: number;
  createdAt: string;
};

export function getBackupDirectory(root = process.cwd()) {
  return path.join(root, "data_backup");
}

export function getDatabasePath(databaseUrl = process.env.DATABASE_URL, root = process.cwd()) {
  if (!databaseUrl?.startsWith("file:")) {
    throw new Error("Yalnızca yerel SQLite dosya veritabanı yedeklenebilir.");
  }

  const filePath = databaseUrl.slice("file:".length);

  if (path.isAbsolute(filePath)) {
    return filePath;
  }

  const normalizedPath = filePath.replaceAll("\\", "/");
  const relativePath = normalizedPath.startsWith("./") ? normalizedPath.slice(2) : normalizedPath;
  const prismaRelativePath = path.join(root, "prisma", relativePath);

  return path.resolve(prismaRelativePath);
}

export function createTimestamp(date = new Date()) {
  const pad = (value: number) => value.toString().padStart(2, "0");

  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join("-") + "_" + [
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds())
  ].join("-");
}

export function isSafeBackupFileName(fileName: string) {
  return /^pazaryeri-db-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.db$/.test(fileName);
}

export async function listDatabaseBackups(root = process.cwd()) {
  const backupDirectory = getBackupDirectory(root);

  try {
    await mkdir(backupDirectory, { recursive: true });
    const files = await readdir(backupDirectory);
    const backups = await Promise.all(
      files
        .filter((file) => isSafeBackupFileName(file))
        .map(async (file) => {
          const filePath = path.join(backupDirectory, file);
          const details = await stat(filePath);

          return {
            name: file,
            path: filePath,
            size: details.size,
            createdAt: details.birthtime.toISOString()
          } satisfies DatabaseBackupFile;
        })
    );

    return backups.sort((first, second) => second.name.localeCompare(first.name));
  } catch {
    return [];
  }
}

export async function createDatabaseBackup(root = process.cwd()) {
  const databasePath = getDatabasePath(process.env.DATABASE_URL, root);
  const backupDirectory = getBackupDirectory(root);
  const backupName = `pazaryeri-db-${createTimestamp()}${BACKUP_EXTENSION}`;
  const backupPath = path.join(backupDirectory, backupName);

  await mkdir(backupDirectory, { recursive: true });
  await copyFile(databasePath, backupPath);

  const details = await stat(backupPath);

  return {
    name: backupName,
    path: backupPath,
    size: details.size,
    createdAt: details.birthtime.toISOString()
  } satisfies DatabaseBackupFile;
}

export async function restoreDatabaseBackup(fileName: string, root = process.cwd()) {
  if (!isSafeBackupFileName(fileName)) {
    throw new Error("Seçilen yedek dosyası geçerli değil.");
  }

  const backupPath = path.join(getBackupDirectory(root), fileName);
  const databasePath = getDatabasePath(process.env.DATABASE_URL, root);

  await stat(backupPath);
  await copyFile(backupPath, databasePath);

  return { name: fileName, path: backupPath };
}
