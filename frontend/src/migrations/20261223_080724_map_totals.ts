import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "map_figures" ADD COLUMN "total_equipment" numeric;
  ALTER TABLE "map_figures" ADD COLUMN "total_amount" numeric;
  CREATE INDEX "map_figures_total_equipment_idx" ON "map_figures" USING btree ("total_equipment");
  CREATE INDEX "map_figures_total_amount_idx" ON "map_figures" USING btree ("total_amount");
  -- Totals of the places already there; later ones are added up when saved.
  UPDATE "map_figures" SET "total_equipment" = "agriculture_equipment_quantity" + "processing_equipment_quantity" + "transport_equipment_quantity" + "construction_equipment_quantity" + "industry_equipment_quantity" + "energy_equipment_quantity" + "education_equipment_quantity" + "healthcare_equipment_quantity", "total_amount" = round("agriculture_leasing_amount" + "processing_leasing_amount" + "transport_leasing_amount" + "construction_leasing_amount" + "industry_leasing_amount" + "energy_leasing_amount" + "education_leasing_amount" + "healthcare_leasing_amount", 2);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "map_figures_total_equipment_idx";
  DROP INDEX "map_figures_total_amount_idx";
  ALTER TABLE "map_figures" DROP COLUMN "total_equipment";
  ALTER TABLE "map_figures" DROP COLUMN "total_amount";`)
}
