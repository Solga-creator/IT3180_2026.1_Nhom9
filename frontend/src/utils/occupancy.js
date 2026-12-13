/** Active residents per room, excluding anyone whose current status is "Chuyển đi". */
export function summarizeRooms(residents = []) {
  const stats = new Map();
  for (const r of residents) {
    if (r.currentStatus === "Chuyển đi") continue;
    const key = String(r.roomNumber || "");
    const entry = stats.get(key) || { people: 0, permanent: 0 };
    entry.people += 1;
    if (r.currentStatus === "Thường trú" || r.currentStatus === "Chuyển đến") {
      entry.permanent += 1;
    }
    stats.set(key, entry);
  }
  return stats;
}

/** occupied = has a permanent member, temp = only Tạm trú/Tạm vắng, vacant = nobody. */
export function unitToneFor(stats, roomNumber) {
  const s = stats.get(String(roomNumber));
  if (!s || s.people === 0) return "vacant";
  return s.permanent > 0 ? "occupied" : "temp";
}
