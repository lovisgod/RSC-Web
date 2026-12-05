import type { MigrationInterface, QueryRunner } from "typeorm";

export class SetRiderLocationSourceDefault1792454400000 implements MigrationInterface {
  name = "SetRiderLocationSourceDefault1792454400000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rider_locations" ALTER COLUMN "source" SET DEFAULT 'nav_naija'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rider_locations" ALTER COLUMN "source" SET DEFAULT 'app'`,
    );
  }
}
