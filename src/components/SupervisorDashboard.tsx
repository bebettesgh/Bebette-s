"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import OrderAmendmentEditor from "@/components/OrderAmendmentEditor";

interface OperationalOrder {
  id: string;
  reference: string;
  customerName: string;
  fulfillmentType: string;
  deliveryAddress: string | null;
  notes: string | null;
  status: string;
  availabilityReviewDeadline?: string | null;
  availabilityEscalatedAt?: string | null;
  finalConfirmDeadline?: string | null;
  finalConfirmEscalatedAt?: string | null;
  whatsappAcknowledgedAt?: string | null;
  items: {
    id: string;
    itemType?: string;
    productName: string;
    skuName: string;
    quantity: number;
    customNotes: string | null;
  }[];
}

interface OperationalProduct {
  id: string;
  name: string;
  isAvailable: boolean;
  isCustomBuilder?: boolean;
  category: { name: string };
  skus?: { id: string; name: string; isAvailable?: boolean }[];
}

interface LunchItem {
  id: string;
  name: string;
  category: string;
  stock: number | null;
  isAvailable: boolean;
}

interface OperationalReportItem {
  id: string;
  reportType: string;
  authorRole: string;
  targetName: string | null;
  message: string;
  status: string;
  createdAt: string;
}

interface AvailabilityLogItem {
  id: string;
  actorRole: string;
  action: string;
  entityName: string | null;
  previousValue: string | null;
  newValue: string | null;
  reason: string | null;
  approvalStatus: string;
  createdAt: string;
}

type SupTab = "overview" | "orders" | "availability" | "alerts" | "handover" | "history";

export default function SupervisorDashboard() {
  const [role, setRole] = useState<"admin" | "supervisor" | "staff" | null>(null);
  const [actorName, setActorName] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginMode, setLoginMode] = useState<"account" | "passcode">("account");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState<SupTab>("overview");
  const [orders, setOrders] = useState<OperationalOrder[]>([]);
  const [products, setProducts] = useState<OperationalProduct[]>([]);
  const [lunchItems, setLunchItems] = useState<LunchItem[]>([]);
  const [reports, setReports] = useState<OperationalReportItem[]>([]);
  const [lowStockItems, setLowStockItems] = useState<LunchItem[]>([]);
  const [availabilityLogs, setAvailabilityLogs] = useState<AvailabilityLogItem[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const [reportType, setReportType] = useState("REPLENISHMENT_REQUEST");
  const [reportTarget, setReportTarget] = useState("");
  const [reportMsg, setReportMsg] = useState("");
  const [handoverMsg, setHandoverMsg] = useState("");

  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const loadAll = useCallback(async () => {
    setErrorMsg("");
    const [oRes, pRes, lRes, opRes] = await Promise.all([
      fetch("/api/admin/orders"),
      fetch("/api/admin/products"),
      fetch("/api/admin/daily-lunch"),
      fetch("/api/admin/operations"),
    ]);

    if (oRes.status === 401) {
      setRole(null);
      return;
    }

    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (pRes.ok) setProducts((await pRes.json()).products || []);
    if (lRes.ok) setLunchItems((await lRes.json()).day?.items || []);
    if (opRes.ok) {
      const op = await opRes.json();
      setReports(op.reports || []);
      setLowStockItems(op.lowStockItems || []);
      setAvailabilityLogs(op.availabilityLogs || []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/session")
      .then((r) => r.json())
      .then((d) => {
        setRole(d.role ?? null);
        setActorName(d.fullName || d.username || null);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (role === "supervisor" || role === "admin") {
      loadAll();
    }
  }, [role, loadAll]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const payload =
      loginMode === "account"
        ? { username, password }
        : { role: "supervisor", passcode };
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
    setRole(data.role);
    setActorName(data.fullName || data.username || null);
    setPasscode("");
    setPassword("");
  }

  async function handleLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setRole(null);
  }

  async function advanceOrder(orderId: string, status: string, note?: string) {
    setFeedback("");
    setErrorMsg("");
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status, note }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not update order.");
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    setFeedback(`Order ${data.order.reference} updated to ${status}.`);
  }

  async function toggleProductAvailability(product: OperationalProduct) {
    setFeedback("");
    setErrorMsg("");
    const next = !product.isAvailable;
    const reason = (reasons[product.id] || "").trim();
    if (!next && !reason) {
      setErrorMsg(`Please enter a reason before marking "${product.name}" unavailable.`);
      return;
    }
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, isAvailable: next, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not update availability.");
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === product.id ? data.product : p)));
    setFeedback(`${product.name} marked ${next ? "available" : "unavailable"}.`);
    loadAll();
  }

  async function toggleLunchAvailability(item: LunchItem) {
    setFeedback("");
    setErrorMsg("");
    const next = !item.isAvailable;
    const reason = (reasons[item.id] || "").trim();
    if (!next && !reason) {
      setErrorMsg(`Please enter a reason before marking "${item.name}" unavailable.`);
      return;
    }
    const res = await fetch("/api/admin/daily-lunch", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id, isAvailable: next, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not update lunch availability.");
      return;
    }
    setLunchItems(data.day?.items || []);
    setFeedback(`${item.name} marked ${next ? "available" : "unavailable"}.`);
    loadAll();
  }

  async function submitReport(type: string, target: string, message: string) {
    setFeedback("");
    setErrorMsg("");
    const res = await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportType: type, targetName: target, message }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not submit report.");
      return;
    }
    setReports((prev) => [data.report, ...prev]);
    setReportTarget("");
    setReportMsg("");
    setHandoverMsg("");
    setFeedback("Report submitted.");
  }

  async function markReportReviewed(reportId: string) {
    const res = await fetch("/api/admin/operations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, status: "REVIEWED" }),
    });
    if (res.ok) {
      const { report } = await res.json();
      setReports((prev) => prev.map((r) => (r.id === reportId ? report : r)));
    }
  }

  const confirmedCount = orders.filter((o) => o.status === "CONFIRMED").length;
  const preparingCount = orders.filter((o) => o.status === "PREPARING").length;
  const readyCount = orders.filter(
    (o) =>
      o.status === "READY_FOR_PICKUP" ||
      o.status === "READY_FOR_DISPATCH" ||
      o.status === "OUT_FOR_DELIVERY"
  ).length;
  const unavailableCount =
    products.filter((p) => !p.isAvailable).length + lunchItems.filter((l) => !l.isAvailable).length;

  return (
    <div className="band">
      <div className="wrap">
        <div className="sh">
          <div>
            <Link href="/" className="note">← Back to Customer Site</Link>
            <h1 style={{ marginTop: 6 }}>Supervisor Operations Dashboard</h1>
          </div>
          {role && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className="bd ok">Role: {role}{actorName ? ` · ${actorName}` : ""}</span>
              <Link href="/kitchen" className="chip">Kitchen View</Link>
              <button type="button" className="chip" onClick={handleLogout}>Sign out</button>
            </div>
          )}
        </div>

        {!authChecked && <p className="note">Checking session...</p>}

        {authChecked && role === "staff" && (
          <div className="boxp hl">
            <h3>Access Restricted</h3>
            <p className="note">Kitchen staff accounts cannot access the Supervisor Dashboard.</p>
            <Link href="/kitchen" className="btn">Go to Kitchen Dashboard →</Link>
          </div>
        )}

        {authChecked && !role && (
          <form onSubmit={handleLogin} className="boxp hl" style={{ maxWidth: 460 }}>
            <h2>Supervisor Sign-In</h2>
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
                  <label htmlFor="sup-user">Username or Email</label>
                  <input
                    id="sup-user"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. ama.supervisor"
                  />
                </div>
                <div className="f">
                  <label htmlFor="sup-pass-acc">Password</label>
                  <input
                    id="sup-pass-acc"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <div className="f">
                <label htmlFor="sup-pass">Supervisor Passcode</label>
                <input
                  id="sup-pass"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                />
              </div>
            )}
            <button type="submit" className="btn">Sign In</button>
            {authError && <p className="bd hot" style={{ marginTop: 10 }}>{authError}</p>}
          </form>
        )}

        {authChecked && (role === "supervisor" || role === "admin") && (
          <>
            <div className="chips" style={{ marginBottom: 16 }}>
              {(
                [
                  ["overview", "Supervisor Overview"],
                  ["orders", `Active Orders (${orders.length})`],
                  ["availability", "Menu Availability"],
                  ["alerts", `Stock & Wastage (${reports.filter((r) => r.status === "OPEN").length})`],
                  ["handover", "Shift Handover"],
                  ["history", "Availability History"],
                ] as [SupTab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="chip"
                  aria-pressed={tab === key}
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {feedback && <p className="bd ok" style={{ marginBottom: 12 }}>{feedback}</p>}
            {errorMsg && <p className="bd hot" style={{ marginBottom: 12 }}>{errorMsg}</p>}

            {tab === "overview" && (
              <div className="grid">
                <div className="boxp" style={{ margin: 0 }}>
                  <span className="bd">New Authorised</span>
                  <h2 style={{ marginTop: 8 }}>{confirmedCount}</h2>
                  <p className="note">Ready to start kitchen prep</p>
                </div>
                <div className="boxp" style={{ margin: 0 }}>
                  <span className="bd">Preparing</span>
                  <h2 style={{ marginTop: 8 }}>{preparingCount}</h2>
                  <p className="note">Currently on the pass</p>
                </div>
                <div className="boxp" style={{ margin: 0 }}>
                  <span className="bd ok">Ready for Pickup / Dispatch</span>
                  <h2 style={{ marginTop: 8 }}>{readyCount}</h2>
                  <p className="note">Awaiting handover confirmation</p>
                </div>
                <div className="boxp" style={{ margin: 0 }}>
                  <span className="bd hot">Unavailable / Low Stock</span>
                  <h2 style={{ marginTop: 8 }}>{unavailableCount} / {lowStockItems.length}</h2>
                  <p className="note">Paused items / low-stock alerts</p>
                </div>
              </div>
            )}

            {tab === "orders" && (
              <div style={{ display: "grid", gap: 14 }}>
                {orders.length === 0 && <div className="boxp">No authorised kitchen orders yet.</div>}
                {orders.map((order) => (
                  <div key={order.id} className="boxp">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{order.reference} — {order.customerName} ({order.fulfillmentType})</strong>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {order.status === "AWAITING_AVAILABILITY" && (
                          order.whatsappAcknowledgedAt ? (
                            <span className="bd ok">
                              WHATSAPP REPORTED ({new Date(order.whatsappAcknowledgedAt).toLocaleTimeString()})
                            </span>
                          ) : (
                            <span className="bd hot">WHATSAPP NOT ACKNOWLEDGED</span>
                          )
                        )}
                        {order.status === "AMENDMENT_ACCEPTED" &&
                          (Boolean(order.finalConfirmEscalatedAt) ||
                            (order.finalConfirmDeadline
                              ? new Date(order.finalConfirmDeadline).getTime() < Date.now()
                              : false)) && (
                            <span className="bd hot">FINAL CONFIRM OVERDUE</span>
                          )}
                        <span className="bd">{order.status}</span>
                      </div>
                    </div>
                    {order.notes && <p className="note">Notes: {order.notes}</p>}
                    <ul style={{ paddingLeft: 18, margin: "8px 0" }}>
                      {order.items.map((item) => (
                        <li key={item.id}>
                          {item.quantity}× {item.productName} ({item.skuName})
                          {item.customNotes ? ` [${item.customNotes}]` : ""}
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
                        lunchItems={lunchItems}
                        onProposed={(updated, msg) => {
                          setOrders((prev) =>
                            prev.map((o) => (o.id === order.id ? (updated as unknown as OperationalOrder) : o))
                          );
                          setFeedback(msg);
                        }}
                      />
                    )}
                    <div className="chips">
                      {(order.status === "AWAITING_AVAILABILITY" ||
                        order.status === "AMENDMENT_ACCEPTED") && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() =>
                            advanceOrder(
                              order.id,
                              "PENDING_PAYMENT",
                              order.status === "AMENDMENT_ACCEPTED"
                                ? "Final order confirmed by supervisor"
                                : "Availability confirmed by supervisor"
                            )
                          }
                        >
                          {order.status === "AMENDMENT_ACCEPTED"
                            ? "Confirm Final Order (30m Payment)"
                            : "Confirm Availability (30m Payment)"}
                        </button>
                      )}
                      {(order.status === "AWAITING_AVAILABILITY" ||
                        order.status === "AMENDMENT_PENDING_CUSTOMER" ||
                        order.status === "AMENDMENT_ACCEPTED") && (
                        <>
                          <input
                            placeholder="Reason if cancelling"
                            value={rejectReasons[order.id] ?? ""}
                            onChange={(e) => setRejectReasons((p) => ({ ...p, [order.id]: e.target.value }))}
                            style={{ maxWidth: 210 }}
                          />
                          <button
                            type="button"
                            className="chip"
                            disabled={!(rejectReasons[order.id] ?? "").trim()}
                            onClick={() => advanceOrder(order.id, "CANCELLED", rejectReasons[order.id])}
                          >
                            Unavailable / Cancel
                          </button>
                        </>
                      )}
                      {order.status === "CONFIRMED" && (
                        <button type="button" className="btn" onClick={() => advanceOrder(order.id, "PREPARING")}>
                          Start Preparation
                        </button>
                      )}
                      {order.status === "PREPARING" && order.fulfillmentType === "COLLECTION" && (
                        <button type="button" className="btn" onClick={() => advanceOrder(order.id, "READY_FOR_PICKUP")}>
                          Mark Ready for Pickup
                        </button>
                      )}
                      {order.status === "PREPARING" && order.fulfillmentType !== "COLLECTION" && (
                        <button type="button" className="btn" onClick={() => advanceOrder(order.id, "READY_FOR_DISPATCH")}>
                          Mark Ready for Dispatch
                        </button>
                      )}
                      {order.status === "READY_FOR_PICKUP" && (
                        <button type="button" className="btn alt" onClick={() => advanceOrder(order.id, "COMPLETED")}>
                          Mark Collected / Completed
                        </button>
                      )}
                      {order.status === "READY_FOR_DISPATCH" && (
                        <button type="button" className="btn" onClick={() => advanceOrder(order.id, "OUT_FOR_DELIVERY")}>
                          Mark Out for Delivery
                        </button>
                      )}
                      {order.status === "OUT_FOR_DELIVERY" && (
                        <button type="button" className="btn alt" onClick={() => advanceOrder(order.id, "COMPLETED")}>
                          Mark Delivered / Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === "availability" && (
              <div style={{ display: "grid", gap: 20 }}>
                <div>
                  <h3>Daily Lunch Menu Availability</h3>
                  <div className="grid" style={{ marginTop: 10 }}>
                    {lunchItems.map((item) => (
                      <div key={item.id} className="boxp" style={{ margin: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                          <span className="bd">{item.category}</span>
                          <span className={item.isAvailable ? "bd ok" : "bd hot"}>
                            {item.isAvailable ? "Available" : "Unavailable"}
                          </span>
                        </div>
                        <h3 style={{ marginTop: 8 }}>{item.name}</h3>
                        <p className="note">Stock: {item.stock === null ? "Unlimited" : item.stock}</p>
                        <div className="f" style={{ margin: "8px 0" }}>
                          <input
                            placeholder="Reason (required to pause)"
                            value={reasons[item.id] || ""}
                            onChange={(e) => setReasons((p) => ({ ...p, [item.id]: e.target.value }))}
                          />
                        </div>
                        <button type="button" className="btn" onClick={() => toggleLunchAvailability(item)}>
                          {item.isAvailable ? "Mark Unavailable" : "Restore Availability"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3>Catalogue Menu Availability</h3>
                  <div className="grid" style={{ marginTop: 10 }}>
                    {products.map((p) => (
                      <div key={p.id} className="boxp" style={{ margin: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                          <span className="bd">{p.category.name}</span>
                          <span className={p.isAvailable ? "bd ok" : "bd hot"}>
                            {p.isAvailable ? "Available" : "Unavailable"}
                          </span>
                        </div>
                        <h3 style={{ marginTop: 8 }}>{p.name}</h3>
                        <div className="f" style={{ margin: "8px 0" }}>
                          <input
                            placeholder="Reason (required to pause)"
                            value={reasons[p.id] || ""}
                            onChange={(e) => setReasons((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          />
                        </div>
                        <button type="button" className="btn" onClick={() => toggleProductAvailability(p)}>
                          {p.isAvailable ? "Mark Unavailable" : "Restore Availability"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "alerts" && (
              <div style={{ display: "grid", gap: 16 }}>
                <form
                  className="boxp"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitReport(reportType, reportTarget, reportMsg);
                  }}
                >
                  <h3>Submit Replenishment Request / Wastage Report</h3>
                  <div className="f">
                    <label htmlFor="sup-rtype">Report Type</label>
                    <select id="sup-rtype" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                      <option value="REPLENISHMENT_REQUEST">Stock Replenishment Request</option>
                      <option value="WASTAGE">Wastage Report</option>
                      <option value="LOW_STOCK">Low Stock Alert</option>
                    </select>
                  </div>
                  <div className="f">
                    <label htmlFor="sup-rtarget">Item / Ingredient</label>
                    <input
                      id="sup-rtarget"
                      required
                      value={reportTarget}
                      onChange={(e) => setReportTarget(e.target.value)}
                      placeholder="e.g. Volta Tilapia"
                    />
                  </div>
                  <div className="f">
                    <label htmlFor="sup-rmsg">Details / Quantity</label>
                    <textarea
                      id="sup-rmsg"
                      required
                      rows={2}
                      value={reportMsg}
                      onChange={(e) => setReportMsg(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn">Submit for Admin Review</button>
                </form>

                {reports.map((r) => (
                  <div key={r.id} className="boxp" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{r.reportType.replaceAll("_", " ")} {r.targetName ? `• ${r.targetName}` : ""}</strong>
                      <span className="bd">{r.status} ({r.authorRole})</span>
                    </div>
                    <p className="note" style={{ marginTop: 6 }}>{r.message}</p>
                    {r.status === "OPEN" && (
                      <button type="button" className="chip" onClick={() => markReportReviewed(r.id)}>
                        Mark Reviewed
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === "handover" && (
              <div style={{ display: "grid", gap: 14 }}>
                <form
                  className="boxp"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitReport("SHIFT_HANDOVER", "Kitchen Shift", handoverMsg);
                  }}
                >
                  <h3>Record Shift Handover Note</h3>
                  <div className="f">
                    <textarea
                      required
                      rows={3}
                      value={handoverMsg}
                      onChange={(e) => setHandoverMsg(e.target.value)}
                      placeholder="Prep status, equipment notes, or pending orders for the next shift"
                    />
                  </div>
                  <button type="submit" className="btn">Save Handover Note</button>
                </form>

                {reports
                  .filter((r) => r.reportType === "SHIFT_HANDOVER")
                  .map((r) => (
                    <div key={r.id} className="boxp" style={{ margin: 0 }}>
                      <span className="bd">{new Date(r.createdAt).toLocaleString()}</span>
                      <p style={{ marginTop: 8 }}>{r.message}</p>
                    </div>
                  ))}
              </div>
            )}

            {tab === "history" && (
              <div style={{ display: "grid", gap: 10 }}>
                {availabilityLogs.length === 0 && (
                  <div className="boxp">No availability changes logged yet.</div>
                )}
                {availabilityLogs.map((log) => (
                  <div key={log.id} className="boxp" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{log.entityName || log.action}</strong>
                      <span className="bd">{log.actorRole} • {log.approvalStatus}</span>
                    </div>
                    <p className="note" style={{ marginTop: 4 }}>
                      {log.action}: {log.previousValue} → {log.newValue}
                      {log.reason ? ` • Reason: ${log.reason}` : ""}
                    </p>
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
