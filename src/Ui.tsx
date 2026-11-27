import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { getExtension } from "./categorize";
import type { Category, FileItem } from "./types";

// ---------- Folder colours (same five categories as the rest of the app) ----------
export const FOLDER_COLOR: Record<Category, { bg: string; fg: string }> = {
  "Screenshots & Images": { bg: "#ffd3e6", fg: "#f58db8" },
  "School Documents": { bg: "#e4d9ff", fg: "#a98cf2" },
  "Code & Project Files": { bg: "#ffefb4", fg: "#f2c34c" },
  "Archives & Downloads": { bg: "#d6f1d0", fg: "#7cc576" },
  "Needs Review": { bg: "#d5e6ff", fg: "#7aa9ee" },
};

export const ALL_FILES_COLOR = { bg: "#ffd3e6", fg: "#f58db8" };
export const PANEL_COLOR = { bg: "#d9c9f5", fg: "#9a7bd6" };

export function FolderIcon({ bg, fg }: { bg: string; fg: string }) {
  return (
    <svg viewBox="0 0 48 40" width="40" height="34" aria-hidden="true">
      <path d="M3 9a4 4 0 014-4h11l5 5h18a4 4 0 014 4v19a4 4 0 01-4 4H7a4 4 0 01-4-4z" fill={fg} />
      <path d="M3 16h42v16a4 4 0 01-4 4H7a4 4 0 01-4-4z" fill={bg} />
    </svg>
  );
}

// ---------- File type icons ----------
export type Glyph = "image" | "pdf" | "doc" | "code" | "sheet" | "video" | "audio" | "archive" | "folder" | "other";

const EXT_GLYPH: Record<string, Glyph> = {
  png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", heic: "image", svg: "image",
  pdf: "pdf",
  doc: "doc", docx: "doc", txt: "doc", md: "doc", pages: "doc", rtf: "doc", ppt: "doc", pptx: "doc",
  js: "code", ts: "code", tsx: "code", jsx: "code", py: "code", java: "code", c: "code", cpp: "code",
  h: "code", rs: "code", go: "code", html: "code", css: "code", json: "code", ipynb: "code",
  csv: "sheet", xls: "sheet", xlsx: "sheet", numbers: "sheet",
  mov: "video", mp4: "video", avi: "video", mkv: "video",
  mp3: "audio", wav: "audio", aac: "audio", m4a: "audio",
  zip: "archive", rar: "archive", "7z": "archive", tar: "archive", gz: "archive", dmg: "archive", pkg: "archive",
};

const GLYPH_STYLE: Record<Glyph, { bg: string; fg: string }> = {
  image: { bg: "#d9ebff", fg: "#4f86d6" },
  pdf: { bg: "#ffd6e4", fg: "#e0527f" },
  doc: { bg: "#e6defc", fg: "#7a5fc9" },
  code: { bg: "#e2d8ff", fg: "#6b4fd0" },
  sheet: { bg: "#d8f0d4", fg: "#3f9a55" },
  video: { bg: "#e2d8ff", fg: "#7a57b8" },
  audio: { bg: "#ffd6e8", fg: "#e0529a" },
  archive: { bg: "#ffe9cc", fg: "#e39a2d" },
  folder: { bg: "#fff0bf", fg: "#d9a31f" },
  other: { bg: "#ececf4", fg: "#7b7b99" },
};

const GLYPH_PATH: Record<Glyph, ReactNode> = {
  image: (<><rect x="8" y="10" width="32" height="28" rx="5" /><circle cx="18" cy="20" r="3" /><path d="M10 36l10-10 7 7 5-5 8 8" /></>),
  pdf: (<><path d="M14 8h14l8 8v24H14z" /><path d="M28 8v8h8M19 27h10M19 33h10" /></>),
  doc: (<><path d="M14 8h14l8 8v24H14z" /><path d="M28 8v8h8M19 25h10M19 31h10" /></>),
  code: <path d="M19 17l-8 7 8 7M29 17l8 7-8 7M26 13l-4 22" />,
  sheet: (<><rect x="10" y="10" width="28" height="28" rx="4" /><path d="M10 20h28M10 29h28M20 10v28M29 10v28" /></>),
  video: (<><rect x="9" y="12" width="30" height="24" rx="5" /><path d="M21 19l9 5-9 5z" /></>),
  audio: (<><path d="M20 32V15l14-3v17" /><circle cx="16" cy="33" r="4" /><circle cx="30" cy="30" r="4" /></>),
  archive: (<><rect x="10" y="12" width="28" height="26" rx="4" /><path d="M24 12v26M20 18h4M24 24h4M20 30h4" /></>),
  folder: <path d="M8 15a3 3 0 013-3h9l4 4h13a3 3 0 013 3v16a3 3 0 01-3 3H11a3 3 0 01-3-3z" />,
  other: (<><path d="M14 8h14l8 8v24H14z" /><path d="M28 8v8h8" /></>),
};

export function glyphOf(item: FileItem): Glyph {
  if (item.kind === "folder") return "folder";
  return EXT_GLYPH[getExtension(item.name)] ?? "other";
}

export type GlyphSize = "sm" | "md" | "lg";
const GLYPH_PX: Record<GlyphSize, number> = { sm: 22, md: 38, lg: 96 };

export function FileGlyph({ glyph, size = "md" }: { glyph: Glyph; size?: GlyphSize }) {
  const s = GLYPH_STYLE[glyph];
  const px = GLYPH_PX[size];
  return (
    <span className={size === "md" ? "rv-glyph" : `rv-glyph ${size}`} style={{ background: s.bg }} aria-hidden="true">
      <svg viewBox="0 0 48 48" width={px} height={px} fill="none" stroke={s.fg} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {GLYPH_PATH[glyph]}
      </svg>
    </span>
  );
}

// Real picture for image files. If Tauri can't serve it (the asset protocol
// is off, or the file is odd), it quietly falls back to the icon.
const THUMB_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg"]);

export function Thumb({ item, size = "md" }: { item: FileItem; size?: GlyphSize }) {
  const [failed, setFailed] = useState(false);
  const canShow = item.kind !== "folder" && THUMB_EXT.has(getExtension(item.name));
  if (!canShow || failed) return <FileGlyph glyph={glyphOf(item)} size={size} />;
  return (
    <span className={size === "md" ? "rv-glyph rv-thumb" : `rv-glyph rv-thumb ${size}`} aria-hidden="true">
      <img src={convertFileSrc(item.path)} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />
    </span>
  );
}

// ---------- Dates ----------
function dayStart(ms: number): number {
  return new Date(ms).setHours(0, 0, 0, 0);
}

export function whenText(ms: number): string {
  const days = Math.round((dayStart(Date.now()) - dayStart(ms)) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(ms).toLocaleDateString([], { month: "short", day: "numeric" });
}

// 1234567 -> "1.2 MB"
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u += 1;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[u]}`;
}

// When each file was last changed, and how big it is. Needs the `file_info`
// command in Rust. If that command is missing, this quietly returns nothing and
// the screen falls back to "newest = last added" with no sizes.
export interface FileFacts {
  modified: Record<string, number>;
  size: Record<string, number>;
}

export function useFileInfo(items: FileItem[]): FileFacts {
  const [facts, setFacts] = useState<FileFacts>({ modified: {}, size: {} });
  const asked = useRef(new Set<string>());
  const unavailable = useRef(false);
  const key = items.map((i) => i.path).join("|");

  useEffect(() => {
    if (unavailable.current) return;
    const todo = items.filter((i) => !asked.current.has(i.path));
    if (todo.length === 0) return;
    todo.forEach((i) => asked.current.add(i.path));

    Promise.allSettled(
      todo.map((i) =>
        invoke<{ modified: number | null; size: number | null }>("file_info", { path: i.path }),
      ),
    ).then((results) => {
      const modified: Record<string, number> = {};
      const size: Record<string, number> = {};
      let answered = 0;
      results.forEach((r, n) => {
        if (r.status !== "fulfilled") return;
        answered += 1;
        if (r.value.modified != null) modified[todo[n].path] = r.value.modified;
        if (r.value.size != null) size[todo[n].path] = r.value.size;
      });
      if (answered === 0) {
        unavailable.current = true;
        return;
      }
      setFacts((prev) => ({
        modified: { ...prev.modified, ...modified },
        size: { ...prev.size, ...size },
      }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return facts;
}

// ---------- View and sort ----------
export type ViewMode = "all" | "type";
export type SortKey = "newest" | "oldest" | "az" | "za";

export const VIEW_OPTIONS: { value: ViewMode; label: string }[] = [
  { value: "all", label: "All files" },
  { value: "type", label: "By type" },
];

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "az", label: "Name (A–Z)" },
  { value: "za", label: "Name (Z–A)" },
];

// Sorting only changes the order shown. It never changes where a file goes.
// Without dates, "newest" means last added.
export function sortItems(
  items: FileItem[],
  key: SortKey,
  dates: Record<string, number>,
  order: Map<string, number>,
): FileItem[] {
  const hasDates = Object.keys(dates).length > 0;
  const stamp = (i: FileItem) => (hasDates ? (dates[i.path] ?? 0) : (order.get(i.path) ?? 0));
  const byName = (a: FileItem, b: FileItem) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });
  const copy = [...items];
  if (key === "newest") copy.sort((a, b) => stamp(b) - stamp(a));
  else if (key === "oldest") copy.sort((a, b) => stamp(a) - stamp(b));
  else if (key === "az") copy.sort(byName);
  else copy.sort((a, b) => byName(b, a));
  return copy;
}

// The names in the Type menu. To list raw extensions instead (PNG, JPG, ...),
// make typeLabel return getExtension(item.name).toUpperCase() || "No extension".
const KIND_LABEL: Record<Glyph, string> = {
  image: "Images",
  pdf: "PDFs",
  doc: "Documents",
  code: "Code",
  sheet: "Spreadsheets",
  video: "Videos",
  audio: "Audio",
  archive: "Archives",
  folder: "Folders",
  other: "Other",
};

export function typeLabel(item: FileItem): string {
  return KIND_LABEL[glyphOf(item)];
}

// ---------- Pill-shaped dropdown (the built-in one can't be styled) ----------
export function Dropdown<T extends string>({
  icon,
  label,
  value,
  options,
  onChange,
  hideValue = false,
}: {
  icon: ReactNode;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  // true = show just the label (for "Move to" style actions that have no current value)
  hideValue?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 190 });
  const ref = useRef<HTMLButtonElement>(null);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.max(r.width, 190);
    const menuHeight = Math.min(320, options.length * 40 + 14);
    // Open upwards when there's no room below (the action bar sits at the bottom)
    const flipUp = r.bottom + menuHeight > window.innerHeight && r.top > menuHeight;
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

  const current = options.find((o) => o.value === value);
  return (
    <>
      <button ref={ref} className="rv-dd" aria-haspopup="listbox" aria-expanded={open} onClick={toggle}>
        {icon}
        <span>{hideValue ? label : `${label}: ${current?.label ?? ""}`}</span>
        <span className="rv-caret">⌄</span>
      </button>
      {open &&
        createPortal(
          <>
            <div className="rv-backdrop" onClick={() => setOpen(false)} />
            <ul className="rv-menu" role="listbox" style={{ top: pos.top, left: pos.left, width: pos.width }}>
              {options.map((o) => (
                <li
                  key={o.value}
                  role="option"
                  aria-selected={!hideValue && o.value === value}
                  className={!hideValue && o.value === value ? "rv-opt on" : "rv-opt"}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  {o.label}
                </li>
              ))}
            </ul>
          </>,
          document.body,
        )}
    </>
  );
}