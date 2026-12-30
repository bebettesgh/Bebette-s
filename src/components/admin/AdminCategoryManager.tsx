"use client";

import { useCallback, useEffect, useState } from "react";

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  tagline: string | null;
  isActive: boolean;
  sortOrder: number;
  _count?: { products: number };
}

interface AdminCategoryManagerProps {
  onUpdated: () => Promise<void>;
}

export default function AdminCategoryManager({ onUpdated }: AdminCategoryManagerProps) {
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/categories");
    if (res.ok) {
      const data = await res.json();
      setCategories(data.categories ?? []);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, tagline, sortOrder: Number(sortOrder) || 0 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create category.");
      return;
    }
    setName("");
    setTagline("");
    setNotice(`Created category "${data.category.name}".`);
    await load();
    await onUpdated();
  }

  async function toggleActive(cat: CategoryRow) {
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cat.id, isActive: !cat.isActive }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Could not update category.");
      return;
    }
    setNotice(`Updated visibility for "${cat.name}".`);
    await load();
    await onUpdated();
  }

  return (
    <div className="boxp" style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div>
          <strong>Category Management</strong>
          <div className="note">Manage Bebette&apos;s categories, visibility, and sort order.</div>
        </div>
        <button type="button" className="chip" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide Categories" : "Manage Categories"}
        </button>
      </div>

      {open && (
        <div style={{ display: "grid", gap: 12 }}>
          {error && <p className="bd hot">{error}</p>}
          {notice && <p className="bd ok">{notice}</p>}

          <form onSubmit={createCategory} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="text"
              placeholder="New category name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{ flex: "1 1 180px" }}
            />
            <input
              type="text"
              placeholder="Tagline (optional)"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              style={{ flex: "1 1 180px" }}
            />
            <input
              type="number"
              placeholder="Order"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              style={{ width: 90 }}
            />
            <button type="submit" className="btn">Add Category</button>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Slug</th>
                  <th>Products</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td><strong>{cat.name}</strong></td>
                    <td className="note">{cat.slug}</td>
                    <td>{cat._count?.products ?? 0}</td>
                    <td>
                      <span className={cat.isActive ? "bd ok" : "bd"}>
                        {cat.isActive ? "Visible" : "Hidden"}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="chip" onClick={() => void toggleActive(cat)}>
                        {cat.isActive ? "Hide" : "Show"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
