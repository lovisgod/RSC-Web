import type { Server } from "node:http";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AuthSessionService } from "../../src/auth/auth-session.service";
import { UserRole } from "../../src/auth/user-role.enum";
import { MasterOrderStatus, SubOrderStatus } from "../../src/orders/order-status.enum";
import { createOrder, createOutlet, createSubOrder, createUser } from "./fixtures";
import { createIntegrationApp, truncateApplicationTables } from "./test-app";

describe("Customer-to-rider delivery code", () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createIntegrationApp({ listen: true });
    await truncateApplicationTables(app);
  });
  afterAll(async () => {
    await app.close();
  });
  it("reads the customer handoff code and lets the assigned rider finish that order", async () => {
    const customer = await createUser(app, { role: UserRole.CUSTOMER });
    const rider = await createUser(app, { role: UserRole.RIDER });
    const outlet = await createOutlet(app);
    const order = await createOrder(app, {
      customerId: customer.id,
      riderId: rider.id,
      status: MasterOrderStatus.OUT_FOR_DELIVERY,
      deliveryCode: "613970",
    });
    const subOrder = await createSubOrder(app, {
      masterOrderId: order.id,
      outletId: outlet.id,
      status: SubOrderStatus.DISPATCHED,
    });
    const sessions = app.get(AuthSessionService);
    const [customerSession, riderSession] = await Promise.all([
      sessions.issueSession(customer),
      sessions.issueSession(rider),
    ]);
    const http = request(app.getHttpServer() as Server);
    const endpoint = `/api/v1/orders/${order.id}`;
    const customerView = await http
      .get(endpoint)
      .auth(customerSession.accessToken, { type: "bearer" })
      .expect(200);
    const visible = (
      customerView.body as { data: { order: { id: string; deliveryCode: string; status: string } } }
    ).data.order;
    expect(visible).toMatchObject({ id: order.id, status: MasterOrderStatus.OUT_FOR_DELIVERY });
    expect(visible.deliveryCode).toMatch(/^\d{6}$/);
    const finished = await http
      .post(`${endpoint}/complete-delivery`)
      .auth(riderSession.accessToken, { type: "bearer" })
      .send({ code: visible.deliveryCode })
      .expect(201);
    const completed = (
      finished.body as { data: { order: { status: string }; subOrders: unknown[] } }
    ).data;
    expect(completed.order.status).toBe(MasterOrderStatus.DELIVERED);
    expect(completed.subOrders).toMatchObject([
      { id: subOrder.id, status: SubOrderStatus.COLLECTED },
    ]);
    const next = await http
      .get(endpoint)
      .auth(customerSession.accessToken, { type: "bearer" })
      .expect(200);
    expect((next.body as { data: { order: { status: string } } }).data.order.status).toBe(
      MasterOrderStatus.DELIVERED,
    );
  });
});
