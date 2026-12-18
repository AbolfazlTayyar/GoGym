import { useSyncExternalStore } from "react";
import type { createBrowserRouter } from "react-router";
import { Guide } from "./Guide";
import { isGuideState } from "./state";

type Router = ReturnType<typeof createBrowserRouter>;

// Beside the app's router, not inside it: the guide's screens have a router of their own.
export function GuideRoot({ router }: { router: Router }) {
  const open = useSyncExternalStore(router.subscribe, () =>
    isGuideState(router.state.location.state),
  );
  return open ? <Guide onClose={() => void router.navigate(-1)} /> : null;
}
