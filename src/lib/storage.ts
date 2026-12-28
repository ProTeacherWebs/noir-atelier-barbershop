import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";

const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export class StorageValidationError extends Error {
  readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = "StorageValidationError";
  }
}

export async function saveUploadedImage(file: File): Promise<{ url: string }> {
  const ext = ALLOWED_MIME_EXT[file.type];
  if (!ext) {
    throw new StorageValidationError(
      "Поддерживаются только изображения JPEG, PNG и WebP"
    );
  }

  if (file.size <= 0) {
    throw new StorageValidationError("Файл пуст");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new StorageValidationError("Размер файла не должен превышать 5 МБ");
  }

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (blobToken) {
    const blob = await put(`barbershop/${filename}`, buffer, {
      access: "public",
      contentType: file.type,
      token: blobToken,
    });
    return { url: blob.url };
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, filename), buffer);

  return { url: `/uploads/${filename}` };
}
