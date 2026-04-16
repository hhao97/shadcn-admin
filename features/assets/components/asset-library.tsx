/* eslint-disable @next/next/no-img-element */
"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  CircleCheckBig,
  ImageIcon,
  LoaderCircle,
  Search,
  Tags,
  Upload,
  VideoIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type AssetLibraryType = "all" | "original" | "creative";
type AssetKind = "all" | "image" | "video";

type AssetItem = {
  id: string;
  name: string;
  kind: "image" | "video";
  libraryType: "original" | "creative";
  source: "user_upload" | "ai_generated";
  mimeType: string;
  size: number | null;
  r2Key: string;
  url: string;
  thumbnailUrl: string | null;
  createdAt: string;
  tags: string[];
};

type TagItem = {
  id: string;
  name: string;
  count: number;
};

type AssetStats = {
  all: number;
  original: number;
  creative: number;
};

const LIBRARY_TABS: Array<{
  value: AssetLibraryType;
  label: string;
  description: string;
}> = [
  {
    value: "original",
    label: "商品原图",
    description: "用户上传的商品原始图片和视频素材。",
  },
  {
    value: "creative",
    label: "创作素材",
    description: "AI 生成的图片视频，以及二次创作素材。",
  },
];

const KIND_FILTERS: Array<{ value: AssetKind; label: string }> = [
  { value: "all", label: "全部格式" },
  { value: "image", label: "图片" },
  { value: "video", label: "视频" },
];

function formatFileSize(size: number | null) {
  if (!size) {
    return "--";
  }

  if (size < 1024 * 1024) {
    return `${Math.round(size / 1024)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function AssetLibrary() {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [stats, setStats] = useState<AssetStats>({
    all: 0,
    original: 0,
    creative: 0,
  });
  const [tags, setTags] = useState<TagItem[]>([]);
  const [libraryType, setLibraryType] = useState<AssetLibraryType>("original");
  const [kind, setKind] = useState<AssetKind>("all");
  const [searchValue, setSearchValue] = useState("");
  const [tagFilter, setTagFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadTags, setUploadTags] = useState("");
  const [selectedAsset, setSelectedAsset] = useState<AssetItem | null>(null);
  const [editingTags, setEditingTags] = useState("");
  const [isSavingTags, setIsSavingTags] = useState(false);

  const activeTab = useMemo(
    () =>
      LIBRARY_TABS.find((item) => item.value === libraryType) ??
      LIBRARY_TABS[0],
    [libraryType],
  );

  const refreshTags = async () => {
    const response = await fetch("/api/assets/tags", {
      cache: "no-store",
    });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.message || "获取标签失败。");
    }

    setTags(payload.tags);
  };

  const refreshAssets = async () => {
    setIsLoading(true);

    try {
      const searchParams = new URLSearchParams();
      searchParams.set("libraryType", libraryType);
      searchParams.set("kind", kind);
      if (searchValue.trim()) {
        searchParams.set("q", searchValue.trim());
      }
      if (tagFilter !== "all") {
        searchParams.set("tag", tagFilter);
      }

      const response = await fetch(`/api/assets?${searchParams.toString()}`, {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "获取素材失败。");
      }

      setAssets(payload.assets);
      setStats(payload.stats);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "获取素材失败。");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryType, kind, tagFilter]);

  useEffect(() => {
    refreshTags().catch((error) => {
      toast.error(error instanceof Error ? error.message : "获取标签失败。");
    });
  }, []);

  const handleSearch = () => {
    refreshAssets();
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) {
      return;
    }

    try {
      setIsUploading(true);

      const uploadFormData = new FormData();
      uploadFormData.append("folder", `asset-library/${libraryType}`);
      files.forEach((file) => {
        uploadFormData.append("files", file);
      });

      const uploadResponse = await fetch("/api/storage/upload", {
        method: "POST",
        body: uploadFormData,
      });
      const uploadPayload = await uploadResponse.json();

      if (!uploadResponse.ok) {
        throw new Error(uploadPayload.message || "上传素材失败。");
      }

      const createResponse = await fetch("/api/assets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          libraryType,
          source: "user_upload",
          tags: uploadTags
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          files: uploadPayload.files.map(
            (file: {
              name: string;
              url: string;
              key: string;
              mimeType: string;
              size: number;
            }) => ({
              name: file.name,
              url: file.url,
              key: file.key,
              mimeType: file.mimeType,
              size: file.size,
            }),
          ),
        }),
      });
      const createPayload = await createResponse.json();

      if (!createResponse.ok) {
        throw new Error(createPayload.message || "写入素材库失败。");
      }

      toast.success("素材已上传并入库。");
      setUploadTags("");
      event.target.value = "";
      await Promise.all([refreshAssets(), refreshTags()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "上传素材失败。");
    } finally {
      setIsUploading(false);
    }
  };

  const openTagEditor = (asset: AssetItem) => {
    setSelectedAsset(asset);
    setEditingTags(asset.tags.join(", "));
  };

  const handleSaveTags = async () => {
    if (!selectedAsset) {
      return;
    }

    try {
      setIsSavingTags(true);
      const response = await fetch(`/api/assets/${selectedAsset.id}/tags`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tags: editingTags
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "保存标签失败。");
      }

      toast.success("标签已更新。");
      setSelectedAsset(null);
      await Promise.all([refreshAssets(), refreshTags()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存标签失败。");
    } finally {
      setIsSavingTags(false);
    }
  };

  return (
    <>
      <div className="px-4 py-4 lg:px-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">素材库</h1>
        </div>
      </div>

      <div className="@container/main px-4 pb-8 lg:px-6">
        <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
          <Card className="gap-3 py-4">
            <CardContent className="space-y-4 px-4">
              <div className="space-y-2">
                <p className="text-sm font-medium">素材分类</p>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setLibraryType("original")}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition",
                      libraryType === "original"
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border/60 text-muted-foreground hover:border-primary/30",
                    )}
                  >
                    <span>商品原图</span>
                    <Badge variant="secondary">{stats.original}</Badge>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLibraryType("creative")}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition",
                      libraryType === "creative"
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border/60 text-muted-foreground hover:border-primary/30",
                    )}
                  >
                    <span>创作素材</span>
                    <Badge variant="secondary">{stats.creative}</Badge>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">文件格式</p>
                <Select
                  value={kind}
                  onValueChange={(value) => setKind(value as AssetKind)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="选择格式" />
                  </SelectTrigger>
                  <SelectContent>
                    {KIND_FILTERS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <Tags className="size-4" />
                  标签
                </p>
                <ScrollArea className="h-72 rounded-xl border">
                  <div className="space-y-2 p-2">
                    <button
                      type="button"
                      onClick={() => setTagFilter("all")}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition",
                        tagFilter === "all"
                          ? "bg-primary/8 text-foreground"
                          : "text-muted-foreground hover:bg-muted",
                      )}
                    >
                      <span>全部标签</span>
                    </button>
                    {tags.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTagFilter(item.name)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition",
                          tagFilter === item.name
                            ? "bg-primary/8 text-foreground"
                            : "text-muted-foreground hover:bg-muted",
                        )}
                      >
                        <span className="truncate">{item.name}</span>
                        <Badge variant="secondary">{item.count}</Badge>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <CardTitle className="text-base">
                      {activeTab.label}
                    </CardTitle>
                    <CardDescription>{activeTab.description}</CardDescription>
                  </div>
                  <Badge variant="secondary">{stats[libraryType]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 px-4">
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
                  <div className="relative">
                    <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={searchValue}
                      onChange={(event) => setSearchValue(event.target.value)}
                      placeholder="搜索素材名称"
                      className="pl-9"
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          handleSearch();
                        }
                      }}
                    />
                  </div>

                  <Input
                    value={uploadTags}
                    onChange={(event) => setUploadTags(event.target.value)}
                    placeholder="上传时添加标签，逗号分隔"
                  />

                  <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90">
                    <Upload className="mr-2 size-4" />
                    {isUploading ? "上传中..." : "上传素材"}
                    <input
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      className="hidden"
                      disabled={isUploading}
                      onChange={handleUpload}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {tagFilter !== "all" && (
                    <Badge variant="secondary">标签: {tagFilter}</Badge>
                  )}
                  {kind !== "all" && (
                    <Badge variant="secondary">
                      格式: {kind === "image" ? "图片" : "视频"}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="text-base">素材列表</CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                {isLoading ? (
                  <div className="flex min-h-80 items-center justify-center rounded-2xl border border-dashed text-sm text-muted-foreground">
                    <LoaderCircle className="mr-2 size-4 animate-spin" />
                    加载素材中
                  </div>
                ) : assets.length === 0 ? (
                  <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 text-center">
                    <ImageIcon className="size-9 text-muted-foreground" />
                    <p className="mt-4 text-sm font-medium">暂无素材</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      可以先上传图片或视频，并为素材补充标签。
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-2 p-3 sm:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-7">
                    {assets.map((item) => (
                      <div
                        key={item.id}
                        className="group overflow-hidden rounded-lg border border-border/60 bg-card transition duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
                      >
                        <div className="relative aspect-square overflow-hidden bg-muted/20">
                          {item.kind === "video" ? (
                            <video
                              src={item.url}
                              className="h-full w-full object-cover"
                              controls
                            />
                          ) : (
                            <img
                              src={item.thumbnailUrl || item.url}
                              alt={item.name}
                              className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                            />
                          )}
                          <div className="absolute inset-0 bg-black/0 transition duration-200 group-hover:bg-black/5" />

                          <div className="absolute top-1.5 left-1.5 flex gap-1">
                            <Badge
                              variant="secondary"
                              className="px-1.5 py-0 text-[10px]"
                            >
                              {item.kind === "video" ? (
                                <VideoIcon className="mr-1 size-3.5" />
                              ) : (
                                <ImageIcon className="mr-1 size-3.5" />
                              )}
                              {item.kind === "video" ? "视频" : "图片"}
                            </Badge>
                            <Badge
                              variant="secondary"
                              className="px-1.5 py-0 text-[10px]"
                            >
                              {item.source === "ai_generated"
                                ? "AI 生成"
                                : "用户上传"}
                            </Badge>
                          </div>
                          <div className="absolute top-1.5 right-1.5 rounded-full bg-background/90 p-1 opacity-0 shadow-sm transition duration-200 group-hover:opacity-100">
                            <CircleCheckBig className="size-3.5 text-muted-foreground" />
                          </div>
                        </div>

                        <div className="space-y-1 p-1.5">
                          <div className="space-y-1">
                            <p className="line-clamp-1 text-[11px] font-medium leading-tight">
                              {item.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatFileSize(item.size)}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {item.tags.length === 0 ? (
                              <span className="text-xs text-muted-foreground">
                                暂无标签
                              </span>
                            ) : (
                              item.tags.slice(0, 2).map((tagName) => (
                                <Badge
                                  key={tagName}
                                  variant="outline"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  {tagName}
                                </Badge>
                              ))
                            )}
                          </div>

                          <div className="flex gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 flex-1 px-2 text-[11px]"
                              onClick={() => openTagEditor(item)}
                            >
                              编辑标签
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 flex-1 px-2 text-[11px]"
                              onClick={() => {
                                navigator.clipboard.writeText(item.url);
                                toast.success("素材地址已复制。");
                              }}
                            >
                              复制链接
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <Dialog
        open={Boolean(selectedAsset)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedAsset(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑素材标签</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted/20 px-3 py-2 text-sm">
              {selectedAsset?.name}
            </div>
            <Input
              value={editingTags}
              onChange={(event) => setEditingTags(event.target.value)}
              placeholder="多个标签使用逗号分隔"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedAsset(null)}
              >
                取消
              </Button>
              <Button
                type="button"
                disabled={isSavingTags}
                onClick={handleSaveTags}
              >
                {isSavingTags ? "保存中..." : "保存标签"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
