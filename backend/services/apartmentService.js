import {
  createApartment,
  deleteEmptyApartmentById,
  findApartmentById,
  findApartmentByRoomNumber,
  listApartments,
  toApartment,
  updateApartmentById,
} from "../repositories/apartmentRepository.js";
import { recordAuditInTransaction } from "../repositories/billingRepository.js";
import { allow, transaction } from "../helpers/financial.js";
import { AppError } from "../helpers/AppError.js";
import { debug } from "../helpers/debug.js";
import { validateApartmentInput } from "../validators/apartmentValidation.js";

export async function saveApartment(input, actor = null) {
  if (actor) allow(actor, ["ADMIN", "BQT"]);
  const roomNumber = String(input?.roomNumber ?? "").trim();
  const areaRaw = input?.area;

  const validationError = validateApartmentInput(roomNumber, areaRaw);
  if (validationError) {
    throw new AppError(400, validationError);
  }

  const area = Number(areaRaw);

  try {
    if (actor) {
      return await transaction(async (c) => {
        const [dup] = await c.query(
          `SELECT id FROM apartments WHERE room_number = ? FOR UPDATE`,
          [roomNumber],
        );
        if (dup[0]) {
          throw new AppError(
            409,
            `Số phòng "${roomNumber}" đã tồn tại trong danh mục.`,
          );
        }
        const [result] = await c.query(
          `INSERT INTO apartments (room_number, area) VALUES (?, ?)`,
          [roomNumber, area],
        );
        const [rows] = await c.query(
          `SELECT id, room_number, area, created_at, updated_at FROM apartments WHERE id = ?`,
          [result.insertId],
        );
        const created = toApartment(rows[0]);
        await recordAuditInTransaction(c, {
          actorId: actor.id,
          action: "CREATE",
          entityType: "APARTMENT",
          entityId: created?.id ?? result.insertId,
          beforeData: null,
          afterData: created,
          summary: "Thêm căn hộ mới",
        });
        debug("saved apartment", roomNumber, `${area} m²`);
        return created;
      });
    }

    const existing = await findApartmentByRoomNumber(roomNumber);
    if (existing) {
      throw new AppError(
        409,
        `Số phòng "${roomNumber}" đã tồn tại trong danh mục.`,
      );
    }

    const id = await createApartment({
      roomNumber,
      area,
    });

    debug("saved apartment", roomNumber, `${area} m²`);
    return await findApartmentById(id);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw new AppError(
        409,
        `Số phòng "${roomNumber}" đã tồn tại trong danh mục.`,
      );
    }
    throw err;
  }
}

export async function getApartments() {
  return listApartments();
}

export async function editApartment(idInput, input, actor = null) {
  if (actor) allow(actor, ["ADMIN", "BQT"]);
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Căn hộ không hợp lệ.");
  }

  const roomNumber = String(input?.roomNumber ?? "").trim();
  const areaRaw = input?.area;

  const validationError = validateApartmentInput(roomNumber, areaRaw);
  if (validationError) {
    throw new AppError(400, validationError);
  }

  const area = Number(areaRaw);

  try {
    if (actor) {
      return await transaction(async (c) => {
        const [curRows] = await c.query(
          `SELECT id, room_number, area, created_at, updated_at FROM apartments WHERE id = ? FOR UPDATE`,
          [id],
        );
        if (!curRows[0]) {
          throw new AppError(404, "Không tìm thấy căn hộ.");
        }
        const before = toApartment(curRows[0]);
        const [dup] = await c.query(
          `SELECT id FROM apartments WHERE room_number = ? FOR UPDATE`,
          [roomNumber],
        );
        if (dup[0] && dup[0].id !== id) {
          throw new AppError(
            409,
            `Số phòng "${roomNumber}" đã tồn tại trong danh mục.`,
          );
        }
        await c.query(
          `UPDATE apartments SET room_number = ?, area = ? WHERE id = ?`,
          [roomNumber, area, id],
        );
        const [nextRows] = await c.query(
          `SELECT id, room_number, area, created_at, updated_at FROM apartments WHERE id = ?`,
          [id],
        );
        const updated = toApartment(nextRows[0]);
        await recordAuditInTransaction(c, {
          actorId: actor.id,
          action: "UPDATE",
          entityType: "APARTMENT",
          entityId: id,
          beforeData: before,
          afterData: updated,
          summary: "Cập nhật căn hộ",
        });
        debug("updated apartment", roomNumber, `${area} m²`);
        return updated;
      });
    }

    const current = await findApartmentById(id);
    if (!current) {
      throw new AppError(404, "Không tìm thấy căn hộ.");
    }

    const existing = await findApartmentByRoomNumber(roomNumber);
    if (existing && existing.id !== id) {
      throw new AppError(
        409,
        `Số phòng "${roomNumber}" đã tồn tại trong danh mục.`,
      );
    }

    const updated = await updateApartmentById(id, { roomNumber, area });
    debug("updated apartment", roomNumber, `${area} m²`);
    return updated;
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw new AppError(
        409,
        `Số phòng "${roomNumber}" đã tồn tại trong danh mục.`,
      );
    }
    throw err;
  }
}

export async function removeApartment(idInput, actor = null) {
  if (actor) allow(actor, ["ADMIN", "BQT"]);
  const id = Number(idInput);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, "Căn hộ không hợp lệ.");
  }

  const result = await deleteEmptyApartmentById(id, actor?.id ?? null);
  if (result.reason === "NOT_FOUND") {
    throw new AppError(404, "Không tìm thấy căn hộ.");
  }
  if (result.reason === "HAS_RESIDENTS") {
    throw new AppError(
      400,
      "Không thể xóa căn hộ đang có nhân khẩu. Hãy xóa hoặc chuyển nhân khẩu trước.",
    );
  }

  debug("deleted apartment", result.apartment.roomNumber);
  return result.apartment.roomNumber;
}

