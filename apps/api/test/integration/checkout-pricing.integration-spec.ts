import type { INestApplication } from "@nestjs/common";
import { DataSource } from "typeorm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { EMAIL_SENDER, type EmailSender } from "../../src/auth/email/email-sender";
import { UserRole } from "../../src/auth/user-role.enum";
import { MenuCategory } from "../../src/catalog/menu-category.entity";
import { MenuItem } from "../../src/catalog/menu-item.entity";
import { MasterOrder } from "../../src/orders/master-order.entity";
import { Payment } from "../../src/payments/payment.entity";
import { PaymentsService } from "../../src/payments/payments.service";
import { actor, createOutlet, createUser } from "./fixtures";
import { createIntegrationApp, truncateApplicationTables } from "./test-app";

describe("two outlet checkout pricing", () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let payments: PaymentsService;

  beforeAll(async () => {
    app = await createIntegrationApp();
    dataSource = app.get(DataSource);
    payments = app.get(PaymentsService);
  });
  beforeEach(async () => truncateApplicationTables(app));
  afterAll(async () => app.close());

  it("stores the quoted tax and one delivery fee and sends matching receipt with local payment", async () => {
    const receipt = vi.spyOn(app.get<EmailSender>(EMAIL_SENDER), "sendOrderReceipt");
    const customer = await createUser(app, { role: UserRole.CUSTOMER });
    const first = await createOutlet(app, { name: "First" });
    const second = await createOutlet(app, { name: "Second" });
    await dataSource.query(
      `INSERT INTO geofence_zones (name, polygon, is_active) VALUES ('Test zone', ST_GeomFromText('POLYGON((3 6, 4 6, 4 7, 3 7, 3 6))', 4326), true)`,
    );

    const items = [];
    for (const [outlet, priceMinor] of [
      [first, 100_000],
      [second, 200_000],
    ] as const) {
      const category = await dataSource
        .getRepository(MenuCategory)
        .save({ outletId: outlet.id, name: "Meals", sortOrder: 0, isActive: true });
      const item = await dataSource.getRepository(MenuItem).save({
        outletId: outlet.id,
        categoryId: category.id,
        name: `${outlet.name} meal`,
        priceMinor,
        isAvailable: true,
        currency: "NGN",
      });
      items.push({ menuItemId: item.id, quantity: 1 });
    }

    await payments.updatePlatformCharges({
      platformCommissionBps: 500,
      defaultVatBps: 750,
      consumptionTaxBps: 500,
      consumptionTaxEnabled: true,
      singleFlatDeliveryEnabled: true,
      deliveryFeeMinor: 150_000,
      serviceFeeMinor: 0,
    });
    const result = await payments.initiate(actor(customer.id, UserRole.CUSTOMER), {
      items,
      deliveryMode: "DELIVERY",
      deliveryAddress: "1 Test Road",
      deliveryLatitude: 6.5,
      deliveryLongitude: 3.5,
      subtotalMinor: 300_000,
      deliveryFeeMinor: 150_000,
      serviceFeeMinor: 0,
      vatMinor: 22_500,
      consumptionTaxMinor: 15_000,
      platformCommissionMinor: 15_000,
      totalMinor: 502_500,
    });

    const order = await dataSource
      .getRepository(MasterOrder)
      .findOneByOrFail({ id: result.masterOrderId });
    const payment = await dataSource
      .getRepository(Payment)
      .findOneByOrFail({ id: result.paymentId });
    expect(result.totals).toMatchObject({
      deliveryFeeMinor: 150_000,
      consumptionTaxMinor: 15_000,
      totalMinor: 502_500,
    });
    expect(order).toMatchObject({
      deliveryFeeMinor: 150_000,
      consumptionTaxMinor: 15_000,
      totalMinor: 502_500,
    });
    expect(payment).toMatchObject({ amountMinor: 502_500, gateway: "local" });
    expect(receipt).toHaveBeenCalledWith(
      expect.objectContaining({
        totals: expect.objectContaining({
          deliveryFeeMinor: 150_000,
          consumptionTaxMinor: 15_000,
          totalMinor: 502_500,
        }) as unknown,
      }),
    );
  });
});
