import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

type UploadToR2Input = {
  body: Buffer | Uint8Array | string;
  contentType: string;
  keyPrefix: string;
  filename?: string;
  cacheControl?: string;
};

const DEFAULT_CACHE_CONTROL = "public, max-age=31536000, immutable";

function getRequiredEnv(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`缺少 ${name} 配置。`);
  }

  return value;
}

function getR2Config() {
  const accountId = getRequiredEnv("R2_ACCOUNT_ID");
  const accessKeyId = getRequiredEnv("R2_ACCESS_KEY_ID");
  const secretAccessKey = getRequiredEnv("R2_SECRET_ACCESS_KEY");
  const bucket = getRequiredEnv("R2_BUCKET");
  const publicBaseUrl = getRequiredEnv("R2_PUBLIC_BASE_URL").replace(/\/$/, "");
  const endpoint =
    process.env.R2_ENDPOINT?.trim().replace(/\/$/, "") ??
    `https://${accountId}.r2.cloudflarestorage.com`;

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    endpoint,
    publicBaseUrl,
  };
}

let r2Client: S3Client | null = null;

function getR2Client() {
  if (r2Client) {
    return r2Client;
  }

  const { endpoint, accessKeyId, secretAccessKey } = getR2Config();

  r2Client = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return r2Client;
}

function sanitizePathSegment(value: string) {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9._/-]+/g, "-")
    .replace(/\/+/g, "/")
    .replace(/^-+|-+$/g, "");
}

function sanitizeFilename(filename?: string) {
  const normalized =
    sanitizePathSegment(filename || "")
      .split("/")
      .pop() || "";

  if (normalized) {
    return normalized;
  }

  return "file";
}

function getFileExtension(filename?: string, contentType?: string) {
  const safeFilename = sanitizeFilename(filename);
  const explicitExtension = safeFilename.includes(".")
    ? safeFilename.split(".").pop()
    : "";

  if (explicitExtension) {
    return explicitExtension.toLowerCase();
  }

  const mimeMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/svg+xml": "svg",
    "application/pdf": "pdf",
    "text/plain": "txt",
    "application/json": "json",
  };

  return mimeMap[contentType || ""] || "bin";
}

function createObjectKey({
  keyPrefix,
  filename,
  contentType,
}: {
  keyPrefix: string;
  filename?: string;
  contentType?: string;
}) {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const baseName = sanitizeFilename(filename).replace(/\.[^.]+$/, "") || "file";
  const extension = getFileExtension(filename, contentType);
  const randomId = crypto.randomUUID();
  const prefix = sanitizePathSegment(keyPrefix).replace(/\/$/, "");

  return `${prefix}/${yyyy}/${mm}/${dd}/${baseName}-${randomId}.${extension}`;
}

export function buildR2PublicUrl(key: string) {
  const { publicBaseUrl } = getR2Config();

  return `${publicBaseUrl}/${key.replace(/^\/+/, "")}`;
}

export async function uploadToR2({
  body,
  contentType,
  keyPrefix,
  filename,
  cacheControl = DEFAULT_CACHE_CONTROL,
}: UploadToR2Input) {
  const client = getR2Client();
  const { bucket } = getR2Config();
  const key = createObjectKey({ keyPrefix, filename, contentType });

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: cacheControl,
    }),
  );

  return {
    key,
    url: buildR2PublicUrl(key),
    contentType,
  };
}

export async function uploadDataUrlToR2({
  dataUrl,
  keyPrefix,
  filename,
}: {
  dataUrl: string;
  keyPrefix: string;
  filename?: string;
}) {
  const match = dataUrl.match(/^data:([^;,]+);base64,(.+)$/);

  if (!match) {
    throw new Error("无效的 data URL，无法上传到 R2。");
  }

  const [, contentType, base64Data] = match;
  const body = Buffer.from(base64Data, "base64");

  return uploadToR2({
    body,
    contentType,
    keyPrefix,
    filename,
  });
}

export async function uploadRemoteFileToR2({
  sourceUrl,
  keyPrefix,
  filename,
  contentType,
}: {
  sourceUrl: string;
  keyPrefix: string;
  filename?: string;
  contentType?: string;
}) {
  const response = await fetch(sourceUrl, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`下载远程文件失败: ${response.status}`);
  }

  const body = Buffer.from(await response.arrayBuffer());
  const resolvedContentType =
    contentType ||
    response.headers.get("content-type") ||
    "application/octet-stream";

  return uploadToR2({
    body,
    contentType: resolvedContentType,
    keyPrefix,
    filename,
  });
}

export async function getR2ObjectBase64Data({ key }: { key: string }) {
  const client = getR2Client();
  const { bucket } = getR2Config();
  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  if (!response.Body) {
    throw new Error("R2 文件读取失败。");
  }

  const bytes = await response.Body.transformToByteArray();
  const contentType = response.ContentType || "application/octet-stream";

  return {
    contentType,
    base64: Buffer.from(bytes).toString("base64"),
  };
}
