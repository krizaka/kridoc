import { useSyncExternalStore } from "react";

import type { RecordingTheme } from "./recordings";

const subscribe = (notify: () => void) => {
  const watch = new MutationObserver(notify);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => watch.disconnect();
};
const drawn = (): RecordingTheme => (document.documentElement.classList.contains("light") ? "light" : "dark");

/**
 * The theme on screen: `useTheme()` of @krizaka/ui gives the one chosen, which may be « the system's » (krizaka-internal#8032, G13).
 * Read from the class the library sets on the root; the server, which cannot know it, says light.
 */
export const useDrawnTheme = (): RecordingTheme => useSyncExternalStore(subscribe, drawn, () => "light");
