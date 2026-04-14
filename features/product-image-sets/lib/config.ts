export type ProductImageModelId = "nano-banana-3.1-flash" | "nano-banana-2-pro";

export type ProductImageTypeId =
  | "selling-point"
  | "white-background"
  | "scene"
  | "close-up"
  | "close-up-white";

export type ProductAspectRatio = "1:1" | "2:3" | "3:4" | "3:2";

export type ProductImageTypeSetting = {
  id: ProductImageTypeId;
  label: string;
  description: string;
  defaultCount: number;
  accent: string;
};

export type BrandPreset = {
  id: string;
  label: string;
  themeColor: string;
  saleCountry: string;
  language: string;
  platform: string;
  customSettings: string;
};

export const PRODUCT_IMAGE_MODELS: Array<{
  id: ProductImageModelId;
  label: string;
  description: string;
  providerModel: string;
}> = [
  {
    id: "nano-banana-3.1-flash",
    label: "Nano-banana-3.1-Flash",
    description: "生成速度优先，适合批量套图。",
    providerModel: "nano-banana",
  },
  {
    id: "nano-banana-2-pro",
    label: "Nano-banana-2(Pro)",
    description: "细节表现更稳，适合重点卖点图。",
    providerModel: "nano-banana-hd",
  },
];

export const PRODUCT_IMAGE_TYPES: ProductImageTypeSetting[] = [
  {
    id: "selling-point",
    label: "卖点图",
    description: "匹配卖点场景并叠加文字排版。",
    defaultCount: 2,
    accent: "from-amber-500/20 via-orange-500/10 to-transparent",
  },
  {
    id: "white-background",
    label: "白底图",
    description: "精修商品主体，纯白背景。",
    defaultCount: 1,
    accent: "from-slate-300/30 via-slate-200/10 to-transparent",
  },
  {
    id: "scene",
    label: "场景图",
    description: "放置到使用场景，强调氛围和用途。",
    defaultCount: 2,
    accent: "from-emerald-500/20 via-teal-500/10 to-transparent",
  },
  {
    id: "close-up",
    label: "特写图",
    description: "突出局部结构和关键细节。",
    defaultCount: 1,
    accent: "from-sky-500/20 via-cyan-500/10 to-transparent",
  },
  {
    id: "close-up-white",
    label: "特写白底图",
    description: "白底局部特写，适合补充细节页。",
    defaultCount: 1,
    accent: "from-fuchsia-500/20 via-pink-500/10 to-transparent",
  },
];

export const PRODUCT_ASPECT_RATIOS: ProductAspectRatio[] = [
  "1:1",
  "2:3",
  "3:4",
  "3:2",
];

export const SALE_COUNTRIES = [
  "美国",
  "英国",
  "德国",
  "法国",
  "日本",
  "加拿大",
  "澳大利亚",
  "阿联酋",
];

export const IMAGE_LANGUAGES = [
  "英语",
  "中文",
  "德语",
  "法语",
  "西班牙语",
  "日语",
];

export const PUBLISH_PLATFORMS = [
  "Amazon",
  "TikTok Shop",
  "Temu",
  "Shopee",
  "AliExpress",
  "独立站",
];

export const BRAND_LIBRARY_PRESETS: BrandPreset[] = [
  {
    id: "none",
    label: "自定义品牌配置",
    themeColor: "#6d5dfc",
    saleCountry: "美国",
    language: "英语",
    platform: "Amazon",
    customSettings: "",
  },
  {
    id: "premium-tech",
    label: "Premium Tech",
    themeColor: "#1f6feb",
    saleCountry: "美国",
    language: "英语",
    platform: "Amazon",
    customSettings: "视觉关键词：理性、现代、参数清晰、留白充足。",
  },
  {
    id: "family-lifestyle",
    label: "Family Lifestyle",
    themeColor: "#ea580c",
    saleCountry: "英国",
    language: "英语",
    platform: "TikTok Shop",
    customSettings: "视觉关键词：亲和、场景感强、人物互动自然、暖色调。",
  },
  {
    id: "minimal-beauty",
    label: "Minimal Beauty",
    themeColor: "#ec4899",
    saleCountry: "法国",
    language: "法语",
    platform: "独立站",
    customSettings: "视觉关键词：极简、高级、柔光、版式干净。",
  },
];

export const MODEL_ENDPOINT_MAP = Object.fromEntries(
  PRODUCT_IMAGE_MODELS.map((item) => [item.id, "/v1/images/generations"]),
) as Record<ProductImageModelId, string>;

export const MODEL_PROVIDER_NAME_MAP = Object.fromEntries(
  PRODUCT_IMAGE_MODELS.map((item) => [item.id, item.providerModel]),
) as Record<ProductImageModelId, string>;

export const PRODUCT_IMAGE_TYPE_MAP = Object.fromEntries(
  PRODUCT_IMAGE_TYPES.map((item) => [item.id, item]),
) as Record<ProductImageTypeId, ProductImageTypeSetting>;
