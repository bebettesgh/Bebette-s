"use client";

import { useState } from "react";

export interface CatalogCategoryEntry {
  id: string;
  slug: string;
  name: string;
  anchorId: string | null;
  tagline: string | null;
  highlightNote: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface CatalogSkuEntry {
  id: string;
  name: string;
  priceGhs: number;
  isAvailable: boolean;
  imageUrl: string | null;
  sortOrder: number;
  trackInventory: boolean;
  stockQuantity: number | null;
  lowStockThreshold: number | null;
}

export interface CatalogProductEntry {
  id: string;
  slug: string;
  name: string;
  description: string;
  isAvailable: boolean;
  leadTimeHours: number;
  imageUrl: string | null;
  isBestSeller: boolean;
  isHighlight: boolean;
  freshnessNote: string | null;
  promoBadge: string | null;
  promoWasGhs: number | null;
  promoStartsAt: string | null;
  promoEndsAt: string | null;
  sortOrder: number;
  category: { id: string; name: string; slug: string };
  skus: CatalogSkuEntry[];
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminCatalogPanel({
  products,
  categories,
  onReload,
}: {
  products: CatalogProductEntry[];
  categories: CatalogCategoryEntry[];
  onReload: () => Promise<void>;
}) {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showCategories, setShowCategories] = useState(false);

  // Create Product form
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCatId, setNewCatId] = useState(categories[0]?.id ?? "");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newLeadHours, setNewLeadHours] = useState("0");
  const [newSortOrder, setNewSortOrder] = useState("100");
  const [newBestSeller, setNewBestSeller] = useState(false);
  const [newHighlight, setNewHighlight] = useState(false);
  const [newPromoBadge, setNewPromoBadge] = useState("");
  const [newPromoWas, setNewPromoWas] = useState("");
  const [newSkuName, setNewSkuName] = useState("Standard");
  const [newSkuPrice, setNewSkuPrice] = useState("");
  const [newTrackInv, setNewTrackInv] = useState(false);
  const [newInitialStock, setNewInitialStock] = useState("");

  // Edit product state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string | boolean>>({});
  const [addSkuName, setAddSkuName] = useState<Record<string, string>>({});
  const [addSkuPrice, setAddSkuPrice] = useState<Record<string, string>>({});
  const [skuPriceDraft, setSkuPriceDraft] = useState<Record<string, string>>({});
  const [skuNameDraft, setSkuNameDraft] = useState<Record<string, string>>({});

  // Category edit drafts
  const [catDrafts, setCatDrafts] = useState<
    Record<string, { name: string; tagline: string; sortOrder: string }>
  >({});

  function handleFileUpload(file: File | undefined, onLoaded: (dataUrl: string) => void) {
    if (!file) return;
    if (file.size > 500 * 1024) {
      setError("Please select an image under 500 KB (or paste an image URL).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onLoaded(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        description: newDesc,
        categoryId: newCatId || categories[0]?.id,
        imageUrl: newImageUrl || null,
        leadTimeHours: Number(newLeadHours) || 0,
        sortOrder: Number(newSortOrder) || 100,
        isBestSeller: newBestSeller,
        isHighlight: newHighlight,
        promoBadge: newPromoBadge || null,
        promoWasGhs: newPromoWas ? Number(newPromoWas) : null,
        skus: [
          {
            name: newSkuName || "Standard",
            priceGhs: Number(newSkuPrice),
            trackInventory: newTrackInv,
            stockQuantity: newTrackInv && newInitialStock ? Number(newInitialStock) : null,
          },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create product.");
      return;
    }
    setNewName("");
    setNewDesc("");
    setNewImageUrl("");
    setNewPromoBadge("");
    setNewPromoWas("");
    setNewSkuPrice("");
    setNewInitialStock("");
    setNotice(`Created "${data.product.name}".`);
    await onReload();
  }

  function startEditProduct(p: CatalogProductEntry) {
    setEditingProductId(p.id);
    setEditForm({
      name: p.name,
      description: p.description,
      categoryId: p.category.id,
      imageUrl: p.imageUrl ?? "",
      leadTimeHours: String(p.leadTimeHours),
      sortOrder: String(p.sortOrder),
      isAvailable: p.isAvailable,
      isBestSeller: p.isBestSeller,
      isHighlight: p.isHighlight,
      freshnessNote: p.freshnessNote ?? "",
      promoBadge: p.promoBadge ?? "",
      promoWasGhs: p.promoWasGhs !== null ? String(p.promoWasGhs) : "",
      promoStartsAt: toDatetimeLocal(p.promoStartsAt),
      promoEndsAt: toDatetimeLocal(p.promoEndsAt),
    });
  }

  async function saveProduct(productId: string) {
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_PRODUCT",
        productId,
        name: editForm.name,
        description: editForm.description,
        categoryId: editForm.categoryId,
        imageUrl: editForm.imageUrl || null,
        leadTimeHours: Number(editForm.leadTimeHours) || 0,
        sortOrder: Number(editForm.sortOrder) || 0,
        isAvailable: Boolean(editForm.isAvailable),
        isBestSeller: Boolean(editForm.isBestSeller),
        isHighlight: Boolean(editForm.isHighlight),
        freshnessNote: editForm.freshnessNote || null,
        promoBadge: editForm.promoBadge || null,
        promoWasGhs: editForm.promoWasGhs ? Number(editForm.promoWasGhs) : null,
        promoStartsAt: editForm.promoStartsAt ? new Date(String(editForm.promoStartsAt)).toISOString() : null,
        promoEndsAt: editForm.promoEndsAt ? new Date(String(editForm.promoEndsAt)).toISOString() : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update product.");
      return;
    }
    setEditingProductId(null);
    setNotice(`Saved "${data.product.name}".`);
    await onReload();
  }

  async function toggleAvailability(product: CatalogProductEntry) {
    setError("");
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, isAvailable: !product.isAvailable }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not toggle product availability.");
      return;
    }
    await onReload();
  }

  async function createSku(productId: string) {
    setError("");
    setNotice("");
    const name = (addSkuName[productId] || "").trim();
    const priceGhs = Number(addSkuPrice[productId]);
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_SKU", productId, name, priceGhs }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not add SKU.");
      return;
    }
    setAddSkuName((p) => ({ ...p, [productId]: "" }));
    setAddSkuPrice((p) => ({ ...p, [productId]: "" }));
    setNotice(`Added SKU "${data.sku.name}".`);
    await onReload();
  }

  async function updateSku(sku: CatalogSkuEntry, overrides: Record<string, unknown>) {
    setError("");
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skuId: sku.id, ...overrides }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update SKU.");
      return;
    }
    setNotice(`Updated SKU "${data.sku.name}".`);
    await onReload();
  }

  async function saveCategory(cat: CatalogCategoryEntry) {
    setError("");
    setNotice("");
    const draft = catDrafts[cat.id];
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_CATEGORY",
        categoryId: cat.id,
        name: draft?.name ?? cat.name,
        tagline: draft?.tagline ?? cat.tagline ?? "",
        sortOrder: Number(draft?.sortOrder ?? cat.sortOrder),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update category.");
      return;
    }
    setNotice(`Updated category "${data.category.name}".`);
    await onReload();
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {error && <p className="bd hot">{error}</p>}
      {notice && <p className="bd ok">{notice}</p>}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="chip" onClick={() => setShowCategories((s) => !s)}>
          {showCategories ? "Hide" : "Manage"} 11 Approved Categories ({categories.length})
        </button>
      </div>

      {showCategories && (
        <div className="boxp hl" style={{ margin: 0, display: "grid", gap: 10 }}>
          <h3>Approved Categories (Slugs &amp; Anchor IDs Preserved)</h3>
          {categories.map((cat) => {
            const draft = catDrafts[cat.id] ?? {
              name: cat.name,
              tagline: cat.tagline ?? "",
              sortOrder: String(cat.sortOrder),
            };
            return (
              <div
                key={cat.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 2fr 90px auto",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <input
                  value={draft.name}
                  aria-label={`Name for ${cat.slug}`}
                  onChange={(e) =>
                    setCatDrafts((p) => ({ ...p, [cat.id]: { ...draft, name: e.target.value } }))
                  }
                />
                <input
                  value={draft.tagline}
                  placeholder="Category tagline"
                  onChange={(e) =>
                    setCatDrafts((p) => ({ ...p, [cat.id]: { ...draft, tagline: e.target.value } }))
                  }
                />
                <input
                  type="number"
                  value={draft.sortOrder}
                  onChange={(e) =>
                    setCatDrafts((p) => ({ ...p, [cat.id]: { ...draft, sortOrder: e.target.value } }))
                  }
                />
                <button type="button" className="chip" onClick={() => saveCategory(cat)}>
                  Save
                </button>
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={createProduct} className="boxp hl" style={{ margin: 0 }}>
        <h3>Create New Product</h3>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-name">Product Name</label>
            <input id="np-name" required value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-cat">Category</label>
            <select id="np-cat" value={newCatId || categories[0]?.id || ""} onChange={(e) => setNewCatId(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-sku-name">Initial SKU Option</label>
            <input id="np-sku-name" required value={newSkuName} onChange={(e) => setNewSkuName(e.target.value)} />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-sku-price">Initial Price (GHS)</label>
            <input
              id="np-sku-price"
              type="number"
              min={0}
              required
              value={newSkuPrice}
              onChange={(e) => setNewSkuPrice(e.target.value)}
            />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-img">Image URL (or upload)</label>
            <input id="np-img" value={newImageUrl} onChange={(e) => setNewImageUrl(e.target.value)} placeholder="/images/stock/..." />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-file">Upload Image</label>
            <input
              id="np-file"
              type="file"
              accept="image/*"
              onChange={(e) => handleFileUpload(e.target.files?.[0], setNewImageUrl)}
            />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-lead">Lead Time (Hours)</label>
            <input id="np-lead" type="number" min={0} value={newLeadHours} onChange={(e) => setNewLeadHours(e.target.value)} />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-sort">Display Order</label>
            <input id="np-sort" type="number" min={0} value={newSortOrder} onChange={(e) => setNewSortOrder(e.target.value)} />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-promo-badge">Promo Badge (optional)</label>
            <input id="np-promo-badge" value={newPromoBadge} onChange={(e) => setNewPromoBadge(e.target.value)} placeholder="e.g. Flash Deal" />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="np-promo-was">Original Price (GHS)</label>
            <input id="np-promo-was" type="number" min={0} value={newPromoWas} onChange={(e) => setNewPromoWas(e.target.value)} />
          </div>
        </div>
        <div className="f" style={{ marginTop: 10 }}>
          <label htmlFor="np-desc">Description</label>
          <textarea id="np-desc" rows={2} required value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
        </div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
          <label><input type="checkbox" checked={newBestSeller} onChange={(e) => setNewBestSeller(e.target.checked)} /> Best Seller</label>
          <label><input type="checkbox" checked={newHighlight} onChange={(e) => setNewHighlight(e.target.checked)} /> Highlight</label>
          <label><input type="checkbox" checked={newTrackInv} onChange={(e) => setNewTrackInv(e.target.checked)} /> Track Initial Stock</label>
          {newTrackInv && (
            <input
              type="number"
              min={0}
              placeholder="Initial Stock Qty"
              value={newInitialStock}
              onChange={(e) => setNewInitialStock(e.target.value)}
              style={{ maxWidth: 160 }}
            />
          )}
          <button type="submit" className="btn">Create Product</button>
        </div>
      </form>

      <div className="grid">
        {products.map((product) => (
          <div key={product.id} className="boxp" style={{ margin: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
              <span className="bd">{product.category.name} • #{product.sortOrder}</span>
              <span className={product.isAvailable ? "bd ok" : "bd hot"}>
                {product.isAvailable ? "Active" : "Paused"}
              </span>
            </div>
            <h3 style={{ marginTop: 8 }}>{product.name}</h3>
            <p className="note">{product.description}</p>
            {product.promoBadge && (
              <p className="bd hot" style={{ marginBottom: 8 }}>
                Promo: {product.promoBadge} {product.promoWasGhs ? `(Was GHS ${product.promoWasGhs})` : ""}
              </p>
            )}

            <div style={{ display: "grid", gap: 8, margin: "10px 0" }}>
              {product.skus.map((sku) => (
                <div key={sku.id} style={{ borderTop: "1px dashed var(--line)", paddingTop: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                    <strong>{sku.name} — GHS {sku.priceGhs}</strong>
                    <span className="note">
                      {sku.isAvailable ? "Available" : "Paused"}
                      {sku.trackInventory ? ` • Stock: ${sku.stockQuantity ?? 0}` : ""}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                    <input
                      placeholder="New name"
                      value={skuNameDraft[sku.id] ?? ""}
                      onChange={(e) => setSkuNameDraft((p) => ({ ...p, [sku.id]: e.target.value }))}
                      style={{ maxWidth: 130 }}
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="New GHS"
                      value={skuPriceDraft[sku.id] ?? ""}
                      onChange={(e) => setSkuPriceDraft((p) => ({ ...p, [sku.id]: e.target.value }))}
                      style={{ maxWidth: 100 }}
                    />
                    <button
                      type="button"
                      className="chip"
                      onClick={() =>
                        updateSku(sku, {
                          name: skuNameDraft[sku.id]?.trim() || sku.name,
                          priceGhs:
                            skuPriceDraft[sku.id] !== undefined && skuPriceDraft[sku.id] !== ""
                              ? Number(skuPriceDraft[sku.id])
                              : sku.priceGhs,
                        })
                      }
                    >
                      Save SKU
                    </button>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => updateSku(sku, { isAvailable: !sku.isAvailable })}
                    >
                      {sku.isAvailable ? "Pause SKU" : "Enable SKU"}
                    </button>
                    <button
                      type="button"
                      className="chip"
                      onClick={() => updateSku(sku, { trackInventory: !sku.trackInventory })}
                    >
                      {sku.trackInventory ? "Untrack Stock" : "Track Stock"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
              <input
                placeholder="New SKU name"
                value={addSkuName[product.id] ?? ""}
                onChange={(e) => setAddSkuName((p) => ({ ...p, [product.id]: e.target.value }))}
                style={{ maxWidth: 140 }}
              />
              <input
                type="number"
                min={0}
                placeholder="Price GHS"
                value={addSkuPrice[product.id] ?? ""}
                onChange={(e) => setAddSkuPrice((p) => ({ ...p, [product.id]: e.target.value }))}
                style={{ maxWidth: 100 }}
              />
              <button type="button" className="chip" onClick={() => createSku(product.id)}>
                + Add SKU
              </button>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              <button
                type="button"
                className={product.isAvailable ? "btn" : "btn alt"}
                onClick={() => toggleAvailability(product)}
              >
                {product.isAvailable ? "Pause Product" : "Enable Product"}
              </button>
              <button
                type="button"
                className="chip"
                onClick={() =>
                  editingProductId === product.id ? setEditingProductId(null) : startEditProduct(product)
                }
              >
                {editingProductId === product.id ? "Close Edit" : "Edit Details & Promos"}
              </button>
            </div>

            {editingProductId === product.id && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--line)", display: "grid", gap: 8 }}>
                <input
                  value={String(editForm.name ?? "")}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Product Name"
                />
                <textarea
                  rows={2}
                  value={String(editForm.description ?? "")}
                  onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                />
                <input
                  value={String(editForm.imageUrl ?? "")}
                  onChange={(e) => setEditForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  placeholder="Image URL"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], (url) =>
                      setEditForm((f) => ({ ...f, imageUrl: url }))
                    )
                  }
                />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="number"
                    min={0}
                    value={String(editForm.sortOrder ?? "0")}
                    onChange={(e) => setEditForm((f) => ({ ...f, sortOrder: e.target.value }))}
                    placeholder="Order"
                    style={{ maxWidth: 90 }}
                  />
                  <input
                    type="number"
                    min={0}
                    value={String(editForm.leadTimeHours ?? "0")}
                    onChange={(e) => setEditForm((f) => ({ ...f, leadTimeHours: e.target.value }))}
                    placeholder="Lead hrs"
                    style={{ maxWidth: 100 }}
                  />
                  <input
                    value={String(editForm.promoBadge ?? "")}
                    onChange={(e) => setEditForm((f) => ({ ...f, promoBadge: e.target.value }))}
                    placeholder="Promo Badge"
                    style={{ maxWidth: 140 }}
                  />
                  <input
                    type="number"
                    min={0}
                    value={String(editForm.promoWasGhs ?? "")}
                    onChange={(e) => setEditForm((f) => ({ ...f, promoWasGhs: e.target.value }))}
                    placeholder="Was GHS"
                    style={{ maxWidth: 110 }}
                  />
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="datetime-local"
                    aria-label="Promo start"
                    value={String(editForm.promoStartsAt ?? "")}
                    onChange={(e) => setEditForm((f) => ({ ...f, promoStartsAt: e.target.value }))}
                  />
                  <input
                    type="datetime-local"
                    aria-label="Promo end"
                    value={String(editForm.promoEndsAt ?? "")}
                    onChange={(e) => setEditForm((f) => ({ ...f, promoEndsAt: e.target.value }))}
                  />
                </div>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={Boolean(editForm.isBestSeller)}
                      onChange={(e) => setEditForm((f) => ({ ...f, isBestSeller: e.target.checked }))}
                    /> Best Seller
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={Boolean(editForm.isHighlight)}
                      onChange={(e) => setEditForm((f) => ({ ...f, isHighlight: e.target.checked }))}
                    /> Highlight
                  </label>
                </div>
                <button type="button" className="btn" onClick={() => saveProduct(product.id)}>
                  Save Product Changes
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
