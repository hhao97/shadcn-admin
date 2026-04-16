import {
  createAssetRecord,
  getAssetStats,
  listAssets,
  type AssetKind,
  type AssetLibraryType,
} from "@/lib/assets";
import { NextResponse } from "next/server";
import { z } from "zod";

const assetFileSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  key: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().int().nonnegative().optional(),
});

const createAssetsSchema = z.object({
  libraryType: z.enum(["original", "creative"]),
  source: z.enum(["user_upload", "ai_generated"]).default("user_upload"),
  tags: z.array(z.string()).default([]),
  files: z.array(assetFileSchema).min(1),
});

function inferAssetKind(mimeType: string): AssetKind {
  return mimeType.startsWith("video/") ? "video" : "image";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const libraryType = (searchParams.get("libraryType") || "all") as
      | AssetLibraryType
      | "all";
    const kind = (searchParams.get("kind") || "all") as AssetKind | "all";
    const tagName = searchParams.get("tag") || undefined;
    const query = searchParams.get("q") || undefined;

    const [assets, stats] = await Promise.all([
      listAssets({
        libraryType,
        kind,
        tagName,
        query,
      }),
      getAssetStats(),
    ]);

    return NextResponse.json({
      assets,
      stats,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "获取素材列表失败。",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const payload = createAssetsSchema.parse(await request.json());
    const assets = await Promise.all(
      payload.files.map((file) =>
        createAssetRecord({
          name: file.name,
          kind: inferAssetKind(file.mimeType),
          libraryType: payload.libraryType,
          source: payload.source,
          mimeType: file.mimeType,
          size: file.size,
          r2Key: file.key,
          url: file.url,
          thumbnailUrl: file.url,
          tags: payload.tags,
        }),
      ),
    );

    return NextResponse.json({
      assets,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: "素材参数不完整。",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "创建素材失败。",
      },
      { status: 500 },
    );
  }
}
