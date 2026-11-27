import { useMemo, useState } from "react";
import { getExtension } from "./categorize";
import { CategoryPicker, SHORT } from "./CategoryPicker";
import { CATEGORIES, type Category, type FileItem } from "./types";
import {
  ALL_FILES_COLOR,
  Dropdown,
  FOLDER_COLOR,
  FileGlyph,
  FolderIcon,
  SORT_OPTIONS,
  Thumb,
  formatSize,
  glyphOf,
  sortItems,
  useFileInfo,
  whenText,
  type SortKey,
} from "./ui";
import idleImg from "./assets/idle-clean.png";
import happyImg from "./assets/happy.png";
import "./App.css";
import "./Review.css";

interface Props {
  queue: FileItem[];
  selected: Set<string>;
  notice: string;
  onToggle: (path: string) => void;
  onSelect: (paths: string[], on: boolean) => void;
  onClearSelection: () => void;
  onChangeCategory: (paths: string[], category: Category) => void;
  onSkip: (paths: string[]) => void;
  onOrganize: () => void;
}

// "/Users/me/Desktop/a.png" -> "Desktop"
function parentName(path: string): string {
  const parts = path.split("/");
  parts.pop();
  return parts[parts.length - 1] || "/";
}

function Dashboard({
  queue,
  selected,
  notice,
  onToggle,
  onSelect,
  onClearSelection,
  onChangeCategory,
  onSkip,
  onOrganize,
}: Props) {
  // The folder tiles are the only filter ("all" shows everything)
  const [folder, setFolder] = useState<Category | "all">("all");
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  // The file shown in the preview pane (not the same as ticked)
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [petted, setPetted] = useState(false);
  const [hovered, setHovered] = useState<Category | "all" | null>(null);

  const info = useFileInfo(queue);
  const order = useMemo(() => new Map<string, number>(queue.map((i, n) => [i.path, n])), [queue]);

  const total = queue.length;
  const counts = Object.fromEntries(
    CATEGORIES.map((c) => [c, queue.filter((i) => i.category === c).length]),
  ) as Record<Category, number>;

  const inFolder = folder === "all" ? queue : queue.filter((i) => i.category === folder);
  const visible = sortItems(inFolder, sortKey, info.modified, order);

  // Preview: the clicked file, or the first one in the list
  const previewItem = visible.find((i) => i.path === previewPath) ?? visible[0] ?? null;

  const selectedPaths = queue.filter((i) => selected.has(i.path)).map((i) => i.path);
  const picked = selectedPaths.length;
  const allTicked = visible.length > 0 && visible.every((i) => selected.has(i.path));

  const whenOf = (i: FileItem) => (info.modified[i.path] ? whenText(info.modified[i.path]) : null);
  const metaOf = (i: FileItem) =>
    [info.size[i.path] != null ? formatSize(info.size[i.path]) : null, whenOf(i)].filter(Boolean).join(" · ");

  const bubble = petted
    ? "Munch munch!"
    : hovered === "all"
      ? "All of it!"
      : hovered
        ? `${counts[hovered]} for ${SHORT[hovered] ?? hovered}!`
        : total === 0
          ? "I'm hungry!"
          : "All set!";

  const tiles: { id: Category | "all"; name: string; full: string; n: number; bg: string; fg: string }[] = [
    { id: "all", name: "All files", full: "All files", n: total, ...ALL_FILES_COLOR },
    ...CATEGORIES.map((c) => ({
      id: c as Category | "all",
      name: SHORT[c] ?? c,
      full: c,
      n: counts[c],
      ...FOLDER_COLOR[c],
    })),
  ];

  const listTitle = folder === "all" ? "All files" : `Moving to ${SHORT[folder] ?? folder}`;

  return (
    <main className="app review">
      <header className="rv-head">
        <div
          className="rv-kirby"
          onMouseEnter={() => setPetted(true)}
          onMouseLeave={() => setPetted(false)}
        >
          <p className="rv-bubble">{bubble}</p>
          <img src={petted ? happyImg : idleImg} alt="" draggable={false} />
        </div>
        <div className="rv-title">
          <h1>{total === 0 ? "Nothing waiting!" : `${total} file${total === 1 ? "" : "s"} waiting!`}</h1>
          <p>{total === 0 ? "Drop files on the widget to get started." : "Nothing moves until you confirm."}</p>
        </div>
      </header>

      {notice && <p className="warn-text rv-warn">{notice}</p>}

      <div className="dv-tiles" role="group" aria-label="Destination folders">
        {tiles.map((t) => (
          <button
            key={t.id}
            className="dv-tile"
            title={t.full}
            aria-pressed={folder === t.id}
            onClick={() => setFolder((f) => (f === t.id ? "all" : t.id))}
            onMouseEnter={() => setHovered(t.id)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(t.id)}
            onBlur={() => setHovered(null)}
          >
            <FolderIcon bg={t.bg} fg={t.fg} />
            <span className="dv-tt">
              <b>{t.name}</b>
              <span>
                {t.n} file{t.n === 1 ? "" : "s"}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="dv-body">
        <section className="rv-panel" aria-label="Files">
          <div className="rv-ph">
            <h2>{listTitle}</h2>
            <label className="dv-selall">
              <input
                type="checkbox"
                className="dv-check"
                checked={allTicked}
                disabled={visible.length === 0}
                onChange={() => onSelect(visible.map((i) => i.path), !allTicked)}
              />
              Select all
            </label>
            <Dropdown
              label="Sort"
              value={sortKey}
              options={SORT_OPTIONS}
              onChange={setSortKey}
              icon={
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 19V5M4 9l4-4 4 4M16 5v14M12 15l4 4 4-4" />
                </svg>
              }
            />
          </div>

          <div className="rv-scroll">
            {total === 0 ? (
              <p className="empty">Drop files on the widget and they'll show up here.</p>
            ) : visible.length === 0 ? (
              <p className="empty">Nothing is moving to this folder.</p>
            ) : (
              <ul className="dv-list">
                {visible.map((item) => {
                  const isPreview = previewItem?.path === item.path;
                  return (
                    <li key={item.path} className={isPreview ? "dv-row on" : "dv-row"}>
                      <input
                        type="checkbox"
                        className="dv-check"
                        checked={selected.has(item.path)}
                        onChange={() => onToggle(item.path)}
                        aria-label={`Select ${item.name}`}
                      />
                      <button
                        className="dv-rowmain"
                        title={item.path}
                        aria-current={isPreview ? "true" : undefined}
                        onClick={() => setPreviewPath(item.path)}
                      >
                        <FileGlyph glyph={glyphOf(item)} size="sm" />
                        <span className="dv-rname">{item.name}</span>
                        <span className="dv-rmeta">{metaOf(item)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="rv-panel dv-prev" aria-label="Preview">
          <div className="rv-ph">
            <h2>Preview</h2>
          </div>
          {previewItem ? (
            <div className="dv-prev-body">
              <Thumb key={previewItem.path} item={previewItem} size="lg" />
              <h3 className="dv-prev-name" title={previewItem.path}>
                {previewItem.name}
              </h3>
              <p className="dv-prev-meta">
                {[
                  previewItem.kind === "folder" ? "Folder" : getExtension(previewItem.name).toUpperCase() || "File",
                  info.size[previewItem.path] != null ? formatSize(info.size[previewItem.path]) : null,
                  whenOf(previewItem),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="dv-prev-meta">Now in {parentName(previewItem.path)}</p>
              <div className="dv-prev-dest">
                <span>Goes to</span>
                <CategoryPicker
                  value={previewItem.category}
                  onChange={(c) => onChangeCategory([previewItem.path], c)}
                />
              </div>
              <button
                className="rv-dd"
                title="Remove from the list. The file itself isn't touched."
                onClick={() => onSkip([previewItem.path])}
              >
                Skip this file
              </button>
            </div>
          ) : (
            <p className="empty">Click a file to see what it is.</p>
          )}
        </section>
      </div>

      <footer className="rv-foot">
        {picked === 0 ? (
          <span className="dv-footnote">Tick files to move or skip several at once.</span>
        ) : (
          <div className="rv-selbar">
            <b>{picked} selected</b>
            <Dropdown<Category | "">
              label="Move to"
              hideValue
              value=""
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
              onChange={(c) => {
                if (c === "") return;
                onChangeCategory(selectedPaths, c);
                onClearSelection();
              }}
              icon={
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                </svg>
              }
            />
            <button
              className="rv-dd"
              title="Remove from the list. The files themselves aren't touched."
              onClick={() => onSkip(selectedPaths)}
            >
              Skip
            </button>
            <button className="rv-dd" onClick={onClearSelection}>
              Clear
            </button>
          </div>
        )}
        <button className="rv-go" disabled={total === 0} onClick={onOrganize}>
          {picked > 0 ? `Organize ${picked} selected →` : "Organize files →"}
        </button>
      </footer>
    </main>
  );
}

export default Dashboard;