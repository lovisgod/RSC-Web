import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddRiderAppPresence1795000000000 implements MigrationInterface {
  name = "AddRiderAppPresence1795000000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN "rider_app_seen_at" timestamptz`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "rider_app_seen_at"`);
  }
}
