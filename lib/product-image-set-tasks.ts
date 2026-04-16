import { db } from "@/db";
import {
  asset,
  productImageSetTask,
  productImageSetTaskAsset,
  type productImageTaskStatusEnum,
} from "@/db/schema";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { createHash, randomUUID } from "node:crypto";

export type ProductImageTaskStatus =
  (typeof productImageTaskStatusEnum.enumValues)[number];

function buildTaskNo(userId: string) {
  const digest = createHash("sha256")
    .update(`${userId}:${Date.now()}:${randomUUID()}`)
    .digest("hex")
    .toUpperCase();

  const alphanumeric = digest.replace(/[^A-Z0-9]/g, "");
  return alphanumeric.slice(0, 8).padEnd(8, "0");
}

export async function createProductImageSetTask(input: {
  userId: string;
  model: string;
  aspectRatio: string;
  productInfo: string;
  referenceCount: number;
  totalCount: number;
}) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const [createdTask] = await db
        .insert(productImageSetTask)
        .values({
          taskNo: buildTaskNo(input.userId),
          userId: input.userId,
          model: input.model,
          aspectRatio: input.aspectRatio,
          productInfo: input.productInfo,
          referenceCount: input.referenceCount,
          totalCount: input.totalCount,
        })
        .returning();

      return createdTask;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("创建历史任务失败。");
}

export async function updateProductImageSetTask(
  taskId: string,
  userId: string,
  input: {
    status?: ProductImageTaskStatus;
    successIncrement?: number;
    failureIncrement?: number;
  },
) {
  const updates: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (input.status) {
    updates.status = input.status;
  }

  if (input.successIncrement) {
    updates.successCount = sql`${productImageSetTask.successCount} + ${input.successIncrement}`;
  }

  if (input.failureIncrement) {
    updates.failureCount = sql`${productImageSetTask.failureCount} + ${input.failureIncrement}`;
  }

  const [updatedTask] = await db
    .update(productImageSetTask)
    .set(updates)
    .where(
      and(
        eq(productImageSetTask.id, taskId),
        eq(productImageSetTask.userId, userId),
      ),
    )
    .returning();

  if (!updatedTask) {
    throw new Error("历史任务不存在或无权限更新。");
  }

  return updatedTask;
}

export async function attachAssetToProductImageSetTask(input: {
  taskId: string;
  assetId: string;
  assetOrder: number;
}) {
  await db
    .insert(productImageSetTaskAsset)
    .values({
      taskId: input.taskId,
      assetId: input.assetId,
      assetOrder: input.assetOrder,
    })
    .onConflictDoNothing();
}

export async function listProductImageSetTasks(userId: string) {
  const rows = await db
    .select({
      taskId: productImageSetTask.id,
      taskNo: productImageSetTask.taskNo,
      status: productImageSetTask.status,
      model: productImageSetTask.model,
      aspectRatio: productImageSetTask.aspectRatio,
      productInfo: productImageSetTask.productInfo,
      referenceCount: productImageSetTask.referenceCount,
      totalCount: productImageSetTask.totalCount,
      successCount: productImageSetTask.successCount,
      failureCount: productImageSetTask.failureCount,
      createdAt: productImageSetTask.createdAt,
      updatedAt: productImageSetTask.updatedAt,
      assetId: asset.id,
      assetName: asset.name,
      assetUrl: asset.url,
      assetThumbnailUrl: asset.thumbnailUrl,
      assetMimeType: asset.mimeType,
      assetOrder: productImageSetTaskAsset.assetOrder,
    })
    .from(productImageSetTask)
    .leftJoin(
      productImageSetTaskAsset,
      eq(productImageSetTask.id, productImageSetTaskAsset.taskId),
    )
    .leftJoin(asset, eq(productImageSetTaskAsset.assetId, asset.id))
    .where(eq(productImageSetTask.userId, userId))
    .orderBy(
      desc(productImageSetTask.createdAt),
      asc(productImageSetTaskAsset.assetOrder),
    );

  const taskMap = new Map<
    string,
    {
      id: string;
      taskNo: string;
      status: ProductImageTaskStatus;
      model: string;
      aspectRatio: string;
      productInfo: string;
      referenceCount: number;
      totalCount: number;
      successCount: number;
      failureCount: number;
      createdAt: Date;
      updatedAt: Date;
      assets: Array<{
        id: string;
        name: string;
        url: string;
        thumbnailUrl: string | null;
        mimeType: string;
        assetOrder: number;
      }>;
    }
  >();

  for (const row of rows) {
    const current = taskMap.get(row.taskId) ?? {
      id: row.taskId,
      taskNo: row.taskNo,
      status: row.status,
      model: row.model,
      aspectRatio: row.aspectRatio,
      productInfo: row.productInfo,
      referenceCount: row.referenceCount,
      totalCount: row.totalCount,
      successCount: row.successCount,
      failureCount: row.failureCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      assets: [],
    };

    if (row.assetId) {
      current.assets.push({
        id: row.assetId,
        name: row.assetName || "生成素材",
        url: row.assetUrl || "",
        thumbnailUrl: row.assetThumbnailUrl,
        mimeType: row.assetMimeType || "image/png",
        assetOrder: row.assetOrder || 0,
      });
    }

    taskMap.set(row.taskId, current);
  }

  return Array.from(taskMap.values());
}
