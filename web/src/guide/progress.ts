// How far a coach got through the hints, kept on this phone (docs/adr/0045).
export type Progress = { done: string[]; off: boolean };

const storageKey = (coachId: string) => `gogym.hints.${coachId}`;

// Null when nothing is saved yet. With storage blocked or broken the hints stay away, rather than
// coming back on every visit.
export function loadProgress(coachId: string): Progress | null | "unavailable" {
  try {
    const saved = localStorage.getItem(storageKey(coachId));
    if (saved === null) return null;
    const { done, off } = JSON.parse(saved) as Progress;
    return Array.isArray(done) ? { done, off: off === true } : "unavailable";
  } catch {
    return "unavailable";
  }
}

export function saveProgress(coachId: string, progress: Progress) {
  try {
    localStorage.setItem(storageKey(coachId), JSON.stringify(progress));
  } catch {
    // The hint shows again next time, which is harmless.
  }
}
