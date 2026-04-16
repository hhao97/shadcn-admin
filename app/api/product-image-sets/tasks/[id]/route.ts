import { updateProductImageSetTask } from "@/lib/product-image-set-tasks";
import { getServerSession } from "@/lib/session";
import { NextResponse } from "next/server";
import { z } from "zod";

const updateTaskSchema = z.object({
  status: z.enum(["pending", "generating", "completed"]).optional(),
  successIncrement: z.number().int().nonnegative().optional(),
  failureIncrement: z.number().int().nonnegative().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession();

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          message: "未登录，无法更新历史任务。",
        },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    const payload = updateTaskSchema.parse(await request.json());
    const task = await updateProductImageSetTask(id, session.user.id, payload);

    return NextResponse.json({
      task,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: "历史任务更新参数不正确。",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "更新历史任务失败。",
      },
      { status: 500 },
    );
  }
}
