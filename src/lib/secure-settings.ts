import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const FORMAT_VERSION = "v1";

function getEncryptionKey(secret = process.env.APP_SECRET) {
  if (!secret || secret.length < 32) {
    throw new Error("ERP şifresini güvenle saklamak için APP_SECRET değeri tanımlanmalıdır.");
  }

  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(value: string, secret = process.env.APP_SECRET) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [FORMAT_VERSION, iv.toString("base64url"), authTag.toString("base64url"), encrypted.toString("base64url")].join(":");
}

export function decryptSecret(value: string, secret = process.env.APP_SECRET) {
  const [version, iv, authTag, encrypted] = value.split(":");

  if (version !== FORMAT_VERSION || !iv || !authTag || !encrypted) {
    throw new Error("Şifreli veri formatı geçerli değil.");
  }

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(secret), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(authTag, "base64url"));

  return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
}
