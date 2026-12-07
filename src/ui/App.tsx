import { useEffect, type ReactNode } from "react";
import { ReviewPage } from "./components/ReviewPage";
import { SetupPage } from "./components/SetupPage";
import { StatsPage } from "./components/StatsPage";
import { TradingPage, TradingTopBar } from "./components/TradingPage";
import { useStore, type Tab } from "./store";
import "./App.css";

const PAGES: Record<Tab, () => ReactNode> = { trading: TradingPage, review: ReviewPage, stats: StatsPage, challenge: SetupPage };
const LABELS: Record<Tab, string> = { trading: "交易", review: "檢討", stats: "統計", challenge: "考核" };
const FIELD = "input, select, textarea";

// e.code 不受注音等輸入法與 Shift 影響。
const SHORTCUTS: Record<string, () => void> = {
  Space: () => {
    const st = useStore.getState();
    if (st.phase.kind === "playing") st.pause();
    else st.play();
  },
  KeyB: () => useStore.getState().place(1),
  KeyS: () => useStore.getState().place(-1),
  KeyF: () => useStore.getState().flatten(),
  ArrowRight: () => useStore.getState().nextBar(),
};

function onKey(e: KeyboardEvent) {
  const el = document.activeElement;
  if (el instanceof HTMLElement && el.matches(FIELD)) {
    if (e.key === "Escape") el.blur();
    return;
  }
  const run = SHORTCUTS[e.code];
  if (!run || e.ctrlKey || e.metaKey || e.altKey || (e.repeat && e.code !== "ArrowRight")) return;
  e.preventDefault(); // 焦點在按鈕上時，空白鍵不要同時按下那顆按鈕
  run();
}

export function App() {
  const tab = useStore((s) => s.tab);
  useEffect(() => {
    void useStore.getState().init();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const Page = PAGES[tab];
  return (
    <>
      <TradingTopBar />
      <main role="tabpanel" aria-label={LABELS[tab]}>
        <Page />
      </main>
    </>
  );
}
