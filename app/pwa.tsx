"use client";

import { useEffect, useState } from "react";

const DISMISS_KEY = "hangout-pwa-dismiss";

type PromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function standalone() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches
  );
}

function iosDevice() {
  const ua = window.navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  return ios && !("MSStream" in window);
}

export function PwaShell() {
  const [mode, setMode] = useState<"hidden" | "install" | "ios">("hidden");
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      if (standalone()) return;
      try {
        if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
      } catch {
        /* ignore */
      }
      setPrompt(event as PromptEvent);
      setMode("install");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }

    if (!standalone()) {
      try {
        if (window.localStorage.getItem(DISMISS_KEY) !== "1" && iosDevice()) setMode("ios");
      } catch {
        if (iosDevice()) setMode("ios");
      }
    }

    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (mode === "hidden") return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setMode("hidden");
    setPrompt(null);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3">
      <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-white/95 px-4 py-2 text-sm text-[#1e3328] shadow-sm">
        <p className="min-w-0 flex-1 leading-snug">
          {mode === "ios" ? (
            <>
              Install on iPhone or iPad: tap Share
              <span aria-hidden> ⎋ </span>
              then Add to Home Screen
              <span aria-hidden> ➕</span>
            </>
          ) : (
            "Install Hangout to use it like an app on this device."
          )}
        </p>
        {mode === "install" && prompt && (
          <button
            type="button"
            className="min-h-9 shrink-0 rounded-full bg-[#1e3328] px-3 font-semibold text-[#f7f1e4]"
            onClick={async () => {
              await prompt.prompt();
              const choice = await prompt.userChoice;
              if (choice.outcome === "accepted") dismiss();
            }}
          >
            Install
          </button>
        )}
        <button type="button" className="min-h-9 shrink-0 font-semibold opacity-70" onClick={dismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}
