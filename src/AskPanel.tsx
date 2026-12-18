import { useState } from "react";

async function call(path: string, body?: object) {
  const res = await fetch(`http://127.0.0.1:8766/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-munch": "1" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Error ${res.status}. Check the AI Terminal window.`);
  return res.json();
}

const box = { position: "fixed", right: 18, bottom: 18, zIndex: 40, width: 320 } as const;

export default function AskPanel() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<string>) {
    setBusy(true);
    setAnswer("Thinking...");
    try {
      setAnswer(await task());
    } catch (e) {
      setAnswer(String(e));
    }
    setBusy(false);
  }

  const ask = () => run(async () => (await call("ask", { question })).answer);
  const index = () =>
    run(async () => {
      const r = await call("index");
      return `Indexed ${r.files} files (${r.skipped} skipped).`;
    });

  if (!open) {
    return (
      <button style={{ ...box, width: "auto" }} onClick={() => setOpen(true)}>
        Ask Munch
      </button>
    );
  }

  return (
    <aside
      style={{ ...box, background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)", borderRadius: 16, padding: 14 }}
    >
      <button onClick={() => setOpen(false)}>Close</button>{" "}
      <button onClick={index} disabled={busy}>Index School Documents</button>
      <input
        style={{ width: "100%", boxSizing: "border-box", margin: "10px 0" }}
        value={question}
        placeholder="Ask about your school files"
        onChange={(e) => setQuestion(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && question.trim() && !busy && ask()}
      />
      <p style={{ whiteSpace: "pre-wrap", maxHeight: 240, overflow: "auto" }}>{answer}</p>
    </aside>
  );
}
