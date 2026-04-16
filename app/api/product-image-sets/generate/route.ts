import {
  buildProductImagePrompt,
  type ProductImagePromptInput,
} from "@/features/product-image-sets/lib/prompt";
import {
  MODEL_ENDPOINT_MAP,
  PRODUCT_IMAGE_TYPE_MAP,
  MODEL_PROVIDER_NAME_MAP,
  type ProductAspectRatio,
  type ProductImageModelId,
  type ProductImageTypeId,
} from "@/features/product-image-sets/lib/config";
import { createAssetRecord } from "@/lib/assets";
import { attachAssetToProductImageSetTask } from "@/lib/product-image-set-tasks";
import {
  getR2ObjectBase64Data,
  uploadDataUrlToR2,
  uploadRemoteFileToR2,
} from "@/lib/r2";
import { NextResponse } from "next/server";
import { z } from "zod";

const referenceImageSchema = z
  .object({
    name: z.string().min(1),
    mimeType: z.string().min(1),
    key: z.string().min(1).optional(),
    data: z.string().min(1).optional(),
    url: z.string().min(1).optional(),
  })
  .refine((value) => Boolean(value.key || value.data || value.url), {
    message: "参考图必须至少提供 key、data 或 url 其中之一。",
  });

const requestSchema = z.object({
  model: z.enum(["nano-banana-3.1-flash", "nano-banana-2-pro"]),
  typeId: z.enum([
    "selling-point",
    "white-background",
    "scene",
    "close-up",
    "close-up-white",
  ]),
  aspectRatio: z.enum(["1:1", "2:3", "3:4", "3:2"]),
  countIndex: z.number().int().positive(),
  totalCount: z.number().int().positive(),
  taskId: z.string().uuid().optional(),
  productInfo: z.string().min(1),
  saleCountry: z.string().min(1),
  language: z.string().min(1),
  platform: z.string().min(1),
  themeColor: z.string().min(1),
  customSettings: z.string().default(""),
  references: z.array(referenceImageSchema).min(1),
});

type GeneratedImage = {
  mimeType?: string;
  dataUrl?: string;
  url?: string;
};

const DATA_URL_PREFIX_RE = /^data:/i;
const REMOTE_URL_PREFIX_RE = /^(https?:)?\/\//i;
const BLOB_URL_PREFIX_RE = /^blob:/i;
const BASE64_IMAGE_DATA_RE = /^[A-Za-z0-9+/=\s]+$/;

function looksLikeBase64ImageData(value: string) {
  const normalized = value.replace(/\s+/g, "");

  return (
    normalized.length >= 32 &&
    normalized.length % 4 === 0 &&
    BASE64_IMAGE_DATA_RE.test(value)
  );
}

function normalizeImageSource(value: string, mimeType = "image/png") {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return trimmedValue;
  }

  if (
    DATA_URL_PREFIX_RE.test(trimmedValue) ||
    REMOTE_URL_PREFIX_RE.test(trimmedValue) ||
    BLOB_URL_PREFIX_RE.test(trimmedValue)
  ) {
    return trimmedValue;
  }

  if (looksLikeBase64ImageData(trimmedValue)) {
    return `data:${mimeType};base64,${trimmedValue.replace(/\s+/g, "")}`;
  }

  return trimmedValue;
}

function createGenerationRequestBody({
  prompt,
  images,
  aspectRatio,
  model,
}: {
  prompt: string;
  images: string[];
  aspectRatio: ProductAspectRatio;
  model: ProductImageModelId;
}) {
  return {
    model: MODEL_PROVIDER_NAME_MAP[model],
    prompt,
    size: aspectRatio,
    response_format: "b64_json",
    image: images,
  };
}

function extractGeneratedImage(payload: unknown): GeneratedImage | null {
  if (typeof payload === "string") {
    const dataUrl = normalizeImageSource(payload);

    return DATA_URL_PREFIX_RE.test(dataUrl) ? { dataUrl } : { url: dataUrl };
  }

  const body = payload as Record<string, unknown>;
  const candidates = Array.isArray(body?.candidates) ? body.candidates : [];

  for (const candidate of candidates) {
    const parts =
      (candidate as { content?: { parts?: Array<Record<string, unknown>> } })
        .content?.parts ?? [];

    for (const part of parts) {
      const inlineData = part.inlineData as
        | { data?: string; mimeType?: string }
        | undefined;
      if (inlineData?.data) {
        const dataUrl = normalizeImageSource(
          inlineData.data,
          inlineData.mimeType ?? "image/png",
        );

        return {
          mimeType: inlineData.mimeType,
          dataUrl,
        };
      }

      const fileData = part.fileData as
        | { fileUri?: string; mimeType?: string }
        | undefined;
      if (fileData?.fileUri) {
        const normalizedFileUri = normalizeImageSource(
          fileData.fileUri,
          fileData.mimeType ?? "image/png",
        );

        return {
          mimeType: fileData.mimeType,
          ...(DATA_URL_PREFIX_RE.test(normalizedFileUri)
            ? { dataUrl: normalizedFileUri }
            : { url: normalizedFileUri }),
        };
      }
    }
  }

  const dataEntries = Array.isArray(body?.data) ? body.data : [];
  for (const entry of dataEntries) {
    const item = entry as {
      b64_json?: string;
      url?: string;
      mimeType?: string;
    };
    if (item.b64_json) {
      return {
        mimeType: item.mimeType,
        dataUrl: normalizeImageSource(
          item.b64_json,
          item.mimeType ?? "image/png",
        ),
      };
    }
    if (item.url) {
      const normalizedUrl = normalizeImageSource(
        item.url,
        item.mimeType ?? "image/png",
      );

      return {
        mimeType: item.mimeType,
        ...(DATA_URL_PREFIX_RE.test(normalizedUrl)
          ? { dataUrl: normalizedUrl }
          : { url: normalizedUrl }),
      };
    }
  }

  return null;
}

function resolveApiSettings(model: ProductImageModelId) {
  const apiKey = process.env.PRODUCT_IMAGE_API_KEY;
  const baseUrl =
    process.env.PRODUCT_IMAGE_API_BASE_URL?.replace(/\/$/, "") ??
    "https://gpt-best.apifox.cn";
  const timeoutMs = Number(process.env.PRODUCT_IMAGE_TIMEOUT_MS ?? "120000");

  if (!apiKey) {
    throw new Error("缺少 PRODUCT_IMAGE_API_KEY 配置。");
  }

  return {
    apiKey,
    url: `${baseUrl}${MODEL_ENDPOINT_MAP[model]}`,
    timeoutMs,
  };
}

function inferAssetKind(mimeType?: string) {
  return mimeType?.startsWith("video/") ? "video" : "image";
}

async function resolveReferenceImageInput(
  image: z.infer<typeof referenceImageSchema>,
) {
  if (image.data) {
    return `data:${image.mimeType};base64,${image.data}`;
  }

  if (image.key) {
    const { contentType, base64 } = await getR2ObjectBase64Data({
      key: image.key,
    });

    return `data:${contentType};base64,${base64}`;
  }

  if (image.url) {
    const response = await fetch(image.url, {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`参考图下载失败: ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || image.mimeType;
    const base64 = Buffer.from(await response.arrayBuffer()).toString("base64");

    return `data:${contentType};base64,${base64}`;
  }

  throw new Error("参考图缺少可读取的数据源。");
}

export async function POST(request: Request) {
  try {
    const payload = requestSchema.parse(await request.json());
    const { apiKey, url, timeoutMs } = resolveApiSettings(payload.model);
    const prompt = buildProductImagePrompt(payload as ProductImagePromptInput);
    const referenceImages = await Promise.all(
      payload.references.map((image) => resolveReferenceImageInput(image)),
    );

    const upstreamResponse = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        createGenerationRequestBody({
          model: payload.model,
          prompt,
          images: referenceImages,
          aspectRatio: payload.aspectRatio,
        }),
      ),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });

    const rawText = await upstreamResponse.text();
    const responseBody = rawText ? JSON.parse(rawText) : {};

    if (!upstreamResponse.ok) {
      const message =
        (responseBody as { error?: { message?: string } }).error?.message ??
        (responseBody as { message?: string }).message ??
        "图片生成失败。";

      return NextResponse.json(
        {
          message,
          detail: responseBody,
        },
        { status: upstreamResponse.status },
      );
    }

    const generatedImage = extractGeneratedImage(responseBody);

    if (!generatedImage) {
      return NextResponse.json(
        {
          message: "接口返回成功，但未解析到图片结果。",
          detail: responseBody,
        },
        { status: 502 },
      );
    }

    const storedImage = generatedImage.dataUrl
      ? await uploadDataUrlToR2({
          dataUrl: generatedImage.dataUrl,
          keyPrefix: "product-image-sets/generated",
          filename: `generated-${payload.model}.png`,
        })
      : generatedImage.url
        ? await uploadRemoteFileToR2({
            sourceUrl: generatedImage.url,
            keyPrefix: "product-image-sets/generated",
            filename: `generated-${payload.model}`,
            contentType: generatedImage.mimeType,
          })
        : null;

    if (!storedImage) {
      throw new Error("生成图片写入 R2 失败。");
    }

    const imageType =
      PRODUCT_IMAGE_TYPE_MAP[payload.typeId as ProductImageTypeId];

    const createdAsset = await createAssetRecord({
      name: `${imageType.label}-${new Date().toISOString().slice(0, 19)}`,
      kind: inferAssetKind(storedImage.contentType),
      libraryType: "creative",
      source: "ai_generated",
      mimeType: storedImage.contentType,
      r2Key: storedImage.key,
      url: storedImage.url,
      thumbnailUrl: storedImage.url,
      tags: [imageType.label, "AI生成"],
    });

    if (payload.taskId) {
      await attachAssetToProductImageSetTask({
        taskId: payload.taskId,
        assetId: createdAsset.id,
        assetOrder: payload.countIndex,
      });
    }

    return NextResponse.json({
      image: {
        mimeType: storedImage.contentType,
        key: storedImage.key,
        url: storedImage.url,
        assetId: createdAsset.id,
      },
      raw: responseBody,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: "请求参数不完整。",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        {
          message: "上游接口返回了非 JSON 数据，无法解析。",
        },
        { status: 502 },
      );
    }

    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "商品套图生成接口异常。",
      },
      { status: 500 },
    );
  }
}
