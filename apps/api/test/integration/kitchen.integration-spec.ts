import type { INestApplication } from "@nestjs/common";
import { DataSource } from "typeorm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { UserRole } from "../../src/auth/user-role.enum";
import { MasterOrderStatus, SubOrderStatus } from "../../src/orders/order-status.enum";
import { OrdersService } from "../../src/orders/orders.service";
import { SubOrder } from "../../src/orders/sub-order.entity";
import { actor, createOrder, createOutlet, createSubOrder, createUser } from "./fixtures";
import { createIntegrationApp, truncateApplicationTables } from "./test-app";

describe("kitchen outlet workflow", () => {
  let app: INestApplication;
  let orders: OrdersService;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createIntegrationApp();
    orders = app.get(OrdersService);
    dataSource = app.get(DataSource);
  });
  beforeEach(async () => truncateApplicationTables(app));
  afterAll(async () => app.close());

  it("lists only accepted own-outlet tickets and advances one to Ready", async () => {
    const customer = await createUser(app, { role: UserRole.CUSTOMER });
    const ownOutlet = await createOutlet(app, { name: "Kitchen A" });
    const otherOutlet = await createOutlet(app, { name: "Kitchen B" });
    const admin = await createUser(app, { role: UserRole.ADMIN, outletId: ownOutlet.id });
    const kitchen = await createUser(app, { role: UserRole.KITCHEN, outletId: ownOutlet.id });
    const order = await createOrder(app, {
      customerId: customer.id,
      status: MasterOrderStatus.CONFIRMED,
    });
    const accepted = await createSubOrder(app, {
      masterOrderId: order.id,
      outletId: ownOutlet.id,
      status: SubOrderStatus.ACCEPTED,
    });
    const pendingOrder = await createOrder(app, {
      customerId: customer.id,
      status: MasterOrderStatus.CONFIRMED,
    });
    const pending = await createSubOrder(app, {
      masterOrderId: pendingOrder.id,
      outletId: ownOutlet.id,
      status: SubOrderStatus.PENDING,
    });
    const other = await createSubOrder(app, {
      masterOrderId: order.id,
      outletId: otherOutlet.id,
      status: SubOrderStatus.ACCEPTED,
    });
    const kitchenActor = actor(kitchen.id, UserRole.KITCHEN);

    const queue = await orders.listAdmin(kitchenActor, {});
    expect(queue.orders.flatMap((item) => item.subOrders.map((subOrder) => subOrder.id))).toEqual([
      accepted.id,
    ]);
    await expect(orders.listAdmin(kitchenActor, { outletId: otherOutlet.id })).rejects.toThrow();
    await expect(
      orders.updateStatus(kitchenActor, pending.id, { status: MasterOrderStatus.READY }),
    ).rejects.toThrow();
    await expect(
      orders.updateStatus(kitchenActor, other.id, { status: MasterOrderStatus.READY }),
    ).rejects.toThrow();
    await expect(
      orders.updateStatus(actor(admin.id, UserRole.ADMIN), accepted.id, {
        status: MasterOrderStatus.READY,
      }),
    ).rejects.toThrow("Only kitchen staff may mark an order Ready");
    await expect(
      orders.updateStatus(actor(admin.id, UserRole.ADMIN), accepted.id, {
        status: MasterOrderStatus.PARTIALLY_READY,
      }),
    ).rejects.toThrow("Only kitchen staff may mark an order Ready");
    expect(
      (await dataSource.getRepository(SubOrder).findOneByOrFail({ id: accepted.id })).status,
    ).toBe(SubOrderStatus.ACCEPTED);
    await orders.updateStatus(kitchenActor, accepted.id, { status: MasterOrderStatus.READY });
    expect(
      (await dataSource.getRepository(SubOrder).findOneByOrFail({ id: accepted.id })).status,
    ).toBe(SubOrderStatus.READY);
    expect((await orders.listAdmin(kitchenActor, {})).orders).toHaveLength(0);
  });
});
