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

await migrate();

const PASSWORD = "demo1234";
const passwordHash = await bcrypt.hash(PASSWORD, 10);
const admin = await findUserByUsername("admin");
if (!admin) throw new Error("Chưa có tài khoản admin. Chạy npm run seed trước.");
const adminActor = { id: admin.id, role: "ADMIN", username: admin.username };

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
  { room: "203", area: 55, head: "Phạm Minh Tuấn", birth: "1988-04-09", spouse: "Đặng Ngọc Ánh", spouseBirth: "1991-11-15", event: { status: "Tạm trú", startDate: "2026-12-01", endDate: "2026-12-31" } },
  { room: "301", area: 86, head: "Võ Thành Nam", birth: "1978-12-02", spouse: "Huỳnh Kim Oanh", spouseBirth: "1981-03-21", child: "Võ Gia Khang", childBirth: "2014-05-08" },
  { room: "302", area: 72, head: "Đinh Công Vinh", birth: "1982-07-30", spouse: "Mai Phương Thảo", spouseBirth: "1985-09-14" },
  { room: "303", area: 48, head: "Lương Thế Anh", birth: "1995-10-05" },
  { room: "401", area: 90, head: "Cao Nhật Quang", birth: "1976-01-18", spouse: "Tạ Bích Ngọc", spouseBirth: "1979-02-22" },
  { room: "402", area: 68, head: "Nghiêm Văn Phúc", birth: "1983-06-16", event: { status: "Tạm vắng", startDate: "2026-12-10", endDate: "2026-12-28" } },
  { room: "501", area: 80, head: "Chu Đình Khoa", birth: "1989-03-12", spouse: "Đỗ Lan Chi", spouseBirth: "1993-08-07" },
  { room: "502", area: 60, head: "Hà Minh Đức", birth: "1991-05-25", spouse: "Phùng Thuỳ Dương", spouseBirth: "1994-04-19" },
  { room: "601", area: 96, head: "Kiều Anh Dũng", birth: "1974-09-01", spouse: "Lâm Hồng Nhung", spouseBirth: "1977-12-11", child: "Kiều Bảo Châu", childBirth: "2012-07-03" },
  { room: "602", area: 52, head: "Ông Văn Thành", birth: "1980-11-29", event: { status: "Chuyển đi", startDate: "2026-11-20", endDate: "2026-11-20" } },
];

const roomIds = new Map();
for (const home of households) {
  let apt = await findApartmentByRoomNumber(home.room);
  if (!apt) {
    const id = await createApartment({ roomNumber: home.room, area: home.area });
    apt = { id, roomNumber: home.room };
    console.info("apartment", home.room);
  }
  roomIds.set(home.room, apt.id);

  const [existingHeads] = await pool.query(
    `SELECT r.id
     FROM residents r
     JOIN households h ON h.id = r.household_id
     WHERE h.apartment_id = ? AND r.relationship_to_head = 'Chủ hộ'
     LIMIT 1`,
    [apt.id],
  );
  if (existingHeads[0]) continue;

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
    await createResident(
      {
        apartmentId: apt.id,
        fullName: home.spouse,
        birthDate: home.spouseBirth,
        cccd: "",
        relationship: "Vợ/chồng",
      },
      admin.id,
    );
  }
  if (home.child) {
    await createResident(
      {
        apartmentId: apt.id,
        fullName: home.child,
        birthDate: home.childBirth,
        cccd: "",
        relationship: "Con",
      },
      admin.id,
    );
  }
  console.info("household", home.room, home.head);
}

const residentLogins = [
  { room: "201", username: "cudan201" },
  { room: "301", username: "cudan301" },
  { room: "401", username: "cudan401" },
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
  `SELECT id FROM fee_rate_configs WHERE effective_from <= '2026-12-01' LIMIT 1`,
);
if (!rateRows[0]) {
  await updateFeeRates(
    {
      serviceUnitPrice: 10000,
      managementUnitPrice: 7000,
      effectiveFrom: "2026-01-01",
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

const PERIOD = "2026-12";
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
  { room: "202", portion: 1, method: "BANK_TRANSFER", key: "22222222-2222-4222-8222-222222222222" },
  { room: "301", portion: 0.5, method: "CASH", key: "33333333-3333-4333-8333-333333333333" },
  { room: "401", portion: 0.4, method: "BANK_TRANSFER", key: "44444444-4444-4444-8444-444444444444" },
  { room: "1201", portion: 0.5, method: "CASH", key: "55555555-5555-4555-8555-555555555555" },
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

const [campaignRows] = await pool.query(
  `SELECT id, fund_code FROM voluntary_campaigns WHERE fund_code IN ('QUY_NGHEO', 'QUY_KHUYENHOC')`,
);
const campaignByCode = new Map(campaignRows.map((row) => [row.fund_code, row.id]));
if (!campaignByCode.has("QUY_NGHEO")) {
  const created = await createCampaign(
    {
      name: "Quỹ vì người nghèo",
      fundCode: "QUY_NGHEO",
      description: "Đợt vận động cuối năm cho các hộ khó khăn.",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    },
    bqtActor,
  );
  campaignByCode.set("QUY_NGHEO", created.campaign.id);
  console.info("campaign QUY_NGHEO");
}
if (!campaignByCode.has("QUY_KHUYENHOC")) {
  const created = await createCampaign(
    {
      name: "Quỹ khuyến học",
      fundCode: "QUY_KHUYENHOC",
      description: "Hỗ trợ học phí con em cư dân.",
      startDate: "2026-12-01",
      endDate: "2027-01-15",
    },
    adminActor,
  );
  campaignByCode.set("QUY_KHUYENHOC", created.campaign.id);
  console.info("campaign QUY_KHUYENHOC");
}

const contribKey = "66666666-6666-4666-8666-666666666666";
const [contrib] = await pool.query(
  `SELECT id FROM voluntary_contributions WHERE idempotency_key = ? LIMIT 1`,
  [contribKey],
);
if (!contrib[0]) {
  const apartmentId = roomIds.get("201") || (await findApartmentByRoomNumber("201"))?.id;
  await recordContribution(
    {
      campaignId: campaignByCode.get("QUY_NGHEO"),
      apartmentId,
      amount: 500000,
      paymentMethod: "CASH",
      payerName: "Nguyễn Văn Hải",
      note: "Ủng hộ đợt mẫu",
      idempotencyKey: contribKey,
    },
    treasurerActor,
  );
  console.info("contribution 201 -> QUY_NGHEO");
}

const [summary] = await pool.query(
  `SELECT
     (SELECT COUNT(*) FROM households) AS households,
     (SELECT COUNT(*) FROM users WHERE role IN ('BQT','ACCOUNTANT','TREASURER')) AS staff,
     (SELECT COUNT(*) FROM apartment_bills WHERE period_code = '2026-12') AS bills,
     (SELECT COUNT(*) FROM fee_payments WHERE status = 'VALID') AS payments,
     (SELECT COUNT(*) FROM voluntary_campaigns) AS campaigns`,
);
console.info("summary", summary[0]);
console.info(`Mật khẩu các tài khoản mới: ${PASSWORD}`);

await pool.end();
