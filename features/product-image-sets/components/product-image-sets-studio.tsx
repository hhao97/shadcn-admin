"use client";
/* eslint-disable @next/next/no-img-element */

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { generateRandomUUID } from "@/helpers/generate-random-uuid";
import { cn } from "@/lib/utils";
import {
  PRODUCT_ASPECT_RATIOS,
  PRODUCT_IMAGE_MODELS,
  PRODUCT_IMAGE_TYPES,
  type ProductAspectRatio,
  type ProductImageModelId,
  type ProductImageTypeId,
} from "@/features/product-image-sets/lib/config";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  CircleCheckBig,
  FolderOpen,
  ImagePlus,
  LoaderCircle,
  Minus,
  Package2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

type UploadedReferenceImage = {
  id: string;
  name: string;
  mimeType: string;
  key: string;
  url: string;
  previewUrl: string;
};

type AssetPickerItem = {
  id: string;
  name: string;
  kind: "image" | "video";
  libraryType: "original" | "creative";
  mimeType: string;
  r2Key: string;
  url: string;
  thumbnailUrl: string | null;
  tags: string[];
};

type ImageTypeState = Record<
  ProductImageTypeId,
  {
    enabled: boolean;
    count: number;
  }
>;

type GenerationStatus = "queued" | "generating" | "completed" | "failed";

type GenerationTask = {
  id: string;
  typeId: ProductImageTypeId;
  typeLabel: string;
  countIndex: number;
  totalCount: number;
  status: GenerationStatus;
  error?: string;
  image?: {
    assetId?: string;
    dataUrl?: string;
    url?: string;
    key?: string;
    mimeType?: string;
  };
};

type HistoryTaskSummary = {
  id: string;
  taskNo: string;
  status: GenerationStatus;
  successCount: number;
  failureCount: number;
  totalCount: number;
};

type BrandGeneLibraryItem = {
  id: string;
  name: string;
  themeToneId: string;
  themeColor: string;
  fontStyleId: string;
  regionId: string;
  languageId: string;
  platformId: string;
  customPrompt: string;
};

const CUSTOM_BRAND_OPTION = {
  id: "custom",
  name: "自定义品牌配置",
  themeColor: "#6d5dfc",
  saleCountry: "美国",
  language: "英语",
  platform: "Amazon",
  customSettings: "",
};

const REGION_LABEL_MAP: Record<string, string> = {
  us: "美国",
  uk: "英国",
  de: "德国",
  fr: "法国",
};

const LANGUAGE_LABEL_MAP: Record<string, string> = {
  en: "英语",
  zh: "中文",
  de: "德语",
  fr: "法语",
};

const PLATFORM_LABEL_MAP: Record<string, string> = {
  amazon: "Amazon",
  "tiktok-shop": "TikTok Shop",
  temu: "Temu",
  shopify: "独立站",
};

const DATA_URL_PREFIX_RE = /^data:/i;
const REMOTE_URL_PREFIX_RE = /^(https?:)?\/\//i;
const BLOB_URL_PREFIX_RE = /^blob:/i;
const BASE64_IMAGE_DATA_RE = /^[A-Za-z0-9+/=\s]+$/;

const createInitialTypeState = (): ImageTypeState =>
  PRODUCT_IMAGE_TYPES.reduce((acc, item) => {
    acc[item.id] = {
      enabled: true,
      count: item.defaultCount,
    };
    return acc;
  }, {} as ImageTypeState);

const looksLikeBase64ImageData = (value: string) => {
  const normalized = value.replace(/\s+/g, "");

  return (
    normalized.length >= 32 &&
    normalized.length % 4 === 0 &&
    BASE64_IMAGE_DATA_RE.test(value)
  );
};

const resolveImageSrc = (
  image?: GenerationTask["image"] | string | null,
  fallbackMimeType = "image/png",
) => {
  const rawValue =
    typeof image === "string" ? image : image?.dataUrl || image?.url || "";
  const mimeType =
    typeof image === "string"
      ? fallbackMimeType
      : image?.mimeType || fallbackMimeType;
  const trimmedValue = rawValue.trim();

  if (!trimmedValue) {
    return "";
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
};

const statusMeta: Record<
  GenerationStatus,
  { label: string; className: string; icon: typeof Clock3 }
> = {
  queued: {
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
    label: "已完成",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  failed: {
    label: "失败",
    className:
      "border-destructive/30 bg-destructive/10 text-destructive dark:text-destructive",
    icon: AlertCircle,
  },
};

export function ProductImageSetsStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [brandPresetId, setBrandPresetId] = useState(CUSTOM_BRAND_OPTION.id);
  const [brandLibraryItems, setBrandLibraryItems] = useState<
    BrandGeneLibraryItem[]
  >([]);
  const [isBrandLibraryLoading, setIsBrandLibraryLoading] = useState(true);
  const [uploadedImages, setUploadedImages] = useState<
    UploadedReferenceImage[]
  >([]);
  const [productInfo, setProductInfo] = useState("");
  const [themeColor, setThemeColor] = useState(CUSTOM_BRAND_OPTION.themeColor);
  const [saleCountry, setSaleCountry] = useState(
    CUSTOM_BRAND_OPTION.saleCountry,
  );
  const [language, setLanguage] = useState(CUSTOM_BRAND_OPTION.language);
  const [platform, setPlatform] = useState(CUSTOM_BRAND_OPTION.platform);
  const [customSettings, setCustomSettings] = useState(
    CUSTOM_BRAND_OPTION.customSettings,
  );
  const [model, setModel] = useState<ProductImageModelId>(
    PRODUCT_IMAGE_MODELS[0].id,
  );
  const [aspectRatio, setAspectRatio] = useState<ProductAspectRatio>("3:4");
  const [imageTypeState, setImageTypeState] = useState<ImageTypeState>(
    createInitialTypeState(),
  );
  const [tasks, setTasks] = useState<GenerationTask[]>([]);
  const [currentHistoryTask, setCurrentHistoryTask] =
    useState<HistoryTaskSummary | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isAnalyzingProductInfo, setIsAnalyzingProductInfo] = useState(false);
  const [isAssetLibraryOpen, setIsAssetLibraryOpen] = useState(false);
  const [assetLibraryType, setAssetLibraryType] = useState<
    "original" | "creative"
  >("original");
  const [assetSearch, setAssetSearch] = useState("");
  const [assetItems, setAssetItems] = useState<AssetPickerItem[]>([]);
  const [isAssetLoading, setIsAssetLoading] = useState(false);
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const selectedBrandPreset =
    brandPresetId === CUSTOM_BRAND_OPTION.id
      ? CUSTOM_BRAND_OPTION
      : (() => {
          const selectedItem = brandLibraryItems.find(
            (item) => item.id === brandPresetId,
          );

          if (!selectedItem) {
            return CUSTOM_BRAND_OPTION;
          }

          return {
            id: selectedItem.id,
            name: selectedItem.name,
            themeColor: selectedItem.themeColor,
            saleCountry:
              REGION_LABEL_MAP[selectedItem.regionId] ?? selectedItem.regionId,
            language:
              LANGUAGE_LABEL_MAP[selectedItem.languageId] ??
              selectedItem.languageId,
            platform:
              PLATFORM_LABEL_MAP[selectedItem.platformId] ??
              selectedItem.platformId,
            customSettings: selectedItem.customPrompt,
          };
        })();
  const selectedModel =
    PRODUCT_IMAGE_MODELS.find((item) => item.id === model) ??
    PRODUCT_IMAGE_MODELS[0];
  const selectedAssetCount = selectedAssetIds.length;
  const existingAssetKeys = useMemo(
    () => new Set(uploadedImages.map((item) => item.key)),
    [uploadedImages],
  );

  const refreshBrandLibrary = async () => {
    try {
      setIsBrandLibraryLoading(true);
      const response = await fetch("/api/brand-dna", {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "获取品牌基因库失败。");
      }

      setBrandLibraryItems(payload.brandGenes || []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "获取品牌基因库失败。");
    } finally {
      setIsBrandLibraryLoading(false);
    }
  };

  const handleBrandPresetChange = (presetId: string) => {
    setBrandPresetId(presetId);

    if (presetId === CUSTOM_BRAND_OPTION.id) {
      setThemeColor(CUSTOM_BRAND_OPTION.themeColor);
      setSaleCountry(CUSTOM_BRAND_OPTION.saleCountry);
      setLanguage(CUSTOM_BRAND_OPTION.language);
      setPlatform(CUSTOM_BRAND_OPTION.platform);
      setCustomSettings(CUSTOM_BRAND_OPTION.customSettings);
      return;
    }

    const selectedPreset = brandLibraryItems.find((item) => item.id === presetId);
    if (!selectedPreset) {
      return;
    }

    setThemeColor(selectedPreset.themeColor);
    setSaleCountry(
      REGION_LABEL_MAP[selectedPreset.regionId] ?? selectedPreset.regionId,
    );
    setLanguage(
      LANGUAGE_LABEL_MAP[selectedPreset.languageId] ?? selectedPreset.languageId,
    );
    setPlatform(
      PLATFORM_LABEL_MAP[selectedPreset.platformId] ?? selectedPreset.platformId,
    );
    setCustomSettings(selectedPreset.customPrompt);
  };

  useEffect(() => {
    refreshBrandLibrary();
  }, []);

  const refreshAssetLibrary = async (nextQuery = assetSearch) => {
    try {
      setIsAssetLoading(true);
      const searchParams = new URLSearchParams({
        libraryType: assetLibraryType,
        kind: "image",
      });

      if (nextQuery.trim()) {
        searchParams.set("q", nextQuery.trim());
      }

      const response = await fetch(`/api/assets?${searchParams.toString()}`, {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "获取素材库失败。");
      }

      setAssetItems(payload.assets || []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "获取素材库失败。");
    } finally {
      setIsAssetLoading(false);
    }
  };

  useEffect(() => {
    if (!isAssetLibraryOpen) {
      return;
    }

    refreshAssetLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAssetLibraryOpen, assetLibraryType]);

  const toggleAssetSelection = (assetId: string) => {
    setSelectedAssetIds((current) =>
      current.includes(assetId)
        ? current.filter((item) => item !== assetId)
        : [...current, assetId],
    );
  };

  const handleAppendAssetsFromLibrary = () => {
    const selectedAssets = assetItems.filter((item) =>
      selectedAssetIds.includes(item.id),
    );

    if (selectedAssets.length === 0) {
      toast.error("请先从素材库选择图片。");
      return;
    }

    const nextImages = selectedAssets
      .filter((item) => !existingAssetKeys.has(item.r2Key))
      .map((item) => ({
        id: generateRandomUUID(),
        name: item.name,
        mimeType: item.mimeType,
        key: item.r2Key,
        url: item.url,
        previewUrl: item.thumbnailUrl || item.url,
      }));

    if (nextImages.length === 0) {
      toast.error("所选素材已全部在参考图列表中。");
      return;
    }

    setUploadedImages((current) => [...current, ...nextImages].slice(0, 12));
    setSelectedAssetIds([]);
    setIsAssetLibraryOpen(false);
    toast.success(`已加入 ${nextImages.length} 张素材到参考图。`);
  };

  const handleUploadImages = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(event.target.files ?? []);
    if (!fileList.length) {
      return;
    }

    try {
      setIsUploadingImages(true);
      const formData = new FormData();
      formData.append("folder", "product-image-sets/references");
      fileList.forEach((file) => formData.append("files", file));

      const response = await fetch("/api/storage/upload", {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "图片上传失败。");
      }

      const nextImages = (
        payload.files as Array<{
          key: string;
          url: string;
          name: string;
          mimeType: string;
        }>
      ).map((file) => ({
        id: generateRandomUUID(),
        name: file.name,
        mimeType: file.mimeType,
        key: file.key,
        url: file.url,
        previewUrl: file.url,
      }));

      setUploadedImages((current) => [...current, ...nextImages].slice(0, 12));
      event.target.value = "";
      toast.success("参考图已上传到 R2。");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "图片上传失败，请重试。",
      );
    } finally {
      setIsUploadingImages(false);
    }
  };

  const updateTypeState = (
    typeId: ProductImageTypeId,
    updater: (current: { enabled: boolean; count: number }) => {
      enabled: boolean;
      count: number;
    },
  ) => {
    setImageTypeState((current) => ({
      ...current,
      [typeId]: updater(current[typeId]),
    }));
  };

  const buildTasks = () => {
    return PRODUCT_IMAGE_TYPES.flatMap((type) => {
      const config = imageTypeState[type.id];
      if (!config.enabled || config.count <= 0) {
        return [];
      }

      return Array.from({ length: config.count }, (_, index) => ({
        id: generateRandomUUID(),
        typeId: type.id,
        typeLabel: type.label,
        countIndex: index + 1,
        totalCount: config.count,
        status: "queued" as const,
      }));
    });
  };

  const handleGenerate = async () => {
    if (isUploadingImages) {
      toast.error("参考图仍在上传中，请稍候再生成。");
      return;
    }

    if (uploadedImages.length === 0) {
      toast.error("至少上传一张商品参考图。");
      return;
    }

    if (!productInfo.trim()) {
      toast.error("请先填写商品卖点和场景信息。");
      return;
    }

    const nextTasks = buildTasks();
    if (nextTasks.length === 0) {
      toast.error("至少启用一种图片类型，并设置生成数量。");
      return;
    }

    let historyTask: HistoryTaskSummary;

    try {
      const createTaskResponse = await fetch("/api/product-image-sets/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          aspectRatio,
          productInfo,
          referenceCount: uploadedImages.length,
          totalCount: nextTasks.length,
        }),
      });
      const createTaskPayload = await createTaskResponse.json();

      if (!createTaskResponse.ok) {
        throw new Error(createTaskPayload.message || "创建历史任务失败。");
      }

      historyTask = {
        id: createTaskPayload.task.id,
        taskNo: createTaskPayload.task.taskNo,
        status: createTaskPayload.task.status,
        successCount: createTaskPayload.task.successCount,
        failureCount: createTaskPayload.task.failureCount,
        totalCount: createTaskPayload.task.totalCount,
      };
      setCurrentHistoryTask(historyTask);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "创建历史任务失败，请重试。",
      );
      return;
    }

    setTasks(nextTasks);
    setIsGenerating(true);

    const syncHistoryTask = async (body: {
      status?: "pending" | "generating" | "completed";
      successIncrement?: number;
      failureIncrement?: number;
    }) => {
      const response = await fetch(
        `/api/product-image-sets/tasks/${historyTask.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "更新历史任务失败。");
      }

      setCurrentHistoryTask((current) =>
        current
          ? {
              ...current,
              status: payload.task.status,
              successCount: payload.task.successCount,
              failureCount: payload.task.failureCount,
              totalCount: payload.task.totalCount,
            }
          : current,
      );
    };

    try {
      await syncHistoryTask({
        status: "generating",
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "历史任务状态更新失败。",
      );
    }

    for (const task of nextTasks) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, status: "generating" } : item,
        ),
      );

      try {
        const response = await fetch("/api/product-image-sets/generate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            taskId: historyTask.id,
            model,
            typeId: task.typeId,
            aspectRatio,
            countIndex: task.countIndex,
            totalCount: task.totalCount,
            productInfo,
            saleCountry,
            language,
            platform,
            themeColor,
            customSettings,
            references: uploadedImages.map((image) => ({
              name: image.name,
              mimeType: image.mimeType,
              key: image.key,
              url: image.url,
            })),
          }),
        });

        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload.message || "图片生成失败。");
        }

        try {
          await syncHistoryTask({
            successIncrement: 1,
          });
        } catch {
          // 历史任务统计更新失败不阻断当前生成结果回显
        }

        setTasks((current) =>
          current.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  status: "completed",
                  image: payload.image,
                }
              : item,
          ),
        );
      } catch (error) {
        try {
          await syncHistoryTask({
            failureIncrement: 1,
          });
        } catch {
          // ignore sync failures to keep generation loop moving
        }

        setTasks((current) =>
          current.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  status: "failed",
                  error: error instanceof Error ? error.message : "生成失败。",
                }
              : item,
          ),
        );
      }
    }

    try {
      await syncHistoryTask({
        status: "completed",
      });
    } catch {
      // ignore final sync failure
    }

    setIsGenerating(false);
    toast.success("本轮商品套图任务已结束。", {
      description: `任务编号 ${historyTask.taskNo} 已完成，可在历史任务中查看。`,
    });
  };

  const handleAnalyzeProductInfo = async () => {
    if (isUploadingImages) {
      toast.error("参考图仍在上传中，请稍候再分析。");
      return;
    }

    if (uploadedImages.length === 0) {
      toast.error("请先上传至少一张商品参考图。");
      return;
    }

    try {
      setIsAnalyzingProductInfo(true);

      const response = await fetch("/api/product-image-sets/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          references: uploadedImages.map((image) => ({
            name: image.name,
            mimeType: image.mimeType,
            key: image.key,
            url: image.url,
          })),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "商品信息分析失败。");
      }

      const nextContent = String(payload.content || "").trim();

      if (!nextContent) {
        throw new Error("AI 未返回可用的商品信息。");
      }

      setProductInfo((current) =>
        current.trim() ? `${current.trim()}\n\n${nextContent}` : nextContent,
      );
      toast.success("AI 已完成商品信息分析。");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "商品信息分析失败，请重试。",
      );
    } finally {
      setIsAnalyzingProductInfo(false);
    }
  };

  return (
    <>
      <div className="px-4 py-4 lg:px-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="size-4" />
            <span>AI 创作区</span>
            <span>/</span>
            <span>商品套图</span>
          </div>
        </div>
      </div>

      <div className="@container/main px-4 pb-8 lg:px-6">
        <div className="grid gap-4 xl:grid-cols-[minmax(320px,24%)_minmax(0,1fr)]">
          <div className="space-y-4 xl:sticky xl:top-20 xl:h-[calc(100vh-7rem)] xl:overflow-y-auto xl:pr-1">
            <Card className="gap-3 py-4 overflow-hidden border-border/60 bg-gradient-to-b from-card via-card to-muted/30">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ImagePlus className="size-4" />
                  多视角商品参考图
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 px-4">
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingImages}
                    className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-primary/30 bg-primary/5 px-3 py-3 text-left transition hover:border-primary/60 hover:bg-primary/10"
                  >
                    <div className="rounded-xl bg-background p-2.5 shadow-sm">
                      <Package2 className="size-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {isUploadingImages
                          ? "上传中..."
                          : "上传商品白底图与实拍图"}
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {uploadedImages.length}/12
                    </Badge>
                  </button>

                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto rounded-2xl px-4 py-3"
                    onClick={() => {
                      setSelectedAssetIds([]);
                      setIsAssetLibraryOpen(true);
                    }}
                  >
                    <FolderOpen className="mr-2 size-4" />
                    素材库选取
                  </Button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleUploadImages}
                />

                <div className="grid grid-cols-4 gap-2">
                  {uploadedImages.map((image) => (
                    <div
                      key={image.id}
                      className="group relative overflow-hidden rounded-xl border border-border/60 bg-muted/30"
                    >
                      <img
                        src={image.previewUrl}
                        alt={image.name}
                        className="aspect-square h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedImages((current) =>
                            current.filter((item) => item.id !== image.id),
                          )
                        }
                        className="absolute top-2 right-2 rounded-full bg-background/90 p-1 text-muted-foreground opacity-0 shadow-sm transition group-hover:opacity-100"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {uploadedImages.length === 0 && (
                  <div className="rounded-xl border border-dashed px-3 py-4 text-sm text-muted-foreground">
                    还没有上传参考图。支持一次性选择多张图片。
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="gap-3 py-4">
              <CardHeader className="gap-2 px-4 pb-1">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-base">商品信息</CardTitle>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAnalyzeProductInfo}
                    disabled={
                      isAnalyzingProductInfo ||
                      isUploadingImages ||
                      uploadedImages.length === 0
                    }
                  >
                    {isAnalyzingProductInfo ? (
                      <LoaderCircle className="mr-2 size-4 animate-spin" />
                    ) : (
                      <Sparkles className="mr-2 size-4" />
                    )}
                    AI 分析
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 px-4">
                <Textarea
                  value={productInfo}
                  onChange={(event) => setProductInfo(event.target.value)}
                  className="min-h-28 resize-y"
                  placeholder="输入商品卖点、材质、功能亮点、使用场景等信息，或点击右上角“AI 分析”自动识别。"
                />
                <p className="text-xs text-muted-foreground">
                  AI 会基于已上传图片识别产品名称、尺寸、目标受众、核心卖点等信息，并自动回填到输入框。
                </p>
              </CardContent>
            </Card>

            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="text-base">品牌基因</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium">品牌库</p>
                  <Select
                    value={brandPresetId}
                    onValueChange={handleBrandPresetChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="选择品牌预设" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={CUSTOM_BRAND_OPTION.id}>
                        {CUSTOM_BRAND_OPTION.name}
                      </SelectItem>
                      {brandLibraryItems.map((preset) => (
                        <SelectItem key={preset.id} value={preset.id}>
                          {preset.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-2xl border bg-muted/20 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{selectedBrandPreset.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {isBrandLibraryLoading
                          ? "品牌基因库加载中..."
                          : brandPresetId === CUSTOM_BRAND_OPTION.id
                            ? "当前使用自定义品牌配置。"
                            : "已自动带出品牌基因库配置，用于生成提示词。"}
                      </p>
                    </div>
                    <div
                      className="mt-1 size-4 shrink-0 rounded-full border bg-background"
                      style={{ backgroundColor: themeColor }}
                    />
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-xl border bg-background/80 px-3 py-2">
                      <p className="text-xs text-muted-foreground">销售国家</p>
                      <p className="mt-1 text-sm font-medium">{saleCountry}</p>
                    </div>
                    <div className="rounded-xl border bg-background/80 px-3 py-2">
                      <p className="text-xs text-muted-foreground">图片语言</p>
                      <p className="mt-1 text-sm font-medium">{language}</p>
                    </div>
                    <div className="rounded-xl border bg-background/80 px-3 py-2">
                      <p className="text-xs text-muted-foreground">发布平台</p>
                      <p className="mt-1 text-sm font-medium">{platform}</p>
                    </div>
                    <div className="rounded-xl border bg-background/80 px-3 py-2">
                      <p className="text-xs text-muted-foreground">主题色</p>
                      <div className="mt-1 flex items-center gap-2 text-sm font-medium">
                        <span
                          className="size-3 rounded-full border"
                          style={{ backgroundColor: themeColor }}
                        />
                        {themeColor}
                      </div>
                    </div>
                  </div>

                  {!!customSettings && (
                    <div className="mt-2 rounded-xl border bg-background/80 px-3 py-2">
                      <p className="text-xs text-muted-foreground">
                        视觉关键词
                      </p>
                      <p className="mt-1 text-sm">{customSettings}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="text-base">模型与图片设置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4">
                <label className="block space-y-2">
                  <span className="text-sm font-medium">模型</span>
                  <Select
                    value={model}
                    onValueChange={(value) =>
                      setModel(value as ProductImageModelId)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="选择模型" />
                    </SelectTrigger>
                    <SelectContent>
                      {PRODUCT_IMAGE_MODELS.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {selectedModel.description}
                  </p>
                </label>

                <div className="space-y-2">
                  <p className="text-sm font-medium">生成比例</p>
                  <div className="grid grid-cols-4 gap-2">
                    {PRODUCT_ASPECT_RATIOS.map((ratio) => (
                      <Button
                        key={ratio}
                        type="button"
                        variant={aspectRatio === ratio ? "default" : "outline"}
                        onClick={() =>
                          setAspectRatio(ratio as ProductAspectRatio)
                        }
                      >
                        {ratio}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="text-base">主副图设置</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 px-4">
                {PRODUCT_IMAGE_TYPES.map((item) => {
                  const config = imageTypeState[item.id];
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "rounded-2xl border p-3",
                        "bg-linear-to-br",
                        item.accent,
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{item.label}</p>
                            <Switch
                              checked={config.enabled}
                              onCheckedChange={(checked) =>
                                updateTypeState(item.id, (current) => ({
                                  ...current,
                                  enabled: checked,
                                }))
                              }
                            />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 rounded-full border bg-background/70 p-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={!config.enabled || config.count <= 1}
                            onClick={() =>
                              updateTypeState(item.id, (current) => ({
                                ...current,
                                count: Math.max(1, current.count - 1),
                              }))
                            }
                          >
                            <Minus className="size-4" />
                          </Button>
                          <span className="min-w-7 text-center text-sm font-medium">
                            {config.count}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={!config.enabled || config.count >= 6}
                            onClick={() =>
                              updateTypeState(item.id, (current) => ({
                                ...current,
                                count: Math.min(6, current.count + 1),
                              }))
                            }
                          >
                            <Plus className="size-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
            <Button
              className="w-full"
              size="lg"
              disabled={isGenerating || isUploadingImages}
              onClick={handleGenerate}
            >
              {isGenerating ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  生成中
                </>
              ) : (
                "开始生成"
              )}
            </Button>
          </div>

          <div className="space-y-4">
            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="text-base">当前历史任务</CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                {currentHistoryTask ? (
                  <div className="rounded-2xl border border-border/60 bg-muted/15 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm text-muted-foreground">任务编号</p>
                        <p className="mt-1 text-lg font-semibold tracking-[0.12em]">
                          {currentHistoryTask.taskNo}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "gap-1.5",
                          statusMeta[currentHistoryTask.status].className,
                        )}
                      >
                        {statusMeta[currentHistoryTask.status].label}
                      </Badge>
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      <div className="rounded-xl border bg-background/80 px-3 py-2">
                        <p className="text-xs text-muted-foreground">成功</p>
                        <p className="mt-1 text-sm font-medium">
                          {currentHistoryTask.successCount}
                        </p>
                      </div>
                      <div className="rounded-xl border bg-background/80 px-3 py-2">
                        <p className="text-xs text-muted-foreground">失败</p>
                        <p className="mt-1 text-sm font-medium">
                          {currentHistoryTask.failureCount}
                        </p>
                      </div>
                      <div className="rounded-xl border bg-background/80 px-3 py-2">
                        <p className="text-xs text-muted-foreground">总数</p>
                        <p className="mt-1 text-sm font-medium">
                          {currentHistoryTask.totalCount}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                    开始生成后，会自动创建一条历史任务并显示 8 位任务编号。
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="text-base">生成任务</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 px-4">
                {tasks.length === 0 && (
                  <div className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                    生成后会在这里统一展示每张图的状态、结果和失败原因。
                  </div>
                )}

                {tasks.map((task) => {
                  const meta = statusMeta[task.status];
                  const StatusIcon = meta.icon;

                  return (
                    <div
                      key={task.id}
                      className="rounded-2xl border border-border/60 bg-card p-3"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                        {task.image && (
                          <div className="w-full max-w-56 shrink-0 overflow-hidden rounded-xl border bg-muted/20">
                            <img
                              src={resolveImageSrc(task.image)}
                              alt={`${task.typeLabel} ${task.countIndex}`}
                              className="aspect-[4/5] h-full w-full object-cover"
                            />
                          </div>
                        )}

                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium">
                              {task.typeLabel} {task.countIndex}/
                              {task.totalCount}
                            </p>
                            <Badge
                              variant="outline"
                              className={cn("gap-1.5", meta.className)}
                            >
                              <StatusIcon
                                className={cn(
                                  "size-3.5",
                                  task.status === "generating" &&
                                    "animate-spin",
                                )}
                              />
                              {meta.label}
                            </Badge>
                          </div>
                          {task.error && (
                            <p className="text-sm text-destructive">
                              {task.error}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <Dialog
        open={isAssetLibraryOpen}
        onOpenChange={(open) => {
          setIsAssetLibraryOpen(open);
          if (!open) {
            setSelectedAssetIds([]);
          }
        }}
      >
        <DialogContent className="max-w-7xl min-w-3/4">
          <DialogHeader>
            <DialogTitle>从素材库选择参考图</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 lg:grid-cols-[160px_minmax(0,1fr)_auto]">
              <Select
                value={assetLibraryType}
                onValueChange={(value) =>
                  setAssetLibraryType(value as "original" | "creative")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="选择分类" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="original">商品原图</SelectItem>
                  <SelectItem value="creative">创作素材</SelectItem>
                </SelectContent>
              </Select>

              <div className="relative">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={assetSearch}
                  onChange={(event) => setAssetSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      refreshAssetLibrary(event.currentTarget.value);
                    }
                  }}
                  className="pl-9"
                  placeholder="搜索素材名称"
                />
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => refreshAssetLibrary()}
              >
                搜索
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-3 py-2 text-sm">
              <span className="text-muted-foreground">
                默认仅展示图片素材，选择后会直接加入参考图列表。
              </span>
              <Badge variant="secondary">已选 {selectedAssetCount} 张</Badge>
            </div>

            <ScrollArea className="h-[55vh] rounded-2xl border">
              {isAssetLoading ? (
                <div className="flex h-[52vh] items-center justify-center text-sm text-muted-foreground">
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  加载素材中
                </div>
              ) : assetItems.length === 0 ? (
                <div className="flex h-[52vh] items-center justify-center text-sm text-muted-foreground">
                  当前分类下暂无可选素材
                </div>
              ) : (
                <div className="grid gap-2 p-3 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-7">
                  {assetItems.map((item) => {
                    const isSelected = selectedAssetIds.includes(item.id);
                    const isDisabled = existingAssetKeys.has(item.r2Key);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => toggleAssetSelection(item.id)}
                        className={cn(
                          "group overflow-hidden rounded-lg border text-left transition duration-200",
                          isSelected
                            ? "border-primary bg-primary/5 shadow-md ring-2 ring-primary/20"
                            : "border-border/60 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md",
                          isDisabled && "cursor-not-allowed opacity-50 hover:translate-y-0 hover:shadow-none",
                        )}
                      >
                        <div className="relative aspect-square overflow-hidden bg-muted/20">
                          <img
                            src={item.thumbnailUrl || item.url}
                            alt={item.name}
                            className={cn(
                              "h-full w-full object-cover transition duration-200",
                              !isDisabled && "group-hover:scale-[1.03]",
                            )}
                          />
                          <div
                            className={cn(
                              "absolute inset-0 transition duration-200",
                              isSelected
                                ? "bg-primary/10"
                                : "bg-black/0 group-hover:bg-black/5",
                            )}
                          />
                          <div className="absolute top-1.5 left-1.5 flex gap-1">
                            <Badge
                              variant="secondary"
                              className="px-1.5 py-0 text-[10px]"
                            >
                              {item.libraryType === "creative"
                                ? "创作素材"
                                : "商品原图"}
                            </Badge>
                            {isDisabled && (
                              <Badge
                                variant="secondary"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                已添加
                              </Badge>
                            )}
                          </div>
                          {!isDisabled && (
                            <div
                              className={cn(
                                "absolute top-1.5 right-1.5 rounded-full bg-background/90 p-1 shadow-sm transition duration-200",
                                isSelected
                                  ? "scale-100 opacity-100"
                                  : "scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100",
                              )}
                            >
                              <CircleCheckBig
                                className={cn(
                                  "size-3.5",
                                  isSelected
                                    ? "text-primary"
                                    : "text-muted-foreground",
                                )}
                              />
                            </div>
                          )}
                        </div>

                        <div className="space-y-1 p-1.5">
                          <p className="line-clamp-1 text-[11px] font-medium leading-tight">
                            {item.name}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {item.tags.slice(0, 2).map((tagName) => (
                              <Badge
                                key={tagName}
                                variant="outline"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {tagName}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </ScrollArea>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAssetLibraryOpen(false)}
              >
                取消
              </Button>
              <Button
                type="button"
                disabled={selectedAssetCount === 0}
                onClick={handleAppendAssetsFromLibrary}
              >
                加入参考图
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
