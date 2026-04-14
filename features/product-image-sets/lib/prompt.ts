import {
  PRODUCT_IMAGE_TYPE_MAP,
  type ProductAspectRatio,
  type ProductImageModelId,
  type ProductImageTypeId,
} from "@/features/product-image-sets/lib/config";

export type ProductImagePromptInput = {
  typeId: ProductImageTypeId;
  countIndex: number;
  totalCount: number;
  aspectRatio: ProductAspectRatio;
  model: ProductImageModelId;
  productInfo: string;
  saleCountry: string;
  language: string;
  platform: string;
  themeColor: string;
  customSettings: string;
};

const TYPE_INSTRUCTIONS: Record<ProductImageTypeId, string> = {
  "selling-point":
    "输出一张主副图风格的卖点海报。商品主体必须与参考图高度一致，置入与卖点匹配的真实场景，并保留清晰的标题、副标题和辅助文案排版区域。文字必须使用指定语言，排版简洁、层级鲜明、适合电商详情页。",
  "white-background":
    "输出一张高质量白底商品图。背景必须是纯白色，主体完整，边缘干净，避免多余道具和阴影污染，适合电商主图。",
  scene:
    "输出一张场景使用图。商品需要置入与卖点匹配的真实生活场景，强调使用方式、比例关系和氛围，不要让场景喧宾夺主。",
  "close-up":
    "输出一张局部特写图。聚焦最能体现卖点的结构、材质或功能细节，用镜头语言强化精致感和可信度。",
  "close-up-white":
    "输出一张白底局部特写图。保留纯白背景，突出关键材质和工艺细节，构图简洁利落。",
};

export function buildProductImagePrompt(input: ProductImagePromptInput) {
  const imageType = PRODUCT_IMAGE_TYPE_MAP[input.typeId];

  return [
    "你是一名资深跨境电商视觉总监，请基于参考图生成商品套图。",
    `当前任务：${imageType.label}，第 ${input.countIndex} / ${input.totalCount} 张。`,
    `目标市场：${input.saleCountry}。`,
    `发布平台：${input.platform}。`,
    `画面文字语言：${input.language}。`,
    `主视觉主题色：${input.themeColor}。`,
    `画面比例：${input.aspectRatio}。`,
    `模型偏好：${input.model}。`,
    TYPE_INSTRUCTIONS[input.typeId],
    "必须严格保持参考商品的外观、材质、颜色、结构比例和配件一致，不允许更换品类或凭空增删零件。",
    "如果画面需要人物或环境，只能作为陪衬，商品必须保持主角地位。",
    "电商文案需要简短、可信、可读，不要堆砌过多文本，不要出现中文和指定语言混杂的情况。",
    "如果参考图包含白底图和实拍图，请综合白底图的结构准确性与实拍图的比例关系、使用方式。",
    "避免低清晰度、过度夸张、畸形透视、额外品牌 logo、水印、乱码文字和不真实反射。",
    `商品信息与卖点：\n${input.productInfo.trim()}`,
    input.customSettings
      ? `品牌补充要求：\n${input.customSettings.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
