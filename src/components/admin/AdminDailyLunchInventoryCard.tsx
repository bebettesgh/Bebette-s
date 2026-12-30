"use client";

import type { AnalyticsPayload } from "@/components/admin/adminTypes";

interface AdminDailyLunchInventoryCardProps {
  analytics: AnalyticsPayload | null;
  onOpenDailyLunch: () => void;
}

export default function AdminDailyLunchInventoryCard({
  analytics,
  onOpenDailyLunch,
}: AdminDailyLunchInventoryCardProps) {
  const lunchItems = analytics?.lowStockLunchItems ?? [];

  return (
    <div className="boxp" style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div>
          <h3>Daily Lunch Inventory &amp; Availability Alerts</h3>
          <p className="note">
            Daily Lunch stock is managed per menu day via the Daily Lunch service and reserved atomically on order placement.
          </p>
        </div>
        <button type="button" className="chip" onClick={onOpenDailyLunch}>
          Edit Daily Lunch Stock
        </button>
      </div>

      {lunchItems.length === 0 ? (
        <p className="note">No low-stock or unavailable Daily Lunch items right now.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Menu Date</th>
                <th>Dish</th>
                <th>Remaining Stock</th>
                <th>Availability</th>
              </tr>
            </thead>
            <tbody>
              {lunchItems.map((item) => (
                <tr key={item.id}>
                  <td>{item.menuDay.date}</td>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.stock ?? "Unlimited"}</td>
                  <td>
                    <span className={item.isAvailable ? "bd warn" : "bd hot"}>
                      {item.isAvailable ? "Available (Low)" : "Unavailable"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
