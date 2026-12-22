// The island in a plain browser with made-up live data (reminders, now
// playing, meeting, shelf…), for screenshots. Not shipped in the app.
//   npx vite --port 1437 --strictPort   →   http://localhost:1437/dev/demo.html
type Handler = (e: { event: string; id: number; payload: unknown }) => void;
const listeners = new Map<string, Handler[]>();
const emit = (event: string, payload: unknown) => {
  for (const h of listeners.get(event) ?? []) h({ event, id: 0, payload });
};
const q = new URLSearchParams(location.search);
const now = Date.now();
const min = 60_000;
let settings: Record<string, unknown> = {
  language: "en",
  leftWidgets: (q.get("left") ?? "reminder").split(","),
  rightWidgets: (q.get("right") ?? "media").split(","),
  showClock: q.has("clock"),
};
const reminders = [
  { id: 1, text: "Essay due", due: now + 2 * 24 * 60 * min + 5 * 60 * min, fired: false, deadline: true },
  { id: 2, text: "Call Sam", due: now + 42 * min, fired: false, deadline: false },
  { id: 3, text: "Pay rent", due: now + 3 * 24 * 60 * min, fired: false, deadline: false },
];
const media = { title: "Slow Morning", artist: "Juniper Lane", app: "Music", playing: true, art: null };
const glance = { cpu: 0.18, ramUsed: 9.4e9, ramTotal: 16e9, battery: { percent: 0.76, charging: false }, netDown: 1.2e6, netUp: 9e4 };
const meeting = { title: "Design review", start: now + 12 * min, end: now + 42 * min, link: "https://example.com", location: "" };
const shelf = [
  ["holiday-photo.jpg", "jpg"], ["receipts.pdf", "pdf"], ["clip.gif", "gif"], ["notes.md", "md"],
  ["project.zip", "zip"], ["scan-2.png", "png"], ["podcast.mp3", "mp3"],
].map(([name, ext], i) => ({ name, isDir: false, size: 1e5 * (i + 3), modified: now - i * 3600_000, ext }));
const devservers = [
  { port: 5173, pid: 4120, process: "node", url: "http://localhost:5173" },
  { port: 8000, pid: 6624, process: "python", url: "http://localhost:8000" },
];

// A painted stand-in for a photo's thumbnail (a sky, hills and a sun).
const PALETTES: Record<string, [string, string, string]> = {
  "holiday-photo.jpg": ["#f7b267", "#f4845f", "#2d6a4f"],
  "scan-2.png": ["#e9ecef", "#dee2e6", "#adb5bd"],
  "clip.gif": ["#4cc9f0", "#4361ee", "#3a0ca3"],
};
function thumb(name: string): string | null {
  const p = PALETTES[name];
  if (!p) return null;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, p[0]); sky.addColorStop(1, p[1]);
  g.fillStyle = sky; g.fillRect(0, 0, 256, 256);
  if (name.startsWith("scan")) {
    g.fillStyle = "#fff"; g.fillRect(40, 24, 176, 208);
    g.fillStyle = "#ced4da";
    for (let y = 56; y < 210; y += 18) g.fillRect(60, y, y % 36 ? 136 : 100, 6);
    return c.toDataURL();
  }
  g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(180, 80, 28, 0, 7); g.fill();
  g.fillStyle = p[2]; g.beginPath(); g.moveTo(0, 190); g.quadraticCurveTo(90, 120, 170, 180);
  g.quadraticCurveTo(220, 150, 256, 170); g.lineTo(256, 256); g.lineTo(0, 256); g.fill();
  return c.toDataURL();
}

(window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {
  transformCallback: (cb: unknown) => cb,
  invoke: async (cmd: string, args: Record<string, unknown> = {}) => {
    switch (cmd) {
      case "plugin:event|listen":
        listeners.set(args.event as string, [...(listeners.get(args.event as string) ?? []), args.handler as Handler]);
        return listeners.size;
      case "plugin:event|unlisten": return null;
      case "boot":
        return { settings, version: "0.1.2", screen: { x: 0, y: 0, width: innerWidth, height: innerHeight, scale: 1 }, cursorPoll: false };
      case "save_settings": settings = args.settings as Record<string, unknown>; return null;
      case "reminders_list": return reminders;
      case "media_now": return media;
      case "shelf_list": return shelf;
      case "shelf_thumb": return thumb(args.name as string);
      case "devservers_now": return devservers;
      case "privacy_now": return { mic: [], camera: [] };
      case "workspace_info": return { dir: "C:\Users\you\Pod Shelf", isDefault: true };
      case "hub_shown": return true;
      case "clipboard_text": return '{"user":"sam","id":42,"tags":["a","b"]}';
      default: return null;
    }
  },
};

await import("../src/main");
await new Promise((r) => setTimeout(r, 400));
emit("reminders-changed", reminders);
emit("media", media);
emit("system-glance", glance);
emit("next-meeting", meeting);
emit("shelf-changed", shelf);
emit("dev-servers", devservers);
(window as unknown as { podDev: unknown }).podDev = {
  emit, listeners, reminders, media, glance, meeting, shelf,
  download: () => emit("download-new", { path: "C:\Users\you\Downloads\invoice-march.pdf", name: "invoice-march.pdf", size: 284_000 }),
  privacy: () => emit("privacy", { mic: ["Teams"], camera: ["Teams"] }),
};

// ?show=<shortcut action> (openShelf, smartClipboard, toggleIsland…) and
// &tab=<shelf|reminders|notes|tools>: put the island in that state for a capture.
const show = q.get("show");
if (show) {
  await new Promise((r) => setTimeout(r, Number(q.get("after") ?? 7000)));
  if (q.has("download")) (window as any).podDev.download();
  if (q.has("privacy")) (window as any).podDev.privacy();
  if (show !== "none") emit("shortcut", show);
  const tab = q.get("tab");
  if (tab) {
    await new Promise((r) => setTimeout(r, 600));
    const btn = [...document.querySelectorAll<HTMLElement>("[data-tab], button")].find(
      (b) => b.dataset.tab === tab || b.getAttribute("aria-label")?.toLowerCase().includes(tab),
    );
    btn?.click();
  }
}
