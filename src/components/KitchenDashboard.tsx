"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface KitchenOrder {
  id: string;
  reference: string;
  customerName: string;
  fulfillmentType: string;
  notes: string | null;
  status: string;
  items: {
    id: string;
    productName: string;
    skuName: string;
    quantity: number;
    customNotes: string | null;
  }[];
}

interface KitchenMenuItem {
  id: string;
  name: string;
  category: string;
  isAvailable: boolean;
}

interface StaffReport {
  id: string;
  reportType: string;
  targetName: string | null;
  message: string;
  status: string;
  createdAt: string;
}

export default function KitchenDashboard() {
  const [role, setRole] = useState<"admin" | "supervisor" | "staff" | null>(null);
  const [actorName, setActorName] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [usePasscode, setUsePasscode] = useState(false);
  const [username, setUsername] = useState("");
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState<"orders" | "availability" | "tasks">("orders");
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [lunchItems, setLunchItems] = useState<KitchenMenuItem[]>([]);
  const [reports, setReports] = useState<StaffReport[]>([]);

  const [concernItem, setConcernItem] = useState("");
  const [concernType, setConcernType] = useState("UNAVAILABLE_CONCERN");
  const [concernMsg, setConcernMsg] = useState("");
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const loadAll = useCallback(async () => {
    setErrorMsg("");
    const [oRes, lRes, opRes] = await Promise.all([
      fetch("/api/admin/orders"),
      fetch("/api/admin/daily-lunch"),
      fetch("/api/admin/operations"),
    ]);
    if (oRes.status === 401) {
      setRole(null);
      return;
    }
    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (lRes.ok) setLunchItems((await lRes.json()).day?.items || []);
    if (opRes.ok) setReports((await opRes.json()).reports || []);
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
    if (role) loadAll();
  }, [role, loadAll]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const payload = usePasscode
      ? { role: "staff", passcode }
      : { username, password: passcode };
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
    setUsername("");
  }

  async function handleLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setRole(null);
    setActorName(null);
  }

  async function updatePrepStatus(
    orderId: string,
    status: "PREPARING" | "READY_FOR_PICKUP" | "READY_FOR_DISPATCH"
  ) {
    setFeedback("");
    setErrorMsg("");
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not update order.");
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    setFeedback(`Ticket ${data.order.reference} updated to ${status.replaceAll("_", " ")}.`);
  }

  async function submitConcern(e: React.FormEvent) {
    e.preventDefault();
    setFeedback("");
    setErrorMsg("");
    const res = await fetch("/api/admin/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportType: concernType,
        targetName: concernItem,
        message: concernMsg,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not submit concern.");
      return;
    }
    setReports((prev) => [data.report, ...prev]);
    setConcernItem("");
    setConcernMsg("");
    setFeedback("Reported to Supervisor.");
  }

  const activeOrders = orders.filter((o) => o.status !== "COMPLETED");

  return (
    <div className="band">
      <div className="wrap">
        <div className="sh">
          <div>
            <Link href="/" className="note">← Back to Customer Site</Link>
            <h1 style={{ marginTop: 6 }}>Kitchen Staff Dashboard</h1>
          </div>
          {role && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className="bd ok">{actorName ? `${actorName} (${role})` : `Role: ${role}`}</span>
              <button type="button" className="chip" onClick={handleLogout}>Sign out</button>
            </div>
          )}
        </div>

        {!authChecked && <p className="note">Checking session...</p>}

        {authChecked && !role && (
          <form onSubmit={handleLogin} className="boxp hl" style={{ maxWidth: 440 }}>
            <h2>Kitchen Staff Sign-In</h2>
            <p className="note">Sign in with your individual staff account or transition role passcode.</p>
            {!usePasscode && (
              <div className="f">
                <label htmlFor="kit-user">Username or Email</label>
                <input
                  id="kit-user"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. kwame.kitchen"
                />
              </div>
            )}
            <div className="f">
              <label htmlFor="kit-pass">{usePasscode ? "Kitchen Staff Passcode" : "Password"}</label>
              <input
                id="kit-pass"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button type="submit" className="btn">Sign In</button>
              <button type="button" className="chip" onClick={() => setUsePasscode((v) => !v)}>
                {usePasscode ? "Use individual account" : "Use role passcode"}
              </button>
            </div>
            {authError && <p className="bd hot" style={{ marginTop: 10 }}>{authError}</p>}
          </form>
        )}

        {authChecked && role && (
          <>
            <div className="chips" style={{ marginBottom: 16 }}>
              <button type="button" className="chip" aria-pressed={tab === "orders"} onClick={() => setTab("orders")}>
                Active Orders ({activeOrders.length})
              </button>
              <button type="button" className="chip" aria-pressed={tab === "availability"} onClick={() => setTab("availability")}>
                Menu Availability (Read-Only)
              </button>
              <button type="button" className="chip" aria-pressed={tab === "tasks"} onClick={() => setTab("tasks")}>
                Report Concern ({reports.length})
              </button>
            </div>

            {feedback && <p className="bd ok" style={{ marginBottom: 12 }}>{feedback}</p>}
            {errorMsg && <p className="bd hot" style={{ marginBottom: 12 }}>{errorMsg}</p>}

            {tab === "orders" && (
              <div className="grid">
                {activeOrders.length === 0 && (
                  <div className="boxp">No authorised kitchen orders awaiting preparation.</div>
                )}
                {activeOrders.map((order) => (
                  <article key={order.id} className="boxp hl" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{order.reference}</strong>
                      <span className="bd">{order.status}</span>
                    </div>
                    <p className="note" style={{ marginTop: 4 }}>
                      {order.customerName} • {order.fulfillmentType}
                    </p>
                    {order.notes && (
                      <p className="bd hot" style={{ marginTop: 6 }}>
                        Prep / Allergy Note: {order.notes}
                      </p>
                    )}
                    <ul style={{ paddingLeft: 18, margin: "10px 0" }}>
                      {order.items.map((item) => (
                        <li key={item.id}>
                          <strong>{item.quantity}×</strong> {item.productName} ({item.skuName})
                          {item.customNotes ? ` — ${item.customNotes}` : ""}
                        </li>
                      ))}
                    </ul>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {order.status === "CONFIRMED" && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => updatePrepStatus(order.id, "PREPARING")}
                        >
                          Start Preparation
                        </button>
                      )}
                      {order.status === "PREPARING" && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() =>
                            updatePrepStatus(
                              order.id,
                              order.fulfillmentType === "COLLECTION"
                                ? "READY_FOR_PICKUP"
                                : "READY_FOR_DISPATCH"
                            )
                          }
                        >
                          {order.fulfillmentType === "COLLECTION"
                            ? "Mark Ready for Pickup"
                            : "Mark Ready for Dispatch"}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {tab === "availability" && (
              <div className="grid">
                {lunchItems.map((item) => (
                  <div key={item.id} className="boxp" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                      <span className="bd">{item.category}</span>
                      <span className={item.isAvailable ? "bd ok" : "bd hot"}>
                        {item.isAvailable ? "Available" : "Sold Out"}
                      </span>
                    </div>
                    <h3 style={{ marginTop: 8 }}>{item.name}</h3>
                    <button
                      type="button"
                      className="chip"
                      style={{ marginTop: 10 }}
                      onClick={() => {
                        setConcernItem(item.name);
                        setTab("tasks");
                      }}
                    >
                      Report Issue to Supervisor →
                    </button>
                  </div>
                ))}
              </div>
            )}

            {tab === "tasks" && (
              <div style={{ display: "grid", gap: 16 }}>
                <form onSubmit={submitConcern} className="boxp" style={{ margin: 0 }}>
                  <h3>Report Ingredient / Stock Concern to Supervisor</h3>
                  <div className="f">
                    <label htmlFor="k-type">Concern Type</label>
                    <select id="k-type" value={concernType} onChange={(e) => setConcernType(e.target.value)}>
                      <option value="UNAVAILABLE_CONCERN">Unavailable Ingredient / Dish</option>
                      <option value="LOW_STOCK">Low Stock Warning</option>
                      <option value="WASTAGE">Wastage Concern</option>
                    </select>
                  </div>
                  <div className="f">
                    <label htmlFor="k-item">Dish / Ingredient</label>
                    <input
                      id="k-item"
                      required
                      value={concernItem}
                      onChange={(e) => setConcernItem(e.target.value)}
                      placeholder="e.g. Plantain / Tilapia"
                    />
                  </div>
                  <div className="f">
                    <label htmlFor="k-msg">Details</label>
                    <textarea
                      id="k-msg"
                      required
                      rows={2}
                      value={concernMsg}
                      onChange={(e) => setConcernMsg(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn">Send to Supervisor</button>
                </form>

                {reports.map((r) => (
                  <div key={r.id} className="boxp" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <strong>{r.reportType.replaceAll("_", " ")} {r.targetName ? `• ${r.targetName}` : ""}</strong>
                      <span className="bd">{r.status}</span>
                    </div>
                    <p className="note" style={{ marginTop: 6 }}>{r.message}</p>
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
