import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { MasterOrderStatus, SubOrderStatus } from "@rsc/contracts";
import { formatNaira } from "@rsc/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GripVertical } from "lucide-react";
import { useEffect, useState } from "react";
import { printReceipt } from "../lib/native-bridge";
import { assignOutletRider, listOutletRiders, type PosSubOrder } from "../lib/api";
import { useAuth } from "../hooks/use-auth";
import { outletAdminKeys } from "../lib/query-keys";
import { toastBus } from "../lib/toast-bus";
import { ReceiptPreviewModal } from "./receipt-preview-modal";
import { buildReceiptFromSubOrder } from "../lib/receipt";

// ─── Constants ────────────────────────────────────────────────────────────────

const NEXT_STATUS: Partial<Record<SubOrderStatus, MasterOrderStatus>> = {
  PENDING: "CONFIRMED",
  ACCEPTED: "PREPARING",
  PREPARING: "READY",
  READY: "DELIVERED",
};

const DELIVERY_MODE_LABEL: Record<string, string> = {
  DELIVERY: "Delivery",
  TAKEOUT: "Takeout",
};

const DELIVERY_MODE_EMOJI: Record<string, string> = {
  DELIVERY: "🚴",
  TAKEOUT: "🛍️",
};

function formatOrderDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

// ─── Compact item list ────────────────────────────────────────────────────────

const FIFTEEN_MINUTES_IN_SECONDS = 15 * 60;
const FIVE_MINUTES_IN_SECONDS = 5 * 60;

function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function getCountdownTone(secondsRemaining: number): string {
  if (secondsRemaining <= FIVE_MINUTES_IN_SECONDS) {
    return "border-red-200 bg-red-50 text-red-700";
  }

  if (secondsRemaining <= FIFTEEN_MINUTES_IN_SECONDS) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}

function itemLineTotalMinor(item: PosSubOrder["items"][number]): number {
  return item.lineTotalMinor;
}

function PrepCountdown({ order }: { order: PosSubOrder }) {
  const [now, setNow] = useState(() => Date.now());
  const prepMinutes = order.estimatedPrepTimeMinutes;

  useEffect(() => {
    if (prepMinutes == null) return undefined;

    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [prepMinutes]);

  if (prepMinutes == null) return null;

  const rawStartedAt = new Date(order.updatedAt || order.createdAt).getTime();
  const startedAt = Number.isFinite(rawStartedAt) ? rawStartedAt : now;
  const endsAt = startedAt + prepMinutes * 60_000;
  const secondsRemaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const isOverdue = now > endsAt;

  return (
    <span
      className={`inline-flex min-w-[4.5rem] items-center justify-center rounded-full border px-2 py-0.5 text-xs font-bold tabular-nums ${getCountdownTone(secondsRemaining)}`}
      title={
        isOverdue
          ? `Prep target passed (${prepMinutes} minutes)`
          : `Estimated prep time: ${prepMinutes} minutes`
      }
    >
      {formatCountdown(secondsRemaining)}
    </span>
  );
}

function ItemList({ order }: { order: PosSubOrder }) {
  return (
    <div className="mb-2.5 space-y-2">
      <ul className="space-y-1.5">
        {order.items.map((item, i) => (
          <li key={i}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-orange-500">{item.quantity}×</span>
              <span className="text-xs font-semibold text-slate-600">
                {formatNaira(itemLineTotalMinor(item))}
              </span>
            </div>
            <p className="text-sm text-slate-800">{item.name}</p>
            {item.modifiers && item.modifiers.length > 0 && (
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                + {item.modifiers.map((modifier) => modifier.name).join(", ")}
              </p>
            )}
            {item.customerNote && (
              <p className="mt-0.5 rounded-md bg-slate-50 px-2 py-1 text-xs italic text-slate-500">
                Note: {item.customerNote}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-baseline justify-between rounded-lg bg-slate-50 px-2 py-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Suborder total
        </span>
        <span className="text-xs font-bold text-slate-800">
          {formatNaira(order.totalAmountMinor)}
        </span>
      </div>
    </div>
  );
}

function ItemModifierBreakdown({ item }: { item: PosSubOrder["items"][number] }) {
  if (!item.modifiers || item.modifiers.length === 0) return null;

  return (
    <ul className="ml-3 mt-1 space-y-0.5">
      {item.modifiers.map((mod, j) => (
        <li key={j} className="flex items-baseline gap-1.5 text-xs text-slate-500">
          <span className="shrink-0 text-slate-400">+</span>
          <span className="flex-1">{mod.name}</span>
          {mod.priceDeltaMinor > 0 && (
            <span className="shrink-0 text-slate-400">+{formatNaira(mod.priceDeltaMinor)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

// ─── Expanded order detail ────────────────────────────────────────────────────

function OrderDetailPanel({ order }: { order: PosSubOrder }) {
  return (
    <div className="mb-2.5 space-y-2.5 rounded-lg bg-slate-50 p-2.5">
      {order.items.map((item, i) => (
        <div key={i}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-bold text-orange-500">{item.quantity}×</span>
            <span className="min-w-0 flex-1 text-xs font-semibold text-slate-800">{item.name}</span>
            <span className="shrink-0 text-xs font-bold text-slate-600">
              {formatNaira(itemLineTotalMinor(item))}
            </span>
          </div>
          {item.customerNote && (
            <p className="ml-3 mt-1 rounded-md bg-white px-2 py-1 text-xs italic text-slate-500">
              Note: {item.customerNote}
            </p>
          )}
          <ItemModifierBreakdown item={item} />
        </div>
      ))}

      {/* Total + delivery code */}
      <div className="space-y-1 border-t border-slate-200 pt-2">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total</span>
          <span className="text-xs font-bold text-slate-800">
            {formatNaira(order.totalAmountMinor)}
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Mode</span>
          <span className="text-xs font-medium text-slate-600">
            {DELIVERY_MODE_EMOJI[order.deliveryMode] ?? "📦"}{" "}
            {DELIVERY_MODE_LABEL[order.deliveryMode] ?? order.deliveryMode}
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Total SubOrders
          </span>
          <span className="text-xs font-bold text-slate-800">{order.totalSubOrders}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Shared drag shell ────────────────────────────────────────────────────────

interface ShellProps {
  order: PosSubOrder;
  isAdvancing: boolean;
  accentClass?: string;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
}

function CardShell({ order, isAdvancing, accentClass, rightSlot, children }: ShellProps) {
  const { attributes, isDragging, listeners, setNodeRef, transform } = useDraggable({
    id: order.id,
    data: { order },
    disabled: isAdvancing,
  });
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={`overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm ${isDragging ? "opacity-50 shadow-lg" : ""}`}
    >
      <div className="flex">
        {accentClass && <div className={`w-1 shrink-0 ${accentClass}`} />}
        <div className="flex-1 p-3">
          {/* Header */}
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1">
              <button
                type="button"
                className={`grid h-6 w-5 shrink-0 cursor-grab place-items-center rounded active:cursor-grabbing disabled:cursor-not-allowed ${
                  expanded
                    ? "bg-slate-100 text-slate-600"
                    : "text-slate-300 hover:bg-slate-100 hover:text-slate-500"
                }`}
                disabled={isAdvancing}
                aria-label={expanded ? "Collapse order details" : "Show order details"}
                onClick={() => setExpanded((v) => !v)}
                {...listeners}
                {...attributes}
              >
                <GripVertical size={13} aria-hidden="true" />
              </button>
              <span className="font-mono text-xs font-bold text-slate-800">
                #{order.masterOrderId.slice(0, 8).toUpperCase()}
              </span>
            </div>
            <div className="shrink-0">
              {rightSlot ?? (
                <span className="text-xs text-slate-400">
                  {formatOrderDateTime(order.createdAt)}
                </span>
              )}
            </div>
          </div>

          {order.preparationNote && (
            <div className="mb-2 rounded-lg border border-orange-100 bg-orange-50 px-2.5 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-orange-500">
                Preparation note
              </p>
              <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-700">
                {order.preparationNote}
              </p>
            </div>
          )}

          {/* Item list: compact or detailed */}
          {expanded ? <OrderDetailPanel order={order} /> : <ItemList order={order} />}

          {/* Action footer */}
          {children}
        </div>
      </div>
    </div>
  );
}

// ─── Public interface ─────────────────────────────────────────────────────────

interface KanbanCardProps {
  order: PosSubOrder;
  onAdvance: (
    subOrderId: string,
    status: MasterOrderStatus,
    preparationTimeMinutes?: number,
    rejectionReason?: string,
  ) => void;
  isAdvancing: boolean;
}

// ─── Incoming card (PENDING) ──────────────────────────────────────────────────

function IncomingCard({ order, onAdvance, isAdvancing }: KanbanCardProps) {
  const [preparationTimeMinutes, setPreparationTimeMinutes] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const parsedPreparationTime = Number(preparationTimeMinutes);
  const canAccept =
    Number.isInteger(parsedPreparationTime) &&
    parsedPreparationTime > 0 &&
    parsedPreparationTime <= 240;

  function handleReject() {
    const trimmedReason = rejectReason.trim();
    if (!trimmedReason) {
      toastBus.emit("Please provide a rejection reason", "warning");
      return;
    }

    setShowRejectModal(false);
    setRejectReason("");
    onAdvance(order.id, "CANCELLED", undefined, trimmedReason);
  }

  return (
    <CardShell order={order} isAdvancing={isAdvancing} accentClass="bg-orange-500">
      <div className="space-y-2 border-t border-slate-50 pt-2">
        {showRejectModal && (
          <div className="rounded-xl border border-red-200 bg-red-50/80 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
              Rejection reason
            </p>
            <textarea
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Briefly explain why this order cannot be fulfilled"
              className="mt-2 min-h-20 w-full rounded-lg border border-red-200 bg-white px-2.5 py-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-red-300"
              maxLength={500}
            />
            <div className="mt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReason("");
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReject}
                className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white"
              >
                Confirm reject
              </button>
            </div>
          </div>
        )}

        {!showRejectModal && (
          <>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-400">
                Estimated prep time
              </span>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={240}
                  value={preparationTimeMinutes}
                  onChange={(event) =>
                    setPreparationTimeMinutes(event.target.value.replace(/\D/g, ""))
                  }
                  placeholder="20"
                  className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-800 outline-none placeholder:text-slate-300"
                />
                <span className="shrink-0 text-xs font-semibold text-slate-400">mins</span>
              </div>
            </label>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isAdvancing}
                onClick={() => setShowRejectModal(true)}
                className="rounded-lg border border-red-600 bg-[var(--rsc-danger)] px-3 py-1 text-xs font-semibold text-[var(--rsc-panel)] transition hover:bg-red-100 disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={isAdvancing || !canAccept}
                onClick={() => onAdvance(order.id, "CONFIRMED", parsedPreparationTime)}
                className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
              >
                Accept
              </button>
            </div>
          </>
        )}
      </div>
    </CardShell>
  );
}

// ─── Kitchen card (ACCEPTED / PREPARING) ─────────────────────────────────────

function KitchenCard({ order, onAdvance, isAdvancing }: KanbanCardProps) {
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const receipt = buildReceiptFromSubOrder(order);

  async function handleConfirmPrint() {
    setIsPrinting(true);

    try {
      const result = await printReceipt(receipt);

      if (!result.printed) {
        toastBus.emit("Connect the POS printer shell to print receipts", "warning");
        return;
      }

      if (!result.success) {
        toastBus.emit(result.message ?? "Printer could not complete this receipt", "error");
        return;
      }

      toastBus.emit(result.message ?? "Receipt sent to printer", "success");
      setShowReceiptPreview(false);
    } catch (error) {
      toastBus.emit(error instanceof Error ? error.message : "Printer connection failed", "error");
    } finally {
      setIsPrinting(false);
    }
  }

  const targetSlot = <PrepCountdown order={order} />;

  return (
    <>
      <CardShell
        order={order}
        isAdvancing={isAdvancing}
        accentClass="bg-yellow-400"
        rightSlot={targetSlot}
      >
        <div className="flex items-center gap-2 border-t border-slate-50 pt-2">
          <button
            type="button"
            onClick={() => setShowReceiptPreview(true)}
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            Print receipt
          </button>
          <button
            type="button"
            disabled={isAdvancing}
            onClick={() => onAdvance(order.id, NEXT_STATUS.PREPARING!)}
            className="flex-1 rounded-lg bg-slate-900 px-2 py-1 text-xs font-bold text-white transition hover:bg-slate-700 disabled:opacity-50"
          >
            Mark Ready
          </button>
        </div>
      </CardShell>

      {showReceiptPreview && (
        <ReceiptPreviewModal
          receipt={receipt}
          isPrinting={isPrinting}
          onClose={() => {
            if (!isPrinting) setShowReceiptPreview(false);
          }}
          onPrint={handleConfirmPrint}
        />
      )}
    </>
  );
}

// ─── Ready card ───────────────────────────────────────────────────────────────

function ReadyRiderAssignment({ order }: { order: PosSubOrder }) {
  const outletId = useAuth().user?.outletId ?? "";
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false);
  const {
    data: riders = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["outlet", outletId, "riders"],
    queryFn: listOutletRiders,
    enabled: open && Boolean(outletId),
  });
  const availableRiders = riders.filter((rider) => rider.riderStatus === "AVAILABLE");
  const noRiders = !isLoading && !isError && riders.length === 0;
  const noAvailableRiders = !isLoading && !isError && availableRiders.length === 0;

  if (order.deliveryMode !== "DELIVERY" || order.riderId || order.masterOrderStatus !== "READY") {
    return null;
  }

  async function assign() {
    if (!availableRiders.some((rider) => rider.id === selected) || pending) return;
    setPending(true);
    try {
      await assignOutletRider(order.masterOrderId, selected);
      toastBus.emit("Rider assigned", "success");
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: outletAdminKeys.orders(outletId) });
    } catch (error) {
      toastBus.emit(error instanceof Error ? error.message : "Could not assign rider", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Assign rider
        </button>
      ) : (
        <div className="space-y-2">
          <label
            htmlFor={`rider-${order.id}`}
            className="block text-xs font-semibold text-slate-700"
          >
            Rider for order {order.masterOrderId.slice(0, 8).toUpperCase()}
          </label>
          <select
            id={`rider-${order.id}`}
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            disabled={isLoading || isError || noAvailableRiders || pending}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">
              {isLoading
                ? "Loading riders..."
                : isError
                  ? "Unable to load riders"
                  : noAvailableRiders
                    ? "No available riders"
                    : "Select rider"}
            </option>
            {availableRiders.map((rider) => (
              <option key={rider.id} value={rider.id}>
                {rider.name}
              </option>
            ))}
          </select>
          {isError && (
            <p role="alert" className="text-xs text-red-600">
              Could not load riders. Try again.
            </p>
          )}
          {noAvailableRiders && (
            <p role="status" className="text-xs leading-5 text-slate-600">
              {noRiders
                ? "No riders found for this outlet. Add a rider or check back later."
                : "No riders are available for assignment right now."}
            </p>
          )}
          {(isError || noAvailableRiders) && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Refresh riders
            </button>
          )}
          {!noAvailableRiders && !isError && (
            <p className="text-[11px] leading-4 text-slate-500">
              Rider app and tracker must both be online.
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void assign()}
              disabled={!availableRiders.some((rider) => rider.id === selected) || pending}
              className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {pending ? "Assigning..." : "Assign rider"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ReadyCard({ order, isAdvancing }: Pick<KanbanCardProps, "order" | "isAdvancing">) {
  const badge = (
    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-emerald-600">
      Ready
    </span>
  );

  return (
    <CardShell
      order={order}
      isAdvancing={isAdvancing}
      accentClass="bg-emerald-500"
      rightSlot={badge}
    >
      <div className="border-t border-slate-50 pt-2">
        <p className="text-xs font-medium text-slate-500">
          {DELIVERY_MODE_EMOJI[order.deliveryMode] ?? "📦"}{" "}
          {DELIVERY_MODE_LABEL[order.deliveryMode] ?? order.deliveryMode}
        </p>
        <p className="mt-1 text-[11px] leading-4 text-slate-400">
          Verify the pickup code above before releasing this order.
        </p>
        {order.riderId && (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            Assigned rider: {order.riderName ?? `#${order.riderId.slice(0, 8).toUpperCase()}`}
          </p>
        )}
        <ReadyRiderAssignment order={order} />
      </div>
    </CardShell>
  );
}

// ─── Unified export ───────────────────────────────────────────────────────────

export function KanbanCard({ order, onAdvance, isAdvancing }: KanbanCardProps) {
  if (order.status === "ACCEPTED" || order.status === "PREPARING") {
    return <KitchenCard order={order} onAdvance={onAdvance} isAdvancing={isAdvancing} />;
  }
  if (order.status === "READY") {
    return <ReadyCard order={order} isAdvancing={isAdvancing} />;
  }
  return <IncomingCard order={order} onAdvance={onAdvance} isAdvancing={isAdvancing} />;
}
