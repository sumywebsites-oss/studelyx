const KEY = "studyflow-seen-features-v1";

function readSeen() {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]); }
  catch { return new Set<string>(); }
}

export function isFeatureNew(id: string) { return !readSeen().has(id); }

export function markFeatureSeen(id: string) {
  const seen = readSeen();
  seen.add(id);
  localStorage.setItem(KEY, JSON.stringify([...seen]));
  window.dispatchEvent(new CustomEvent("studyflow-feature-seen", { detail: id }));
}
