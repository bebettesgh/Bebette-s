"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DAILY_LUNCH_CATEGORIES,
  DIETARY_TAGS,
  type DailyLunchDayData,
  type DailyLunchItemData,
  getTodayDateStr,
} from "@/lib/dailyLunch";

interface ParsedAiItem {
  name: string;
  category: string;
  priceGhs: number;
  description: string;
  tags: string[];
  allergens: string[];
}

const EMPTY_FORM = {
  name: "",
  category: "Mains",
  priceGhs: "65",
  stock: "",
  imageUrl: "",
  description: "",
  tags: [] as string[],
  allergensText: "",
  isAvailable: true,
  isSpecial: false,
};

export default function DailyLunchAdminPanel() {
  const [role, setRole] = useState<"admin" | "staff" | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginRole, setLoginRole] = useState<"admin" | "staff">("admin");
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState("");

  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [day, setDay] = useState<DailyLunchDayData | null>(null);
  const [cutoffInput, setCutoffInput] = useState("11:30");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Item form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // AI states
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<{
    tags: string[];
    allergens: string[];
    source: string;
  } | null>(null);
  const [roughText, setRoughText] = useState("");
  const [parsedPreview, setParsedPreview] = useState<ParsedAiItem[]>([]);

  const loadDay = useCallback(async (dateStr: string) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/admin/daily-lunch?date=${encodeURIComponent(dateStr)}`);
      if (res.status === 401) {
        setRole(null);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not load lunch menu.");
      } else {
        setDay(data.day);
        setCutoffInput(data.day.orderCutoff || "11:30");
      }
    } catch {
      setErrorMsg("Failed to connect to server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/session")
      .then((r) => r.json())
      .then((data) => {
        setRole(data.role ?? null);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (role) {
      loadDay(selectedDate);
    }
  }, [role, selectedDate, loadDay]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: loginRole, passcode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "Sign-in failed.");
      return;
    }
    setRole(data.role);
    setPasscode("");
  }

  async function handleLogout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setRole(null);
    setDay(null);
  }

  async function saveDaySettings(nextStatus: "DRAFT" | "PUBLISHED") {
    setFeedback("");
    setErrorMsg("");
    const res = await fetch("/api/admin/daily-lunch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsert_day",
        date: selectedDate,
        status: nextStatus,
        orderCutoff: cutoffInput,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not update day settings.");
      return;
    }
    setDay(data.day);
    setFeedback(
      nextStatus === "PUBLISHED"
        ? `Published Daily Lunch Menu for ${selectedDate} (cutoff ${cutoffInput}).`
        : `Unpublished Daily Lunch Menu for ${selectedDate} (saved as Draft).`
    );
  }

  async function copyYesterday() {
    setFeedback("");
    setErrorMsg("");
    const res = await fetch("/api/admin/daily-lunch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "copy_yesterday", date: selectedDate }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not copy previous menu.");
      return;
    }
    setDay(data.day);
    setFeedback(`Copied menu items from ${data.copiedFrom} into ${selectedDate}.`);
  }

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    setFeedback("");
    setErrorMsg("");
    const allergens = form.allergensText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const payload = {
      name: form.name,
      category: form.category,
      priceGhs: Number(form.priceGhs),
      stock: form.stock.trim() === "" ? null : Number(form.stock),
      imageUrl: form.imageUrl.trim() || null,
      description: form.description,
      tags: form.tags,
      allergens,
      isAvailable: form.isAvailable,
      isSpecial: form.isSpecial,
    };

    const res = editingId
      ? await fetch("/api/admin/daily-lunch", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: editingId, item: payload }),
        })
      : await fetch("/api/admin/daily-lunch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "create_item", date: selectedDate, item: payload }),
        });

    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not save dish.");
      return;
    }
    setDay(data.day);
    setForm(EMPTY_FORM);
    setEditingId(null);
    setAiSuggestion(null);
    setFeedback(editingId ? "Dish updated." : "Dish added to Daily Lunch Menu.");
  }

  function startEdit(item: DailyLunchItemData) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      priceGhs: String(item.priceGhs),
      stock: item.stock === null ? "" : String(item.stock),
      imageUrl: item.imageUrl || "",
      description: item.description,
      tags: item.tags,
      allergensText: item.allergens.join(", "),
      isAvailable: item.isAvailable,
      isSpecial: item.isSpecial,
    });
    setAiSuggestion(null);
  }

  async function quickPatchItem(itemId: string, patch: Record<string, unknown>, msg: string) {
    setFeedback("");
    setErrorMsg("");
    const res = await fetch("/api/admin/daily-lunch", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Update failed.");
      return;
    }
    setDay(data.day);
    setFeedback(msg);
  }

  async function duplicateItem(itemId: string) {
    const res = await fetch("/api/admin/daily-lunch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate_item", itemId }),
    });
    const data = await res.json();
    if (res.ok) {
      setDay(data.day);
      setFeedback("Dish duplicated.");
    }
  }

  async function deleteItem(itemId: string) {
    const res = await fetch(`/api/admin/daily-lunch?itemId=${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      setDay(data.day);
      setFeedback("Dish removed.");
    }
  }

  async function runAiDescription() {
    if (!form.name.trim()) {
      setErrorMsg("Enter a dish name before generating a description.");
      return;
    }
    setAiBusy(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/daily-lunch/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "description", name: form.name, category: form.category }),
      });
      const data = await res.json();
      if (res.ok && data.description) {
        setForm((prev) => ({ ...prev, description: data.description }));
        setFeedback(`Generated description (${data.source}).`);
      } else {
        setErrorMsg(data.error || "AI description failed.");
      }
    } finally {
      setAiBusy(false);
    }
  }

  async function runAiSuggestTags() {
    if (!form.name.trim()) {
      setErrorMsg("Enter a dish name before requesting tag & allergen suggestions.");
      return;
    }
    setAiBusy(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/daily-lunch/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "suggest_tags",
          name: form.name,
          description: form.description,
          category: form.category,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAiSuggestion({
          tags: data.tags || [],
          allergens: data.allergens || [],
          source: data.source || "smart-local",
        });
      } else {
        setErrorMsg(data.error || "Could not suggest tags.");
      }
    } finally {
      setAiBusy(false);
    }
  }

  function confirmAiSuggestions() {
    if (!aiSuggestion) return;
    setForm((prev) => ({
      ...prev,
      tags: Array.from(new Set([...prev.tags, ...aiSuggestion.tags])),
      allergensText: Array.from(
        new Set([
          ...prev.allergensText
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
          ...aiSuggestion.allergens,
        ])
      ).join(", "),
    }));
    setAiSuggestion(null);
    setFeedback("Confirmed and applied suggested tags & allergens.");
  }

  async function parseRoughList() {
    if (!roughText.trim()) return;
    setAiBusy(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/daily-lunch/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "parse_list", rawText: roughText }),
      });
      const data = await res.json();
      if (res.ok) {
        setParsedPreview(data.items || []);
      } else {
        setErrorMsg(data.error || "Could not parse rough list.");
      }
    } finally {
      setAiBusy(false);
    }
  }

  async function confirmBulkImport() {
    if (parsedPreview.length === 0) return;
    const res = await fetch("/api/admin/daily-lunch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "bulk_create",
        date: selectedDate,
        items: parsedPreview,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setDay(data.day);
      setParsedPreview([]);
      setRoughText("");
      setFeedback("Added parsed items to Daily Lunch Menu.");
    } else {
      setErrorMsg(data.error || "Bulk import failed.");
    }
  }

  if (!authChecked) {
    return <p className="note">Checking admin/staff session...</p>;
  }

  if (!role) {
    return (
      <form onSubmit={handleLogin} className="boxp hl" style={{ maxWidth: 460 }}>
        <h3>Staff / Admin Sign-In Required</h3>
        <p className="note">
          Daily Lunch Menu edits are protected. Sign in as <strong>admin</strong> or{" "}
          <strong>staff</strong> (local defaults: <code>bebettes-admin</code> /{" "}
          <code>bebettes-staff</code>).
        </p>
        <div className="f">
          <label htmlFor="lunch-role">Role</label>
          <select
            id="lunch-role"
            value={loginRole}
            onChange={(e) => setLoginRole(e.target.value as "admin" | "staff")}
          >
            <option value="admin">Admin</option>
            <option value="staff">Kitchen Staff</option>
          </select>
        </div>
        <div className="f">
          <label htmlFor="lunch-passcode">Passcode</label>
          <input
            id="lunch-passcode"
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter admin or staff passcode"
          />
        </div>
        <button type="submit" className="btn">
          Unlock Daily Lunch Manager
        </button>
        {authError && (
          <p className="bd hot" style={{ marginTop: 10 }}>
            {authError}
          </p>
        )}
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="boxp" style={{ margin: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <div>
            <span className="bd ok">Signed in as {role}</span>
            <h3 style={{ marginTop: 6 }}>Daily Lunch Menu Schedule</h3>
          </div>
          <button type="button" className="chip" onClick={handleLogout}>
            Sign out
          </button>
        </div>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginTop: 12 }}>
          <div className="f" style={{ margin: 0, flex: "1 1 160px" }}>
            <label htmlFor="lunch-date">Menu Date</label>
            <input
              id="lunch-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <div className="f" style={{ margin: 0, flex: "1 1 140px" }}>
            <label htmlFor="lunch-cutoff">Order Cutoff (24h)</label>
            <input
              id="lunch-cutoff"
              type="time"
              value={cutoffInput}
              onChange={(e) => setCutoffInput(e.target.value)}
            />
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={() => saveDaySettings("PUBLISHED")}>
              {day?.status === "PUBLISHED" ? "Update & Keep Published" : "Publish Menu"}
            </button>
            <button type="button" className="btn alt" onClick={() => saveDaySettings("DRAFT")}>
              Unpublish (Draft)
            </button>
            <button type="button" className="chip" onClick={copyYesterday}>
              Copy yesterday&apos;s menu
            </button>
          </div>
        </div>

        <p className="note" style={{ marginTop: 10 }}>
          Current status:{" "}
          <strong className={day?.status === "PUBLISHED" ? "bd ok" : "bd off"}>
            {day?.status || "DRAFT"}
          </strong>{" "}
          • Items: {day?.items.length ?? 0}
        </p>
      </div>

      {feedback && <p className="bd ok">{feedback}</p>}
      {errorMsg && <p className="bd hot">{errorMsg}</p>}

      <form onSubmit={saveItem} className="boxp" style={{ margin: 0 }}>
        <h3>{editingId ? "Edit Lunch Dish" : "Add Lunch Dish"}</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="dish-name">Dish Name</label>
            <input
              id="dish-name"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Grilled Tilapia & Banku"
            />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="dish-cat">Category</label>
            <select
              id="dish-cat"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            >
              {DAILY_LUNCH_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="dish-price">Price (GHS)</label>
            <input
              id="dish-price"
              type="number"
              min={0}
              required
              value={form.priceGhs}
              onChange={(e) => setForm((p) => ({ ...p, priceGhs: e.target.value }))}
            />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="dish-stock">Daily Stock Limit (optional)</label>
            <input
              id="dish-stock"
              type="number"
              min={0}
              value={form.stock}
              onChange={(e) => setForm((p) => ({ ...p, stock: e.target.value }))}
              placeholder="Leave blank for unlimited"
            />
          </div>
        </div>

        <div className="f">
          <label htmlFor="dish-image">Photo URL (optional)</label>
          <input
            id="dish-image"
            value={form.imageUrl}
            onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
            placeholder="https://..."
          />
        </div>

        <div className="f">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <label htmlFor="dish-desc">Description</label>
            <button type="button" className="chip" disabled={aiBusy} onClick={runAiDescription}>
              ✨ AI Generate Description
            </button>
          </div>
          <textarea
            id="dish-desc"
            rows={2}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="1-2 appetizing sentences"
          />
        </div>

        <div className="f">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <label>Dietary Tags</label>
            <button type="button" className="chip" disabled={aiBusy} onClick={runAiSuggestTags}>
              ✨ AI Suggest Tags &amp; Allergens
            </button>
          </div>
          <div className="chips">
            {DIETARY_TAGS.map((tag) => {
              const checked = form.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className="chip"
                  aria-pressed={checked}
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      tags: checked ? p.tags.filter((t) => t !== tag) : [...p.tags, tag],
                    }))
                  }
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div className="f">
          <label htmlFor="dish-allergens">Allergens (comma-separated)</label>
          <input
            id="dish-allergens"
            value={form.allergensText}
            onChange={(e) => setForm((p) => ({ ...p, allergensText: e.target.value }))}
            placeholder="e.g. peanuts, fish, eggs"
          />
        </div>

        {aiSuggestion && (
          <div className="boxp hl">
            <strong>AI Suggestions (Confirm before saving)</strong>
            <p className="note" style={{ marginTop: 4 }}>
              Tags: {aiSuggestion.tags.join(", ") || "none"} • Allergens:{" "}
              {aiSuggestion.allergens.join(", ") || "none"}
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button type="button" className="btn alt" onClick={confirmAiSuggestions}>
                Confirm AI Suggestions
              </button>
              <button type="button" className="chip" onClick={() => setAiSuggestion(null)}>
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", margin: "10px 0" }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={form.isSpecial}
              onChange={(e) => setForm((p) => ({ ...p, isSpecial: e.target.checked }))}
            />
            Mark as Special of the Day
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={(e) => setForm((p) => ({ ...p, isAvailable: e.target.checked }))}
            />
            Available immediately
          </label>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="submit" className="btn">
            {editingId ? "Save Changes" : "Add Dish"}
          </button>
          {editingId && (
            <button
              type="button"
              className="chip"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="boxp" style={{ margin: 0 }}>
        <h3>✨ AI Quick Import (Paste Rough List)</h3>
        <p className="note">
          Paste dish names and prices (one per line) to convert them into structured lunch items.
        </p>
        <div className="f">
          <textarea
            rows={4}
            value={roughText}
            onChange={(e) => setRoughText(e.target.value)}
            placeholder={"Starters:\nKelewele & Groundnuts (spicy) - 30\nMains:\nJollof Rice with Grilled Chicken - 85"}
          />
        </div>
        <button type="button" className="btn alt" disabled={aiBusy} onClick={parseRoughList}>
          Convert List with AI
        </button>

        {parsedPreview.length > 0 && (
          <div style={{ marginTop: 14, display: "grid", gap: 8 }}>
            <strong>Preview ({parsedPreview.length} items — review before adding):</strong>
            {parsedPreview.map((item, idx) => (
              <div key={idx} className="boxp" style={{ margin: 0 }}>
                <strong>
                  {item.name} ({item.category}) — GHS {item.priceGhs}
                </strong>
                <p className="note" style={{ margin: "4px 0" }}>{item.description}</p>
                <p className="note" style={{ margin: 0 }}>
                  Tags: {item.tags.join(", ") || "none"} • Allergens:{" "}
                  {item.allergens.join(", ") || "none"}
                </p>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn" onClick={confirmBulkImport}>
                Confirm &amp; Add {parsedPreview.length} Items
              </button>
              <button type="button" className="chip" onClick={() => setParsedPreview([])}>
                Clear Preview
              </button>
            </div>
          </div>
        )}
      </div>

      <div>
        <h3>Items for {selectedDate}</h3>
        {loading && <p className="note">Loading items...</p>}
        {!loading && (!day || day.items.length === 0) && (
          <div className="boxp">No lunch dishes added for {selectedDate} yet.</div>
        )}
        <div className="grid" style={{ marginTop: 10 }}>
          {day?.items.map((item) => (
            <article key={item.id} className="card">
              <div className="cb">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                  <span className="bd">{item.category}</span>
                  {item.isSpecial && <span className="bd hot">Special</span>}
                  <span className={item.isAvailable ? "bd ok" : "bd hot"}>
                    {item.isAvailable ? "Available" : "Sold out"}
                  </span>
                </div>
                <h3>{item.name}</h3>
                <p className="cd">{item.description}</p>
                <p className="note" style={{ margin: 0 }}>
                  <strong>GHS {item.priceGhs}</strong> • Stock:{" "}
                  {item.stock === null ? "Unlimited" : item.stock}
                </p>
                <div className="chips" style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="chip"
                    onClick={() =>
                      quickPatchItem(
                        item.id,
                        { isAvailable: !item.isAvailable },
                        `${item.name} marked ${!item.isAvailable ? "Available" : "Sold out"}.`
                      )
                    }
                  >
                    {item.isAvailable ? "Mark Sold Out" : "Mark Available"}
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() =>
                      quickPatchItem(item.id, { isSpecial: true }, `${item.name} set as Special of the Day.`)
                    }
                  >
                    Set Special
                  </button>
                  <button type="button" className="chip" onClick={() => startEdit(item)}>
                    Edit
                  </button>
                  <button type="button" className="chip" onClick={() => duplicateItem(item.id)}>
                    Duplicate
                  </button>
                  <button type="button" className="chip" onClick={() => deleteItem(item.id)}>
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
