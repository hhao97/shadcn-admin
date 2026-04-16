import { listAssetTags } from "@/lib/assets";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const tags = await listAssetTags();

    return NextResponse.json({
      tags,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "获取标签失败。",
      },
      { status: 500 },
    );
  }
}
