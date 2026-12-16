import "dotenv/config";
import bcrypt from "bcrypt";
import { migrate, pool } from "../config/database.js";
import {
  createUser,
  findUserByResidentId,
  findUserByUsername,
} from "../repositories/userRepository.js";
import {
  createApartment,
  findApartmentByRoomNumber,
} from "../repositories/apartmentRepository.js";
import {
  createResidencyEvent,
  createResident,
} from "../repositories/residentRepository.js";
import { updateFeeRates } from "../services/feeRateService.js";
import {
  generateBillingPeriod,
  previewBills,
} from "../services/billingService.js";
import { recordFeePayment } from "../services/paymentService.js";
import { createCampaign } from "../services/campaignService.js";
import { recordContribution } from "../services/contributionService.js";
import { getBusinessDate } from "../../shared/businessDate.mjs";

await migrate();

const PASSWORD = "demo1234";
const passwordHash = await bcrypt.hash(PASSWORD, 10);
const admin = await findUserByUsername("admin");
if (!admin) throw new Error("Chưa có tài khoản admin. Chạy npm run seed trước.");
const adminActor = { id: admin.id, role: "ADMIN", username: admin.username };

const TODAY = getBusinessDate();
const PERIOD = TODAY.slice(0, 7);
const [yr, mo] = PERIOD.split("-").map(Number);
const addMonths = (y, m, delta) => {
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return [d.getUTCFullYear(), d.getUTCMonth() + 1];
};
const fmtPeriod = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
const endOfMonth = (y, m) =>
  `${fmtPeriod(y, m)}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
const [nextYr, nextMo] = addMonths(yr, mo, 1);
const [thirdYr, thirdMo] = addMonths(yr, mo, 2);
const [prevYr, prevMo] = addMonths(yr, mo, -1);
const NEXT_PERIOD = fmtPeriod(nextYr, nextMo);
const PERIOD_START = `${PERIOD}-01`;
const PERIOD_END = endOfMonth(yr, mo);
const PREV_PERIOD = fmtPeriod(prevYr, prevMo);

const staff = [
  { username: "bqt_lan", fullName: "Phạm Thu Lan", role: "BQT" },
  { username: "bqt_hoa", fullName: "Ngô Mỹ Hoa", role: "BQT" },
  { username: "bqt_minh", fullName: "Trần Đức Minh", role: "BQT" },
  { username: "bqt_khoa", fullName: "Lê Anh Khoa", role: "BQT" },
  { username: "kt_nhi", fullName: "Đỗ Thanh Nhi", role: "ACCOUNTANT" },
  { username: "kt_phuong", fullName: "Vũ Hải Phương", role: "ACCOUNTANT" },
  { username: "kt_dat", fullName: "Bùi Quang Đạt", role: "ACCOUNTANT" },
  { username: "tq_son", fullName: "Hoàng Văn Sơn", role: "TREASURER" },
  { username: "tq_ha", fullName: "Lý Thu Hà", role: "TREASURER" },
  { username: "tq_long", fullName: "Phan Nhật Long", role: "TREASURER" },
];

for (const person of staff) {
  if (await findUserByUsername(person.username)) continue;
  await createUser({
    username: person.username,
    fullName: person.fullName,
    passwordHash,
    role: person.role,
    accountStatus: "ACTIVE",
  });
  console.info("staff", person.role, person.username);
}

const households = [
  { room: "201", area: 78, head: "Nguyễn Văn Hải", birth: "1984-02-11", spouse: "Nguyễn Thị Mai", spouseBirth: "1986-06-03" },
  { room: "202", area: 64, head: "Trần Quốc Bảo", birth: "1990-08-19", spouse: "Lê Thu Trang", spouseBirth: "1992-01-27" },
  { room: "203", area: 55, head: "Phạm Minh Tuấn", birth: "1988-04-09", spouse: "Đặng Ngọc Ánh", spouseBirth: "1991-11-15", event: { status: "Tạm trú", startDate: PERIOD_START, endDate: PERIOD_END } },
  { room: "301", area: 86, head: "Võ Thành Nam", birth: "1978-12-02", spouse: "Huỳnh Kim Oanh", spouseBirth: "1981-03-21", child: "Võ Gia Khang", childBirth: "2014-05-08" },
  { room: "302", area: 72, head: "Đinh Công Vinh", birth: "1982-07-30", spouse: "Mai Phương Thảo", spouseBirth: "1985-09-14" },
  { room: "303", area: 48, head: "Lương Thế Anh", birth: "1995-10-05" },
  { room: "401", area: 90, head: "Cao Nhật Quang", birth: "1976-01-18", spouse: "Tạ Bích Ngọc", spouseBirth: "1979-02-22" },
  { room: "402", area: 68, head: "Nghiêm Văn Phúc", birth: "1983-06-16", event: { status: "Tạm vắng", startDate: `${PERIOD}-10`, endDate: `${PERIOD}-28` } },
  { room: "501", area: 80, head: "Chu Đình Khoa", birth: "1989-03-12", spouse: "Đỗ Lan Chi", spouseBirth: "1993-08-07" },
  { room: "502", area: 60, head: "Hà Minh Đức", birth: "1991-05-25", spouse: "Phùng Thuỳ Dương", spouseBirth: "1994-04-19" },
  { room: "601", area: 96, head: "Kiều Anh Dũng", birth: "1974-09-01", spouse: "Lâm Hồng Nhung", spouseBirth: "1977-12-11", child: "Kiều Bảo Châu", childBirth: "2012-07-03" },
  { room: "602", area: 52, head: "Ông Văn Thành", birth: "1980-11-29", event: { status: "Chuyển đi", startDate: `${PREV_PERIOD}-20`, endDate: `${PREV_PERIOD}-20` } },
];

const extraHouseholds = [
  { room: "050", area: 58, head: "Đỗ Văn Khôi", birth: "1972-04-16", spouse: "Đỗ Thị Hạnh", spouseBirth: "1975-08-09" },
  { room: "101", area: 70, head: "Phan Quốc Việt", birth: "1986-01-23", spouse: "Ngô Thu Hà", spouseBirth: "1988-09-30", child: "Phan Gia Bảo", childBirth: "2016-02-14" },
  { room: "102", area: 66, head: "Lý Thành Trung", birth: "1992-07-07", spouse: "Trịnh Mỹ Linh", spouseBirth: "1994-03-18" },
  { room: "103", area: 52, head: "Hồ Đức Thắng", birth: "1987-11-11", event: { status: "Tạm trú", startDate: PERIOD_START, endDate: PERIOD_END } },
  { room: "104", area: 81, head: "Mai Xuân Trường", birth: "1979-05-05", spouse: "Mai Ngọc Diệp", spouseBirth: "1982-10-21", child: "Mai Khánh Vy", childBirth: "2011-06-19" },
  { room: "105", area: 44, vacant: true },
  { room: "304", area: 63, head: "Tống Minh Quân", birth: "1985-02-28", spouse: "Tống Lan Anh", spouseBirth: "1988-12-02" },
  { room: "403", area: 74, head: "Đặng Hoàng Long", birth: "1981-09-09", spouse: "Phạm Thanh Vân", spouseBirth: "1984-01-15" },
  { room: "404", area: 91, head: "Nguyễn Đức Huy", birth: "1973-03-03", spouse: "Nguyễn Thị Yến", spouseBirth: "1976-07-27", child: "Nguyễn Hà My", childBirth: "2008-04-12" },
  { room: "503", area: 57, head: "Trịnh Công Danh", birth: "1993-06-06" },
  { room: "504", area: 84, head: "Vương Thế Vinh", birth: "1980-08-08", spouse: "Vương Thuý Nga", spouseBirth: "1983-02-02" },
  { room: "603", area: 69, head: "Lâm Quốc Khánh", birth: "1988-10-10", spouse: "Lâm Hồng Đào", spouseBirth: "1990-05-17" },
  { room: "604", area: 47, head: "Bạch Văn Nam", birth: "1996-01-30", event: { status: "Tạm vắng", startDate: `${PERIOD}-10`, endDate: `${PERIOD}-28` } },
  { room: "701", area: 88, head: "Cù Đình Phúc", birth: "1977-04-04", spouse: "Cù Thị Mơ", spouseBirth: "1980-09-19", child: "Cù Bảo Nam", childBirth: "2013-03-03" },
  { room: "702", area: 61, head: "Dương Minh Tuấn", birth: "1991-12-12", spouse: "Dương Thuý Hằng", spouseBirth: "1993-07-07" },
  { room: "703", area: 54, head: "Kha Văn Lợi", birth: "1989-09-29" },
  { room: "704", area: 76, head: "Ông Đình Toàn", birth: "1982-02-14", spouse: "Ông Ngọc Mai", spouseBirth: "1986-06-26" },
  { room: "801", area: 102, head: "La Thành Công", birth: "1971-11-20", spouse: "La Thị Bích", spouseBirth: "1974-01-08", child: "La Gia Hân", childBirth: "2009-08-18" },
  { room: "802", area: 73, head: "Sử Đức Trí", birth: "1984-05-15", spouse: "Sử Phương Liên", spouseBirth: "1987-03-23" },
  { room: "803", area: 59, head: "Tạ Quang Huy", birth: "1994-04-04" },
  { room: "804", area: 67, head: "Uông Văn Hải", birth: "1986-08-28", spouse: "Uông Thuỳ Chi", spouseBirth: "1989-12-12" },
  { room: "805", area: 45, head: "Vưu Minh Khang", birth: "1997-07-19", event: { status: "Tạm trú", startDate: `${PERIOD}-05`, endDate: `${NEXT_PERIOD}-05` } },
  { room: "901", area: 85, head: "Diệp Anh Tuấn", birth: "1978-06-16", spouse: "Diệp Kim Liên", spouseBirth: "1981-10-01" },
  { room: "902", area: 62, head: "Giáp Văn Sơn", birth: "1990-03-30", spouse: "Giáp Thu Ngân", spouseBirth: "1992-11-11" },
  { room: "903", area: 71, head: "Hứa Đình Khoa", birth: "1983-01-01", spouse: "Hứa Mỹ Duyên", spouseBirth: "1985-05-05", child: "Hứa Bảo Trâm", childBirth: "2015-09-09" },
  { room: "904", area: 50, head: "Kiều Văn Đạt", birth: "1995-02-02" },
  { room: "1001", area: 98, head: "Lục Thành Danh", birth: "1970-12-25", spouse: "Lục Thị Hoa", spouseBirth: "1973-04-14", child: "Lục Gia Linh", childBirth: "2006-06-06" },
  { room: "1002", area: 77, head: "Mạc Quốc Bảo", birth: "1981-07-21", spouse: "Mạc Ngọc Anh", spouseBirth: "1984-08-08" },
  { room: "1003", area: 64, head: "Nông Văn Thiện", birth: "1988-03-13" },
  { room: "1004", area: 56, head: "Phùng Đức Mạnh", birth: "1992-09-09", event: { status: "Tạm vắng", startDate: `${PERIOD}-12`, endDate: `${PERIOD}-26` } },
  { room: "1101", area: 92, head: "Quách Minh Đức", birth: "1975-05-19", spouse: "Quách Thu Hà", spouseBirth: "1978-02-28", child: "Quách Khánh Linh", childBirth: "2010-10-10" },
  { room: "1102", area: 68, head: "Sầm Văn Hùng", birth: "1987-08-17", spouse: "Sầm Thị Nhung", spouseBirth: "1989-01-29" },
  { room: "1103", area: 53, head: "Thân Quốc Việt", birth: "1993-11-23" },
  { room: "1104", area: 49, head: "Từ Văn Bình", birth: "1980-10-02", event: { status: "Chuyển đi", startDate: `${PREV_PERIOD}-02`, endDate: `${PREV_PERIOD}-02` } },
  { room: "1202", area: 79, head: "Ung Hoàng Nam", birth: "1982-12-07", spouse: "Ung Bích Ngọc", spouseBirth: "1985-06-18" },
  { room: "1203", area: 61, head: "Võ Đình Phong", birth: "1991-04-27", spouse: "Võ Thu Trang", spouseBirth: "1993-09-03" },
  { room: "1204", area: 88, head: "Xa Thành Tín", birth: "1976-07-07", spouse: "Xa Thị Mai", spouseBirth: "1979-03-15", child: "Xa Gia Huy", childBirth: "2012-01-20" },
  { room: "12A01", area: 110, head: "Yên Đức Anh", birth: "1969-09-09", spouse: "Yên Kim Oanh", spouseBirth: "1972-12-01" },
];

const roomIds = new Map();
async function ensureHome(home) {
  let apt = await findApartmentByRoomNumber(home.room);
  if (!apt) {
    const id = await createApartment({ roomNumber: home.room, area: home.area });
    apt = { id, roomNumber: home.room };
    console.info("apartment", home.room);
  }
  roomIds.set(home.room, apt.id);
  if (home.vacant) return;

  const [existingHeads] = await pool.query(
    `SELECT r.id
     FROM residents r
     JOIN households h ON h.id = r.household_id
     WHERE h.apartment_id = ? AND r.relationship_to_head = 'Chủ hộ'
     LIMIT 1`,
    [apt.id],
  );
  if (existingHeads[0]) return;

  const head = await createResident(
    {
      apartmentId: apt.id,
      fullName: home.head,
      birthDate: home.birth,
      cccd: "",
      relationship: "Chủ hộ",
    },
    admin.id,
  );
  if (!head.resident) throw new Error(`Không tạo được chủ hộ ${home.room}: ${head.reason}`);
  if (home.event) {
    await createResidencyEvent(head.resident.id, home.event, admin.id);
  }
  if (home.spouse) {
    const spouse = await createResident(
      {
        apartmentId: apt.id,
        fullName: home.spouse,
        birthDate: home.spouseBirth,
        cccd: "",
        relationship: "Vợ/chồng",
      },
      admin.id,
    );
    if (!spouse.resident) throw new Error(`Không tạo được vợ/chồng ${home.room}: ${spouse.reason}`);
  }
  if (home.child) {
    const child = await createResident(
      {
        apartmentId: apt.id,
        fullName: home.child,
        birthDate: home.childBirth,
        cccd: "",
        relationship: "Con",
      },
      admin.id,
    );
    if (!child.resident) throw new Error(`Không tạo được con ${home.room}: ${child.reason}`);
  }
  console.info("household", home.room, home.head);
}
for (const home of [...households, ...extraHouseholds]) {
  await ensureHome(home);
}

const residentLogins = [
  { room: "201", username: "cudan201" },
  { room: "301", username: "cudan301" },
  { room: "401", username: "cudan401" },
  { room: "101", username: "cudan101" },
  { room: "701", username: "cudan701" },
  { room: "801", username: "cudan801" },
  { room: "1001", username: "cudan1001" },
  { room: "1202", username: "cudan1202" },
];
for (const login of residentLogins) {
  if (await findUserByUsername(login.username)) continue;
  const [rows] = await pool.query(
    `SELECT r.id, r.full_name
     FROM residents r
     JOIN households h ON h.id = r.household_id
     JOIN apartments a ON a.id = h.apartment_id
     WHERE a.room_number = ? AND r.relationship_to_head = 'Chủ hộ'
     LIMIT 1`,
    [login.room],
  );
  if (!rows[0] || (await findUserByResidentId(rows[0].id))) continue;
  await createUser({
    username: login.username,
    fullName: rows[0].full_name,
    passwordHash,
    role: "RESIDENT",
    residentId: rows[0].id,
    accountStatus: "ACTIVE",
  });
  console.info("resident", login.username);
}

const [rateRows] = await pool.query(
  `SELECT id FROM fee_rate_configs WHERE effective_from <= ? LIMIT 1`,
  [PERIOD_START],
);
if (!rateRows[0]) {
  await updateFeeRates(
    {
      serviceUnitPrice: 10000,
      managementUnitPrice: 7000,
      effectiveFrom: `${yr}-01-01`,
      note: "Đơn giá mẫu để thử kỳ thu",
    },
    adminActor,
  );
  console.info("fee rates 10000 + 7000");
}

const treasurer = await findUserByUsername("tq_son");
const treasurerActor = {
  id: treasurer.id,
  role: "TREASURER",
  username: treasurer.username,
};
const bqt = await findUserByUsername("bqt_lan");
const bqtActor = { id: bqt.id, role: "BQT", username: bqt.username };

const [issued] = await pool.query(
  `SELECT id FROM apartment_bills WHERE period_code = ? LIMIT 1`,
  [PERIOD],
);
if (!issued[0]) {
  const preview = await previewBills({ period: PERIOD }, adminActor);
  await generateBillingPeriod(
    { period: PERIOD, previewToken: preview.previewToken },
    adminActor,
  );
  console.info(
    "issued",
    PERIOD,
    "eligible",
    preview.totals.eligibleCount,
    "skipped",
    preview.totals.skippedCount,
  );
}

const [bills] = await pool.query(
  `SELECT id, room_number_snapshot AS room, total_due, payer_name_snapshot AS payer, status
   FROM apartment_bills
   WHERE period_code = ? AND lifecycle_status = 'ISSUED'`,
  [PERIOD],
);
const billByRoom = new Map(bills.map((bill) => [bill.room, bill]));

const payments = [
  { room: "201", portion: 1, method: "CASH", key: "11111111-1111-4111-8111-111111111111" },
  { room: "203", portion: 1, method: "BANK_TRANSFER", key: "22222222-2222-4222-8222-222222222222" },
  { room: "301", portion: 0.5, method: "CASH", key: "33333333-3333-4333-8333-333333333333" },
  { room: "401", portion: 0.4, method: "BANK_TRANSFER", key: "44444444-4444-4444-8444-444444444444" },
  { room: "1204", portion: 0.5, method: "CASH", key: "55555555-5555-4555-8555-555555555555" },
];
for (const item of payments) {
  const bill = billByRoom.get(item.room);
  if (!bill || bill.status === "PAID") continue;
  const [paidRows] = await pool.query(
    `SELECT id FROM fee_payments WHERE idempotency_key = ? LIMIT 1`,
    [item.key],
  );
  if (paidRows[0]) continue;
  const due = Math.round(Number(bill.total_due));
  const amount = Math.max(1, Math.round(due * item.portion));
  await recordFeePayment(
    {
      billId: bill.id,
      amount: Math.min(amount, due),
      paymentMethod: item.method,
      payerName: bill.payer,
      note: item.portion === 1 ? "Nộp đủ kỳ mẫu" : "Nộp một phần kỳ mẫu",
      idempotencyKey: item.key,
    },
    treasurerActor,
  );
  console.info("payment", item.room, item.method, item.portion);
}

const FUND_ALIASES = {
  QUY_NGHEO: "VI_NGUOI_NGHEO",
  QUY_KHUYENHOC: "KHUYEN_HOC",
  QUY_TU_THIEN: "TU_THIEN",
};
const [campaignRows] = await pool.query(
  `SELECT id, fund_code FROM voluntary_campaigns WHERE fund_code IN ('VI_NGUOI_NGHEO','QUY_NGHEO','KHUYEN_HOC','QUY_KHUYENHOC','TU_THIEN','QUY_TU_THIEN')`,
);
const campaignByCode = new Map(
  campaignRows.map((row) => [FUND_ALIASES[row.fund_code] || row.fund_code, row.id]),
);
if (!campaignByCode.has("VI_NGUOI_NGHEO")) {
  const created = await createCampaign(
    {
      name: "Quỹ vì người nghèo",
      fundCode: "VI_NGUOI_NGHEO",
      description: "Đợt vận động cuối năm cho các hộ khó khăn.",
      startDate: PERIOD_START,
      endDate: PERIOD_END,
    },
    bqtActor,
  );
  campaignByCode.set("VI_NGUOI_NGHEO", created.campaign.id);
  console.info("campaign VI_NGUOI_NGHEO");
}
if (!campaignByCode.has("KHUYEN_HOC")) {
  const created = await createCampaign(
    {
      name: "Quỹ khuyến học",
      fundCode: "KHUYEN_HOC",
      description: "Hỗ trợ học phí con em cư dân.",
      startDate: PERIOD_START,
      endDate: `${NEXT_PERIOD}-15`,
    },
    adminActor,
  );
  campaignByCode.set("KHUYEN_HOC", created.campaign.id);
  console.info("campaign KHUYEN_HOC");
}

async function headNameOf(apartmentId, fallback) {
  const [rows] = await pool.query(
    `SELECT r.full_name
     FROM residents r
     JOIN households h ON h.id = r.household_id
     WHERE h.apartment_id = ? AND h.status = 'ACTIVE' AND r.relationship_to_head = 'Chủ hộ'
     LIMIT 1`,
    [apartmentId],
  );
  return rows[0]?.full_name || fallback;
}

const contribKey = "66666666-6666-4666-8666-666666666666";
const apt201Id = roomIds.get("201") || (await findApartmentByRoomNumber("201"))?.id;
const payer201 = await headNameOf(apt201Id, "Nguyễn Văn Hải");
const [contrib] = await pool.query(
  `SELECT id, payer_name_snapshot FROM voluntary_contributions WHERE idempotency_key = ? LIMIT 1`,
  [contribKey],
);
if (!contrib[0]) {
  await recordContribution(
    {
      campaignId: campaignByCode.get("VI_NGUOI_NGHEO"),
      apartmentId: apt201Id,
      amount: 500000,
      paymentMethod: "CASH",
      payerName: payer201,
      note: "Ủng hộ đợt mẫu",
      idempotencyKey: contribKey,
    },
    treasurerActor,
  );
  console.info("contribution 201 -> VI_NGUOI_NGHEO");
} else if (contrib[0].payer_name_snapshot !== payer201) {
  await pool.query(
    `UPDATE voluntary_contributions SET payer_name_snapshot = ? WHERE id = ?`,
    [payer201, contrib[0].id],
  );
  console.info("healed contribution 201 payerName ->", payer201);
}

const [nextIssued] = await pool.query(
  `SELECT id FROM apartment_bills WHERE period_code = ? LIMIT 1`,
  [NEXT_PERIOD],
);
if (!nextIssued[0]) {
  const preview = await previewBills({ period: NEXT_PERIOD }, adminActor);
  if (preview.blocked?.length) {
    throw new Error(
      `Kỳ ${NEXT_PERIOD} bị chặn: ${preview.blocked.map((b) => b.roomNumber).join(", ")}`,
    );
  }
  await generateBillingPeriod(
    { period: NEXT_PERIOD, previewToken: preview.previewToken },
    adminActor,
  );
  console.info(
    "issued",
    NEXT_PERIOD,
    "eligible",
    preview.totals.eligibleCount,
    "skipped",
    preview.totals.skippedCount,
  );
}

const [nextBills] = await pool.query(
  `SELECT id, room_number_snapshot AS room, total_due, payer_name_snapshot AS payer, status
   FROM apartment_bills
   WHERE period_code = ? AND lifecycle_status = 'ISSUED'`,
  [NEXT_PERIOD],
);
const nextBillByRoom = new Map(nextBills.map((bill) => [bill.room, bill]));
const nextPayments = [
  { room: "101", portion: 1, method: "CASH", key: "a1000001-0000-4000-8000-000000000001" },
  { room: "701", portion: 0.5, method: "BANK_TRANSFER", key: "a1000001-0000-4000-8000-000000000002" },
  { room: "801", portion: 1, method: "BANK_TRANSFER", key: "a1000001-0000-4000-8000-000000000003" },
  { room: "901", portion: 0.3, method: "CASH", key: "a1000001-0000-4000-8000-000000000004" },
  { room: "1001", portion: 1, method: "CASH", key: "a1000001-0000-4000-8000-000000000005" },
  { room: "1202", portion: 0.5, method: "BANK_TRANSFER", key: "a1000001-0000-4000-8000-000000000006" },
  { room: "12A01", portion: 1, method: "CASH", key: "a1000001-0000-4000-8000-000000000007" },
];
for (const item of nextPayments) {
  const bill = nextBillByRoom.get(item.room);
  if (!bill || bill.status === "PAID") continue;
  const [paidRows] = await pool.query(
    `SELECT id FROM fee_payments WHERE idempotency_key = ? LIMIT 1`,
    [item.key],
  );
  if (paidRows[0]) continue;
  const due = Math.round(Number(bill.total_due));
  const amount = Math.max(1, Math.min(due, Math.round(due * item.portion)));
  await recordFeePayment(
    {
      billId: bill.id,
      amount,
      paymentMethod: item.method,
      payerName: bill.payer,
      note: item.portion === 1 ? `Nộp đủ kỳ ${NEXT_PERIOD}` : `Nộp một phần kỳ ${NEXT_PERIOD}`,
      idempotencyKey: item.key,
    },
    treasurerActor,
  );
  console.info("payment", NEXT_PERIOD, item.room, item.portion);
}

if (!campaignByCode.has("TU_THIEN")) {
  const created = await createCampaign(
    {
      name: "Quỹ từ thiện",
      fundCode: "TU_THIEN",
      description: "Ủng hộ đột xuất cho cư dân khó khăn trong toà nhà.",
      startDate: PERIOD_START,
      endDate: endOfMonth(thirdYr, thirdMo),
    },
    bqtActor,
  );
  campaignByCode.set("TU_THIEN", created.campaign.id);
  console.info("campaign TU_THIEN");
}

const moreContributions = [
  { room: "101", code: "KHUYEN_HOC", amount: 200000, name: "Phan Quốc Việt", key: "b2000001-0000-4000-8000-000000000001" },
  { room: "801", code: "VI_NGUOI_NGHEO", amount: 300000, name: "La Thành Công", key: "b2000001-0000-4000-8000-000000000002" },
  { room: "1001", code: "KHUYEN_HOC", amount: 150000, name: "Lục Thành Danh", key: "b2000001-0000-4000-8000-000000000003" },
  { room: "1202", code: "VI_NGUOI_NGHEO", amount: 1000000, name: "Ung Hoàng Nam", key: "b2000001-0000-4000-8000-000000000004" },
  { room: "701", code: "TU_THIEN", amount: 250000, name: "Cù Đình Phúc", key: "b2000001-0000-4000-8000-000000000005" },
];
for (const item of moreContributions) {
  const apartmentId = roomIds.get(item.room) || (await findApartmentByRoomNumber(item.room))?.id;
  const payerName = await headNameOf(apartmentId, item.name);
  const [existing] = await pool.query(
    `SELECT id, payer_name_snapshot FROM voluntary_contributions WHERE idempotency_key = ? LIMIT 1`,
    [item.key],
  );
  if (existing[0]) {
    if (existing[0].payer_name_snapshot !== payerName) {
      await pool.query(
        `UPDATE voluntary_contributions SET payer_name_snapshot = ? WHERE id = ?`,
        [payerName, existing[0].id],
      );
      console.info("healed contribution", item.room, "payerName ->", payerName);
    }
    continue;
  }
  await recordContribution(
    {
      campaignId: campaignByCode.get(item.code),
      apartmentId,
      amount: item.amount,
      paymentMethod: "CASH",
      payerName,
      note: "Ủng hộ đợt mẫu mở rộng",
      idempotencyKey: item.key,
    },
    treasurerActor,
  );
  console.info("contribution", item.room, item.code, item.amount);
}

const [summary] = await pool.query(
  `SELECT
     (SELECT COUNT(*) FROM apartments) AS apartments,
     (SELECT COUNT(*) FROM households) AS households,
     (SELECT COUNT(*) FROM residents) AS residents,
     (SELECT COUNT(*) FROM users WHERE role = 'RESIDENT') AS residentLogins,
     (SELECT COUNT(*) FROM users WHERE role IN ('BQT','ACCOUNTANT','TREASURER')) AS staff,
     (SELECT COUNT(*) FROM apartment_bills WHERE lifecycle_status = 'ISSUED') AS bills,
     (SELECT COUNT(*) FROM fee_payments WHERE status = 'VALID') AS payments,
     (SELECT COUNT(*) FROM voluntary_campaigns) AS campaigns,
     (SELECT COUNT(*) FROM voluntary_contributions WHERE status = 'VALID') AS contributions`,
);
console.info("summary", summary[0]);
console.info(`Mật khẩu các tài khoản mới: ${PASSWORD}`);

await pool.end();
