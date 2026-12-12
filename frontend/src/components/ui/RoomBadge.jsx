export function RoomBadge({ roomNumber, className = "" }) {
  return (
    <span className={className ? `room-badge ${className}` : "room-badge"}>
      {String(roomNumber ?? "—")}
    </span>
  );
}
