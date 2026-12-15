"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import AdminCatalogPanel, {
  type CatalogCategoryEntry,
  type CatalogProductEntry,
} from "@/components/AdminCatalogPanel";
import AdminInventoryPanel, {
  type InventoryMovementEntry,
  type InventorySkuEntry,
} from "@/components/AdminInventoryPanel";
import DailyLunchAdminPanel from "@/components/DailyLunchAdminPanel";
import OrderAmendmentEditor from "@/components/OrderAmendmentEditor";

interface AdminOrder {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: string;
  status: string;
  totalGhs: number;
  paymentMethod: string | null;
  paymentProofUrl: string | null;
  hasPaymentScreenshot?: boolean;
  paymentDeadline?: string | null;
  availabilityReviewDeadline?: string | null;
  availabilityEscalatedAt?: string | null;
  finalConfirmDeadline?: string | null;
  finalConfirmEscalatedAt?: string | null;
  whatsappAcknowledgedAt?: string | null;
  inventoryStatus?: string;
  cancellationReason?: string | null;
  items: { id: string; itemType?: string; productName: string; skuName: string; quantity: number; unitPriceGhs: number; customNotes?: string | null }[];
}

interface AdminProduct {
  id: string;
  name: string;
  isAvailable: boolean;
  isCustomBuilder?: boolean;
  category: { name: string };
  skus: { id: string; name: string; priceGhs: number; isAvailable?: boolean }[];
}

interface AuditEntry {
  id: string;
  actorId?: string | null;
  actorRole: string;
  actorLabel?: string | null;
  action: string;
  entityType: string;
  entityName: string | null;
  previousValue: string | null;
  newValue: string | null;
  reason: string | null;
  approvalStatus: string;
  createdAt: string;
}

interface StaffAccountEntry {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  role: "admin" | "supervisor" | "staff";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface OperationalReportEntry {
  id: string;
  reportType: string;
  authorRole: string;
  targetName: string | null;
  message: string;
  status: string;
  createdAt: string;
}

const STATUS_OPTIONS = [
  "AWAITING_AVAILABILITY",
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
];

type AdminTab = "orders" | "menu" | "inventory" | "daily-lunch" | "reports" | "audit" | "staff";

export default function AdminDashboard() {
  const router = useRouter();
  const [role, setRole] = useState<"admin" | "supervisor" | "staff" | null>(null);
  const [actorName, setActorName] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginMode, setLoginMode] = useState<"account" | "passcode">("account");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginRole, setLoginRole] = useState<"admin" | "supervisor" | "staff">("admin");
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState<AdminTab>("orders");
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<CatalogProductEntry[]>([]);
  const [categories, setCategories] = useState<CatalogCategoryEntry[]>([]);
  const [invSkus, setInvSkus] = useState<InventorySkuEntry[]>([]);
  const [lowStockSkus, setLowStockSkus] = useState<InventorySkuEntry[]>([]);
  const [invMovements, setInvMovements] = useState<InventoryMovementEntry[]>([]);
  const [reports, setReports] = useState<OperationalReportEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<StaffAccountEntry[]>([]);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffUsername, setNewStaffUsername] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<"admin" | "supervisor" | "staff">("staff");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [resetPassById, setResetPassById] = useState<Record<string, string>>({});
  const [staffNotice, setStaffNotice] = useState("");
  const [orderFilter, setOrderFilter] = useState<"ALL" | "AWAITING_AVAILABILITY" | "PENDING_PAYMENT" | "PAYMENT_SUBMITTED" | "TERMINATED">("ALL");
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>({});
  const [orderNotice, setOrderNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setActionError("");
    try {
      const [oRes, pRes, iRes, opRes, aRes, uRes] = await Promise.all([
        fetch("/api/admin/orders"),
        fetch("/api/admin/products"),
        fetch("/api/admin/inventory"),
        fetch("/api/admin/operations"),
        fetch("/api/admin/audit"),
        fetch("/api/admin/users"),
      ]);
      if (oRes.status === 401 || pRes.status === 401) {
        setRole(null);
        return;
      }
      if (oRes.ok) setOrders((await oRes.json()).orders || []);
      if (pRes.ok) {
        const pData = await pRes.json();
        setProducts(pData.products || []);
        setCategories(pData.categories || []);
      }
      if (iRes.ok) {
        const iData = await iRes.json();
        setInvSkus(iData.skus || []);
        setLowStockSkus(iData.lowStockSkus || []);
        setInvMovements(iData.movements || []);
      }
      if (opRes.ok) setReports((await opRes.json()).reports || []);
      if (aRes.ok) setAuditLogs((await aRes.json()).logs || []);
      if (uRes.ok) setStaffAccounts((await uRes.json()).accounts || []);
    } catch {
      setActionError("Failed to connect to admin API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/session")
      .then((r) => r.json())
      .then((data) => {
        setRole(data.role ?? null);
        setActorName(data.fullName || data.username || null);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (role === "admin") {
      loadAll();
    }
  }, [role, loadAll]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const payload =
      loginMode === "account"
        ? { username, password }
        : { role: loginRole, passcode };
    const res = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "Sign-in failed.");
      return;
    }
    setPasscode("");
    setPassword("");
    setActorName(data.fullName || data.username || null);
    if (data.role === "supervisor") {
      router.push("/supervisor");
      return;
    }
    if (data.role === "staff") {
      router.push("/kitchen");
      return;
    }
    setRole(data.role);
  }

  async function handleLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setRole(null);
    setOrders([]);
    setProducts([]);
    setReports([]);
    setAuditLogs([]);
  }

  async function updateOrderStatus(orderId: string, status: string, note?: string) {
    setActionError("");
    setOrderNotice("");
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status, note }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Could not update order.");
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    if (status === "CANCELLED") {
      setCancelReasons((p) => ({ ...p, [orderId]: "" }));
    }
    await loadAll();
  }

  async function expireOverdueNow() {
    setActionError("");
    setOrderNotice("");
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "EXPIRE_OVERDUE" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Could not expire overdue orders.");
      return;
    }
    setOrderNotice(
      data.expiredCount > 0
        ? `Expired ${data.expiredCount} overdue order(s) and released reserved stock.`
        : "No overdue unpaid orders found."
    );
    await loadAll();
  }

  async function toggleAvailability(productId: string, current: boolean) {
    setActionError("");
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, isAvailable: !current }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) setRole(null);
      setActionError(data.error || "Could not update product.");
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === productId ? data.product : p)));
  }

  async function resolveReport(reportId: string, status: "REVIEWED" | "RESOLVED") {
    const res = await fetch("/api/admin/operations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, status }),
    });
    if (res.ok) {
      const { report } = await res.json();
      setReports((prev) => prev.map((r) => (r.id === reportId ? report : r)));
    }
  }

  async function createStaffAccount(e: React.FormEvent) {
    e.preventDefault();
    setActionError("");
    setStaffNotice("");
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: newStaffName,
        username: newStaffUsername,
        email: newStaffEmail || undefined,
        role: newStaffRole,
        password: newStaffPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Could not create staff account.");
      return;
    }
    setStaffAccounts((prev) => [data.account, ...prev]);
    setNewStaffName("");
    setNewStaffUsername("");
    setNewStaffEmail("");
    setNewStaffPassword("");
    setStaffNotice(`Created ${data.account.role} account for ${data.account.fullName}.`);
  }

  async function updateStaffAccount(
    accountId: string,
    updates: { isActive?: boolean; role?: "admin" | "supervisor" | "staff"; password?: string }
  ) {
    setActionError("");
    setStaffNotice("");
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId, ...updates }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || "Could not update staff account.");
      return;
    }
    setStaffAccounts((prev) => prev.map((u) => (u.id === accountId ? data.account : u)));
    if (updates.password) {
      setResetPassById((p) => ({ ...p, [accountId]: "" }));
      setStaffNotice(`Password updated and existing sessions revoked for ${data.account.fullName}.`);
    } else if (updates.isActive === false) {
      setStaffNotice(`${data.account.fullName} deactivated and signed out of active sessions.`);
    } else if (updates.isActive === true) {
      setStaffNotice(`${data.account.fullName} reactivated.`);
    } else if (updates.role) {
      setStaffNotice(`Role updated to ${data.account.role} for ${data.account.fullName}.`);
    }
  }

  return (
    <div className="band">
      <div className="wrap">
        <div className="sh">
          <div>
            <Link href="/" className="note">← Back to Customer Site</Link>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 6, flexWrap: "wrap" }}>
              <img
                src="/logo.png"
                alt="Bebette's — the essence of taste"
                style={{
                  height: 68,
                  width: "auto",
                  background: "#fff",
                  padding: "6px 12px",
                  borderRadius: 12,
                  display: "block",
                }}
              />
              <h1>Bebette&apos;s Back Office</h1>
            </div>
          </div>

          {role && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span className="bd ok">Role: {role}{actorName ? ` · ${actorName}` : ""}</span>
              {role === "admin" && (
                <>
                  <Link href="/supervisor" className="chip">Supervisor View</Link>
                  <Link href="/kitchen" className="chip">Kitchen View</Link>
                </>
              )}
              <button type="button" className="chip" onClick={handleLogout}>
                Sign out
              </button>
            </div>
          )}
        </div>

        {!authChecked && <p className="note">Checking session...</p>}

        {authChecked && !role && (
          <form onSubmit={handleLogin} className="boxp hl" style={{ maxWidth: 460 }}>
            <h2>Back Office Sign-In</h2>
            <div className="chips" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={loginMode === "account" ? "chip on" : "chip"}
                onClick={() => setLoginMode("account")}
              >
                Staff Account
              </button>
              <button
                type="button"
                className={loginMode === "passcode" ? "chip on" : "chip"}
                onClick={() => setLoginMode("passcode")}
              >
                Role Passcode
              </button>
            </div>
            {loginMode === "account" ? (
              <>
                <div className="f">
                  <label htmlFor="admin-user">Username or Email</label>
                  <input
                    id="admin-user"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. kwame.admin"
                  />
                </div>
                <div className="f">
                  <label htmlFor="admin-pass-acc">Password</label>
                  <input
                    id="admin-pass-acc"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                  />
                </div>
              </>
            ) : (
              <>
                <p className="note">
                  Select your role to open your assigned workspace (Administrator, Supervisor, or Kitchen Staff).
                </p>
                <div className="f">
                  <label htmlFor="admin-role">Role</label>
                  <select
                    id="admin-role"
                    value={loginRole}
                    onChange={(e) => setLoginRole(e.target.value as "admin" | "supervisor" | "staff")}
                  >
                    <option value="admin">Administrator</option>
                    <option value="supervisor">Supervisor</option>
                    <option value="staff">Kitchen Staff</option>
                  </select>
                </div>
                <div className="f">
                  <label htmlFor="admin-passcode">Passcode</label>
                  <input
                    id="admin-passcode"
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter passcode"
                  />
                </div>
              </>
            )}
            <button type="submit" className="btn">
              Sign In
            </button>
            {authError && (
              <p className="bd hot" style={{ marginTop: 10 }}>
                {authError}
              </p>
            )}
          </form>
        )}

        {authChecked && role && role !== "admin" && (
          <div className="boxp hl">
            <h3>Administrator Access Required</h3>
            <p className="note">
              Your account ({role}) does not have access to the Administrator dashboard.
            </p>
            <Link href={role === "supervisor" ? "/supervisor" : "/kitchen"} className="btn">
              Open {role === "supervisor" ? "Supervisor Dashboard" : "Kitchen Dashboard"} →
            </Link>
          </div>
        )}

        {authChecked && role === "admin" && (
          <>
            <div className="chips" style={{ marginBottom: 16 }}>
              <button type="button" className="chip" aria-pressed={tab === "orders"} onClick={() => setTab("orders")}>
                Orders &amp; Payments ({orders.length})
              </button>
              <button type="button" className="chip" aria-pressed={tab === "menu"} onClick={() => setTab("menu")}>
                Catalogue &amp; Promos ({products.length})
              </button>
              <button type="button" className="chip" aria-pressed={tab === "inventory"} onClick={() => setTab("inventory")}>
                Inventory ({lowStockSkus.length} low)
              </button>
              <button type="button" className="chip" aria-pressed={tab === "daily-lunch"} onClick={() => setTab("daily-lunch")}>
                Daily Lunch Menu
              </button>
              <button type="button" className="chip" aria-pressed={tab === "reports"} onClick={() => setTab("reports")}>
                Operational Reports ({reports.filter((r) => r.status !== "RESOLVED").length})
              </button>
              <button type="button" className="chip" aria-pressed={tab === "audit"} onClick={() => setTab("audit")}>
                Audit Log ({auditLogs.length})
              </button>
              <button type="button" className="chip" aria-pressed={tab === "staff"} onClick={() => setTab("staff")}>
                Staff Accounts ({staffAccounts.length})
              </button>
            </div>

            {actionError && <p className="bd hot" style={{ marginBottom: 12 }}>{actionError}</p>}
            {loading && tab !== "daily-lunch" && <p className="note">Loading back office...</p>}

            {!loading && tab === "orders" && (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <div className="chips">
                    <button type="button" className="chip" aria-pressed={orderFilter === "ALL"} onClick={() => setOrderFilter("ALL")}>
                      All ({orders.length})
                    </button>
                    <button type="button" className="chip" aria-pressed={orderFilter === "AWAITING_AVAILABILITY"} onClick={() => setOrderFilter("AWAITING_AVAILABILITY")}>
                      Awaiting Availability ({orders.filter((o) => o.status === "AWAITING_AVAILABILITY").length})
                    </button>
                    <button type="button" className="chip" aria-pressed={orderFilter === "PENDING_PAYMENT"} onClick={() => setOrderFilter("PENDING_PAYMENT")}>
                      Pending Payment ({orders.filter((o) => o.status === "PENDING_PAYMENT").length})
                    </button>
                    <button type="button" className="chip" aria-pressed={orderFilter === "PAYMENT_SUBMITTED"} onClick={() => setOrderFilter("PAYMENT_SUBMITTED")}>
                      Awaiting Verification ({orders.filter((o) => o.status === "PAYMENT_SUBMITTED").length})
                    </button>
                    <button type="button" className="chip" aria-pressed={orderFilter === "TERMINATED"} onClick={() => setOrderFilter("TERMINATED")}>
                      Expired / Cancelled ({orders.filter((o) => o.status === "EXPIRED" || o.status === "CANCELLED").length})
                    </button>
                  </div>
                  <button type="button" className="chip" onClick={expireOverdueNow}>
                    Expire Overdue Orders
                  </button>
                </div>

                {orderNotice && <p className="bd ok">{orderNotice}</p>}
                {orders.length === 0 && (
                  <div className="boxp">No orders yet. Place one on the customer site to see it here.</div>
                )}
                {orders
                  .filter((o) => {
                    if (orderFilter === "ALL") return true;
                    if (orderFilter === "TERMINATED") return o.status === "EXPIRED" || o.status === "CANCELLED";
                    return o.status === orderFilter;
                  })
                  .map((order) => {
                    const deadlineMs = order.paymentDeadline ? new Date(order.paymentDeadline).getTime() : null;
                    const minsLeft = deadlineMs !== null ? Math.round((deadlineMs - Date.now()) / 60000) : null;
                    const isUnpaidStage = order.status === "PENDING_PAYMENT" || order.status === "PAYMENT_SUBMITTED";
                    const canCancel =
                      order.status === "AWAITING_AVAILABILITY" ||
                      order.status === "AMENDMENT_PENDING_CUSTOMER" ||
                      order.status === "AMENDMENT_ACCEPTED" ||
                      isUnpaidStage ||
                      order.status === "CONFIRMED";
                    const reviewOverdue =
                      order.status === "AWAITING_AVAILABILITY" &&
                      (Boolean(order.availabilityEscalatedAt) ||
                        (order.availabilityReviewDeadline
                          ? new Date(order.availabilityReviewDeadline).getTime() < Date.now()
                          : false));
                    const finalConfirmOverdue =
                      order.status === "AMENDMENT_ACCEPTED" &&
                      (Boolean(order.finalConfirmEscalatedAt) ||
                        (order.finalConfirmDeadline
                          ? new Date(order.finalConfirmDeadline).getTime() < Date.now()
                          : false));

                    return (
                      <div key={order.id} className="boxp">
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                          <strong>{order.reference} — {order.customerName} ({order.customerPhone})</strong>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {order.inventoryStatus && order.inventoryStatus !== "NONE" && (
                              <span className="bd">Stock: {order.inventoryStatus}</span>
                            )}
                            {order.status === "AWAITING_AVAILABILITY" && (
                              order.whatsappAcknowledgedAt ? (
                                <span className="bd ok">
                                  WHATSAPP REPORTED ({new Date(order.whatsappAcknowledgedAt).toLocaleTimeString()})
                                </span>
                              ) : (
                                <span className="bd hot">WHATSAPP NOT ACKNOWLEDGED</span>
                              )
                            )}
                            {reviewOverdue && <span className="bd hot">REVIEW OVERDUE</span>}
                            {finalConfirmOverdue && <span className="bd hot">FINAL CONFIRM OVERDUE</span>}
                            {isUnpaidStage && minsLeft !== null && (
                              <span className={minsLeft < 0 ? "bd hot" : "bd"}>
                                {minsLeft < 0 ? `OVERDUE (${Math.abs(minsLeft)}m)` : `${minsLeft}m left`}
                              </span>
                            )}
                            <span className={order.status === "EXPIRED" || order.status === "CANCELLED" ? "bd hot" : "bd"}>
                              {order.status}
                            </span>
                          </div>
                        </div>
                        <p className="note">
                          {order.fulfillmentType} • Total: <strong>GHS {order.totalGhs}</strong>
                          {order.paymentMethod ? ` • Proof: ${order.paymentMethod} (${order.paymentProofUrl || "uploaded"})` : ""}
                          {order.paymentDeadline && isUnpaidStage ? ` • Deadline: ${new Date(order.paymentDeadline).toLocaleTimeString()}` : ""}
                        </p>
                        {order.hasPaymentScreenshot && (
                          <p style={{ marginTop: 0, marginBottom: 8 }}>
                            <a
                              href={`/api/admin/orders/${encodeURIComponent(order.id)}/screenshot`}
                              target="_blank"
                              rel="noreferrer"
                              className="chip"
                            >
                              View Payment Screenshot
                            </a>
                          </p>
                        )}
                        {order.cancellationReason && (
                          <p className="note" style={{ color: "var(--redk)" }}>
                            Reason: {order.cancellationReason}
                          </p>
                        )}
                        <ul style={{ paddingLeft: 18, margin: "8px 0" }}>
                          {order.items.map((item) => (
                            <li key={item.id}>
                              {item.quantity}× {item.productName} ({item.skuName}) — GHS {item.unitPriceGhs * item.quantity}
                            </li>
                          ))}
                        </ul>

                        {(order.status === "AWAITING_AVAILABILITY" ||
                          order.status === "AMENDMENT_PENDING_CUSTOMER") && (
                          <OrderAmendmentEditor
                            orderId={order.id}
                            orderReference={order.reference}
                            items={order.items}
                            products={products}
                            lunchItems={[]}
                            onProposed={(updated, msg) => {
                              setOrders((prev) =>
                                prev.map((o) => (o.id === order.id ? (updated as unknown as AdminOrder) : o))
                              );
                              setOrderNotice(msg);
                            }}
                          />
                        )}

                        {(order.status === "AWAITING_AVAILABILITY" ||
                          order.status === "AMENDMENT_ACCEPTED") && (
                          <div style={{ marginBottom: 10 }}>
                            <button
                              type="button"
                              className="btn"
                              onClick={() =>
                                updateOrderStatus(
                                  order.id,
                                  "PENDING_PAYMENT",
                                  order.status === "AMENDMENT_ACCEPTED"
                                    ? "Final order confirmed by administrator"
                                    : "Availability confirmed by administrator"
                                )
                              }
                            >
                              {order.status === "AMENDMENT_ACCEPTED"
                                ? "Confirm Final Order (Start 30m Payment)"
                                : "Confirm Availability (Start 30m Payment)"}
                            </button>
                          </div>
                        )}

                        {order.status === "PAYMENT_SUBMITTED" && (
                          <div style={{ marginBottom: 10 }}>
                            <button
                              type="button"
                              className="btn"
                              onClick={() => updateOrderStatus(order.id, "CONFIRMED", "Payment verified by administrator")}
                            >
                              Verify &amp; Confirm Payment
                            </button>
                          </div>
                        )}

                        {canCancel && (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
                            <input
                              placeholder="Cancellation reason (required)"
                              value={cancelReasons[order.id] ?? ""}
                              onChange={(e) => setCancelReasons((p) => ({ ...p, [order.id]: e.target.value }))}
                              style={{ maxWidth: 260 }}
                            />
                            <button
                              type="button"
                              className="chip"
                              disabled={!(cancelReasons[order.id] ?? "").trim()}
                              onClick={() => updateOrderStatus(order.id, "CANCELLED", cancelReasons[order.id])}
                            >
                              Cancel Order
                            </button>
                          </div>
                        )}

                        <div className="chips">
                          {STATUS_OPTIONS.filter((st) => st !== "CANCELLED").map((st) => (
                            <button
                              key={st}
                              type="button"
                              className="chip"
                              aria-pressed={order.status === st}
                              onClick={() => updateOrderStatus(order.id, st)}
                            >
                              {st.replaceAll("_", " ")}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {!loading && tab === "menu" && (
              <AdminCatalogPanel
                products={products}
                categories={categories}
                onReload={loadAll}
              />
            )}

            {!loading && tab === "inventory" && (
              <AdminInventoryPanel
                skus={invSkus}
                lowStockSkus={lowStockSkus}
                movements={invMovements}
                onReload={loadAll}
              />
            )}

            {tab === "daily-lunch" && <DailyLunchAdminPanel />}

            {!loading && tab === "reports" && (
              <div style={{ display: "grid", gap: 12 }}>
                {reports.length === 0 && <div className="boxp">No operational reports submitted yet.</div>}
                {reports.map((r) => (
                  <div key={r.id} className="boxp" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{r.reportType.replaceAll("_", " ")} {r.targetName ? `• ${r.targetName}` : ""}</strong>
                      <span className="bd">{r.status} ({r.authorRole})</span>
                    </div>
                    <p className="note" style={{ marginTop: 6 }}>{r.message}</p>
                    <div style={{ display: "flex", gap: 8 }}>
                      {r.status === "OPEN" && (
                        <button type="button" className="chip" onClick={() => resolveReport(r.id, "REVIEWED")}>
                          Mark Reviewed
                        </button>
                      )}
                      {r.status !== "RESOLVED" && (
                        <button type="button" className="btn" onClick={() => resolveReport(r.id, "RESOLVED")}>
                          Approve / Resolve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loading && tab === "audit" && (
              <div style={{ display: "grid", gap: 10 }}>
                {auditLogs.length === 0 && <div className="boxp">No audit events recorded yet.</div>}
                {auditLogs.map((log) => (
                  <div key={log.id} className="boxp" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{log.action} • {log.entityType} {log.entityName ? `(${log.entityName})` : ""}</strong>
                      <span className="bd">
                        {log.actorLabel ? `${log.actorLabel} (${log.actorRole})` : log.actorRole} • {log.approvalStatus}
                      </span>
                    </div>
                    <p className="note" style={{ marginTop: 4 }}>
                      {log.previousValue ?? "—"} → {log.newValue ?? "—"}
                      {log.reason ? ` • Reason: ${log.reason}` : ""}
                      {log.actorId ? ` • Actor ID: ${log.actorId}` : ""} • {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {!loading && tab === "staff" && (
              <div style={{ display: "grid", gap: 16 }}>
                <form onSubmit={createStaffAccount} className="boxp hl" style={{ margin: 0 }}>
                  <h3>Create Individual Staff Account</h3>
                  <p className="note">
                    Provision unique employee logins. Deactivating an account immediately revokes its active sessions.
                  </p>
                  <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
                    <div className="f" style={{ margin: 0 }}>
                      <label htmlFor="st-name">Full Name</label>
                      <input
                        id="st-name"
                        required
                        value={newStaffName}
                        onChange={(e) => setNewStaffName(e.target.value)}
                        placeholder="e.g. Ama Mensah"
                      />
                    </div>
                    <div className="f" style={{ margin: 0 }}>
                      <label htmlFor="st-user">Username</label>
                      <input
                        id="st-user"
                        required
                        value={newStaffUsername}
                        onChange={(e) => setNewStaffUsername(e.target.value)}
                        placeholder="e.g. ama.mensah"
                      />
                    </div>
                    <div className="f" style={{ margin: 0 }}>
                      <label htmlFor="st-email">Email (optional)</label>
                      <input
                        id="st-email"
                        type="email"
                        value={newStaffEmail}
                        onChange={(e) => setNewStaffEmail(e.target.value)}
                        placeholder="ama@bebettes.gh"
                      />
                    </div>
                    <div className="f" style={{ margin: 0 }}>
                      <label htmlFor="st-role">Role</label>
                      <select
                        id="st-role"
                        value={newStaffRole}
                        onChange={(e) => setNewStaffRole(e.target.value as "admin" | "supervisor" | "staff")}
                      >
                        <option value="staff">Kitchen Staff</option>
                        <option value="supervisor">Supervisor</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </div>
                    <div className="f" style={{ margin: 0 }}>
                      <label htmlFor="st-pass">Initial Password (min 8 chars)</label>
                      <input
                        id="st-pass"
                        type="password"
                        required
                        minLength={8}
                        value={newStaffPassword}
                        onChange={(e) => setNewStaffPassword(e.target.value)}
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn" style={{ marginTop: 12 }}>
                    Create Staff Account
                  </button>
                  {staffNotice && <p className="bd ok" style={{ marginTop: 10 }}>{staffNotice}</p>}
                </form>

                {staffAccounts.length === 0 && (
                  <div className="boxp">No individual staff accounts created yet.</div>
                )}
                {staffAccounts.map((u) => (
                  <div key={u.id} className="boxp" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{u.fullName} (@{u.username})</strong>
                      <span className={u.isActive ? "bd ok" : "bd hot"}>
                        {u.role} • {u.isActive ? "Active" : "Deactivated"}
                      </span>
                    </div>
                    <p className="note" style={{ marginTop: 4 }}>
                      {u.email || "No email"} • Created {new Date(u.createdAt).toLocaleDateString()}
                    </p>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
                      <select
                        aria-label={`Role for ${u.username}`}
                        value={u.role}
                        onChange={(e) =>
                          updateStaffAccount(u.id, { role: e.target.value as "admin" | "supervisor" | "staff" })
                        }
                      >
                        <option value="staff">Kitchen Staff</option>
                        <option value="supervisor">Supervisor</option>
                        <option value="admin">Administrator</option>
                      </select>
                      <button
                        type="button"
                        className={u.isActive ? "chip" : "btn"}
                        onClick={() => updateStaffAccount(u.id, { isActive: !u.isActive })}
                      >
                        {u.isActive ? "Deactivate" : "Reactivate"}
                      </button>
                      <input
                        type="password"
                        placeholder="New password (min 8)"
                        value={resetPassById[u.id] || ""}
                        onChange={(e) => setResetPassById((p) => ({ ...p, [u.id]: e.target.value }))}
                        style={{ maxWidth: 200 }}
                      />
                      <button
                        type="button"
                        className="chip"
                        disabled={(resetPassById[u.id] || "").length < 8}
                        onClick={() => updateStaffAccount(u.id, { password: resetPassById[u.id] })}
                      >
                        Reset Password
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
