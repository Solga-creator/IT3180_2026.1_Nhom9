import { getStatusMeta } from "../../utils/format.js";

export function StatusBadge({ status, label, tone, className = "" }) {
  const meta = getStatusMeta(status);
  const resolvedTone = tone || meta.tone;
  const resolvedLabel = label ?? meta.label;

  return (
    <span
      className={`status-badge tone-${resolvedTone}${className ? ` ${className}` : ""}`}
    >
      <span className="status-dot" aria-hidden="true" />
      <span>{resolvedLabel}</span>
    </span>
  );
}
