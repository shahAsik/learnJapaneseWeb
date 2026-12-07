export function escapeHtml(s) {
  return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function shuffleArr(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function matchScope(lesson, scope) {
  if (scope === "all") return true;
  if (scope.startsWith("L")) return lesson === parseInt(scope.slice(1), 10);
  const parts = scope.split("-").map(Number);
  if (parts.length === 2) return lesson >= parts[0] && lesson <= parts[1];
  return true;
}

export function formatMMSS(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
