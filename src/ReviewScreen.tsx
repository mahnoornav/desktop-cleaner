import { useEffect, useState } from "react";
import { desktopDir } from "@tauri-apps/api/path";
import { invoke } from "@tauri-apps/api/core";
import { planMoves } from "./plan";
import {
  CATEGORIES,
  type Category,
  type FileItem,
  type MoveOutcome,
  type PlannedMove,
  type ReportEntry,
} from "./types";
import { FOLDER_COLOR, FolderIcon } from "./ui";
import idleImg from "./assets/idle-clean.png";
import eatingImg from "./assets/eating-clean.png";
import happyImg from "./assets/happy.png";
import "./App.css";
import "./Review.css";

interface Props {
  items: FileItem[];
  onBack: () => void;
  onDone: (report: ReportEntry[]) => void;
}

// ---------- The "All done" report ----------
function describe(outcome: MoveOutcome): string {
  switch (outcome.status) {
    case "moved":
      return `Moved to ${outcome.to}`;
    case "already-there":
      return "Already in the right folder";
    case "exists":
      return "A file with that name is already there, so nothing was changed";
    case "failed":
      return outcome.reason;
  }
}

function Group({ title, entries }: { title: string; entries: ReportEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <section>
      <h2 className="group">
        {title} ({entries.length})
      </h2>
      <ul className="queue">
        {entries.map((e) => (
          <li key={e.item.path} className="row">
            <span className="name" title={e.item.path}>
              {e.item.name}
            </span>
            <span className="status">{describe(e.outcome)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// How many file names to show per folder before "+ n more"
const NAMES_SHOWN = 8;

function ReviewScreen({ items, onBack, onDone }: Props) {
  const [baseDir, setBaseDir] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<ReportEntry[] | null>(null);

  useEffect(() => {
    desktopDir().then(setBaseDir);
  }, []);

  if (baseDir === null) {
    return (
      <main className="app review">
        <p className="sub">Loading...</p>
      </main>
    );
  }

  if (report) {
    const moved = report.filter((e) => e.outcome.status === "moved");
    const skipped = report.filter(
      (e) => e.outcome.status === "already-there" || e.outcome.status === "exists",
    );
    const failed = report.filter((e) => e.outcome.status === "failed");
    return (
      <main className="app review">
        <header className="rv-head">
          <div className="rv-kirby">
            <p className="rv-bubble">Yum!</p>
            <img src={happyImg} alt="" draggable={false} />
          </div>
          <div className="rv-title">
            <h1>All done!</h1>
            <p>
              {moved.length} moved, {skipped.length} skipped, {failed.length} failed. Skipped or failed items stay
              in your list.
            </p>
          </div>
        </header>
        <div className="rv-body one">
          <section className="rv-panel">
            <div className="rv-scroll">
              <Group title="Moved" entries={moved} />
              <Group title="Skipped" entries={skipped} />
              <Group title="Failed" entries={failed} />
            </div>
          </section>
        </div>
        <footer className="rv-foot">
          <span />
          <button className="rv-go" onClick={() => onDone(report)}>
            Done
          </button>
        </footer>
      </main>
    );
  }

  const plan = planMoves(items, baseDir);
  const clashes = plan.filter((m) => m.status === "name-clash").length;
  const toMove = plan.filter((m) => m.status === "ok").length;
  const alreadyThere = plan.filter((m) => m.status === "already-there").length;
  const canConfirm = clashes === 0 && toMove > 0 && !running;

  const byCat = Object.fromEntries(
    CATEGORIES.map((c) => [c, plan.filter((m) => m.item.category === c)]),
  ) as Record<Category, PlannedMove[]>;
  const folders = CATEGORIES.filter((c) => byCat[c].length > 0);

  async function confirm() {
    setRunning(true);
    const entries: ReportEntry[] = [];
    for (const move of plan) {
      let outcome: MoveOutcome;
      if (move.status === "already-there") {
        outcome = { status: "already-there" };
      } else if (move.status === "name-clash") {
        outcome = { status: "failed", reason: "Name clash in this batch" };
      } else {
        try {
          outcome = await invoke<MoveOutcome>("move_item", {
            source: move.item.path,
            destFolder: move.destinationFolder,
          });
        } catch (e) {
          outcome = { status: "failed", reason: String(e) };
        }
      }
      entries.push({ item: move.item, outcome });
    }
    setReport(entries);
    setRunning(false);
  }

  const bubble = running ? "Munch munch!" : clashes > 0 ? "Heads up!" : toMove === 0 ? "Already tidy!" : "Ready?";

  return (
    <main className="app review">
      <header className="rv-head">
        <div className="rv-kirby">
          <p className="rv-bubble">{bubble}</p>
          <img src={running ? eatingImg : idleImg} alt="" draggable={false} />
        </div>
        <div className="rv-title">
          <h1>Ready to organize?</h1>
          <p>
            {toMove} file{toMove === 1 ? "" : "s"} will move into {folders.length} folder
            {folders.length === 1 ? "" : "s"}
            {alreadyThere > 0 ? `, and ${alreadyThere} ${alreadyThere === 1 ? "is" : "are"} already in place` : ""}.
            Nothing gets overwritten.
          </p>
        </div>
      </header>

      {clashes > 0 && (
        <p className="warn-text rv-warn">
          {clashes} file{clashes === 1 ? "" : "s"} would end up with the same name in the same folder. Go back and
          skip or change one so nothing gets overwritten.
        </p>
      )}

      <div className="rv-body one">
        <section className="rv-panel" aria-label="What will move">
          <div className="rv-scroll">
            {folders.map((c) => {
              const list = byCat[c];
              const color = FOLDER_COLOR[c];
              return (
                <section key={c} className="rv-sum">
                  <FolderIcon bg={color.bg} fg={color.fg} />
                  <div className="rv-sum-body">
                    <h3>
                      {c} <span>· {list.length} file{list.length === 1 ? "" : "s"}</span>
                    </h3>
                    <p className="rv-tags">
                      {list.slice(0, NAMES_SHOWN).map((m) => (
                        <span
                          key={m.item.path}
                          className={
                            m.status === "name-clash" ? "rv-tag bad" : m.status === "already-there" ? "rv-tag quiet" : "rv-tag"
                          }
                          title={m.item.path}
                        >
                          {m.item.name}
                        </span>
                      ))}
                      {list.length > NAMES_SHOWN && (
                        <span className="rv-tag quiet">+ {list.length - NAMES_SHOWN} more</span>
                      )}
                    </p>
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      </div>

      <footer className="rv-foot">
        <button className="rv-back" onClick={onBack} disabled={running}>
          ← Go back
        </button>
        <button className="rv-go" disabled={!canConfirm} onClick={confirm}>
          {running ? "Moving..." : `Yes, organize ${toMove} file${toMove === 1 ? "" : "s"} →`}
        </button>
      </footer>
    </main>
  );
}

export default ReviewScreen;