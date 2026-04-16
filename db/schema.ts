import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const user = pgTable("user", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: varchar("image", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const session = pgTable("session", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: varchar("ip_address", { length: 255 }),
  userAgent: varchar("user_agent", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const account = pgTable("account", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accountId: varchar("account_id", { length: 255 }).notNull(),
  providerId: varchar("provider_id", { length: 255 }).notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  idToken: text("id_token"),
  password: varchar("password", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const verification = pgTable("verification", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: varchar("identifier", { length: 255 }).notNull(),
  value: varchar("value", { length: 255 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const assetKindEnum = pgEnum("asset_kind", ["image", "video"]);
export const assetLibraryTypeEnum = pgEnum("asset_library_type", [
  "original",
  "creative",
]);
export const assetSourceEnum = pgEnum("asset_source", [
  "user_upload",
  "ai_generated",
]);

export const asset = pgTable("asset", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  kind: assetKindEnum("kind").notNull(),
  libraryType: assetLibraryTypeEnum("library_type").notNull(),
  source: assetSourceEnum("source").notNull(),
  mimeType: varchar("mime_type", { length: 255 }).notNull(),
  size: integer("size"),
  r2Key: text("r2_key").notNull().unique(),
  url: text("url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const tag = pgTable("tag", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 64 }).notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const assetTag = pgTable(
  "asset_tag",
  {
    assetId: uuid("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.assetId, table.tagId] }),
  }),
);

export const brandGene = pgTable("brand_gene", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  themeToneId: varchar("theme_tone_id", { length: 64 }).notNull(),
  themeColor: varchar("theme_color", { length: 32 }).notNull(),
  fontStyleId: varchar("font_style_id", { length: 64 }).notNull(),
  regionId: varchar("region_id", { length: 32 }).notNull(),
  languageId: varchar("language_id", { length: 32 }).notNull(),
  platformId: varchar("platform_id", { length: 64 }).notNull(),
  customPrompt: text("custom_prompt").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const productImageTaskStatusEnum = pgEnum("product_image_task_status", [
  "pending",
  "generating",
  "completed",
]);

export const productImageSetTask = pgTable("product_image_set_task", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskNo: varchar("task_no", { length: 8 }).notNull().unique(),
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  status: productImageTaskStatusEnum("status").notNull().default("pending"),
  model: varchar("model", { length: 64 }).notNull(),
  aspectRatio: varchar("aspect_ratio", { length: 8 }).notNull(),
  productInfo: text("product_info").notNull(),
  referenceCount: integer("reference_count").notNull().default(0),
  totalCount: integer("total_count").notNull().default(0),
  successCount: integer("success_count").notNull().default(0),
  failureCount: integer("failure_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const productImageSetTaskAsset = pgTable(
  "product_image_set_task_asset",
  {
    taskId: uuid("task_id")
      .notNull()
      .references(() => productImageSetTask.id, { onDelete: "cascade" }),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => asset.id, { onDelete: "cascade" }),
    assetOrder: integer("asset_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.taskId, table.assetId] }),
  }),
);
