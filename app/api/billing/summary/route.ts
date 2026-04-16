import { NextResponse } from "next/server";

type TokenQuotaResponse = {
  id?: number;
  name?: string;
  quota?: number;
};

type BillingSummaryResponse = {
  fetchedAt: string;
  overview: {
    tokenName: string | null;
    tokenQuota: number | null;
    userBalance: number | null;
    userQuota: number | null;
    userUsedQuota: number | null;
  };
  tokenQuota: {
    ok: boolean;
    status: number | null;
    data: TokenQuotaResponse | null;
    error: string | null;
  };
  userInfo: {
    ok: boolean;
    status: number | null;
    data: Record<string, unknown> | null;
    error: string | null;
    skipped: boolean;
  };
  usageRecords: {
    supported: false;
    reason: string;
  };
};

function getApiConfig() {
  const apiKey = process.env.PRODUCT_IMAGE_API_KEY?.trim();
  const baseUrl =
    process.env.PRODUCT_IMAGE_API_BASE_URL?.trim().replace(/\/$/, "") ??
    "https://gpt-best.apifox.cn";
  const timeoutMs = Number(process.env.PRODUCT_IMAGE_TIMEOUT_MS ?? "120000");
  const userId = process.env.PRODUCT_IMAGE_API_USER_ID?.trim() || "";

  if (!apiKey) {
    throw new Error("缺少 PRODUCT_IMAGE_API_KEY 配置。");
  }

  return {
    apiKey,
    baseUrl,
    timeoutMs,
    userId,
  };
}

function coerceNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function pickNumericField(
  data: Record<string, unknown> | null,
  keys: string[],
) {
  if (!data) {
    return null;
  }

  for (const key of keys) {
    const directValue = data[key];
    const parsed = coerceNumber(directValue);

    if (parsed !== null) {
      return parsed;
    }
  }

  return null;
}

async function fetchJson({
  url,
  headers,
  timeoutMs,
}: {
  url: string;
  headers: HeadersInit;
  timeoutMs: number;
}) {
  const response = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  const rawText = await response.text();
  const data = rawText ? JSON.parse(rawText) : null;

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

export async function GET() {
  try {
    const { apiKey, baseUrl, timeoutMs, userId } = getApiConfig();

    const [tokenQuotaResult, userInfoResult] = await Promise.all([
      (async () => {
        try {
          const result = await fetchJson({
            url: `${baseUrl}/v1/token/quota`,
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
            timeoutMs,
          });

          return {
            ok: result.ok,
            status: result.status,
            data: (result.data as TokenQuotaResponse | null) ?? null,
            error: result.ok ? null : "查询令牌余额失败。",
          };
        } catch (error) {
          return {
            ok: false,
            status: null,
            data: null,
            error:
              error instanceof Error ? error.message : "查询令牌余额失败。",
          };
        }
      })(),
      (async () => {
        if (!userId) {
          return {
            ok: false,
            status: null,
            data: null,
            error: "缺少 PRODUCT_IMAGE_API_USER_ID，无法调用用户余额接口。",
            skipped: true,
          };
        }

        try {
          const result = await fetchJson({
            url: `${baseUrl}/api/user/self`,
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "New-API-User": userId,
            },
            timeoutMs,
          });

          return {
            ok: result.ok,
            status: result.status,
            data: (result.data as Record<string, unknown> | null) ?? null,
            error: result.ok ? null : "获取用户余额信息失败。",
            skipped: false,
          };
        } catch (error) {
          return {
            ok: false,
            status: null,
            data: null,
            error:
              error instanceof Error ? error.message : "获取用户余额信息失败。",
            skipped: false,
          };
        }
      })(),
    ]);

    const summary: BillingSummaryResponse = {
      fetchedAt: new Date().toISOString(),
      overview: {
        tokenName: tokenQuotaResult.data?.name ?? null,
        tokenQuota: coerceNumber(tokenQuotaResult.data?.quota),
        userBalance: pickNumericField(userInfoResult.data, [
          "balance",
          "quota",
          "remain_quota",
          "remaining_quota",
        ]),
        userQuota: pickNumericField(userInfoResult.data, [
          "quota",
          "total_quota",
          "totalQuota",
        ]),
        userUsedQuota: pickNumericField(userInfoResult.data, [
          "used_quota",
          "usedQuota",
          "consumed_quota",
        ]),
      },
      tokenQuota: tokenQuotaResult,
      userInfo: userInfoResult,
      usageRecords: {
        supported: false,
        reason:
          "当前接口文档只提供“获取用户信息（余额）”和“查询令牌余额”，未提供消费记录或额度流水接口。",
      },
    };

    return NextResponse.json(summary);
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "获取账单信息失败。",
      },
      { status: 500 },
    );
  }
}
