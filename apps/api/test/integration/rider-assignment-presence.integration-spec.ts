import type { INestApplication } from "@nestjs/common";
import { DataSource } from "typeorm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { UserRole } from "../../src/auth/user-role.enum";
import { MasterOrder } from "../../src/orders/master-order.entity";
import { MasterOrderStatus, SubOrderStatus } from "../../src/orders/order-status.enum";
import { OrdersService } from "../../src/orders/orders.service";
import { RidersService } from "../../src/riders/riders.service";
import { actor, createOrder, createOutlet, createSubOrder, createUser } from "./fixtures";
import { createIntegrationApp, truncateApplicationTables } from "./test-app";

describe("rider assignment presence", () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let orders: OrdersService;
  let riders: RidersService;

  beforeAll(async () => {
    app = await createIntegrationApp();
    dataSource = app.get(DataSource);
    orders = app.get(OrdersService);
    riders = app.get(RidersService);
  });
  beforeEach(async () => truncateApplicationTables(app));
  afterAll(async () => app.close());

  it.each(["manual", "automatic"] as const)(
    "%s assignment requires both app and tracker online",
    async (path) => {
      for (const [appOnline, trackerOnline] of [
        [false, false],
        [true, false],
        [false, true],
        [true, true],
      ] as const) {
        await truncateApplicationTables(app);
        const customer = await createUser(app, { role: UserRole.CUSTOMER });
        const outlet = await createOutlet(app);
        const admin = await createUser(app, { role: UserRole.ADMIN, outletId: outlet.id });
        const kitchen = await createUser(app, { role: UserRole.KITCHEN, outletId: outlet.id });
        const rider = await createUser(app, { role: UserRole.RIDER, outletId: outlet.id });
        const order = await createOrder(app, {
          customerId: customer.id,
          status: path === "manual" ? MasterOrderStatus.READY : MasterOrderStatus.CONFIRMED,
        });
        const subOrder = await createSubOrder(app, {
          masterOrderId: order.id,
          outletId: outlet.id,
          status: path === "manual" ? SubOrderStatus.READY : SubOrderStatus.ACCEPTED,
        });

        if (appOnline) {
          await riders.heartbeat(actor(rider.id, UserRole.RIDER));
        }
        await dataSource.query(
          `INSERT INTO rider_locations (rider_id, geom, source, recorded_at)
           VALUES ($1, ST_SetSRID(ST_MakePoint(3.4, 6.45), 4326), 'nav_naija', $2)`,
          [rider.id, new Date(Date.now() - (trackerOnline ? 0 : 240_000))],
        );

        if (path === "manual") {
          if (appOnline && trackerOnline) {
            await orders.assignRider(actor(admin.id, UserRole.ADMIN), order.id, {
              riderId: rider.id,
            });
          } else {
            await expect(
              orders.assignRider(actor(admin.id, UserRole.ADMIN), order.id, {
                riderId: rider.id,
              }),
            ).rejects.toThrow();
          }
        } else {
          await orders.updateStatus(actor(kitchen.id, UserRole.KITCHEN), subOrder.id, {
            status: MasterOrderStatus.READY,
          });
        }

        const saved = await dataSource.getRepository(MasterOrder).findOneByOrFail({ id: order.id });
        expect(saved.riderId).toBe(appOnline && trackerOnline ? rider.id : null);
      }
    },
  );
});
