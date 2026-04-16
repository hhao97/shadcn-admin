import { db } from "@/db";
import { brandGene } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export type BrandGeneRecord = typeof brandGene.$inferSelect;

export type BrandGeneInput = {
  name: string;
  themeToneId: string;
  themeColor: string;
  fontStyleId: string;
  regionId: string;
  languageId: string;
  platformId: string;
  customPrompt?: string;
};

export async function listBrandGenes() {
  return db.select().from(brandGene).orderBy(desc(brandGene.createdAt));
}

export async function createBrandGene(input: BrandGeneInput) {
  const [createdRecord] = await db
    .insert(brandGene)
    .values({
      ...input,
      customPrompt: input.customPrompt ?? "",
    })
    .returning();

  return createdRecord;
}

export async function updateBrandGene(id: string, input: BrandGeneInput) {
  const [updatedRecord] = await db
    .update(brandGene)
    .set({
      ...input,
      customPrompt: input.customPrompt ?? "",
      updatedAt: new Date(),
    })
    .where(eq(brandGene.id, id))
    .returning();

  if (!updatedRecord) {
    throw new Error("品牌基因不存在。");
  }

  return updatedRecord;
}

export async function deleteBrandGene(id: string) {
  const [deletedRecord] = await db
    .delete(brandGene)
    .where(eq(brandGene.id, id))
    .returning({ id: brandGene.id });

  if (!deletedRecord) {
    throw new Error("品牌基因不存在。");
  }

  return deletedRecord;
}
