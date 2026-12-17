// CALL LOCAL PYTHON BACKEND
export async function invoke<T>(command: string, args: object = {}): Promise<T> {
  const res = await fetch(`http://127.0.0.1:8765/${command}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-token": import.meta.env.VITE_MUNCH_TOKEN,
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${command} failed (${res.status})`);
  return res.json();
}