import { DndContext } from "@dnd-kit/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { assignOutletRider, listOutletRiders, type PosSubOrder } from "../lib/api";
import { KanbanCard } from "./kanban-card";

const { session } = vi.hoisted(() => ({ session: { role: "ADMIN" } }));

vi.mock("../hooks/use-auth", () => ({
  useAuth: () => ({ user: { outletId: "outlet-1", role: session.role } }),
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

function showCard(order: PosSubOrder, onAdvance = vi.fn()) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DndContext>
        <KanbanCard order={order} onAdvance={onAdvance} isAdvancing={false} />
      </DndContext>
    </QueryClientProvider>,
  );
}

describe("ready order rider assignment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.role = "ADMIN";
    vi.mocked(listOutletRiders).mockResolvedValue([
      { id: "rider-1", name: "Rider One", riderStatus: "AVAILABLE" },
    ] as Awaited<ReturnType<typeof listOutletRiders>>);
  });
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

  it("explains when this outlet has no riders", async () => {
    vi.mocked(listOutletRiders).mockResolvedValue([]);
    showCard(readyOrder());
    fireEvent.click(screen.getByRole("button", { name: "Assign rider" }));

    expect(
      await screen.findByText("No riders found for this outlet. Add a rider or check back later."),
    ).toBeTruthy();
    expect(screen.getByRole("option", { name: "No available riders" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Rider for order MASTER-1" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Assign rider" })).toBeDisabled();
    vi.mocked(listOutletRiders).mockResolvedValueOnce([
      { id: "rider-1", name: "Rider One", riderStatus: "AVAILABLE" },
    ] as Awaited<ReturnType<typeof listOutletRiders>>);
    fireEvent.click(screen.getByRole("button", { name: "Refresh riders" }));
    expect(await screen.findByRole("option", { name: "Rider One" })).toBeTruthy();
  });

  it("explains when listed riders are unavailable", async () => {
    vi.mocked(listOutletRiders).mockResolvedValue([
      { id: "rider-1", name: "Rider One", riderStatus: "UNAVAILABLE" },
    ] as Awaited<ReturnType<typeof listOutletRiders>>);
    showCard(readyOrder());
    fireEvent.click(screen.getByRole("button", { name: "Assign rider" }));

    expect(
      await screen.findByText("No riders are available for assignment right now."),
    ).toBeTruthy();
    expect(screen.getByRole("option", { name: "No available riders" })).toBeTruthy();
  });
});

describe("preparation permissions", () => {
  afterEach(cleanup);

  it("does not offer Mark Ready to an outlet admin", () => {
    session.role = "ADMIN";
    showCard(readyOrder({ status: "ACCEPTED", masterOrderStatus: "CONFIRMED" }));
    expect(screen.queryByRole("button", { name: "Mark Ready" })).toBeNull();
  });

  it("lets kitchen staff mark an accepted order Ready", () => {
    session.role = "KITCHEN";
    const onAdvance = vi.fn();
    showCard(readyOrder({ status: "ACCEPTED", masterOrderStatus: "CONFIRMED" }), onAdvance);
    fireEvent.click(screen.getByRole("button", { name: "Mark Ready" }));
    expect(onAdvance).toHaveBeenCalledWith("sub-1", "READY");
  });
});
