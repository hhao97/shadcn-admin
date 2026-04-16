"use client";

/* eslint-disable @next/next/no-img-element */

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  Clock3,
  FolderOpen,
  LoaderCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type HistoryTask = {
  id: string;
  taskNo: string;
  status: "pending" | "generating" | "completed";
  model: string;
  aspectRatio: string;
  productInfo: string;
  referenceCount: number;
  totalCount: number;
  successCount: number;
  failureCount: number;
  createdAt: string;
  updatedAt: string;
  assets: Array<{
    id: string;
    name: string;
    url: string;
    thumbnailUrl: string | null;
    mimeType: string;
    assetOrder: number;
  }>;
};

const statusMeta = {
  pending: {
    label: "待生成",
    className: "border-border text-muted-foreground",
    icon: Clock3,
  },
  generating: {
    label: "生成中",
    className: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    icon: LoaderCircle,
  },
  completed: {
    label: "完成",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    icon: CheckCircle2,
  },
} as const;

export default function ProductImageTaskHistoryPage() {
  const [tasks, setTasks] = useState<HistoryTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTasks = async (silent = false) => {
    try {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      const response = await fetch("/api/product-image-sets/tasks", {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "获取历史任务失败。");
      }

      setTasks(payload.tasks || []);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "获取历史任务失败，请重试。",
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  return (
    <>
      <div className="px-4 py-4 lg:px-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="size-4" />
              <span>AI 创作区</span>
              <span>/</span>
              <span>历史任务</span>
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                历史任务
              </h1>
              <p className="text-muted-foreground mt-1 text-sm">
                查看每次商品套图生成的任务编号、状态和已生成素材。
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => loadTasks(true)}
            disabled={isLoading || isRefreshing}
          >
            {isRefreshing ? (
              <LoaderCircle className="mr-2 size-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 size-4" />
            )}
            刷新
          </Button>
        </div>
      </div>

      <div className="@container/main px-4 pb-8 lg:px-6">
        {isLoading ? (
          <Card className="border-border/60">
            <CardContent className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">
              <LoaderCircle className="mr-2 size-4 animate-spin" />
              正在加载历史任务...
            </CardContent>
          </Card>
        ) : tasks.length === 0 ? (
          <Card className="border-border/60">
            <CardContent className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">
              还没有历史任务，先去商品套图页面发起一次生成。
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {tasks.map((task) => {
              const meta = statusMeta[task.status];
              const StatusIcon = meta.icon;

              return (
                <Card key={task.id} className="gap-3 py-4">
                  <CardHeader className="gap-2 px-4 pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <CardTitle className="text-base">
                          任务编号 {task.taskNo}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">
                          {new Intl.DateTimeFormat("zh-CN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(task.createdAt))}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("gap-1.5", meta.className)}
                      >
                        <StatusIcon
                          className={cn(
                            "size-3.5",
                            task.status === "generating" && "animate-spin",
                          )}
                        />
                        {meta.label}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 px-4">
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                      <div className="rounded-xl border bg-muted/15 px-3 py-3">
                        <p className="text-xs text-muted-foreground">模型</p>
                        <p className="mt-1 text-sm font-medium">{task.model}</p>
                      </div>
                      <div className="rounded-xl border bg-muted/15 px-3 py-3">
                        <p className="text-xs text-muted-foreground">比例</p>
                        <p className="mt-1 text-sm font-medium">
                          {task.aspectRatio}
                        </p>
                      </div>
                      <div className="rounded-xl border bg-muted/15 px-3 py-3">
                        <p className="text-xs text-muted-foreground">生成总数</p>
                        <p className="mt-1 text-sm font-medium">
                          {task.totalCount}
                        </p>
                      </div>
                      <div className="rounded-xl border bg-muted/15 px-3 py-3">
                        <p className="text-xs text-muted-foreground">成功数</p>
                        <p className="mt-1 text-sm font-medium">
                          {task.successCount}
                        </p>
                      </div>
                      <div className="rounded-xl border bg-muted/15 px-3 py-3">
                        <p className="text-xs text-muted-foreground">失败数</p>
                        <p className="mt-1 text-sm font-medium">
                          {task.failureCount}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border bg-muted/10 px-3 py-3">
                      <p className="text-xs text-muted-foreground">商品信息</p>
                      <p className="mt-1 line-clamp-3 text-sm">
                        {task.productInfo}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <FolderOpen className="size-4 text-muted-foreground" />
                        <p className="text-sm font-medium">
                          生成素材 ({task.assets.length})
                        </p>
                      </div>

                      {task.assets.length === 0 ? (
                        <div className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                          当前任务还没有生成素材。
                        </div>
                      ) : (
                        <ScrollArea className="w-full">
                          <div className="flex gap-3 pb-2">
                            {task.assets.map((item) => (
                              <a
                                key={item.id}
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="block w-40 shrink-0 overflow-hidden rounded-xl border bg-background transition hover:-translate-y-0.5 hover:shadow-md"
                              >
                                <img
                                  src={item.thumbnailUrl || item.url}
                                  alt={item.name}
                                  className="aspect-[4/5] h-full w-full object-cover"
                                />
                                <div className="space-y-1 p-2">
                                  <p className="line-clamp-1 text-xs font-medium">
                                    素材 ID：{item.id.slice(0, 8)}
                                  </p>
                                  <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                    {item.name}
                                  </p>
                                </div>
                              </a>
                            ))}
                          </div>
                        </ScrollArea>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
