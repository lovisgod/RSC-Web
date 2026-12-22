import type { MigrationInterface, QueryRunner } from "typeorm";

/** Preserve existing checkout totals until every client supports one flat fee. */
export class GateSingleFlatDelivery1792627200000 implements MigrationInterface {
  name = "GateSingleFlatDelivery1792627200000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE platform_charges ADD COLUMN single_flat_delivery_enabled boolean NOT NULL DEFAULT false`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE platform_charges DROP COLUMN single_flat_delivery_enabled`,
    );
  }
}
