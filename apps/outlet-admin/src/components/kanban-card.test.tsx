import { DndContext } from "@dnd-kit/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { assignOutletRider, type PosSubOrder } from "../lib/api";
import { KanbanCard } from "./kanban-card";

vi.mock("../hooks/use-auth", () => ({
  useAuth: () => ({ user: { outletId: "outlet-1", role: "ADMIN" } }),
}));
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  assignOutletRider: vi.fn().mockResolvedValue({}),
  listOutletRiders: vi
    .fn()
    .mockResolvedValue([{ id: "rider-1", name: "Rider One", riderStatus: "AVAILABLE" }]),
}));

function readyOrder(overrides: Partial<PosSubOrder> = {}): PosSubOrder {
  return {
    id: "sub-1",
    masterOrderId: "master-1",
    masterOrderStatus: "READY",
    status: "READY",
    deliveryMode: "DELIVERY",
    deliveryCode: null,
    items: [],
    totalAmountMinor: 1000,
    totalSubOrders: 1,
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
    ...overrides,
  };
}

function showCard(order: PosSubOrder) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DndContext>
        <KanbanCard order={order} onAdvance={vi.fn()} isAdvancing={false} />
      </DndContext>
    </QueryClientProvider>,
  );
}

describe("ready order rider assignment", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it("opens assignment within the selected order card", async () => {
    showCard(readyOrder());
    fireEvent.click(screen.getByRole("button", { name: "Assign rider" }));
    await screen.findByRole("option", { name: "Rider One" }, { timeout: 5_000 });
    fireEvent.change(await screen.findByLabelText("Rider for order MASTER-1"), {
      target: { value: "rider-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Assign rider" }));
    await waitFor(() => expect(assignOutletRider).toHaveBeenCalledWith("master-1", "rider-1"));
  });

  it("shows the assigned rider and hides the assignment action", () => {
    showCard(readyOrder({ riderId: "rider-1", riderName: "Rider One" }));
    expect(screen.getByText("Assigned rider: Rider One")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Assign rider" })).toBeNull();
  });
});
