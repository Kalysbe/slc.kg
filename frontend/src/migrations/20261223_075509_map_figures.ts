import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_map_figures_districts" AS ENUM('82', '175', '176', '178', '179', '180', '182', '183', '184', '185', '186', '187', '188', '190', '191', '192', '193', '194', '195', '196', '197', '199', '200', '201', '202', '204', '205', '206', '207', '208', '209', '210', '211', '213', '214', '215', '216', '217', '219', '220', '221', '222', '223');
  CREATE TYPE "public"."enum_map_figures_region" AS ENUM('79', '81', '181', '189', '198', '203', '212', '218');
  CREATE TABLE "map_figures_districts" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_map_figures_districts",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "map_figures" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"region" "enum_map_figures_region" NOT NULL,
  	"agriculture_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"agriculture_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"processing_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"processing_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"transport_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"transport_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"construction_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"construction_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"industry_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"industry_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"energy_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"energy_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"education_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"education_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"healthcare_equipment_quantity" numeric DEFAULT 0 NOT NULL,
  	"healthcare_leasing_amount" numeric DEFAULT 0 NOT NULL,
  	"code" varchar NOT NULL,
  	"wp_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "map_report" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "map_figures_id" integer;
  ALTER TABLE "map_figures_districts" ADD CONSTRAINT "map_figures_districts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."map_figures"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "map_figures_districts_order_idx" ON "map_figures_districts" USING btree ("order");
  CREATE INDEX "map_figures_districts_parent_idx" ON "map_figures_districts" USING btree ("parent_id");
  CREATE INDEX "map_figures_code_idx" ON "map_figures" USING btree ("code");
  CREATE UNIQUE INDEX "map_figures_wp_id_idx" ON "map_figures" USING btree ("wp_id");
  CREATE INDEX "map_figures_updated_at_idx" ON "map_figures" USING btree ("updated_at");
  CREATE INDEX "map_figures_created_at_idx" ON "map_figures" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_map_figures_fk" FOREIGN KEY ("map_figures_id") REFERENCES "public"."map_figures"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_map_figures_id_idx" ON "payload_locked_documents_rels" USING btree ("map_figures_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "map_figures_districts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "map_figures" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "map_report" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "map_figures_districts" CASCADE;
  DROP TABLE "map_figures" CASCADE;
  DROP TABLE "map_report" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_map_figures_fk";
  
  DROP INDEX "payload_locked_documents_rels_map_figures_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "map_figures_id";
  DROP TYPE "public"."enum_map_figures_districts";
  DROP TYPE "public"."enum_map_figures_region";`)
}
