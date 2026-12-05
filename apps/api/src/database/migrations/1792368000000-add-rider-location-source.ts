import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddRiderLocationSource1792368000000 implements MigrationInterface {
  name = "AddRiderLocationSource1792368000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rider_locations" ADD COLUMN IF NOT EXISTS "source" varchar(20) NOT NULL DEFAULT 'nav_naija'`,
    );
    await queryRunner.query(
      `ALTER TABLE "rider_locations" ADD CONSTRAINT "chk_rider_locations_source" CHECK ("source" IN ('app', 'nav_naija'))`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "ix_rider_locations_rider_source_recorded" ON "rider_locations" ("rider_id", "source", "recorded_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "ix_rider_locations_rider_source_recorded"`);
    await queryRunner.query(
      `ALTER TABLE "rider_locations" DROP CONSTRAINT IF EXISTS "chk_rider_locations_source"`,
    );
    await queryRunner.query(`ALTER TABLE "rider_locations" DROP COLUMN IF EXISTS "source"`);
  }
}
