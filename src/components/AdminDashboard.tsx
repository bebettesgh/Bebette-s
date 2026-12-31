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
import type { EditorLunchItem } from "@/components/OrderAmendmentEditor";
import AdminCategoryManager from "@/components/admin/AdminCategoryManager";
import AdminCustomersPanel from "@/components/admin/AdminCustomersPanel";
import AdminDailyLunchInventoryCard from "@/components/admin/AdminDailyLunchInventoryCard";
import AdminFulfilmentPanel from "@/components/admin/AdminFulfilmentPanel";
import AdminOrdersPanel from "@/components/admin/AdminOrdersPanel";
import AdminOverviewPanel from "@/components/admin/AdminOverviewPanel";
import AdminPaymentsPanel from "@/components/admin/AdminPaymentsPanel";
import AdminPromotionsPanel from "@/components/admin/AdminPromotionsPanel";
import AdminReportsPanel from "@/components/admin/AdminReportsPanel";
import AdminSupervisorsPanel from "@/components/admin/AdminSupervisorsPanel";
import type {
  AdminOrder,
  AdminTab,
  AnalyticsPayload,
  AuditEntry,
  CustomerProfile,
  OperationalReportEntry,
  StaffAccountEntry,
} from "@/components/admin/adminTypes";

const TAB_TITLES: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: { title: "Dashboard Overview", subtitle: "Live orders, sales, stock alerts, and pre-order pipeline." },
  orders: { title: "Order Management", subtitle: "Search, filter, amend, verify payments, and inspect full order timelines." },
  supervisors: { title: "Supervisor Management", subtitle: "Supervisor accounts, availability reviews, amendments, and final confirmations." },
  menu: { title: "Products & Categories", subtitle: "Manage Bebette's categories, products, SKUs, variants, and pricing." },
  inventory: { title: "Inventory Management", subtitle: "Track SKU stock, reservations, movements, and Daily Lunch availability." },
  "daily-lunch": { title: "Daily Lunch Menu", subtitle: "Configure Monday-to-Sunday menus, photos, stock, and cutoffs." },
  payments: { title: "Payments & Financials", subtitle: "Monitor pending deadlines, verify payment proofs, and review revenue." },
  customers: { title: "Customer Management", subtitle: "Customer profiles, repeat indicators, loyalty points, and purchase history." },
  fulfilment: { title: "Delivery & Collection", subtitle: "Kitchen preparation, collection readiness, and manual dispatch tracking." },
  promotions: { title: "Promotions & Content", subtitle: "Featured dishes, promo badges, Catering, Store, and Taste Atlas events." },
  reports: { title: "Reports & Analytics", subtitle: "Sales, best-sellers, category performance, retention, and operational reports." },
  audit: { title: "Audit Log", subtitle: "Immutable back-office activity and security trail." },
  staff: { title: "Staff & Security", subtitle: "Manage Administrator, Supervisor, and Kitchen Staff accounts." },
};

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

  const [tab, setTab] = useState<AdminTab>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orderSearchPreset, setOrderSearchPreset] = useState("");

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<CatalogProductEntry[]>([]);
  const [categories, setCategories] = useState<CatalogCategoryEntry[]>([]);
  const [invSkus, setInvSkus] = useState<InventorySkuEntry[]>([]);
  const [lowStockSkus, setLowStockSkus] = useState<InventorySkuEntry[]>([]);
  const [invMovements, setInvMovements] = useState<InventoryMovementEntry[]>([]);
  const [reports, setReports] = useState<OperationalReportEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<StaffAccountEntry[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [lunchItems, setLunchItems] = useState<EditorLunchItem[]>([]);

  const [auditSearch, setAuditSearch] = useState("");
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffUsername, setNewStaffUsername] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<"admin" | "supervisor" | "staff">("staff");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [resetPassById, setResetPassById] = useState<Record<string, string>>({});
  const [staffNotice, setStaffNotice] = useState("");
  const [orderNotice, setOrderNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setActionError("");
    try {
      const [oRes, pRes, iRes, opRes, aRes, uRes, anRes, cRes, dlRes] = await Promise.all([
        fetch("/api/admin/orders"),
        fetch("/api/admin/products"),
        fetch("/api/admin/inventory"),
        fetch("/api/admin/operations"),
        fetch("/api/admin/audit"),
        fetch("/api/admin/users"),
        fetch("/api/admin/analytics"),
        fetch("/api/admin/customers"),
        fetch("/api/admin/daily-lunch"),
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
      if (anRes.ok) setAnalytics(await anRes.json());
      if (cRes.ok) setCustomers((await cRes.json()).customers || []);
      if (dlRes.ok) {
        const dlData = await dlRes.json();
        setLunchItems(dlData.day?.status === "PUBLISHED" ? dlData.day?.items || [] : []);
      }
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
    setAnalytics(null);
    setCustomers([]);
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
    setOrderNotice(`Updated ${data.order.reference} to ${data.order.status}.`);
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

  function openOrderInOrdersTab(ref: string) {
    setOrderSearchPreset(ref);
    setTab("orders");
    setMobileMenuOpen(false);
  }

  const navItems: Array<{ id: AdminTab; label: string; short: string; count?: number }> = [
    { id: "overview", label: "Overview", short: "OV" },
    { id: "orders", label: "Orders", short: "OR", count: orders.length },
    {
      id: "supervisors",
      label: "Supervisors",
      short: "SV",
      count: orders.filter((o) =>
        ["AWAITING_AVAILABILITY", "AMENDMENT_PENDING_CUSTOMER", "AMENDMENT_ACCEPTED"].includes(o.status)
      ).length,
    },
    { id: "menu", label: "Products & Categories", short: "PR", count: products.length },
    { id: "inventory", label: "Inventory", short: "IN", count: lowStockSkus.length },
    { id: "daily-lunch", label: "Daily Lunch", short: "DL" },
    {
      id: "payments",
      label: "Payments",
      short: "PY",
      count: orders.filter((o) => o.status === "PAYMENT_SUBMITTED").length,
    },
    { id: "customers", label: "Customers", short: "CU", count: customers.length },
    {
      id: "fulfilment",
      label: "Fulfilment",
      short: "FL",
      count: orders.filter((o) =>
        ["CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "READY_FOR_DISPATCH", "OUT_FOR_DELIVERY"].includes(
          o.status
        )
      ).length,
    },
    { id: "promotions", label: "Promos & Content", short: "PM" },
    { id: "reports", label: "Reports & Analytics", short: "RP" },
    { id: "audit", label: "Audit Log", short: "AU", count: auditLogs.length },
    { id: "staff", label: "Staff & Security", short: "ST", count: staffAccounts.length },
  ];

  const filteredAudit = auditLogs.filter((l) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.action.toLowerCase().includes(q) ||
      l.entityType.toLowerCase().includes(q) ||
      (l.entityName || "").toLowerCase().includes(q) ||
      (l.actorLabel || l.actorRole).toLowerCase().includes(q)
    );
  });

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
                  height: 60,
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
                  <button type="button" className="chip" onClick={() => void loadAll()}>
                    Refresh
                  </button>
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
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. ama.mensah"
                  />
                </div>
                <div className="f">
                  <label htmlFor="admin-pw">Password</label>
                  <input
                    id="admin-pw"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your account password"
                  />
                </div>
              </>
            ) : (
              <>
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
                  <label htmlFor="admin-pass">Role Passcode</label>
                  <input
                    id="admin-pass"
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter role passcode"
                  />
                </div>
              </>
            )}
            {authError && <p className="bd hot" style={{ marginBottom: 12 }}>{authError}</p>}
            <button type="submit" className="btn">Sign In</button>
          </form>
        )}

        {authChecked && role && role !== "admin" && (
          <div className="boxp hl">
            <p className="bd hot" style={{ marginBottom: 10 }}>
              Your account ({role}) does not have access to the Administrator dashboard.
            </p>
            <Link href={role === "supervisor" ? "/supervisor" : "/kitchen"} className="btn">
              Open {role === "supervisor" ? "Supervisor Dashboard" : "Kitchen Dashboard"} →
            </Link>
          </div>
        )}

        {authChecked && role === "admin" && (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="chip admin-mobile-toggle"
                onClick={() => setMobileMenuOpen((v) => !v)}
              >
                {mobileMenuOpen ? "Hide Menu" : "Navigation Menu"}
              </button>
              <button
                type="button"
                className="chip"
                onClick={() => setSidebarCollapsed((v) => !v)}
              >
                {sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              </button>
            </div>

            <div className={`admin-shell${sidebarCollapsed ? " collapsed" : ""}`}>
              <aside className={`admin-sidebar${mobileMenuOpen ? "" : " mobile-hidden"}`} aria-label="Admin Navigation">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="admin-nav-btn"
                    aria-current={tab === item.id ? "page" : undefined}
                    title={item.label}
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <span>{sidebarCollapsed ? item.short : item.label}</span>
                    {!sidebarCollapsed && item.count !== undefined && (
                      <span className="admin-nav-pill">{item.count}</span>
                    )}
                  </button>
                ))}
              </aside>

              <main className="admin-main">
                <div className="boxp" style={{ margin: 0 }}>
                  <h2>{TAB_TITLES[tab].title}</h2>
                  <p className="note">{TAB_TITLES[tab].subtitle}</p>
                </div>

                {actionError && <p className="bd hot">{actionError}</p>}
                {orderNotice && <p className="bd ok">{orderNotice}</p>}
                {loading && tab !== "daily-lunch" && <p className="note">Loading back office...</p>}

                {!loading && tab === "overview" && (
                  <AdminOverviewPanel
                    analytics={analytics}
                    onNavigate={(nextTab) => setTab(nextTab)}
                    onOpenOrderRef={openOrderInOrdersTab}
                  />
                )}

                {!loading && tab === "orders" && (
                  <AdminOrdersPanel
                    orders={orders}
                    products={products}
                    lunchItems={lunchItems}
                    initialSearch={orderSearchPreset}
                    onUpdateStatus={updateOrderStatus}
                    onExpireOverdue={expireOverdueNow}
                    onRefresh={loadAll}
                  />
                )}

                {!loading && tab === "supervisors" && (
                  <AdminSupervisorsPanel
                    orders={orders}
                    products={products}
                    lunchItems={lunchItems}
                    staffAccounts={staffAccounts}
                    auditLogs={auditLogs}
                    onUpdateStatus={updateOrderStatus}
                    onUpdateStaffRole={updateStaffAccount}
                    onRefresh={loadAll}
                  />
                )}

                {!loading && tab === "menu" && (
                  <div style={{ display: "grid", gap: 16 }}>
                    <AdminCategoryManager onUpdated={loadAll} />
                    <AdminCatalogPanel
                      products={products}
                      categories={categories}
                      onReload={loadAll}
                    />
                  </div>
                )}

                {!loading && tab === "inventory" && (
                  <div style={{ display: "grid", gap: 16 }}>
                    <AdminInventoryPanel
                      skus={invSkus}
                      lowStockSkus={lowStockSkus}
                      movements={invMovements}
                      onReload={loadAll}
                    />
                    <AdminDailyLunchInventoryCard
                      analytics={analytics}
                      onOpenDailyLunch={() => setTab("daily-lunch")}
                    />
                  </div>
                )}

                {tab === "daily-lunch" && <DailyLunchAdminPanel />}

                {!loading && tab === "payments" && (
                  <AdminPaymentsPanel
                    orders={orders}
                    onUpdateStatus={updateOrderStatus}
                    onExpireOverdue={expireOverdueNow}
                    onRefresh={loadAll}
                  />
                )}

                {!loading && tab === "customers" && (
                  <AdminCustomersPanel
                    customers={customers}
                    onOpenOrderRef={openOrderInOrdersTab}
                  />
                )}

                {!loading && tab === "fulfilment" && (
                  <AdminFulfilmentPanel
                    orders={orders}
                    onUpdateStatus={updateOrderStatus}
                  />
                )}

                {!loading && tab === "promotions" && (
                  <AdminPromotionsPanel
                    products={products}
                    onRefreshCatalog={loadAll}
                    onOpenCatalog={() => setTab("menu")}
                  />
                )}

                {!loading && tab === "reports" && (
                  <AdminReportsPanel
                    analytics={analytics}
                    operationalReports={reports}
                    onResolveReport={resolveReport}
                  />
                )}

                {!loading && tab === "audit" && (
                  <div style={{ display: "grid", gap: 10 }}>
                    <input
                      type="search"
                      placeholder="Filter audit log by action, entity, or actor..."
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid var(--color-border)" }}
                    />
                    {filteredAudit.length === 0 && <div className="boxp">No audit events match.</div>}
                    {filteredAudit.map((log) => (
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
              </main>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
