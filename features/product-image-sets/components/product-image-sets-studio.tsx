"use client";
/* eslint-disable @next/next/no-img-element */

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  BRAND_LIBRARY_PRESETS,
  PRODUCT_ASPECT_RATIOS,
  PRODUCT_IMAGE_MODELS,
  PRODUCT_IMAGE_TYPES,
  type ProductAspectRatio,
  type ProductImageModelId,
  type ProductImageTypeId,
} from "@/features/product-image-sets/lib/config";
import { buildProductImagePrompt } from "@/features/product-image-sets/lib/prompt";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  ImagePlus,
  LoaderCircle,
  Minus,
  Package2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

type UploadedReferenceImage = {
  id: string;
  name: string;
  mimeType: string;
  key: string;
  url: string;
  previewUrl: string;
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
  prompt: string;
  countIndex: number;
  totalCount: number;
  status: GenerationStatus;
  error?: string;
  image?: {
    dataUrl?: string;
    url?: string;
    key?: string;
    mimeType?: string;
  };
};

const DEFAULT_BRAND = BRAND_LIBRARY_PRESETS[0];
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
  const [brandPresetId, setBrandPresetId] = useState(DEFAULT_BRAND.id);
  const [uploadedImages, setUploadedImages] = useState<
    UploadedReferenceImage[]
  >([]);
  const [productInfo, setProductInfo] = useState("");
  const [themeColor, setThemeColor] = useState(DEFAULT_BRAND.themeColor);
  const [saleCountry, setSaleCountry] = useState(DEFAULT_BRAND.saleCountry);
  const [language, setLanguage] = useState(DEFAULT_BRAND.language);
  const [platform, setPlatform] = useState(DEFAULT_BRAND.platform);
  const [customSettings, setCustomSettings] = useState(
    DEFAULT_BRAND.customSettings,
  );
  const [model, setModel] = useState<ProductImageModelId>(
    PRODUCT_IMAGE_MODELS[0].id,
  );
  const [aspectRatio, setAspectRatio] = useState<ProductAspectRatio>("3:4");
  const [imageTypeState, setImageTypeState] = useState<ImageTypeState>(
    createInitialTypeState(),
  );
  const [tasks, setTasks] = useState<GenerationTask[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const selectedBrandPreset =
    BRAND_LIBRARY_PRESETS.find((item) => item.id === brandPresetId) ??
    DEFAULT_BRAND;
  const selectedModel =
    PRODUCT_IMAGE_MODELS.find((item) => item.id === model) ??
    PRODUCT_IMAGE_MODELS[0];

  const groupedResults = PRODUCT_IMAGE_TYPES.map((type) => ({
    ...type,
    items: tasks.filter(
      (task) => task.typeId === type.id && task.status === "completed",
    ),
  })).filter((group) => group.items.length > 0);

  const handleBrandPresetChange = (presetId: string) => {
    setBrandPresetId(presetId);
    const selectedPreset =
      BRAND_LIBRARY_PRESETS.find((item) => item.id === presetId) ??
      DEFAULT_BRAND;
    setThemeColor(selectedPreset.themeColor);
    setSaleCountry(selectedPreset.saleCountry);
    setLanguage(selectedPreset.language);
    setPlatform(selectedPreset.platform);
    setCustomSettings(selectedPreset.customSettings);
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
        prompt: buildProductImagePrompt({
          typeId: type.id,
          countIndex: index + 1,
          totalCount: config.count,
          aspectRatio,
          model,
          productInfo,
          saleCountry,
          language,
          platform,
          themeColor,
          customSettings,
        }),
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

    setTasks(nextTasks);
    setIsGenerating(true);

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
            model,
            aspectRatio,
            prompt: task.prompt,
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

    setIsGenerating(false);
    toast.success("本轮商品套图任务已结束。", {
      description: "可在右侧查看每张图的生成结果和失败原因。",
    });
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
                  <Badge variant="secondary">{uploadedImages.length}/12</Badge>
                </button>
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
              <CardHeader className="gap-1 px-4 pb-1">
                <CardTitle className="text-base">商品信息</CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                <Textarea
                  value={productInfo}
                  onChange={(event) => setProductInfo(event.target.value)}
                  className="min-h-28 resize-y"
                  placeholder="输入商品卖点、材质、功能亮点、使用场景等信息。"
                />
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
                      {BRAND_LIBRARY_PRESETS.map((preset) => (
                        <SelectItem key={preset.id} value={preset.id}>
                          {preset.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-2xl border bg-muted/20 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{selectedBrandPreset.label}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        已自动带出品牌库预设配置，用于生成提示词。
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
                <CardTitle className="text-base">任务队列</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 px-4">
                {tasks.length === 0 && (
                  <div className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                    右侧会按任务队列展示每张图的状态、结果和失败原因。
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
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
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
                          <p className="line-clamp-3 text-sm text-muted-foreground">
                            {task.prompt}
                          </p>
                          {task.error && (
                            <p className="text-sm text-destructive">
                              {task.error}
                            </p>
                          )}
                        </div>

                        {task.image && (
                          <div className="w-full max-w-56 overflow-hidden rounded-xl border bg-muted/20">
                            <img
                              src={resolveImageSrc(task.image)}
                              alt={`${task.typeLabel} ${task.countIndex}`}
                              className="aspect-[4/5] h-full w-full object-cover"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="gap-3 py-4">
              <CardHeader className="gap-1 px-4 pb-2">
                <CardTitle className="text-base">生成结果</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 px-4">
                {groupedResults.length === 0 && (
                  <div className="rounded-2xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
                    生成成功的图片会按照套图类型自动分组展示在这里。
                  </div>
                )}

                {groupedResults.map((group) => (
                  <section key={group.id} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{group.label}</p>
                        <p className="text-sm text-muted-foreground">
                          {group.description}
                        </p>
                      </div>
                      <Badge variant="secondary">{group.items.length} 张</Badge>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="overflow-hidden rounded-2xl border border-border/60 bg-card"
                        >
                          <img
                            src={resolveImageSrc(item.image)}
                            alt={`${group.label} ${item.countIndex}`}
                            className="aspect-[4/5] h-full w-full object-cover"
                          />
                          <div className="space-y-1 p-3">
                            <p className="text-sm font-medium">
                              {group.label} {item.countIndex}/{item.totalCount}
                            </p>
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {item.prompt}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
