import { paths } from "./paths";

export const msgCopyFailed = "کپی نشد.";
export const msgLinkCopied = "لینک کپی شد";

// The link the athlete opens: this app's own origin, so dev on the LAN and production both work.
export function sharedPlanURL(token: string): string {
  return location.origin + paths.sharedPlan(token);
}
