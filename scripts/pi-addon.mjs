import { spawn, spawnSync } from "node:child_process";
import { watchMemoryStatus } from "../core/mem-status-live.mjs";
import { useFirstText } from "../core/use-first.mjs";

const USE_FIRST = useFirstText({ whenAvailable: true });

function index() {
  let ok = true;
  try {
    if (process.platform === "win32") {
      const r = spawnSync('start "" /b memhole index', { shell: true, stdio: "ignore", windowsHide: true, timeout: 5000 });
      ok = !r.error && r.status === 0;
    } else {
      const c = spawn("memhole", ["index"], { detached: true, stdio: "ignore" });
      c.on("error", () => { ok = false; });
      c.unref();
    }
  } catch { ok = false; }
  return () => ok;
}

function paint(theme, snap) {
  if (!snap) return undefined;
  return typeof theme?.fg === "function" ? theme.fg(snap.semantic, snap.text) : snap.text;
}

export default function (pi) {
  let watcher = null;

  const stopWatcher = () => {
    if (watcher) {
      watcher.stop();
      watcher = null;
    }
  };

  pi.on("before_agent_start", (event) => {
    const opts = event?.systemPromptOptions;
    if (opts && typeof opts === "object") {
      if (typeof opts.forceSystemPrompt === "string") {
        if (!opts.forceSystemPrompt.includes(USE_FIRST)) {
          opts.forceSystemPrompt = opts.forceSystemPrompt
            ? opts.forceSystemPrompt + "\n\n" + USE_FIRST
            : USE_FIRST;
        }
        return;
      }
      if (opts.sections && typeof opts.sections === "object") {
        opts.sections.memhole = USE_FIRST;
        return;
      }
    }
    const base = typeof event?.systemPrompt === "string" ? event.systemPrompt : "";
    if (base.includes(USE_FIRST)) return;
    return { systemPrompt: base ? base + "\n\n" + USE_FIRST : USE_FIRST };
  });

  pi.on("session_start", (_event, ctx) => {
    stopWatcher();
    if (!ctx?.hasUI || typeof ctx?.ui?.setStatus !== "function") return;
    watcher = watchMemoryStatus((snap) => {
      try { ctx.ui.setStatus("memhole", paint(ctx.ui.theme, snap)); } catch {}
    });
  });

  pi.on("agent_settled", () => {
    index();
    watcher?.burst();
  });

  pi.on("session_shutdown", (_event, ctx) => {
    stopWatcher();
    if (ctx?.hasUI && typeof ctx?.ui?.setStatus === "function") {
      try { ctx.ui.setStatus("memhole", undefined); } catch {}
    }
  });
}
