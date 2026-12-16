import { useAuth } from "../contexts/useAuth.js";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../services/api.js";
import { AddResidentForm, ResidencyStatusForm } from "./ResidentForms.jsx";
import { getBusinessDate } from "../../../shared/businessDate.mjs";
import { Icon } from "../components/ui/Icons.jsx";
import { Avatar, AvatarStack } from "../components/ui/Visuals.jsx";
import { parseFloorInfo } from "../utils/buildingHelpers.js";

const RELATIONSHIPS = [
  "Chủ hộ",
  "Vợ/chồng",
  "Con",
  "Cha/mẹ",
  "Anh/chị/em",
  "Khác",
];

const RESIDENCY_STATUSES = [
  "Thường trú",
  "Tạm trú",
  "Tạm vắng",
  "Chuyển đến",
  "Chuyển đi",
];

function getResidencyTone(status) {
  if (status === "Thường trú") return "positive";
  if (status === "Tạm trú" || status === "Chuyển đến") return "info";
  if (status === "Tạm vắng") return "warning";
  return "neutral";
}

const RELATION_ICONS = {
  "Chủ hộ": { icon: "crown", color: "#f59e0b" },
  "Vợ/chồng": { icon: "heart", color: "#f43f5e" },
  Con: { icon: "graduation", color: "#10b981" },
  "Cha/mẹ": { icon: "user", color: "#64748b" },
  "Anh/chị/em": { icon: "users", color: "#8b5cf6" },
};

const STATUS_CHIP_TONES = {
  "Thường trú": "positive",
  "Tạm trú": "info",
  "Tạm vắng": "warning",
  "Chuyển đến": "info",
  "Chuyển đi": "danger",
};

function maskCccd(cccd) {
  const raw = String(cccd || "");
  if (raw.length < 8) return raw || "Chưa cấp";
  return `${raw.slice(0, 3)}xxx${raw.slice(-4)}`;
}

function daysLeft(endDate, today) {
  if (!endDate) return null;
  const diff = Math.ceil(
    (new Date(`${String(endDate).slice(0, 10)}T00:00:00`) -
      new Date(`${today}T00:00:00`)) /
      86400000,
  );
  return Number.isFinite(diff) && diff >= 0 ? diff : null;
}

function formatDateVN(isoDate) {
  if (!isoDate) return "—";
  const parts = String(isoDate).slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatRangeVN(startDate, endDate) {
  if (!startDate) return "";
  return endDate
    ? `${formatDateVN(startDate)} – ${formatDateVN(endDate)}`
    : `Từ ${formatDateVN(startDate)}`;
}

function buildResidentsQuery({
  search = "",
  apartmentId = "",
  status = "",
  includeHistory = true,
} = {}) {
  const query = new URLSearchParams();
  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) query.set("search", trimmedSearch);
  if (apartmentId) query.set("apartmentId", String(apartmentId));
  if (status && RESIDENCY_STATUSES.includes(status))
    query.set("status", status);
  if (includeHistory === false) query.set("includeHistory", "false");
  return query.size ? `?${query.toString()}` : "";
}

export default function ResidentsPage() {
  const { user } = useAuth();
  const canEdit = ["ADMIN", "BQT"].includes(user.role);
  const today = getBusinessDate();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearch = searchParams.get("search") || "";
  const activeApartmentId = searchParams.get("apartmentId") || "";
  const activeRoomLabel = searchParams.get("room") || "";
  const rawStatus = searchParams.get("status") || "";
  const activeStatus = RESIDENCY_STATUSES.includes(rawStatus) ? rawStatus : "";

  const nameInputRef = useRef(null);
  const apartmentsSeqRef = useRef(0);
  const listRequestSeqRef = useRef(0);
  const headCheckSeqRef = useRef(0);
  const addDraftSeqRef = useRef(0);
  const filterKey = `${activeSearch}\u0000${activeApartmentId}\u0000${activeStatus}`;
  const [listRefresh, setListRefresh] = useState(0);
  const loadKey = `${filterKey}\u0000${listRefresh}`;
  const [apartments, setApartments] = useState([]);
  const [listState, setListState] = useState({
    filterKey: "",
    loadedKey: "",
    residents: [],
  });
  const residents =
    listState.filterKey === filterKey ? listState.residents : [];
  const loading = listState.loadedKey !== loadKey;
  const [showAddForm, setShowAddForm] = useState(false);
  const [apartmentId, setApartmentId] = useState(activeApartmentId);
  const [headCheck, setHeadCheck] = useState({
    apartmentId: "",
    status: "idle",
    hasHead: null,
    error: "",
  });
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [cccd, setCccd] = useState("");
  const [relationship, setRelationship] = useState("Chủ hộ");
  const [searchDraft, setSearchDraft] = useState({
    syncedSearch: activeSearch,
    value: activeSearch,
  });
  const searchInput =
    searchDraft.syncedSearch === activeSearch
      ? searchDraft.value
      : activeSearch;
  const [actionFilterKey, setActionFilterKey] = useState(filterKey);
  const isCurrentActionScope = actionFilterKey === filterKey;
  const [rawSelectedResidentId, setSelectedResidentId] = useState(null);
  const selectedResidentId = isCurrentActionScope
    ? rawSelectedResidentId
    : null;
  const [residencyStatus, setResidencyStatus] = useState("Thường trú");
  const [residencyError, setResidencyError] = useState("");
  const [startDate, setStartDate] = useState(getBusinessDate);
  const [endDate, setEndDate] = useState("");
  const [rawEditingResidentId, setEditingResidentId] = useState(null);
  const editingResidentId = isCurrentActionScope ? rawEditingResidentId : null;
  const [editFullName, setEditFullName] = useState("");
  const [editBirthDate, setEditBirthDate] = useState("");
  const [editCccd, setEditCccd] = useState("");
  const [editRelationship, setEditRelationship] = useState("Con");
  const [rawConfirmDeleteId, setConfirmDeleteId] = useState(null);
  const confirmDeleteId = isCurrentActionScope ? rawConfirmDeleteId : null;
  const [rawConfirmHeadPayload, setConfirmHeadPayload] = useState(null);
  const confirmHeadPayload = isCurrentActionScope
    ? rawConfirmHeadPayload
    : null;
  const [deletingId, setDeletingId] = useState(null);
  const [addingResident, setAddingResident] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [exportDraft, setExportDraft] = useState({
    syncedStatus: activeStatus,
    value: activeStatus || "Thường trú",
  });
  const exportStatus =
    exportDraft.syncedStatus === activeStatus
      ? exportDraft.value
      : activeStatus || exportDraft.value;
  const [exporting, setExporting] = useState(false);
  const [focusedRoom, setFocusedRoom] = useState("");
  const [showTools, setShowTools] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);

  async function inspectApartmentHead(targetAptId) {
    const normalizedId = String(targetAptId || "");
    const reqId = ++headCheckSeqRef.current;
    if (!normalizedId) {
      setHeadCheck({
        apartmentId: "",
        status: "idle",
        hasHead: null,
        error: "",
      });
      return;
    }

    setHeadCheck({
      apartmentId: normalizedId,
      status: "loading",
      hasHead: null,
      error: "",
    });

    try {
      const suffix = buildResidentsQuery({
        apartmentId: normalizedId,
        includeHistory: false,
      });
      const data = await api(`/api/residents${suffix}`);
      if (reqId !== headCheckSeqRef.current) return;
      const aptResidents = data.residents || [];
      const activeResidents = aptResidents.filter(
        (r) => r.currentStatus !== "Chuyển đi",
      );
      const hasHead = activeResidents.some(
        (r) =>
          r.relationship === "Chủ hộ" ||
          (r.householdHeadId && Number(r.id) === Number(r.householdHeadId)),
      );
      setHeadCheck({
        apartmentId: normalizedId,
        status: "ready",
        hasHead,
        error: "",
      });
      setRelationship(hasHead ? "Con" : "Chủ hộ");
    } catch (checkError) {
      if (reqId !== headCheckSeqRef.current) return;
      setHeadCheck({
        apartmentId: normalizedId,
        status: "error",
        hasHead: null,
        error:
          checkError.message ||
          "Không thể kiểm tra chủ hộ của căn hộ này. Vui lòng thử lại.",
      });
    }
  }

  function handleApartmentSelect(nextAptId) {
    if (addingResident) return;
    addDraftSeqRef.current += 1;
    const normalizedId = String(nextAptId || "");
    setApartmentId(normalizedId);
    inspectApartmentHead(normalizedId);
  }

  function toggleAddForm() {
    if (addingResident) return;
    const nextOpen = !showAddForm;
    setShowAddForm(nextOpen);
    if (nextOpen) {
      const targetApt = activeApartmentId
        ? String(activeApartmentId)
        : String(apartmentId || "");
      if (targetApt) {
        handleApartmentSelect(targetApt);
      }
    } else {
      addDraftSeqRef.current += 1;
    }
  }

  useEffect(() => {
    if (rawStatus && !activeStatus) {
      const normalized = new URLSearchParams(searchParams);
      normalized.delete("status");
      setSearchParams(normalized, { replace: true });
    }
  }, [rawStatus, activeStatus, searchParams, setSearchParams]);

  useEffect(() => {
    const reqId = ++apartmentsSeqRef.current;
    api("/api/apartments")
      .then((apartmentData) => {
        if (reqId !== apartmentsSeqRef.current) return;
        setApartments(apartmentData.apartments || []);
      })
      .catch((loadError) => {
        if (reqId === apartmentsSeqRef.current) {
          setError((prev) => prev || loadError.message);
        }
      });

    return () => {
      apartmentsSeqRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const reqId = ++listRequestSeqRef.current;
    const suffix = buildResidentsQuery({
      search: activeSearch,
      apartmentId: activeApartmentId,
      status: activeStatus,
    });

    api(`/api/residents${suffix}`)
      .then((residentData) => {
        if (reqId !== listRequestSeqRef.current) return;
        setListState({
          filterKey,
          loadedKey: loadKey,
          residents: residentData.residents || [],
        });
      })
      .catch((loadError) => {
        if (reqId === listRequestSeqRef.current) {
          setError(loadError.message);
          setListState({
            filterKey,
            loadedKey: loadKey,
            residents: [],
          });
        }
      });

    return () => {
      listRequestSeqRef.current += 1;
    };
  }, [
    activeSearch,
    activeApartmentId,
    activeStatus,
    listRefresh,
    filterKey,
    loadKey,
  ]);

  async function onExport(event) {
    event.preventDefault();
    const targetExportStatus = RESIDENCY_STATUSES.includes(exportStatus)
      ? exportStatus
      : "";
    if (!targetExportStatus) {
      setError("Chọn trạng thái cư trú hợp lệ để xuất Excel.");
      return;
    }

    setError("");
    setMessage("");
    setExporting(true);
    try {
      const query = new URLSearchParams({ status: targetExportStatus });
      if (activeSearch.trim()) query.set("search", activeSearch.trim());
      if (activeApartmentId) query.set("apartmentId", activeApartmentId);
      const blob = await api(`/api/residents/export?${query}`, {}, "blob");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `nhan-khau-${targetExportStatus}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const scopeParts = [];
      if (activeApartmentId) {
        scopeParts.push(`Phòng ${activeRoomLabel || activeApartmentId}`);
      }
      if (activeSearch.trim()) {
        scopeParts.push(`tìm "${activeSearch.trim()}"`);
      }
      setMessage(
        `Đã tải danh sách nhân khẩu (${targetExportStatus}${scopeParts.length ? ` · ${scopeParts.join(", ")}` : ""}).`,
      );
    } catch (exportError) {
      setError(exportError.message);
    } finally {
      setExporting(false);
    }
  }

  async function onAddResident(event) {
    event.preventDefault();
    if (
      addingResident ||
      !apartmentId ||
      headCheck.status !== "ready" ||
      headCheck.apartmentId !== String(apartmentId)
    ) {
      setError(
        "Đang xác định chủ hộ của căn hộ hoặc chưa tải được dữ liệu chủ hộ.",
      );
      return;
    }

    const targetAptId = String(apartmentId);
    const draftSeq = addDraftSeqRef.current;
    setError("");
    setMessage("");
    setAddingResident(true);
    setBusy(true);

    try {
      const data = await api("/api/residents", {
        method: "POST",
        body: JSON.stringify({
          apartmentId: targetAptId,
          fullName,
          birthDate,
          cccd,
          relationship,
        }),
      });
      setMessage(
        `Đã thêm ${data.resident.fullName} vào phòng ${data.resident.roomNumber}. Bạn có thể nhập tiếp thành viên khác của phòng này.`,
      );
      if (addDraftSeqRef.current === draftSeq) {
        setFullName("");
        setBirthDate("");
        setCccd("");
        setHeadCheck({
          apartmentId: targetAptId,
          status: "ready",
          hasHead: true,
          error: "",
        });
        setRelationship("Con");
        setTimeout(() => {
          nameInputRef.current?.focus();
        }, 20);
      }
      // Let the effect reload with the current URL, even if this save began before navigation.
      setListRefresh((value) => value + 1);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setAddingResident(false);
      setBusy(false);
    }
  }

  function startEditResident(resident) {
    setActionFilterKey(filterKey);
    setConfirmDeleteId(null);
    setConfirmHeadPayload(null);
    setEditingResidentId(resident.id);
    setEditFullName(resident.fullName);
    setEditBirthDate(resident.birthDate);
    setEditCccd(resident.cccd || "");
    setEditRelationship(resident.relationship);
  }

  async function onSaveResidentEdit(resident) {
    if (resident.relationship !== "Chủ hộ" && editRelationship === "Chủ hộ") {
      setActionFilterKey(filterKey);
      setEditingResidentId(null);
      setConfirmHeadPayload({
        resident,
        fullName: editFullName,
        birthDate: editBirthDate,
        cccd: editCccd,
      });
      return;
    }

    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await api(`/api/residents/${resident.id}`, {
        method: "PUT",
        body: JSON.stringify({
          fullName: editFullName,
          birthDate: editBirthDate,
          cccd: editCccd,
          relationship: editRelationship,
        }),
      });
      setMessage(`Đã cập nhật thông tin nhân khẩu ${data.resident.fullName}.`);
      setEditingResidentId(null);
      setListState((prev) =>
        prev.filterKey === filterKey
          ? {
              ...prev,
              residents: prev.residents.map((item) =>
                item.id === resident.id ? data.resident : item,
              ),
            }
          : prev,
      );
    } catch (editError) {
      setError(editError.message);
    } finally {
      setBusy(false);
    }
  }

  async function onConfirmMakeHead() {
    if (!confirmHeadPayload) return;
    const {
      resident,
      fullName: nextName,
      birthDate: nextBirth,
      cccd: nextCccd,
    } = confirmHeadPayload;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await api(`/api/residents/${resident.id}`, {
        method: "PUT",
        body: JSON.stringify({
          fullName: nextName,
          birthDate: nextBirth,
          cccd: nextCccd,
          relationship: "Chủ hộ",
        }),
      });
      setMessage(
        `Đã chuyển quyền Chủ hộ phòng ${data.resident.roomNumber} sang ${data.resident.fullName}.`,
      );
      setConfirmHeadPayload(null);
      setListRefresh((value) => value + 1);
    } catch (headError) {
      setError(headError.message);
      setConfirmHeadPayload(null);
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteResident(resident) {
    setError("");
    setMessage("");
    setDeletingId(resident.id);
    try {
      await api(`/api/residents/${resident.id}`, { method: "DELETE" });
      setMessage(
        `Đã xóa nhân khẩu ${resident.fullName} (phòng ${resident.roomNumber}).`,
      );
      setConfirmDeleteId(null);
      if (editingResidentId === resident.id) setEditingResidentId(null);
      if (selectedResidentId === resident.id) closeResidencyModal();
      setListState((prev) =>
        prev.filterKey === filterKey
          ? {
              ...prev,
              residents: prev.residents.filter(
                (item) => item.id !== resident.id,
              ),
            }
          : prev,
      );
      if (
        showAddForm &&
        apartmentId &&
        Number(apartmentId) === Number(resident.apartmentId)
      ) {
        inspectApartmentHead(apartmentId);
      }
    } catch (delError) {
      setError(delError.message);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  function onSearch(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const trimmed = searchInput.trim();
    const nextParams = new URLSearchParams();
    if (trimmed) {
      nextParams.set("search", trimmed);
    }
    if (activeApartmentId) {
      nextParams.set("apartmentId", activeApartmentId);
    }
    if (activeRoomLabel) {
      nextParams.set("room", activeRoomLabel);
    }
    if (activeStatus) {
      nextParams.set("status", activeStatus);
    }
    setSearchParams(nextParams);
  }

  function onStatusFilterChange(nextValue) {
    setError("");
    setMessage("");
    const nextStatus = RESIDENCY_STATUSES.includes(nextValue) ? nextValue : "";
    if (nextStatus) {
      setExportDraft({ syncedStatus: nextStatus, value: nextStatus });
    }
    const nextParams = new URLSearchParams();
    if (activeSearch) nextParams.set("search", activeSearch);
    if (activeApartmentId) nextParams.set("apartmentId", activeApartmentId);
    if (activeRoomLabel) nextParams.set("room", activeRoomLabel);
    if (nextStatus) nextParams.set("status", nextStatus);
    setSearchParams(nextParams);
  }

  function clearAllFilters() {
    setError("");
    setMessage("");
    setSearchDraft({ syncedSearch: "", value: "" });
    setSearchParams({});
  }

  function clearApartmentFilter() {
    setError("");
    setMessage("");
    const nextParams = new URLSearchParams();
    if (activeSearch) nextParams.set("search", activeSearch);
    if (activeStatus) nextParams.set("status", activeStatus);
    setSearchParams(nextParams);
  }

  function openResidencyModal(resident) {
    setActionFilterKey(filterKey);
    setSelectedResidentId(resident.id);
    setResidencyStatus(resident.currentStatus || "Thường trú");
    setResidencyError("");
    setStartDate(getBusinessDate());
    setEndDate("");
  }

  function closeResidencyModal() {
    setSelectedResidentId(null);
    setResidencyStatus("Thường trú");
    setResidencyError("");
    setStartDate(getBusinessDate());
    setEndDate("");
  }

  async function onUpdateResidency(event) {
    event.preventDefault();
    setError("");
    setResidencyError("");
    setMessage("");
    setBusy(true);

    try {
      const data = await api(
        `/api/residents/${selectedResidentId}/residency-events`,
        {
          method: "POST",
          body: JSON.stringify({
            status: residencyStatus,
            startDate,
            endDate,
          }),
        },
      );
      const movedOutOfFilter =
        activeStatus && data.resident.currentStatus !== activeStatus;
      setMessage(
        movedOutOfFilter
          ? `Đã ghi nhận biến động cư trú cho ${data.resident.fullName} (trạng thái hiệu lực hiện tại: ${data.resident.currentStatus}).`
          : `Đã ghi nhận biến động cư trú cho ${data.resident.fullName}.`,
      );
      closeResidencyModal();
      if (editingResidentId === data.resident.id) setEditingResidentId(null);
      if (confirmDeleteId === data.resident.id) setConfirmDeleteId(null);
      setListRefresh((value) => value + 1);
    } catch (statusError) {
      setResidencyError(statusError.message);
    } finally {
      setBusy(false);
    }
  }

  const selectedResident = residents.find(
    (resident) => resident.id === selectedResidentId,
  );
  const pendingHeadResident = confirmHeadPayload?.resident || null;
  const currentHeadName = pendingHeadResident
    ? pendingHeadResident.householdHeadName ||
      residents.find(
        (r) =>
          r.householdId === pendingHeadResident.householdId &&
          r.relationship === "Chủ hộ",
      )?.fullName ||
      "Chưa có chủ hộ"
    : "";
  const isCheckingSelectedHead =
    Boolean(apartmentId) &&
    (headCheck.status === "loading" ||
      headCheck.apartmentId !== String(apartmentId));
  const hasHeadCheckError =
    Boolean(apartmentId) &&
    headCheck.status === "error" &&
    headCheck.apartmentId === String(apartmentId);
  const exportScopeParts = [];
  if (activeApartmentId) {
    exportScopeParts.push(`Phòng ${activeRoomLabel || activeApartmentId}`);
  }
  if (activeSearch) {
    exportScopeParts.push(`tìm "${activeSearch}"`);
  }

  const statusBreakdown = RESIDENCY_STATUSES.map((st) => ({
    status: st,
    count: residents.filter((r) => r.currentStatus === st).length,
    tone: getResidencyTone(st),
  }));

  const householdsMap = new Map();
  for (const r of residents) {
    if (
      r.householdStatus === "CLOSED" &&
      activeStatus !== "Chuyển đi" &&
      !activeSearch
    ) {
      continue;
    }
    const room = r.roomNumber || "—";
    const key = r.householdId ? String(r.householdId) : room;
    if (!householdsMap.has(key)) {
      householdsMap.set(key, {
        key,
        roomNumber: room,
        apartmentId: r.apartmentId,
        householdStatus: r.householdStatus || "ACTIVE",
        members: [],
        headName: null,
      });
    }
    const bucket = householdsMap.get(key);
    bucket.members.push(r);
    if (r.relationship === "Chủ hộ" && r.currentStatus !== "Chuyển đi") {
      bucket.headName = r.fullName;
    }
  }
  const householdCards = Array.from(householdsMap.values()).sort(
    (a, b) =>
      String(a.roomNumber).localeCompare(String(b.roomNumber), "vi", {
        numeric: true,
      }) || (a.householdStatus === "CLOSED") - (b.householdStatus === "CLOSED"),
  );

  const focusedHousehold =
    householdCards.find(
      (h) => h.key === focusedRoom || h.roomNumber === focusedRoom,
    ) ||
    householdCards.find(
      (h) => activeRoomLabel && h.roomNumber === activeRoomLabel,
    ) ||
    householdCards[0] ||
    null;
  const focusedApartment = focusedHousehold
    ? apartments.find(
        (a) => String(a.id) === String(focusedHousehold.apartmentId),
      )
    : null;
  const focusedHead = focusedHousehold
    ? focusedHousehold.members.find(
        (m) => m.relationship === "Chủ hộ" && m.currentStatus !== "Chuyển đi",
      ) || null
    : null;
  const focusedActive = focusedHousehold
    ? focusedHousehold.members.filter((m) => m.currentStatus !== "Chuyển đi")
    : [];
  const isPartialView = Boolean(activeStatus || activeSearch);
  const householdTimeline = focusedHousehold
    ? focusedHousehold.members
        .flatMap((m) =>
          (m.residencyHistory || []).map((ev) => ({ ...ev, name: m.fullName })),
        )
        .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))
        .slice(-4)
    : [];

  function renderMemberActions(resident) {
    if (editingResidentId === resident.id) {
      return (
        <span className="row-actions">
          <button
            type="button"
            className="sm"
            disabled={busy}
            onClick={() => onSaveResidentEdit(resident)}
          >
            Lưu
          </button>
          <button
            type="button"
            className="secondary sm"
            onClick={() => setEditingResidentId(null)}
          >
            Hủy
          </button>
        </span>
      );
    }
    if (confirmDeleteId === resident.id) {
      return (
        <span className="row-actions">
          <button
            type="button"
            className="danger sm"
            disabled={deletingId === resident.id}
            onClick={() => onDeleteResident(resident)}
          >
            {deletingId === resident.id ? "Đang xóa…" : "Xác nhận xóa"}
          </button>
          <button
            type="button"
            className="secondary sm"
            onClick={() => setConfirmDeleteId(null)}
          >
            Hủy
          </button>
        </span>
      );
    }
    const canMutate = canEdit && resident.householdStatus !== "CLOSED";
    return (
      <span className="row-actions member-actions">
        <button
          type="button"
          className="link"
          disabled={!canMutate}
          onClick={() => openResidencyModal(resident)}
        >
          <Icon name="refresh" size={13} />
          Đổi cư trú
        </button>
        <button
          type="button"
          className="link"
          disabled={!canMutate}
          onClick={() => startEditResident(resident)}
        >
          <Icon name="edit" size={13} />
          Sửa
        </button>
        <span
          className="more-menu"
          onMouseLeave={() => {
            if (openMenuId === resident.id) setOpenMenuId(null);
          }}
        >
          <button
            type="button"
            className="link"
            aria-expanded={openMenuId === resident.id}
            onClick={() =>
              setOpenMenuId(openMenuId === resident.id ? null : resident.id)
            }
          >
            Thêm ▾
          </button>
          {openMenuId === resident.id && (
            <span className="more-menu-list" role="menu">
              {resident.relationship !== "Chủ hộ" &&
                resident.currentStatus !== "Chuyển đi" && (
                  <button
                    type="button"
                    className="link"
                    disabled={!canMutate || busy}
                    onClick={() => {
                      setOpenMenuId(null);
                      setActionFilterKey(filterKey);
                      setConfirmDeleteId(null);
                      setEditingResidentId(null);
                      setConfirmHeadPayload({
                        resident,
                        fullName: resident.fullName,
                        birthDate: resident.birthDate,
                        cccd: resident.cccd || "",
                      });
                    }}
                  >
                    <Icon name="crown" size={13} />
                    Đặt chủ hộ
                  </button>
                )}
              {resident.currentStatus !== "Chuyển đi" && (
                <button
                  type="button"
                  className="link"
                  disabled={!canMutate}
                  onClick={() =>
                    navigate(
                      `/resident-accounts?residentId=${resident.id}&room=${encodeURIComponent(resident.roomNumber)}`,
                    )
                  }
                >
                  <Icon name="key" size={13} />
                  Cấp tài khoản
                </button>
              )}
              <button
                type="button"
                className="link danger-text"
                disabled={!canMutate}
                onClick={() => {
                  setOpenMenuId(null);
                  setActionFilterKey(filterKey);
                  setConfirmHeadPayload(null);
                  setEditingResidentId(null);
                  setConfirmDeleteId(resident.id);
                }}
              >
                <Icon name="trash" size={13} />
                Xóa nhân khẩu
              </button>
            </span>
          )}
        </span>
      </span>
    );
  }

  return (
    <section>
      <div className="residents-layout">
        <div className="residents-list-col">
          <h1 className="page-title">Hộ và nhân khẩu</h1>
          <p
            className="page-subtitle"
            style={{ marginBottom: "var(--space-5)" }}
          >
            Quản lý {householdCards.length} hộ gia đình · {residents.length}{" "}
            nhân khẩu · Sổ hộ khẩu điện tử
          </p>

          <form className="residents-toolbar" onSubmit={onSearch}>
            <label className="search-field">
              <span className="sr-only">Tìm căn hộ, tên nhân khẩu</span>
              <Icon name="search" size={16} />
              <input
                type="search"
                value={searchInput}
                onChange={(event) =>
                  setSearchDraft({
                    syncedSearch: activeSearch,
                    value: event.target.value,
                  })
                }
                placeholder="Tìm căn hộ, tên chủ hộ…"
                disabled={loading}
              />
            </label>
            <button
              type="button"
              className="secondary icon-only"
              aria-label="Xuất Excel & bộ lọc"
              aria-expanded={showTools}
              onClick={() => setShowTools((v) => !v)}
            >
              <Icon name="filter" size={16} />
            </button>
            {canEdit && (
              <button type="button" className="teal" onClick={toggleAddForm}>
                <Icon name="plus" size={16} />
                <span>Thêm hộ</span>
              </button>
            )}
          </form>

          <div
            className="filter-chips"
            style={{ marginBottom: "var(--space-4)" }}
          >
            <button
              type="button"
              className={`filter-chip${!activeStatus ? " active" : ""}`}
              disabled={loading}
              onClick={() => onStatusFilterChange("")}
            >
              Tất cả
              {!activeStatus && (
                <span className="count">{residents.length}</span>
              )}
            </button>
            {statusBreakdown.map((item) => (
              <button
                key={item.status}
                type="button"
                className={`filter-chip tone-${STATUS_CHIP_TONES[item.status]}${activeStatus === item.status ? " active" : ""}`}
                disabled={loading}
                onClick={() => onStatusFilterChange(item.status)}
              >
                {item.status}
                {(!activeStatus || activeStatus === item.status) && (
                  <span className="count">{item.count}</span>
                )}
              </button>
            ))}
          </div>

          {(activeApartmentId || activeSearch) && (
            <div className="filter-banner">
              <Icon name="filter" size={14} />
              <span>
                {activeApartmentId && (
                  <>
                    Phòng{" "}
                    <strong>{activeRoomLabel || activeApartmentId}</strong>
                  </>
                )}
                {activeApartmentId && activeSearch ? " · " : ""}
                {activeSearch && (
                  <>
                    Tìm <strong>“{activeSearch}”</strong>
                  </>
                )}
              </span>
              {activeApartmentId && (
                <button
                  type="button"
                  className="link"
                  onClick={clearApartmentFilter}
                >
                  Bỏ lọc phòng
                </button>
              )}
              <button
                type="button"
                className="link"
                disabled={loading}
                onClick={clearAllFilters}
              >
                Xóa lọc
              </button>
            </div>
          )}

          {showTools && (
            <form className="tools-pop" onSubmit={onExport}>
              <label>
                Xuất Excel theo trạng thái{" "}
                {exportScopeParts.length > 0
                  ? `(${exportScopeParts.join(" · ")})`
                  : "(toàn bộ danh sách)"}
                <select
                  value={exportStatus}
                  onChange={(event) =>
                    setExportDraft({
                      syncedStatus: activeStatus,
                      value: event.target.value,
                    })
                  }
                  disabled={exporting}
                >
                  {RESIDENCY_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="secondary"
                disabled={exporting || busy || loading}
              >
                <Icon name="download" size={15} />
                <span>{exporting ? "Đang xuất…" : "Xuất Excel"}</span>
              </button>
            </form>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="ok" role="status">
              {message}
            </p>
          )}

          {loading ? (
            <p className="muted">Đang tải danh sách…</p>
          ) : householdCards.length === 0 ? (
            <div className="empty-state">
              <Icon name="users" size={24} />
              <span>Không tìm thấy hộ hoặc nhân khẩu phù hợp.</span>
            </div>
          ) : (
            <div className="doorplate-list">
              {householdCards.map((household) => {
                const apt = apartments.find(
                  (a) => String(a.id) === String(household.apartmentId),
                );
                const head = household.members.find(
                  (m) =>
                    m.relationship === "Chủ hộ" &&
                    m.currentStatus !== "Chuyển đi",
                );
                const shownStatus =
                  head?.currentStatus || household.members[0]?.currentStatus;
                const selected = focusedHousehold?.key === household.key;
                return (
                  <button
                    key={household.key}
                    type="button"
                    className={`doorplate-card lift${selected ? " is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => setFocusedRoom(household.key)}
                  >
                    <span className="metal-plate-wrap" aria-hidden="true">
                      <span className="metal-plate">{household.roomNumber}</span>
                    </span>
                    <span className="doorplate-info">
                      <strong>
                        {household.headName ||
                          household.members[0]?.fullName ||
                          "Chưa có chủ hộ"}
                        {household.headName && (
                          <span className="crown">
                            <Icon name="crown" size={14} />
                          </span>
                        )}
                      </strong>
                      <span className="doorplate-meta">
                        BlueMoon Tower
                        {apt ? ` · ${apt.area} m²` : ""}
                      </span>
                    </span>
                    <span className="doorplate-side">
                      <AvatarStack
                        names={household.members.map((m) => m.fullName)}
                      />
                      {shownStatus && (
                        <span
                          className={`status-pill tone-${getResidencyTone(shownStatus)}`}
                        >
                          {shownStatus}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="card household-panel"
          key={focusedHousehold?.key || "none"}
        >
          {!focusedHousehold ? (
            <div className="empty-state">
              <Icon name="door" size={26} />
              <span>Chọn một hộ ở danh sách bên trái để xem chi tiết.</span>
            </div>
          ) : (
            <>
              <nav className="crumbs" aria-label="Vị trí căn hộ">
                <span>BlueMoon Tower</span>
                <span className="sep">/</span>
                <span>
                  {parseFloorInfo(focusedHousehold.roomNumber)?.label}
                </span>
                <span className="sep">/</span>
                <span>Căn {focusedHousehold.roomNumber}</span>
              </nav>
              <div className="row-between household-head">
                <div>
                  <h2 className="household-title">
                    Hộ gia đình căn {focusedHousehold.roomNumber}
                    {focusedApartment ? ` · ${focusedApartment.area} m²` : ""}
                  </h2>
                  <div className="row-actions">
                    {focusedHead && (
                      <span
                        className={`status-badge tone-${getResidencyTone(focusedHead.currentStatus)}`}
                      >
                        {focusedHead.currentStatus}
                      </span>
                    )}
                    <span className="muted" style={{ fontSize: "0.84rem" }}>
                      {isPartialView
                        ? `${focusedHousehold.members.length} nhân khẩu khớp bộ lọc`
                        : `${focusedActive.length} nhân khẩu đang cư trú`}
                    </span>
                    {isPartialView && focusedHousehold.apartmentId && (
                      <button
                        type="button"
                        className="link"
                        onClick={() =>
                          setSearchParams({
                            apartmentId: String(focusedHousehold.apartmentId),
                            room: String(focusedHousehold.roomNumber),
                          })
                        }
                      >
                        Xem cả hộ
                      </button>
                    )}
                  </div>
                </div>
                <div className="row-actions">
                  {canEdit && focusedHousehold.householdStatus !== "CLOSED" && (
                    <button
                      type="button"
                      className="secondary sm"
                      onClick={() => {
                        if (addingResident) return;
                        setShowAddForm(true);
                        handleApartmentSelect(
                          String(focusedHousehold.apartmentId),
                        );
                      }}
                    >
                      <Icon name="userPlus" size={14} />
                      <span>Thêm thành viên</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="secondary sm"
                    onClick={() =>
                      navigate(
                        `/billing?search=${encodeURIComponent(focusedHousehold.roomNumber)}`,
                      )
                    }
                  >
                    <Icon name="invoice" size={14} />
                    <span>Bảng thu</span>
                  </button>
                </div>
              </div>

              <hr className="divider" />

              <h3 style={{ marginBottom: 2 }}>
                Thành viên hộ gia đình ({focusedHousehold.members.length})
              </h3>
              <p
                className="card-sub"
                style={{ marginBottom: "var(--space-4)" }}
              >
                Cơ cấu nhân khẩu &amp; quan hệ với chủ hộ
              </p>

              <div className="family-grid">
                {focusedHousehold.members.map((resident) => {
                  const rel = RELATION_ICONS[resident.relationship] || {
                    icon: "user",
                    color: "#64748b",
                  };
                  const left =
                    resident.currentStatus === "Tạm vắng"
                      ? daysLeft(resident.statusEndDate, today)
                      : null;
                  const editing = editingResidentId === resident.id;
                  return (
                    <article
                      key={resident.id}
                      className={`family-card lift${resident.currentStatus === "Chuyển đi" ? " is-left" : ""}`}
                    >
                      <div className="family-card-top">
                        <Avatar name={resident.fullName} size={44} />
                        <div className="family-card-body">
                          <span className="family-rel-row">
                            {editing ? (
                              <select
                                aria-label={`Quan hệ với chủ hộ của ${resident.fullName}`}
                                value={editRelationship}
                                onChange={(e) =>
                                  setEditRelationship(e.target.value)
                                }
                              >
                                {RELATIONSHIPS.filter(
                                  (r) =>
                                    r !== "Chủ hộ" ||
                                    resident.currentStatus !== "Chuyển đi" ||
                                    resident.relationship === "Chủ hộ",
                                ).map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <small className="member-relation">
                                <span style={{ color: rel.color }}>
                                  <Icon name={rel.icon} size={13} />
                                </span>
                                {resident.relationship}
                              </small>
                            )}
                            <span
                              className={`status-badge tone-${getResidencyTone(resident.currentStatus)}`}
                              title={formatRangeVN(
                                resident.statusStartDate,
                                resident.statusEndDate,
                              )}
                            >
                              {resident.currentStatus === "Tạm vắng" && (
                                <Icon name="plane" size={12} />
                              )}
                              {resident.currentStatus}
                              {left != null ? ` · Còn ${left} ngày` : ""}
                            </span>
                          </span>
                          {editing ? (
                            <input
                              aria-label={`Họ và tên ${resident.fullName}`}
                              value={editFullName}
                              onChange={(e) => setEditFullName(e.target.value)}
                              placeholder="Họ và tên"
                            />
                          ) : (
                            <strong>{resident.fullName}</strong>
                          )}
                        </div>
                      </div>
                      {editing ? (
                        <div className="two-col family-edit">
                          <input
                            type="date"
                            aria-label={`Ngày sinh ${resident.fullName}`}
                            max={today}
                            value={editBirthDate}
                            onChange={(e) => setEditBirthDate(e.target.value)}
                          />
                          <input
                            aria-label={`Số CCCD/CMND ${resident.fullName}`}
                            value={editCccd}
                            placeholder="CCCD/CMND (9 hoặc 12 số)"
                            onChange={(e) => setEditCccd(e.target.value)}
                          />
                        </div>
                      ) : (
                        <small className="family-meta">
                          {String(resident.birthDate || "").slice(0, 4) || "—"}{" "}
                          · CCCD:{" "}
                          <span className="mono" title={resident.cccd || ""}>
                            {maskCccd(resident.cccd)}
                          </span>
                          {(resident.residencyHistory || []).length > 0 && (
                            <>
                              {" "}
                              · {(resident.residencyHistory || []).length} biến
                              động
                            </>
                          )}
                        </small>
                      )}
                      <div className="family-card-actions">
                        {renderMemberActions(resident)}
                      </div>
                    </article>
                  );
                })}
              </div>

              <hr className="divider" />

              <div
                className="row-between"
                style={{ marginBottom: "var(--space-5)" }}
              >
                <h3 style={{ margin: 0 }}>Lịch sử cư trú &amp; Biến động</h3>
                {canEdit &&
                  focusedHousehold.householdStatus !== "CLOSED" &&
                  (focusedHead || focusedActive[0]) && (
                  <button
                    type="button"
                    className="teal sm"
                    onClick={() =>
                      openResidencyModal(focusedHead || focusedActive[0])
                    }
                  >
                    <Icon name="plus" size={14} />
                    <span>Ghi biến động</span>
                  </button>
                )}
              </div>
              {householdTimeline.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>
                  Hộ chưa có biến động cư trú nào được ghi nhận.
                </p>
              ) : (
                <ol className="htimeline">
                  {householdTimeline.map((ev) => (
                    <li
                      key={ev.id}
                      className={`tone-${getResidencyTone(ev.status)}`}
                    >
                      <span className="htimeline-dot" />
                      <strong className="mono">
                        {formatDateVN(ev.startDate)}
                      </strong>
                      <small>
                        {ev.status} · {ev.name}
                        {ev.endDate ? ` (đến ${formatDateVN(ev.endDate)})` : ""}
                      </small>
                    </li>
                  ))}
                  {!isPartialView && (
                    <li className="tone-now">
                      <span className="htimeline-dot" />
                      <strong>Hiện tại</strong>
                      <small>
                        {focusedActive.length} nhân khẩu đang cư trú
                        {focusedHead
                          ? ` · Chủ hộ ${focusedHead.fullName}`
                          : " · Chưa có chủ hộ"}
                      </small>
                    </li>
                  )}
                </ol>
              )}
            </>
          )}
        </div>
      </div>

      {showAddForm && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Thêm chủ hộ hoặc nhân khẩu"
        >
          <div className="modal-card wide">
            {isCheckingSelectedHead && (
              <p className="muted" role="status">
                Đang kiểm tra chủ hộ của căn hộ đã chọn…
              </p>
            )}
            {hasHeadCheckError && (
              <p className="error" role="alert">
                {headCheck.error}{" "}
                <button
                  type="button"
                  className="link"
                  onClick={() => inspectApartmentHead(apartmentId)}
                >
                  Thử lại
                </button>
              </p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="ok" role="status">
                {message}
              </p>
            )}
            <AddResidentForm
              apartments={apartments}
              apartmentId={apartmentId}
              onApartmentChange={(nextId) => handleApartmentSelect(nextId)}
              fullName={fullName}
              setFullName={setFullName}
              nameInputRef={nameInputRef}
              birthDate={birthDate}
              setBirthDate={setBirthDate}
              cccd={cccd}
              setCccd={setCccd}
              relationship={relationship}
              setRelationship={setRelationship}
              hasHeadForSelectedApartment={
                headCheck.status === "ready" &&
                headCheck.apartmentId === String(apartmentId) &&
                headCheck.hasHead === true
              }
              submitting={addingResident}
              busy={
                addingResident ||
                busy ||
                isCheckingSelectedHead ||
                hasHeadCheckError
              }
              loading={loading}
              onSubmit={onAddResident}
              onClose={() => {
                if (addingResident) return;
                addDraftSeqRef.current += 1;
                setShowAddForm(false);
              }}
            />
          </div>
        </div>
      )}

      {pendingHeadResident && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-heading">
              <div className="row-actions">
                <h2 style={{ margin: 0 }}>Xác nhận đổi Chủ hộ</h2>
                <span className="room-badge">
                  {pendingHeadResident.roomNumber}
                </span>
              </div>
            </div>
            <p>
              Chủ hộ hiện tại: <strong>{currentHeadName}</strong>
              {" → "}
              Chủ hộ mới: <strong>{confirmHeadPayload.fullName}</strong>
            </p>
            <p className="hint">
              Lưu ý nghiệp vụ: Khi xác nhận, chủ hộ cũ ({currentHeadName}) sẽ
              chuyển sang quan hệ <strong>&quot;Khác&quot;</strong>. Bạn có thể
              bấm Sửa trên các thành viên trong hộ để cập nhật lại quan hệ với
              chủ hộ mới nếu cần.
            </p>
            <div
              className="row-actions"
              style={{ marginTop: "var(--space-5)" }}
            >
              <button type="button" disabled={busy} onClick={onConfirmMakeHead}>
                {busy ? "Đang lưu…" : "Xác nhận đổi Chủ hộ"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setConfirmHeadPayload(null)}
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedResident && (
        <ResidencyStatusForm
          resident={selectedResident}
          residencyStatus={residencyStatus}
          setResidencyStatus={setResidencyStatus}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
          busy={busy}
          error={residencyError}
          onSubmit={onUpdateResidency}
          onCancel={closeResidencyModal}
        />
      )}
    </section>
  );
}
