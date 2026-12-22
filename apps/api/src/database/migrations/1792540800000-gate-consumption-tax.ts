import type { MigrationInterface, QueryRunner } from "typeorm";

/** Keep the configured 5% rate dormant until every checkout client supports tax totals. */
export class GateConsumptionTax1792540800000 implements MigrationInterface {
  name = "GateConsumptionTax1792540800000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE platform_charges ADD COLUMN consumption_tax_enabled boolean NOT NULL DEFAULT false`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE platform_charges DROP COLUMN consumption_tax_enabled`);
  }
}
