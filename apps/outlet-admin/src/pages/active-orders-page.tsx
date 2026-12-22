import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import type { MasterOrderStatus, SubOrderStatus } from "@rsc/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { KanbanColumn } from "../components/kanban-column";
import { OutletPageHeader } from "../components/outlet-page-header";
import { useAuth } from "../hooks/use-auth";
import { useOrdersQueue } from "../hooks/use-orders-queue";
import { useUpdateOrderStatus } from "../hooks/use-update-order-status";
import {
  isActiveQueueOrder,
  assignOutletRider,
  listOutletRiders,
  riderCollect,
  verifyTakeoutHandoff,
  type PosSubOrder,
} from "../lib/api";
import { outletAdminKeys } from "../lib/query-keys";
import { toastBus } from "../lib/toast-bus";

const DRAG_TRANSITIONS: Record<string, Partial<Record<SubOrderStatus, MasterOrderStatus>>> = {
  preparing: { PENDING: "CONFIRMED", ACCEPTED: "PREPARING" },
  ready: { ACCEPTED: "READY", PREPARING: "READY" },
};

type HandoffMode = "takeout" | "dispatch";

const HANDOFF_MODES: Record<
  HandoffMode,
  {
    pending: string;
    success: string;
  }
> = {
  takeout: {
    pending: "Confirming pickup...",
    success: "Customer pickup verified - order collected",
  },
  dispatch: {
    pending: "Confirming handoff...",
    success: "Rider handoff confirmed - sub-order dispatched",
  },
};

const DELIVERY_MODE_LABEL: Record<string, string> = {
  DELIVERY: "Delivery",
  TAKEOUT: "Takeout",
};

function RiderAssignment({ outletId, orders }: { outletId: string; orders: PosSubOrder[] }) {
  const queryClient = useQueryClient();
  const {
    data: riders = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["outlet", outletId, "riders"],
    queryFn: listOutletRiders,
    enabled: Boolean(outletId),
  });
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<string | null>(null);
  const unassigned = [
    ...new Map(
      orders
        .filter(
          (order) =>
            order.deliveryMode === "DELIVERY" &&
            !order.riderId &&
            order.masterOrderStatus === "READY",
        )
        .map((order) => [order.masterOrderId, order]),
    ).values(),
  ];
  if (unassigned.length === 0) return null;

  async function assign(orderId: string) {
    const riderId = selected[orderId];
    if (!riderId || pending) return;
    setPending(orderId);
    try {
      await assignOutletRider(orderId, riderId);
      toastBus.emit("Rider assigned", "success");
      await queryClient.invalidateQueries({ queryKey: outletAdminKeys.orders(outletId) });
    } catch (error) {
      toastBus.emit(error instanceof Error ? error.message : "Could not assign rider", "error");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="mx-6 mb-3 rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-bold">Assign a rider</h2>
      <p className="mb-3 text-xs text-slate-500">
        The rider must be available in the app and their tracker must be online.
      </p>
      {isError && <p role="alert">Could not load riders.</p>}
      {unassigned.map((order) => (
        <div key={order.masterOrderId} className="mb-2 flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs">
            #{order.masterOrderId.slice(0, 8).toUpperCase()}
          </span>
          <label className="sr-only" htmlFor={`rider-${order.masterOrderId}`}>
            Rider for order {order.masterOrderId}
          </label>
          <select
            id={`rider-${order.masterOrderId}`}
            value={selected[order.masterOrderId] ?? ""}
            onChange={(event) =>
              setSelected((current) => ({ ...current, [order.masterOrderId]: event.target.value }))
            }
            className="rounded border border-slate-300 p-2 text-sm"
            disabled={isLoading || pending !== null}
          >
            <option value="">Select rider</option>
            {riders
              .filter((rider) => rider.riderStatus === "AVAILABLE")
              .map((rider) => (
                <option key={rider.id} value={rider.id}>
                  {rider.name}
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={() => void assign(order.masterOrderId)}
            disabled={!selected[order.masterOrderId] || pending !== null}
            className="rounded bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            {pending === order.masterOrderId ? "Assigning..." : "Assign rider"}
          </button>
        </div>
      ))}
    </section>
  );
}

function HandoffVerifier({
  outletId,
  readyOrders,
}: {
  outletId: string;
  readyOrders: PosSubOrder[];
}) {
  const [code, setCode] = useState("");
  const [submittingMode, setSubmittingMode] = useState<HandoffMode | null>(null);
  const queryClient = useQueryClient();
  const codeIsComplete = /^\d{6}$/.test(code);
  const matches = codeIsComplete ? readyOrders.filter((order) => order.pickupCode === code) : [];
  const matchedOrder = matches.length === 1 ? matches[0] : undefined;
  const hasPickupCodes = readyOrders.some((order) => order.pickupCode);

  async function confirmHandoff(mode: HandoffMode) {
    if (!matchedOrder || submittingMode) return;

    const copy = HANDOFF_MODES[mode];
    setSubmittingMode(mode);
    try {
      if (mode === "takeout") {
        await verifyTakeoutHandoff({ code, subOrderId: matchedOrder.id });
      } else {
        await riderCollect({ code, subOrderId: matchedOrder.id });
      }

      toastBus.emit(copy.success, "success");
      setCode("");
      await queryClient.invalidateQueries({ queryKey: outletAdminKeys.orders(outletId) });
    } catch (err) {
      toastBus.emit(err instanceof Error ? err.message : "Invalid code", "error");
    } finally {
      setSubmittingMode(null);
    }
  }

  const notFound = codeIsComplete && hasPickupCodes && matches.length === 0;
  const ambiguousCode = matches.length > 1;
  const pickupCodesUnavailable = codeIsComplete && !hasPickupCodes;
  const matchedHandoffMode: HandoffMode | null = matchedOrder
    ? matchedOrder.deliveryMode === "TAKEOUT"
      ? "takeout"
      : matchedOrder.deliveryMode === "DELIVERY"
        ? "dispatch"
        : null
    : null;
  const matchedActionCopy = matchedHandoffMode ? HANDOFF_MODES[matchedHandoffMode] : null;
  const matchedActionLabel =
    matchedHandoffMode === "takeout"
      ? "Confirm customer pickup"
      : matchedHandoffMode === "dispatch"
        ? "Confirm rider handoff"
        : "";

  return (
    <section className="mx-6 mb-3 rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-sm">
      <div className="mb-2 flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Code verification
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Enter the pickup code. Confirm only after checking the matching order.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <label className="sr-only" htmlFor="handoff-code">
          Pickup code
        </label>
        <input
          id="handoff-code"
          type="text"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:ring-2 focus:ring-emerald-400"
          aria-label="Pickup code"
          disabled={Boolean(submittingMode)}
        />

        {matchedOrder && (
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-sm font-bold text-slate-900">
                  #{matchedOrder.masterOrderId.slice(0, 8).toUpperCase()}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {DELIVERY_MODE_LABEL[matchedOrder.deliveryMode] ?? matchedOrder.deliveryMode} -{" "}
                  {matchedOrder.items.length} item{matchedOrder.items.length === 1 ? "" : "s"} - NGN{" "}
                  {(matchedOrder.totalAmountMinor / 100).toLocaleString("en-NG")}
                </p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-emerald-700">
                {matchedOrder.status}
              </span>
            </div>

            <ul className="mt-3 space-y-1 border-t border-emerald-100 pt-3">
              {matchedOrder.items.slice(0, 3).map((item, index) => (
                <li key={`${item.name}-${index}`} className="text-xs text-slate-600">
                  <span className="font-bold text-orange-500">{item.quantity}x</span> {item.name}
                </li>
              ))}
              {matchedOrder.items.length > 3 && (
                <li className="text-xs text-slate-400">
                  +{matchedOrder.items.length - 3} more item
                  {matchedOrder.items.length - 3 === 1 ? "" : "s"}
                </li>
              )}
            </ul>

            {matchedHandoffMode && matchedActionCopy ? (
              <div className="mt-3">
                <button
                  type="button"
                  disabled={Boolean(submittingMode)}
                  onClick={() => void confirmHandoff(matchedHandoffMode)}
                  className={`h-10 rounded-xl px-4 text-sm font-semibold text-white transition disabled:opacity-50 ${
                    matchedHandoffMode === "takeout"
                      ? "bg-emerald-500 hover:bg-emerald-600"
                      : "bg-slate-900 hover:bg-slate-700"
                  }`}
                >
                  {submittingMode === matchedHandoffMode
                    ? matchedActionCopy.pending
                    : matchedActionLabel}
                </button>
              </div>
            ) : (
              <p className="mt-3 text-xs font-medium text-amber-600">
                This order delivery mode cannot be verified from the outlet queue.
              </p>
            )}
          </div>
        )}

        {notFound && (
          <p role="alert" className="text-xs font-medium text-red-500">
            No ready order at this outlet matches that pickup code. Do not release it.
          </p>
        )}

        {ambiguousCode && (
          <p role="alert" className="text-xs font-medium text-red-500">
            This code matches more than one ready order. Do not release either order.
          </p>
        )}

        {pickupCodesUnavailable && (
          <p className="text-xs font-medium text-amber-600">
            No pickup codes are available in the ready queue. Refresh before trying again.
          </p>
        )}
      </div>
    </section>
  );
}

export function ActiveOrdersPage() {
  const { user } = useAuth();
  const kitchen = user?.role === "KITCHEN";
  const outletId = user?.outletId ?? "";
  const { data: orders = [], isLoading } = useOrdersQueue(outletId);
  const { mutate: updateStatus, isPending: isAdvancing } = useUpdateOrderStatus(outletId);
  const activeOrders = orders
    .filter(isActiveQueueOrder)
    .filter((order) => !kitchen || order.status === "ACCEPTED" || order.status === "PREPARING");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const incoming = activeOrders.filter((order) => order.status === "PENDING");
  const preparing = activeOrders
    .filter((order) => order.status === "ACCEPTED" || order.status === "PREPARING")
    .sort(
      (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
    );
  const ready = activeOrders.filter((order) => order.status === "READY");

  function handleAdvance(
    subOrderId: string,
    status: MasterOrderStatus,
    preparationTimeMinutes?: number,
    rejectionReason?: string,
  ) {
    if (kitchen && status !== "READY") return;
    updateStatus({
      subOrderId,
      status,
      ...(preparationTimeMinutes !== undefined ? { preparationTimeMinutes } : {}),
      ...(rejectionReason !== undefined ? { rejectionReason } : {}),
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    if (kitchen) return;
    const targetColumn = event.over?.id as string | undefined;
    const order = event.active.data.current?.order as PosSubOrder | undefined;
    if (!order || !targetColumn) return;

    const transitions = DRAG_TRANSITIONS[targetColumn];
    const nextStatus = transitions?.[order.status] ?? null;

    if (!nextStatus) {
      toastBus.emit("That move is not allowed", "warning");
      return;
    }

    let rejectionReason: string | undefined;
    if (nextStatus === "CANCELLED") {
      const reason = window.prompt("Enter purpose of rejection:");
      if (reason === null) return; // User clicked Cancel
      if (!reason.trim()) {
        alert("A rejection reason is required.");
        return;
      }
      rejectionReason = reason.trim();
    }

    updateStatus({
      subOrderId: order.id,
      status: nextStatus,
      ...(rejectionReason ? { rejectionReason } : {}),
    });
  }

  return (
    <div className="flex min-h-full flex-col">
      {!kitchen && <OutletPageHeader />}
      {!kitchen && <HandoffVerifier outletId={outletId} readyOrders={ready} />}
      {!kitchen && <RiderAssignment outletId={outletId} orders={ready} />}

      <p id="board-hint" className="mx-6 mb-3 shrink-0 text-xs text-slate-400">
        Drag a card to its next stage, or use the action button.
      </p>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div
          className="grid grid-cols-1 items-start gap-4 px-6 pb-6 lg:grid-cols-3"
          aria-describedby="board-hint"
        >
          {!kitchen && (
            <KanbanColumn
              id="incoming"
              title="Incoming"
              badge={incoming.length}
              badgeColor="bg-orange-500"
              orders={incoming}
              isLoading={isLoading}
              emptyText="No incoming orders"
              onAdvance={handleAdvance}
              isAdvancing={isAdvancing}
            />
          )}
          <KanbanColumn
            id="preparing"
            title="Outlet Preparing"
            badge={preparing.length}
            badgeColor="bg-yellow-400"
            orders={preparing}
            isLoading={isLoading}
            emptyText="No items in preparation"
            onAdvance={handleAdvance}
            isAdvancing={isAdvancing}
          />
          {!kitchen && (
            <KanbanColumn
              id="ready"
              title="Ready for Collection"
              badge={ready.length}
              badgeColor="bg-emerald-500"
              orders={ready}
              isLoading={isLoading}
              emptyText="No ready orders"
              onAdvance={handleAdvance}
              isAdvancing={isAdvancing}
            />
          )}
        </div>
      </DndContext>
    </div>
  );
}
