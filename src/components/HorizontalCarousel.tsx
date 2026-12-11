"use client";

import { useRef } from "react";

export default function HorizontalCarousel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  function scrollByCard(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 300, behavior: "smooth" });
  }

  return (
    <div style={{ position: "relative" }}>
      <div
        className="carousel-controls"
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 8,
          marginBottom: 8,
        }}
      >
        <button
          type="button"
          className="chip"
          aria-label={`Scroll ${label} left`}
          onClick={() => scrollByCard(-1)}
          style={{ minHeight: 38, padding: "4px 12px" }}
        >
          ‹
        </button>
        <button
          type="button"
          className="chip"
          aria-label={`Scroll ${label} right`}
          onClick={() => scrollByCard(1)}
          style={{ minHeight: 38, padding: "4px 12px" }}
        >
          ›
        </button>
      </div>

      <div
        ref={trackRef}
        className="carousel-track"
        role="region"
        aria-label={`${label} carousel`}
        tabIndex={0}
      >
        {children}
      </div>
    </div>
  );
}
