"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  LoaderCircle,
  PenSquare,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type ThemeTone = {
  id: string;
  label: string;
  color: string;
  previewClassName: string;
};

type FontStyle = {
  id: string;
  label: string;
  description: string;
  previewClassName: string;
};

type RegionOption = {
  id: string;
  label: string;
  shortLabel: string;
  flag?: string;
};

type BrandGene = {
  id: string;
  name: string;
  themeToneId: string;
  themeColor: string;
  fontStyleId: string;
  regionId: string;
  languageId: string;
  platformId: string;
  customPrompt: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

type BrandGeneFormState = {
  name: string;
  themeToneId: string;
  themeColor: string;
  fontStyleId: string;
  regionId: string;
  languageId: string;
  platformId: string;
  customPrompt: string;
};

const THEME_TONES: ThemeTone[] = [
  {
    id: "smart-color",
    label: "智能主色",
    color: "#6FD6FF",
    previewClassName: "bg-[#6FD6FF]",
  },
  {
    id: "wine-red",
    label: "蓝色",
    color: "#5B1818",
    previewClassName: "bg-[#5B1818]",
  },
  {
    id: "forest-green",
    label: "森林绿",
    color: "#1E5A49",
    previewClassName: "bg-[#1E5A49]",
  },
  {
    id: "sunset-orange",
    label: "暖橙",
    color: "#D96B2B",
    previewClassName: "bg-[#D96B2B]",
  },
  {
    id: "lavender",
    label: "雾紫",
    color: "#9A8CFF",
    previewClassName: "bg-[#9A8CFF]",
  },
  {
    id: "custom",
    label: "自定义主色",
    color: "#6d5dfc",
    previewClassName: "bg-[#6d5dfc]",
  },
];

const FONT_STYLES: FontStyle[] = [
  {
    id: "auto",
    label: "智能字体风格",
    description: "根据商品智能设定",
    previewClassName: "font-black tracking-tight",
  },
  {
    id: "premium-serif",
    label: "高级衬线风格",
    description: "适合高端、质感型视觉",
    previewClassName: "font-serif font-semibold tracking-tight",
  },
  {
    id: "clean-sans",
    label: "极简无衬线",
    description: "适合科技、家居、工具类商品",
    previewClassName: "font-semibold tracking-tight",
  },
];

const REGIONS: RegionOption[] = [
  { id: "us", label: "US（美国）", shortLabel: "US", flag: "🇺🇸" },
  { id: "uk", label: "UK（英国）", shortLabel: "UK", flag: "🇬🇧" },
  { id: "de", label: "DE（德国）", shortLabel: "DE", flag: "🇩🇪" },
  { id: "fr", label: "FR（法国）", shortLabel: "FR", flag: "🇫🇷" },
];

const LANGUAGES: RegionOption[] = [
  { id: "en", label: "英语", shortLabel: "EN" },
  { id: "zh", label: "中文", shortLabel: "ZH" },
  { id: "de", label: "德语", shortLabel: "DE" },
  { id: "fr", label: "法语", shortLabel: "FR" },
];

const PLATFORMS: RegionOption[] = [
  { id: "amazon", label: "亚马逊", shortLabel: "Amazon" },
  { id: "tiktok-shop", label: "TikTok Shop", shortLabel: "TikTok" },
  { id: "temu", label: "Temu", shortLabel: "Temu" },
  { id: "shopify", label: "独立站", shortLabel: "DTC" },
];

const INITIAL_FORM: BrandGeneFormState = {
  name: "",
  themeToneId: THEME_TONES[0].id,
  themeColor: THEME_TONES[0].color,
  fontStyleId: FONT_STYLES[0].id,
  regionId: REGIONS[0].id,
  languageId: LANGUAGES[0].id,
  platformId: PLATFORMS[0].id,
  customPrompt: "",
};

function getPlatformBadge(platformId: string) {
  if (platformId === "amazon") {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-[4px] bg-black text-[11px] font-bold text-white">
        a
      </span>
    );
  }

  if (platformId === "tiktok-shop") {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-[4px] bg-[#111111] text-[11px] font-bold text-white">
        T
      </span>
    );
  }

  if (platformId === "temu") {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-[4px] bg-[#ff7a00] text-[11px] font-bold text-white">
        T
      </span>
    );
  }

  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-[4px] bg-[#16a34a] text-[11px] font-bold text-white">
      S
    </span>
  );
}

export function BrandDnaLibrary() {
  const [brandGenes, setBrandGenes] = useState<BrandGene[]>([]);
  const [formState, setFormState] = useState<BrandGeneFormState>(INITIAL_FORM);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const colorInputRef = useRef<HTMLInputElement | null>(null);

  const editingItem = useMemo(
    () => brandGenes.find((item) => item.id === editingId) ?? null,
    [brandGenes, editingId],
  );
  const selectedThemeTone =
    THEME_TONES.find((item) => item.id === formState.themeToneId) ??
    THEME_TONES[0];
  const selectedFontStyle =
    FONT_STYLES.find((item) => item.id === formState.fontStyleId) ??
    FONT_STYLES[0];
  const selectedRegion =
    REGIONS.find((item) => item.id === formState.regionId) ?? REGIONS[0];
  const selectedLanguage =
    LANGUAGES.find((item) => item.id === formState.languageId) ?? LANGUAGES[0];
  const selectedPlatform =
    PLATFORMS.find((item) => item.id === formState.platformId) ?? PLATFORMS[0];

  const refreshBrandGenes = async () => {
    try {
      setIsLoading(true);
      const response = await fetch("/api/brand-dna", {
        cache: "no-store",
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "获取品牌基因列表失败。");
      }

      setBrandGenes(payload.brandGenes);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "获取品牌基因列表失败。",
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshBrandGenes();
  }, []);

  const openCreateDialog = () => {
    setEditingId(null);
    setFormState({ ...INITIAL_FORM });
    setIsDialogOpen(true);
  };

  const openEditDialog = (item: BrandGene) => {
    setEditingId(item.id);
    setFormState({
      name: item.name,
      themeToneId: item.themeToneId,
      themeColor: item.themeColor,
      fontStyleId: item.fontStyleId,
      regionId: item.regionId,
      languageId: item.languageId,
      platformId: item.platformId,
      customPrompt: item.customPrompt,
    });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    const nextName = formState.name.trim();
    const nextPrompt = formState.customPrompt.trim();

    if (!nextName) {
      toast.error("请输入品牌基因名称。");
      return;
    }

    try {
      setIsSaving(true);

      const response = await fetch(
        editingId ? `/api/brand-dna/${editingId}` : "/api/brand-dna",
        {
          method: editingId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...formState,
            name: nextName,
            customPrompt: nextPrompt,
          }),
        },
      );
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(
          payload.message ||
            (editingId ? "更新品牌基因失败。" : "创建品牌基因失败。"),
        );
      }

      if (editingId) {
        setBrandGenes((current) =>
          current.map((item) =>
            item.id === editingId ? payload.brandGene : item,
          ),
        );
        toast.success("品牌基因已更新。");
      } else {
        setBrandGenes((current) => [payload.brandGene, ...current]);
        toast.success("品牌基因已创建。");
      }

      setIsDialogOpen(false);
      setEditingId(null);
      setFormState({ ...INITIAL_FORM });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : editingId
            ? "更新品牌基因失败。"
            : "创建品牌基因失败。",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      const response = await fetch(`/api/brand-dna/${id}`, {
        method: "DELETE",
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "删除品牌基因失败。");
      }

      setBrandGenes((current) => current.filter((item) => item.id !== id));
      toast.success("品牌基因已删除。");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "删除品牌基因失败。",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleThemeColorChange = (_cssVar: string, value: string) => {
    setFormState((current) => ({
      ...current,
      themeToneId: "custom",
      themeColor: value,
    }));
  };

  const getContrastTextClassName = (color: string) => {
    const normalized = color.trim().replace("#", "");
    const hex =
      normalized.length === 3
        ? normalized
            .split("")
            .map((char) => `${char}${char}`)
            .join("")
        : normalized;

    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
      return "text-white";
    }

    const red = Number.parseInt(hex.slice(0, 2), 16);
    const green = Number.parseInt(hex.slice(2, 4), 16);
    const blue = Number.parseInt(hex.slice(4, 6), 16);
    const brightness = red * 0.299 + green * 0.587 + blue * 0.114;

    return brightness > 186 ? "text-black" : "text-white";
  };

  return (
    <>
      <div className="flex flex-col gap-6 p-4 md:p-6">
        <Card className="border-border/60 bg-background shadow-none">
          <CardHeader className="gap-3 pb-0">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <CardTitle className="text-2xl">品牌基因</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <button
                className="group border-border/80 bg-muted/20 hover:border-primary/50 hover:bg-primary/5 flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-8 text-center transition"
                onClick={openCreateDialog}
                type="button"
              >
                <div className="border-border group-hover:border-primary/60 group-hover:text-primary text-muted-foreground mb-4 flex size-14 items-center justify-center rounded-full border-2 transition">
                  <Plus className="size-7" />
                </div>
                <div className="text-foreground text-2xl font-medium tracking-tight">
                  新建品牌基因
                </div>
              </button>

              {isLoading ? (
                <div className="text-muted-foreground col-span-full flex min-h-40 items-center justify-center rounded-3xl border border-dashed">
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  正在加载品牌基因...
                </div>
              ) : null}

              {!isLoading && brandGenes.length === 0 ? (
                <div className="text-muted-foreground col-span-full flex min-h-40 items-center justify-center rounded-3xl border border-dashed">
                  暂无品牌基因，先创建一个。
                </div>
              ) : null}

              {brandGenes.map((item) => {
                const themeTone =
                  THEME_TONES.find((theme) => theme.id === item.themeToneId) ??
                  THEME_TONES[0];
                const fontStyle =
                  FONT_STYLES.find((style) => style.id === item.fontStyleId) ??
                  FONT_STYLES[0];
                const region =
                  REGIONS.find((entry) => entry.id === item.regionId) ??
                  REGIONS[0];

                return (
                  <div
                    className="group border-border/80 bg-card overflow-hidden rounded-3xl border shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                    key={item.id}
                  >
                    <div
                      className="relative flex h-32 items-center justify-center"
                      style={{ backgroundColor: item.themeColor }}
                    >
                      <div
                        className={cn(
                          "text-5xl leading-none font-black tracking-tight",
                          getContrastTextClassName(item.themeColor),
                          fontStyle.previewClassName,
                        )}
                      >
                        Auto
                      </div>
                      <div className="absolute right-3 top-3 flex gap-2 opacity-0 transition group-hover:opacity-100">
                        <Button
                          className="bg-background/92 text-foreground hover:bg-background size-8 rounded-full shadow-sm"
                          onClick={() => openEditDialog(item)}
                          size="icon"
                          type="button"
                          variant="secondary"
                        >
                          <PenSquare className="size-4" />
                        </Button>
                        <Button
                          className="size-8 rounded-full shadow-sm"
                          onClick={() => handleDelete(item.id)}
                          disabled={deletingId === item.id}
                          size="icon"
                          type="button"
                          variant="destructive"
                        >
                          {deletingId === item.id ? (
                            <LoaderCircle className="size-4 animate-spin" />
                          ) : (
                            <Trash2 className="size-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-lg font-semibold">
                            {item.name}
                          </div>
                          <div className="text-muted-foreground mt-1.5 text-sm">
                            {themeTone.label}、{fontStyle.label}
                          </div>
                        </div>
                        <Badge variant="outline">{region.shortLabel}</Badge>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setEditingId(null);
          }
        }}
        open={isDialogOpen}
      >
        <DialogContent
          className="max-h-[92vh] gap-0 overflow-hidden rounded-[14px] border-0 bg-white p-0 shadow-[0_28px_90px_rgba(15,23,42,0.18)] sm:max-w-[430px]"
          showCloseButton={false}
        >
          <div className="relative px-6 pt-5 pb-4">
            <DialogTitle className="text-[18px] font-semibold text-[#1f2329]">
              {editingItem ? "编辑品牌基因" : "新建品牌基因"}
            </DialogTitle>
            <DialogClose className="absolute top-4 right-4 rounded-md p-1 text-[#9aa1ad] transition hover:bg-[#f3f4f6] hover:text-[#6b7280]">
              <X className="size-5" />
              <span className="sr-only">关闭</span>
            </DialogClose>
          </div>

          <div className="max-h-[calc(92vh-120px)] space-y-4 overflow-y-auto px-6 pb-6">
            <div className="space-y-2">
              <label className="text-[14px] font-medium text-[#4b5563]">
                品牌基因名称 <span className="text-[#ff4d4f]">*</span>
              </label>
              <Input
                className="h-11 rounded-[8px] border-[#e5e7eb] bg-white px-4 text-[15px] text-[#111827] shadow-none placeholder:text-[#c0c4cc] focus-visible:border-[#d6dae3] focus-visible:ring-0"
                onChange={(event) =>
                  setFormState((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="请输入名称"
                value={formState.name}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[14px] font-medium text-[#4b5563]">
                品牌主色
              </label>
              <button
                type="button"
                onClick={() => colorInputRef.current?.click()}
                className="flex h-16 w-full items-center gap-3 rounded-[8px] border border-[#e5e7eb] bg-[#f8f9fb] px-4 text-left transition hover:bg-[#f4f6fa]"
              >
                <span className="relative flex size-10 shrink-0 overflow-hidden rounded-[10px]">
                  <span className="absolute inset-0 bg-[linear-gradient(135deg,#8a5bff_0%,#64b6ff_33%,#7ef0a7_66%,#ffd86d_100%)]" />
                </span>
                <span className="text-[15px] font-medium text-[#2b2f36]">
                  {selectedThemeTone.id === "custom"
                    ? "智能主色"
                    : selectedThemeTone.label}
                </span>
              </button>
              <input
                ref={colorInputRef}
                type="color"
                className="sr-only"
                value={formState.themeColor}
                onChange={(event) =>
                  handleThemeColorChange(
                    "--brand-dna-theme-color",
                    event.target.value,
                  )
                }
              />
            </div>

            <div className="space-y-2">
              <label className="text-[14px] font-medium text-[#4b5563]">
                字体风格
              </label>
              <Select
                onValueChange={(value) =>
                  setFormState((current) => ({
                    ...current,
                    fontStyleId: value,
                  }))
                }
                value={formState.fontStyleId}
              >
                <SelectTrigger className="h-16 w-full rounded-[8px] border-[#e5e7eb] bg-white px-4 shadow-none focus-visible:border-[#d6dae3] focus-visible:ring-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-black text-[14px] font-black text-white">
                      Auto
                    </span>
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-[15px] font-medium text-[#2b2f36]">
                        {selectedFontStyle.label}
                      </span>
                      <span className="block truncate text-[13px] text-[#7d8592]">
                        {selectedFontStyle.description}
                      </span>
                    </span>
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-[10px] border-[#e5e7eb] p-1 shadow-[0_12px_36px_rgba(15,23,42,0.12)]">
                  {FONT_STYLES.map((item) => (
                    <SelectItem
                      key={item.id}
                      value={item.id}
                      className="rounded-[8px] px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-black text-[13px] font-black text-white">
                          Auto
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-medium text-[#2b2f36]">
                            {item.label}
                          </span>
                          <span className="block truncate text-[12px] text-[#7d8592]">
                            {item.description}
                          </span>
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[14px] font-medium text-[#4b5563]">
                销售国家/地区
              </label>
              <Select
                onValueChange={(value) =>
                  setFormState((current) => ({ ...current, regionId: value }))
                }
                value={formState.regionId}
              >
                <SelectTrigger className="h-10 w-full rounded-[8px] border-[#e5e7eb] bg-white px-3.5 text-[15px] shadow-none focus-visible:border-[#d6dae3] focus-visible:ring-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-base leading-none">
                      {selectedRegion.flag}
                    </span>
                    <span className="truncate text-[#2b2f36]">
                      {selectedRegion.label}
                    </span>
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-[10px] border-[#e5e7eb] p-1 shadow-[0_12px_36px_rgba(15,23,42,0.12)]">
                  {REGIONS.map((item) => (
                    <SelectItem
                      key={item.id}
                      value={item.id}
                      className="rounded-[8px] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base leading-none">
                          {item.flag}
                        </span>
                        <span>{item.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[14px] font-medium text-[#4b5563]">
                生成图片语言
              </label>
              <Select
                onValueChange={(value) =>
                  setFormState((current) => ({
                    ...current,
                    languageId: value,
                  }))
                }
                value={formState.languageId}
              >
                <SelectTrigger className="h-10 w-full rounded-[8px] border-[#e5e7eb] bg-white px-3.5 text-[15px] shadow-none focus-visible:border-[#d6dae3] focus-visible:ring-0">
                  <span className="truncate text-[#2b2f36]">
                    {selectedLanguage.label}
                  </span>
                </SelectTrigger>
                <SelectContent className="rounded-[10px] border-[#e5e7eb] p-1 shadow-[0_12px_36px_rgba(15,23,42,0.12)]">
                  {LANGUAGES.map((item) => (
                    <SelectItem
                      key={item.id}
                      value={item.id}
                      className="rounded-[8px] px-3 py-2"
                    >
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[14px] font-medium text-[#4b5563]">
                发布平台
              </label>
              <Select
                onValueChange={(value) =>
                  setFormState((current) => ({ ...current, platformId: value }))
                }
                value={formState.platformId}
              >
                <SelectTrigger className="h-10 w-full rounded-[8px] border-[#e5e7eb] bg-white px-3.5 text-[15px] shadow-none focus-visible:border-[#d6dae3] focus-visible:ring-0">
                  <div className="flex min-w-0 items-center gap-2">
                    {getPlatformBadge(selectedPlatform.id)}
                    <span className="truncate text-[#2b2f36]">
                      {selectedPlatform.label}
                    </span>
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-[10px] border-[#e5e7eb] p-1 shadow-[0_12px_36px_rgba(15,23,42,0.12)]">
                  {PLATFORMS.map((item) => (
                    <SelectItem
                      key={item.id}
                      value={item.id}
                      className="rounded-[8px] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        {getPlatformBadge(item.id)}
                        <span>{item.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[14px] font-medium text-[#4b5563]">
                自定义设置
              </label>
              <div className="relative">
                <Textarea
                  className="min-h-[136px] resize-none rounded-[8px] border-[#e5e7eb] bg-white px-4 pt-3 pb-8 text-[15px] text-[#111827] shadow-none placeholder:text-[#c0c4cc] focus-visible:border-[#d6dae3] focus-visible:ring-0"
                  maxLength={500}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      customPrompt: event.target.value,
                    }))
                  }
                  placeholder="可输入想要的视觉氛围、设计风格等想自定义的内容"
                  value={formState.customPrompt}
                />
                <div className="pointer-events-none absolute right-4 bottom-3 text-[12px] text-[#c0c4cc]">
                  {formState.customPrompt.length}/500
                </div>
              </div>
            </div>
          </div>

          <div className="mx-6 border-t border-[#eef0f3]" />

          <div className="flex justify-end gap-3 px-6 py-5">
            <Button
              disabled={isSaving}
              onClick={() => setIsDialogOpen(false)}
              type="button"
              variant="outline"
              className="h-9 rounded-[8px] border-[#d8dde6] px-6 text-[15px] font-medium text-[#4b5563] shadow-none hover:bg-[#f8fafc]"
            >
              取消
            </Button>
            <Button
              disabled={isSaving}
              onClick={handleSave}
              type="button"
              className="h-9 rounded-[8px] bg-[#5b61ff] px-6 text-[15px] font-medium text-white shadow-none hover:bg-[#5056f5]"
            >
              {isSaving ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  保存中
                </>
              ) : (
                "保存"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
