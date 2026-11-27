import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CATEGORIES, type Category } from "./types";

export const CATEGORY_STYLE: Record<Category, { color: string; bg: string }> = {
  "School Documents": { color: "#ff7fb0", bg: "#ffe0ec" },
  "Screenshots & Images": { color: "#6fb4ee", bg: "#dff1ff" },
  "Code & Project Files": { color: "#5fcf98", bg: "#def7e8" },
  "Archives & Downloads": { color: "#f2b83d", bg: "#fff3cf" },
  "Needs Review": { color: "#a98cf2", bg: "#eee4ff" },
};

// Short names for folder tiles and small labels
export const SHORT: Record<string, string> = {
  "School Documents": "School",
  "Screenshots & Images": "Images",
  "Code & Project Files": "Code",
  "Archives & Downloads": "Archives",
  "Needs Review": "Review",
};

// A custom dropdown, because the built-in one can't be styled to look cute.
export function CategoryPicker({
  value,
  onChange,
}: {
  value: Category;
  onChange: (c: Category) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 240 });
  const btnRef = useRef<HTMLButtonElement>(null);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.max(r.width, 240);
    const menuHeight = CATEGORIES.length * 42 + 20;
    const flipUp =
      r.bottom + menuHeight > window.innerHeight && r.top > menuHeight;
    setPos({
      width,
      left: Math.max(12, Math.min(r.left, window.innerWidth - width - 12)),
      top: flipUp ? r.top - menuHeight - 6 : r.bottom + 6,
    });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    document.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      document.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const current = CATEGORY_STYLE[value];
  return (
    <>
      <button
        ref={btnRef}
        className="picker-btn"
        style={{ background: current.bg }}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="swatch" style={{ color: current.color }}>
          ★
        </span>
        <span className="picker-label">{value}</span>
        <span className="picker-caret">⌄</span>
      </button>
      {open &&
        createPortal(
          <>
            <div className="picker-backdrop" onClick={() => setOpen(false)} />
            <ul
              className="picker-menu"
              role="listbox"
              style={{ top: pos.top, left: pos.left, width: pos.width }}
            >
              {CATEGORIES.map((c) => (
                <li
                  key={c}
                  role="option"
                  aria-selected={c === value}
                  className={c === value ? "picker-opt on" : "picker-opt"}
                  style={{ ["--opt" as string]: CATEGORY_STYLE[c].bg }}
                  onClick={() => {
                    onChange(c);
                    setOpen(false);
                  }}
                >
                  <span
                    className="swatch"
                    style={{ color: CATEGORY_STYLE[c].color }}
                  >
                    ★
                  </span>
                  <span className="picker-label">{c}</span>
                  {c === value && <span className="picker-star">★</span>}
                </li>
              ))}
            </ul>
          </>,
          document.body,
        )}
    </>
  );
}