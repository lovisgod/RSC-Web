import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddKitchenRole1790000000000 implements MigrationInterface {
  name = "AddKitchenRole1790000000000";
  transaction = false;

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "user_role" ADD VALUE IF NOT EXISTS 'KITCHEN'`);
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "ck_users_role_outlet"`);
    await queryRunner.query(`
      ALTER TABLE "users" ADD CONSTRAINT "ck_users_role_outlet" CHECK (
        ("role" IN ('ADMIN', 'KITCHEN') AND "outlet_id" IS NOT NULL)
        OR ("role" = 'RIDER')
        OR ("role" NOT IN ('ADMIN', 'KITCHEN', 'RIDER') AND "outlet_id" IS NULL)
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "ck_users_role_outlet"`);
    await queryRunner.query(`
      ALTER TABLE "users" ADD CONSTRAINT "ck_users_role_outlet" CHECK (
        ("role" = 'ADMIN' AND "outlet_id" IS NOT NULL)
        OR ("role" = 'RIDER')
        OR ("role" NOT IN ('ADMIN', 'RIDER') AND "outlet_id" IS NULL)
      )
    `);
  }
}
