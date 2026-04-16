import { createBrandGene, listBrandGenes } from "@/lib/brand-dna";
import { NextResponse } from "next/server";
import { z } from "zod";

const brandGeneSchema = z.object({
  name: z.string().trim().min(1).max(255),
  themeToneId: z.string().trim().min(1).max(64),
  themeColor: z.string().trim().min(1).max(32),
  fontStyleId: z.string().trim().min(1).max(64),
  regionId: z.string().trim().min(1).max(32),
  languageId: z.string().trim().min(1).max(32),
  platformId: z.string().trim().min(1).max(64),
  customPrompt: z.string().max(500).default(""),
});

export async function GET() {
  try {
    const brandGenes = await listBrandGenes();

    return NextResponse.json({
      brandGenes,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "获取品牌基因列表失败。",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const payload = brandGeneSchema.parse(await request.json());
    const brandGene = await createBrandGene(payload);

    return NextResponse.json({
      brandGene,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: "品牌基因参数不完整。",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "创建品牌基因失败。",
      },
      { status: 500 },
    );
  }
}
