import { updateAssetTags } from "@/lib/assets";
import { NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  tags: z.array(z.string()).default([]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const payload = requestSchema.parse(await request.json());
    const tags = await updateAssetTags(id, payload.tags);

    return NextResponse.json({
      tags,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: "标签参数不完整。",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "更新标签失败。",
      },
      { status: 500 },
    );
  }
}
