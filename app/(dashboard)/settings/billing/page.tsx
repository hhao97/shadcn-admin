"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { CreditCard, LoaderCircle, RefreshCw, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type BillingSummary = {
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
    data: {
      id?: number;
      name?: string;
      quota?: number;
    } | null;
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

function formatNumber(value: number | null) {
  if (value === null || Number.isNaN(value)) {
    return "--";
  }

  return new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits: 4,
  }).format(value);
}

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "--";
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

export default function BillingPage() {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const userInfoEntries = useMemo(
    () => Object.entries(summary?.userInfo.data ?? {}),
    [summary],
  );

  const loadBillingSummary = async (silent = false) => {
    try {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      const response = await fetch("/api/billing/summary", {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "获取账单信息失败。");
      }

      setSummary(payload);
      setError(null);
    } catch (nextError) {
      const message =
        nextError instanceof Error ? nextError.message : "获取账单信息失败。";
      setError(message);

      if (silent) {
        toast.error(message);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadBillingSummary();
  }, []);

  return (
    <div className="space-y-6 pb-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <h3 className="text-lg font-medium">Billing</h3>
          <p className="text-muted-foreground text-sm">
            查看当前账户余额、令牌额度，以及接口当前返回的账单相关字段。
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => loadBillingSummary(true)}
          disabled={isLoading || isRefreshing}
        >
          {isRefreshing ? (
            <LoaderCircle className="mr-2 size-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 size-4" />
          )}
          刷新余额
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="size-4" />
              当前余额
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tracking-tight">
              {formatNumber(summary?.overview.userBalance ?? null)}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              优先取用户余额接口中的 `balance/quota/remain_quota` 等字段。
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="size-4" />
              令牌额度
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tracking-tight">
              {formatNumber(summary?.overview.tokenQuota ?? null)}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              {summary?.overview.tokenName
                ? `令牌名称：${summary.overview.tokenName}`
                : "来自 /v1/token/quota 接口。"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">已使用额度</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tracking-tight">
              {formatNumber(summary?.overview.userUsedQuota ?? null)}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              仅在用户余额接口返回 `used_quota/usedQuota` 时显示。
            </p>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <Card className="border-border/60">
          <CardContent className="flex min-h-52 items-center justify-center text-sm text-muted-foreground">
            <LoaderCircle className="mr-2 size-4 animate-spin" />
            正在加载账单信息...
          </CardContent>
        </Card>
      ) : error ? (
        <Card className="border-destructive/40">
          <CardContent className="space-y-3 py-6">
            <p className="font-medium text-destructive">账单信息加载失败</p>
            <p className="text-muted-foreground text-sm">{error}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-base">接口状态</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">查询令牌余额</p>
                  <Badge
                    variant={summary?.tokenQuota.ok ? "default" : "secondary"}
                  >
                    {summary?.tokenQuota.ok
                      ? `HTTP ${summary.tokenQuota.status}`
                      : "不可用"}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-2 text-sm">
                  接口：`GET /v1/token/quota`
                </p>
                {summary?.tokenQuota.error && (
                  <p className="mt-2 text-sm text-destructive">
                    {summary.tokenQuota.error}
                  </p>
                )}
              </div>

              <div className="rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">获取用户信息（余额）</p>
                  <Badge
                    variant={
                      summary?.userInfo.ok
                        ? "default"
                        : summary?.userInfo.skipped
                          ? "outline"
                          : "secondary"
                    }
                  >
                    {summary?.userInfo.ok
                      ? `HTTP ${summary.userInfo.status}`
                      : summary?.userInfo.skipped
                        ? "未配置"
                        : "不可用"}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-2 text-sm">
                  接口：`GET /api/user/self`
                </p>
                {summary?.userInfo.error && (
                  <p className="mt-2 text-sm text-destructive">
                    {summary.userInfo.error}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-base">余额字段</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-56">字段</TableHead>
                      <TableHead>值</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-medium">token.name</TableCell>
                      <TableCell>
                        {formatValue(summary?.tokenQuota.data?.name)}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">token.quota</TableCell>
                      <TableCell>
                        {formatValue(summary?.tokenQuota.data?.quota)}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">
                        overview.userBalance
                      </TableCell>
                      <TableCell>
                        {formatValue(summary?.overview.userBalance)}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">
                        overview.userQuota
                      </TableCell>
                      <TableCell>
                        {formatValue(summary?.overview.userQuota)}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">
                        overview.userUsedQuota
                      </TableCell>
                      <TableCell>
                        {formatValue(summary?.overview.userUsedQuota)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
              <p className="text-muted-foreground text-xs">
                页面会按常见字段名自动提取余额、总额度和已用额度；如果接口字段变化，原始返回内容仍会在下方完整展示。
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-base">用户余额接口原始字段</CardTitle>
            </CardHeader>
            <CardContent>
              {userInfoEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed px-4 py-8 text-sm text-muted-foreground">
                  当前没有可展示的用户余额字段。
                </div>
              ) : (
                <div className="rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-56">字段名</TableHead>
                        <TableHead>值</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {userInfoEntries.map(([key, value]) => (
                        <TableRow key={key}>
                          <TableCell className="font-medium">{key}</TableCell>
                          <TableCell
                            className={cn(
                              "max-w-[640px] whitespace-normal break-all text-sm",
                            )}
                          >
                            {formatValue(value)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-base">使用额度记录</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border border-dashed px-4 py-8 text-sm text-muted-foreground">
                {summary?.usageRecords.reason}
              </div>
              <p className="text-muted-foreground text-xs">
                最近同步时间：
                {summary?.fetchedAt
                  ? new Intl.DateTimeFormat("zh-CN", {
                      dateStyle: "medium",
                      timeStyle: "medium",
                    }).format(new Date(summary.fetchedAt))
                  : "--"}
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
