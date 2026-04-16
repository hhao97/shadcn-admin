import {
  createProductImageSetTask,
  listProductImageSetTasks,
} from "@/lib/product-image-set-tasks";
import { getServerSession } from "@/lib/session";
import { NextResponse } from "next/server";
import { z } from "zod";

const createTaskSchema = z.object({
  model: z.string().min(1),
  aspectRatio: z.string().min(1),
  productInfo: z.string().min(1),
  referenceCount: z.number().int().nonnegative(),
  totalCount: z.number().int().positive(),
});

export async function GET() {
  try {
    const session = await getServerSession();

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          message: "未登录，无法查看历史任务。",
        },
        { status: 401 },
      );
    }

    const tasks = await listProductImageSetTasks(session.user.id);

    return NextResponse.json({
      tasks,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "获取历史任务列表失败。",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          message: "未登录，无法创建历史任务。",
        },
        { status: 401 },
      );
    }

    const payload = createTaskSchema.parse(await request.json());
    const task = await createProductImageSetTask({
      userId: session.user.id,
      model: payload.model,
      aspectRatio: payload.aspectRatio,
      productInfo: payload.productInfo,
      referenceCount: payload.referenceCount,
      totalCount: payload.totalCount,
    });

    return NextResponse.json({
      task,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: "历史任务参数不完整。",
          issues: error.flatten(),
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "创建历史任务失败。",
      },
      { status: 500 },
    );
  }
}
