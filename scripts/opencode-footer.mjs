import { Show, createComponent, createSignal } from "solid-js";
import { createElement, effect, insert, setProp } from "@opentui/solid";
import { readMemoryStatus, watchMemoryStatus } from "../core/mem-status-live.mjs";

function resolveColor(context, snap) {
  return context?.theme?.text?.feedback?.[snap.semantic]?.base ?? snap.hex;
}

export default {
  id: "memhole.footer",
  setup(context) {
    if (typeof context?.ui?.slot !== "function") return;
    const [snap, setSnap] = createSignal(readMemoryStatus());
    let watcher = null;

    const renderBadge = () =>
      createComponent(Show, {
        get when() {
          return snap();
        },
        children: () => {
          const el = createElement("text");
          setProp(el, "wrapMode", "none");
          setProp(el, "flexShrink", 0);
          insert(el, () => snap()?.text ?? "");
          effect(() => {
            const cur = snap();
            if (cur) setProp(el, "fg", resolveColor(context, cur));
          });
          return el;
        },
      });

    let unsubPrompt;
    let unsubHome;
    let unsubData;
    try {
      unsubPrompt = context.ui.slot({ append: "prompt.footer", render: renderBadge });
      unsubHome = context.ui.slot({ append: "home.footer.status", render: renderBadge });
      unsubData =
        typeof context.data?.listen === "function"
          ? context.data.listen((ev) => {
              const type = ev?.details?.type ?? ev?.type;
              if (type === "session.idle" || type === "session.status" || type === "session.execution.succeeded") {
                watcher?.burst();
              }
            })
          : undefined;
      watcher = watchMemoryStatus(setSnap);
    } catch (err) {
      watcher?.stop();
      if (typeof unsubData === "function") try { unsubData(); } catch {}
      if (typeof unsubHome === "function") try { unsubHome(); } catch {}
      if (typeof unsubPrompt === "function") try { unsubPrompt(); } catch {}
      throw err;
    }

    return () => {
      watcher?.stop();
      watcher = null;
      if (typeof unsubData === "function") unsubData();
      if (typeof unsubPrompt === "function") unsubPrompt();
      if (typeof unsubHome === "function") unsubHome();
    };
  },
};
