import { getR2ObjectBase64Data } from "@/lib/r2";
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
  references: z.array(referenceImageSchema).min(1),
});

function resolveApiSettings() {
  const apiKey = process.env.PRODUCT_IMAGE_API_KEY?.trim();
  const baseUrl =
    process.env.PRODUCT_IMAGE_API_BASE_URL?.trim().replace(/\/$/, "") ??
    "https://gpt-best.apifox.cn";
  const timeoutMs = Number(process.env.PRODUCT_IMAGE_TIMEOUT_MS ?? "120000");
  const model = process.env.PRODUCT_IMAGE_ANALYSIS_MODEL?.trim() || "gpt-4o";

  if (!apiKey) {
    throw new Error("缺少 PRODUCT_IMAGE_API_KEY 配置。");
  }

  return {
    apiKey,
    model,
    timeoutMs,
    url: `${baseUrl}/v1/chat/completions`,
  };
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

function buildAnalysisRequestBody(model: string, images: string[]) {
  return {
    model,
    temperature: 0.2,
    max_tokens: 900,
    messages: [
      {
        role: "system",
        content:
          "你是一名资深跨境电商商品分析师。请基于用户上传的商品图片，提炼适合商品套图生成的商品信息。若某项无法确定，请明确写“无法从图片准确判断”，不要编造具体参数。",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: [
              "请分析这些商品图片，并严格按以下格式输出简体中文结果：",
              "[产品名称]：",
              "[产品尺寸]：",
              "[目标受众]：",
              "[核心卖点]：",
              "[材质描述]：",
              "[使用方式]：",
              "[产品类目]：",
              "",
              "要求：",
              "1. 只输出上述字段，不要添加前言、解释或 Markdown。",
              "2. [核心卖点] 用 3-5 条中文分号串联，适合直接用于商品卖点文案。",
              "3. [产品尺寸] 如果图片无法准确判断，明确写“无法从图片准确判断”。",
              "4. [产品类目] 尽量输出跨境电商常见英文类目路径。",
            ].join("\n"),
          },
          ...images.map((image) => ({
            type: "image_url" as const,
            image_url: {
              url: image,
            },
          })),
        ],
      },
    ],
  };
}

function extractTextContent(payload: unknown) {
  const body = payload as {
    choices?: Array<{
      message?: {
        content?: string;
      };
    }>;
  };

  return body.choices?.[0]?.message?.content?.trim() || "";
}

export async function POST(request: Request) {
  try {
    const payload = requestSchema.parse(await request.json());
    const { apiKey, model, timeoutMs, url } = resolveApiSettings();
    const referenceImages = await Promise.all(
      payload.references.map((image) => resolveReferenceImageInput(image)),
    );

    const upstreamResponse = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildAnalysisRequestBody(model, referenceImages)),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });

    const rawText = await upstreamResponse.text();
    const responseBody = rawText ? JSON.parse(rawText) : {};

    if (!upstreamResponse.ok) {
      const message =
        (responseBody as { error?: { message?: string } }).error?.message ??
        (responseBody as { message?: string }).message ??
        "商品图片分析失败。";

      return NextResponse.json(
        {
          message,
          detail: responseBody,
        },
        { status: upstreamResponse.status },
      );
    }

    const content = extractTextContent(responseBody);

    if (!content) {
      return NextResponse.json(
        {
          message: "接口返回成功，但未解析到分析结果。",
          detail: responseBody,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      content,
      model,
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
          error instanceof Error ? error.message : "商品信息分析接口异常。",
      },
      { status: 500 },
    );
  }
}
