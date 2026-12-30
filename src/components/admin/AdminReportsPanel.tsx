"use client";

import type { AnalyticsPayload, OperationalReportEntry } from "@/components/admin/adminTypes";

interface AdminReportsPanelProps {
  analytics: AnalyticsPayload | null;
  operationalReports: OperationalReportEntry[];
  onResolveReport: (reportId: string, status: "REVIEWED" | "RESOLVED") => Promise<void>;
}

export default function AdminReportsPanel({
  analytics,
  operationalReports,
  onResolveReport,
}: AdminReportsPanelProps) {
  if (!analytics) {
    return <div className="boxp note">Loading analytics and reports...</div>;
  }

  const { overview, bestSellingProducts, categoryPerformance, customerRetention, movementCounts } =
    analytics;
  const sc = overview.statusCounts;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Today Sales</span>
          <span className="admin-kpi-value">GHS {overview.todaySalesGhs}</span>
          <span className="note">{overview.todayOrders} orders</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Weekly Sales (7d)</span>
          <span className="admin-kpi-value">GHS {overview.weeklySalesGhs}</span>
          <span className="note">{overview.weeklyOrders} orders</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Monthly Sales (30d)</span>
          <span className="admin-kpi-value">GHS {overview.monthlySalesGhs}</span>
          <span className="note">{overview.monthlyOrders} orders</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Customer Retention</span>
          <span className="admin-kpi-value">{customerRetention.repeatRatePct}%</span>
          <span className="note">
            {customerRetention.repeatCustomers} repeat / {customerRetention.totalCustomers} total
          </span>
        </div>
      </div>

      <div className="g2">
        <div className="boxp" style={{ display: "grid", gap: 8 }}>
          <h3>Best-Selling Products (Confirmed Orders)</h3>
          {bestSellingProducts.length === 0 ? (
            <p className="note">No confirmed product sales recorded yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Units</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {bestSellingProducts.map((p) => (
                    <tr key={p.name}>
                      <td>{p.name}</td>
                      <td>{p.units}</td>
                      <td><strong>GHS {p.revenueGhs}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="boxp" style={{ display: "grid", gap: 8 }}>
          <h3>Category Performance</h3>
          {categoryPerformance.length === 0 ? (
            <p className="note">No confirmed category sales recorded yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Units</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryPerformance.map((c) => (
                    <tr key={c.name}>
                      <td>{c.name}</td>
                      <td>{c.units}</td>
                      <td><strong>GHS {c.revenueGhs}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="g2">
        <div className="boxp" style={{ display: "grid", gap: 6 }}>
          <h3>Payment &amp; Order Outcome Breakdown</h3>
          <div style={{ fontSize: 14, display: "grid", gap: 4 }}>
            <div>Confirmed / Fulfilled Revenue: <strong>GHS {overview.totalConfirmedRevenueGhs}</strong></div>
            <div>Submitted (Awaiting Verification): <strong>{sc.PAYMENT_SUBMITTED ?? 0}</strong> (GHS {overview.paymentSubmittedGhs})</div>
            <div>Pending Payment: <strong>{sc.PENDING_PAYMENT ?? 0}</strong> (GHS {overview.pendingPaymentGhs})</div>
            <div>Cancelled Orders: <strong>{sc.CANCELLED ?? 0}</strong></div>
            <div>Expired Orders: <strong>{sc.EXPIRED ?? 0}</strong></div>
          </div>
        </div>

        <div className="boxp" style={{ display: "grid", gap: 6 }}>
          <h3>Inventory Movement Summary</h3>
          {Object.keys(movementCounts).length === 0 ? (
            <p className="note">No inventory movements recorded yet.</p>
          ) : (
            <div style={{ fontSize: 14, display: "grid", gap: 4 }}>
              {Object.entries(movementCounts).map(([type, count]) => (
                <div key={type} style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{type}</span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="boxp" style={{ display: "grid", gap: 10 }}>
        <h3>Staff Operational Reports ({operationalReports.length})</h3>
        {operationalReports.length === 0 ? (
          <p className="note">No operational reports submitted yet.</p>
        ) : (
          operationalReports.map((rep) => (
            <div key={rep.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, borderBottom: "1px solid var(--color-border)", paddingBottom: 8 }}>
              <div>
                <strong>{rep.reportType}</strong>
                {rep.targetName ? ` · ${rep.targetName}` : ""}
                <div className="note">
                  {rep.message} · by {rep.authorRole} · {new Date(rep.createdAt).toLocaleString()}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <span className={rep.status === "RESOLVED" ? "bd ok" : "bd warn"}>{rep.status}</span>
                {rep.status === "OPEN" && (
                  <button type="button" className="chip" onClick={() => void onResolveReport(rep.id, "REVIEWED")}>
                    Mark Reviewed
                  </button>
                )}
                {rep.status !== "RESOLVED" && (
                  <button type="button" className="btn" onClick={() => void onResolveReport(rep.id, "RESOLVED")}>
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
