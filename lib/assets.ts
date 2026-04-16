import { db } from "@/db";
import { asset, assetTag, tag } from "@/db/schema";
import { and, desc, eq, ilike, inArray, sql } from "drizzle-orm";

export type AssetKind = "image" | "video";
export type AssetLibraryType = "original" | "creative";
export type AssetSource = "user_upload" | "ai_generated";

export type AssetRecordInput = {
  name: string;
  kind: AssetKind;
  libraryType: AssetLibraryType;
  source: AssetSource;
  mimeType: string;
  size?: number | null;
  r2Key: string;
  url: string;
  thumbnailUrl?: string | null;
  tags?: string[];
};

function normalizeTagNames(tags: string[] = []) {
  return [...new Set(tags.map((item) => item.trim()).filter(Boolean))].slice(
    0,
    20,
  );
}

async function ensureTags(tagNames: string[]) {
  if (tagNames.length === 0) {
    return [];
  }

  await db
    .insert(tag)
    .values(tagNames.map((name) => ({ name })))
    .onConflictDoNothing();

  return db.select().from(tag).where(inArray(tag.name, tagNames));
}

export async function createAssetRecord(input: AssetRecordInput) {
  const [createdAsset] = await db
    .insert(asset)
    .values({
      name: input.name,
      kind: input.kind,
      libraryType: input.libraryType,
      source: input.source,
      mimeType: input.mimeType,
      size: input.size ?? null,
      r2Key: input.r2Key,
      url: input.url,
      thumbnailUrl: input.thumbnailUrl ?? null,
    })
    .returning();

  const tagNames = normalizeTagNames(input.tags);
  const ensuredTags = await ensureTags(tagNames);

  if (ensuredTags.length > 0) {
    await db
      .insert(assetTag)
      .values(
        ensuredTags.map((item) => ({
          assetId: createdAsset.id,
          tagId: item.id,
        })),
      )
      .onConflictDoNothing();
  }

  return {
    ...createdAsset,
    tags: ensuredTags.map((item) => item.name),
  };
}

export async function updateAssetTags(assetId: string, nextTags: string[]) {
  const normalizedTags = normalizeTagNames(nextTags);
  const ensuredTags = await ensureTags(normalizedTags);

  await db.delete(assetTag).where(eq(assetTag.assetId, assetId));

  if (ensuredTags.length > 0) {
    await db
      .insert(assetTag)
      .values(
        ensuredTags.map((item) => ({
          assetId,
          tagId: item.id,
        })),
      )
      .onConflictDoNothing();
  }

  return ensuredTags.map((item) => item.name);
}

export async function listAssets(filters?: {
  libraryType?: AssetLibraryType | "all";
  kind?: AssetKind | "all";
  tagName?: string;
  query?: string;
}) {
  const tagFilteredAssetIds = filters?.tagName
    ? (
        await db
          .select({ assetId: assetTag.assetId })
          .from(assetTag)
          .innerJoin(tag, eq(assetTag.tagId, tag.id))
          .where(eq(tag.name, filters.tagName))
      ).map((item) => item.assetId)
    : null;

  if (filters?.tagName && tagFilteredAssetIds?.length === 0) {
    return [];
  }

  const conditions = [
    filters?.libraryType && filters.libraryType !== "all"
      ? eq(asset.libraryType, filters.libraryType)
      : undefined,
    filters?.kind && filters.kind !== "all"
      ? eq(asset.kind, filters.kind)
      : undefined,
    filters?.query ? ilike(asset.name, `%${filters.query.trim()}%`) : undefined,
    tagFilteredAssetIds ? inArray(asset.id, tagFilteredAssetIds) : undefined,
  ].filter(Boolean);

  const rows = await db
    .select({
      id: asset.id,
      name: asset.name,
      kind: asset.kind,
      libraryType: asset.libraryType,
      source: asset.source,
      mimeType: asset.mimeType,
      size: asset.size,
      r2Key: asset.r2Key,
      url: asset.url,
      thumbnailUrl: asset.thumbnailUrl,
      createdAt: asset.createdAt,
      tagName: tag.name,
    })
    .from(asset)
    .leftJoin(assetTag, eq(asset.id, assetTag.assetId))
    .leftJoin(tag, eq(assetTag.tagId, tag.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(asset.createdAt));

  const assetMap = new Map<
    string,
    Omit<(typeof rows)[number], "tagName"> & { tags: string[] }
  >();

  for (const row of rows) {
    const current =
      assetMap.get(row.id) ??
      ({
        id: row.id,
        name: row.name,
        kind: row.kind,
        libraryType: row.libraryType,
        source: row.source,
        mimeType: row.mimeType,
        size: row.size,
        r2Key: row.r2Key,
        url: row.url,
        thumbnailUrl: row.thumbnailUrl,
        createdAt: row.createdAt,
        tags: [],
      } as Omit<(typeof rows)[number], "tagName"> & { tags: string[] });

    if (row.tagName && !current.tags.includes(row.tagName)) {
      current.tags.push(row.tagName);
    }

    assetMap.set(row.id, current);
  }

  return Array.from(assetMap.values());
}

export async function getAssetStats() {
  const rows = await db
    .select({
      libraryType: asset.libraryType,
      count: sql<number>`count(*)::int`,
    })
    .from(asset)
    .groupBy(asset.libraryType);

  const stats = {
    all: 0,
    original: 0,
    creative: 0,
  };

  for (const row of rows) {
    stats[row.libraryType] = row.count;
    stats.all += row.count;
  }

  return stats;
}

export async function listAssetTags() {
  return db
    .select({
      id: tag.id,
      name: tag.name,
      count: sql<number>`count(${assetTag.assetId})::int`,
    })
    .from(tag)
    .leftJoin(assetTag, eq(tag.id, assetTag.tagId))
    .groupBy(tag.id)
    .orderBy(desc(sql<number>`count(${assetTag.assetId})::int`), tag.name);
}
