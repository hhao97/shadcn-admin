CREATE TYPE "public"."product_image_task_status" AS ENUM('pending', 'generating', 'completed');--> statement-breakpoint
CREATE TABLE "product_image_set_task" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_no" varchar(8) NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "product_image_task_status" DEFAULT 'pending' NOT NULL,
	"model" varchar(64) NOT NULL,
	"aspect_ratio" varchar(8) NOT NULL,
	"product_info" text NOT NULL,
	"reference_count" integer DEFAULT 0 NOT NULL,
	"total_count" integer DEFAULT 0 NOT NULL,
	"success_count" integer DEFAULT 0 NOT NULL,
	"failure_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "product_image_set_task_task_no_unique" UNIQUE("task_no")
);
--> statement-breakpoint
CREATE TABLE "product_image_set_task_asset" (
	"task_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"asset_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "product_image_set_task_asset_task_id_asset_id_pk" PRIMARY KEY("task_id","asset_id")
);
--> statement-breakpoint
ALTER TABLE "product_image_set_task" ADD CONSTRAINT "product_image_set_task_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_image_set_task_asset" ADD CONSTRAINT "product_image_set_task_asset_task_id_product_image_set_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."product_image_set_task"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_image_set_task_asset" ADD CONSTRAINT "product_image_set_task_asset_asset_id_asset_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."asset"("id") ON DELETE cascade ON UPDATE no action;
