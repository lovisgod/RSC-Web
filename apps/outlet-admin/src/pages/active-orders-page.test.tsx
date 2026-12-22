import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { assignOutletRider, riderCollect, type PosSubOrder } from "../lib/api";
import { ActiveOrdersPage } from "./active-orders-page";

const { queue } = vi.hoisted(() => ({ queue: { orders: [] as PosSubOrder[], role: "ADMIN" } }));

vi.mock("../hooks/use-auth", () => ({
  useAuth: () => ({ user: { outletId: "outlet", role: queue.role } }),
}));
vi.mock("../hooks/use-orders-queue", () => ({
  useOrdersQueue: () => ({ data: queue.orders, isLoading: false }),
}));
vi.mock("../components/outlet-page-header", () => ({ OutletPageHeader: () => null }));
vi.mock("../components/kanban-column", () => ({
  KanbanColumn: ({ title }: { title: string }) => <p>{title}</p>,
}));
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  riderCollect: vi.fn(),
  assignOutletRider: vi.fn(),
  listOutletRiders: vi
    .fn()
    .mockResolvedValue([{ id: "rider-1", name: "Rider One", riderStatus: "AVAILABLE" }]),
}));

function readyOrder(id: string, masterOrderId: string, pickupCode: string): PosSubOrder {
  return {
    id,
    masterOrderId,
    pickupCode,
    deliveryMode: "DELIVERY",
    deliveryCode: null,
    masterOrderStatus: "READY",
    status: "READY",
    items: [],
    totalAmountMinor: 1000,
    totalSubOrders: 1,
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
  };
}

function showPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ActiveOrdersPage />
    </QueryClientProvider>,
  );
}

describe("pickup code entry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queue.role = "ADMIN";
  });
  afterEach(cleanup);

  it("lets an outlet admin select a rider for a ready delivery", async () => {
    queue.orders = [readyOrder("sub-1", "master-1", "123456")];
    showPage();
    await screen.findByRole("option", { name: "Rider One" });
    fireEvent.change(await screen.findByLabelText("Rider for order master-1"), {
      target: { value: "rider-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Assign rider" }));
    await waitFor(() => expect(assignOutletRider).toHaveBeenCalledWith("master-1", "rider-1"));
  });

  it("previews the exact order and confirms it without an order picker", async () => {
    queue.orders = [
      readyOrder("first", "first-id", "334455"),
      readyOrder("second", "second-id", "001122"),
    ];
    showPage();

    expect(screen.queryByRole("combobox", { name: "Order for handoff" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Pickup code" }), {
      target: { value: "001122" },
    });
    expect(screen.getAllByText("#SECOND-I").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Confirm rider handoff" }));
    await waitFor(() =>
      expect(riderCollect).toHaveBeenCalledWith({ code: "001122", subOrderId: "second" }),
    );
  });

  it("does not present a handoff action for an ambiguous match", () => {
    queue.orders = [
      readyOrder("first", "first-id", "001122"),
      readyOrder("second", "second-id", "001122"),
    ];
    showPage();

    fireEvent.change(screen.getByRole("textbox", { name: "Pickup code" }), {
      target: { value: "001122" },
    });
    expect(screen.getByRole("alert").textContent).toContain("matches more than one ready order");
    expect(screen.queryByRole("button", { name: "Confirm rider handoff" })).toBeNull();
    expect(riderCollect).not.toHaveBeenCalled();
  });
});

describe("kitchen queue", () => {
  afterEach(cleanup);

  it("shows preparation without incoming or handoff controls", () => {
    queue.role = "KITCHEN";
    queue.orders = [readyOrder("ready", "ready-id", "123456")];
    showPage();
    expect(screen.getByText("Outlet Preparing")).toBeTruthy();
    expect(screen.queryByText("Incoming")).toBeNull();
    expect(screen.queryByText("Ready for Collection")).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Pickup code" })).toBeNull();
  });
});
