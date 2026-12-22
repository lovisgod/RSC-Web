import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddConsumptionTax1790000000001 implements MigrationInterface {
  name = "AddConsumptionTax1790000000001";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE platform_charges ADD COLUMN consumption_tax_bps integer NOT NULL DEFAULT 500 CHECK (consumption_tax_bps BETWEEN 0 AND 10000)`,
    );
    await queryRunner.query(
      `ALTER TABLE master_orders ADD COLUMN consumption_tax_minor integer NOT NULL DEFAULT 0 CHECK (consumption_tax_minor >= 0)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE master_orders DROP COLUMN consumption_tax_minor`);
    await queryRunner.query(`ALTER TABLE platform_charges DROP COLUMN consumption_tax_bps`);
  }
}
