import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { emit, listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { makeFileItem } from "./categorize";
import { parseQueue, serializeQueue } from "./queueStorage";
import type { Category, FileItem, PathKind, ReportEntry } from "./types";
import Dashboard from "./Dashboard";
import AskPanel from "./AskPanel";
import ReviewScreen from "./ReviewScreen";
import "./App.css";

// The side rail: two icons, and a small label appears on hover or keyboard focus.
// It sits outside the screens, so it shows on the review screen too.
function SideRail({
  view,
  onCollected,
  onReview,
}: {
  view: "queue" | "review";
  onCollected: () => void;
  onReview: () => void;
}) {
  return (
    <nav className="rail" aria-label="Sections">
      <button
        className={view === "queue" ? "rail-btn on" : "rail-btn"}
        aria-current={view === "queue" ? "page" : undefined}
        onClick={onCollected}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10" />
        </svg>
        <span>Collected</span>
      </button>
      <button
        className={view === "review" ? "rail-btn on" : "rail-btn"}
        aria-current={view === "review" ? "page" : undefined}
        onClick={onReview}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span>Review</span>
      </button>
    </nav>
  );
}

function MainApp() {
  const [queue, setQueue] = useState<FileItem[]>([]);
  // Paths the person has ticked. If any are ticked, only those get organized.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [view, setView] = useState<"queue" | "review">("queue");
  // The files the confirmation screen is about (fixed when review starts)
  const [reviewItems, setReviewItems] = useState<FileItem[]>([]);
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);

  // Hide instead of closing, so the widget can reopen this window
  useEffect(() => {
    const win = getCurrentWindow();
    const unlistenPromise = win.onCloseRequested((event) => {
      event.preventDefault();
      win.hide();
    });
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // Load the saved queue once, when the app starts
  useEffect(() => {
    async function restore() {
      try {
        const json = await invoke<string | null>("load_queue");
        if (json) {
          const saved = parseQueue(json);
          const checked = await Promise.all(
            saved.map(async (item) => ({
              item,
              kind: await invoke<PathKind>("inspect_path", { path: item.path }),
            })),
          );
          const present = checked
            .filter((c) => c.kind === "file" || c.kind === "folder")
            .map((c) => c.item);
          const gone = saved.length - present.length;
          if (gone > 0) {
            setNotice(
              `${gone} item${gone === 1 ? "" : "s"} from last time no longer exist and ${gone === 1 ? "was" : "were"} removed.`,
            );
          }
          setQueue((prev) => {
            const known = new Set(prev.map((i) => i.path));
            return [...present.filter((i) => !known.has(i.path)), ...prev];
          });
        }
        setLoaded(true);
      } catch (e) {
        console.error("Could not load the saved queue:", e);
        setNotice(
          "The saved queue couldn't be loaded, so saving is turned off for this session.",
        );
      }
    }
    restore();
  }, []);

  // Save the queue whenever it changes, but only after loading has finished
  useEffect(() => {
    if (!loaded) return;
    invoke("save_queue", { json: serializeQueue(queue) }).catch((e) =>
      console.error("Could not save the queue:", e),
    );
  }, [queue, loaded]);

  // Collect files dropped on the widget
  useEffect(() => {
    const unlistenPromise = listen<string[]>("files-dropped", async (event) => {
      const results = await Promise.all(
        event.payload.map(async (path) => ({
          path,
          kind: await invoke<PathKind>("inspect_path", { path }),
        })),
      );

      const incoming: FileItem[] = [];
      let unreadable = 0;
      for (const { path, kind } of results) {
        if (kind === "file") {
          incoming.push({ ...makeFileItem(path), kind: "file" });
        } else if (kind === "folder") {
          incoming.push({
            ...makeFileItem(path),
            category: "Needs Review",
            kind: "folder",
          });
        } else {
          unreadable += 1;
        }
      }

      setNotice(
        unreadable > 0
          ? `${unreadable} item${unreadable === 1 ? "" : "s"} couldn't be read and ${unreadable === 1 ? "was" : "were"} skipped.`
          : "",
      );

      setQueue((prev) => {
        const known = new Set(prev.map((item) => item.path));
        const fresh = incoming.filter((item) => !known.has(item.path));
        return [...prev, ...fresh];
      });
    });
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // Tell the widget how many files are in the queue
  useEffect(() => {
    emit("queue-count", queue.length);
  }, [queue]);

  // ---------- Things the dashboard can do ----------
  function toggle(path: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function selectMany(paths: string[], on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      paths.forEach((p) => (on ? next.add(p) : next.delete(p)));
      return next;
    });
  }

  function changeCategory(paths: string[], category: Category) {
    const hit = new Set(paths);
    setQueue((prev) =>
      prev.map((item) => (hit.has(item.path) ? { ...item, category } : item)),
    );
  }

  function skipItems(paths: string[]) {
    const hit = new Set(paths);
    setQueue((prev) => prev.filter((item) => !hit.has(item.path)));
    setSelected((prev) => new Set([...prev].filter((p) => !hit.has(p))));
  }

  // Review organizes what is ticked, or everything if nothing is ticked
  function startReview() {
    const ticked = queue.filter((item) => selected.has(item.path));
    const items = ticked.length > 0 ? ticked : queue;
    if (items.length === 0) {
      setNotice("Nothing to review yet. Drop files on the widget first.");
      setView("queue");
      return;
    }
    setReviewItems(items);
    setView("review");
  }

  function finishRun(report: ReportEntry[]) {
    const finished = new Set(
      report
        .filter(
          (e) =>
            e.outcome.status === "moved" || e.outcome.status === "already-there",
        )
        .map((e) => e.item.path),
    );
    setQueue((prev) => prev.filter((item) => !finished.has(item.path)));
    setSelected((prev) => new Set([...prev].filter((p) => !finished.has(p))));
    setView("queue");
  }

  const rail = (
    <SideRail
      view={view}
      onCollected={() => setView("queue")}
      onReview={startReview}
    />
  );

  if (view === "review") {
    return (
      <>
        {rail}
        <ReviewScreen
          items={reviewItems}
          onBack={() => setView("queue")}
          onDone={finishRun}
        />
      </>
    );
  }

  return (
    <>
      {rail}
      <AskPanel />
      <Dashboard
        queue={queue}
        selected={selected}
        notice={notice}
        onToggle={toggle}
        onSelect={selectMany}
        onClearSelection={() => setSelected(new Set())}
        onChangeCategory={changeCategory}
        onSkip={skipItems}
        onOrganize={startReview}
      />
    </>
  );
}

export default MainApp;
