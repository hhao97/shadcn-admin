CREATE TABLE "brand_gene" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"theme_tone_id" varchar(64) NOT NULL,
	"theme_color" varchar(32) NOT NULL,
	"font_style_id" varchar(64) NOT NULL,
	"region_id" varchar(32) NOT NULL,
	"language_id" varchar(32) NOT NULL,
	"platform_id" varchar(64) NOT NULL,
	"custom_prompt" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
