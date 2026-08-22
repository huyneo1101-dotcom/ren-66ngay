// Ca test cho các phép tính THUẦN của app (chuỗi ngày, phần trăm, ngày khủng hoảng),
// trích thẳng từ index.html — thư mục này trước 22/08/2026 không có file thử nào.
//
// Vì sao trích thay vì import: index.html là app một-file, các hàm này không đứng
// tách rời mà nằm giữa khối <script> gọi cả `document`. Trích đúng dải hàm THUẦN
// (không đụng DOM/localStorage: pad, dk, P, today, addD, diffD, rec, need, got,
// isHit, streak, hstreak, dayIx, rateAll) rồi chạy trong một sandbox có `S` giả.
//
// Chạy:    node test-tinh-chuoi.mjs
// Tự kiểm: node test-tinh-chuoi.mjs --tu-kiem

import vm from "node:vm";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const INDEX = path.join(APP_DIR, "index.html");

const DAU = "function pad(n){";
const CUOI_MARK = "function sysNight(";

function trichDaiHam(noiDung) {
  const iDau = noiDung.indexOf(DAU);
  const iCuoi = noiDung.indexOf(CUOI_MARK);
  if (iDau < 0 || iCuoi < 0 || iCuoi <= iDau) {
    throw new Error("Không trích được dải hàm — index.html đã đổi cấu trúc, sửa lại DAU/CUOI_MARK");
  }
  return noiDung.slice(iDau, iCuoi);
}

function dungSandbox(maNguon, sBanDau) {
  const sandbox = { S: sBanDau };
  vm.createContext(sandbox);
  vm.runInContext(maNguon, sandbox);
  return sandbox;
}

function ngayCachHomNay(sandbox, n) {
  return sandbox.addD(sandbox.today(), -n);
}

function ngayRong() {
  return { t: [], sleep: null, energy: null, m: null, crisis: false, closed: false, note: "", snz: 0 };
}

function chayCa(maNguon) {
  const ket = [];
  function ca(ten, than) {
    try {
      than();
      ket.push([ten, true, null]);
    } catch (e) {
      ket.push([ten, false, e.message]);
    }
  }

  // --- streak(): đếm ngược tới ngày đầu tiên KHÔNG đạt ---
  ca("streak đếm đúng chuỗi liên tục, dừng ở ngày đầu tiên hụt", () => {
    const S = { habits: [{ id: "a" }, { id: "b" }], days: {} };
    const sb = dungSandbox(maNguon, S);
    const homNay = sb.today();
    const d0 = homNay, d1 = sb.addD(homNay, -1), d2 = sb.addD(homNay, -2), d3 = sb.addD(homNay, -3);
    sb.S.days[d0] = { ...ngayRong(), t: ["a", "b"] };
    sb.S.days[d1] = { ...ngayRong(), t: ["a", "b"] };
    sb.S.days[d2] = { ...ngayRong(), t: ["a"] };     // hụt — chuỗi phải dừng ở đây
    sb.S.days[d3] = { ...ngayRong(), t: ["a", "b"] };
    assert.equal(sb.streak(), 2, "chuỗi phải là 2 (hôm nay + hôm qua), ngày hụt phải chặn lại");
  });

  // --- PHẢI CHẶN: ngày khủng hoảng chỉ cần 1 việc là ĐẠT, không cần đủ mọi việc ---
  ca("PHẢI CHẶN · ngày khủng hoảng (crisis) chỉ cần 1/2 việc vẫn tính ĐẠT", () => {
    const S = { habits: [{ id: "a" }, { id: "b" }], days: {} };
    const sb = dungSandbox(maNguon, S);
    const k = sb.today();
    sb.S.days[k] = { ...ngayRong(), t: ["a"], crisis: true };
    assert.equal(sb.isHit(k), true, "ngày crisis với 1/2 việc phải ĐẠT — luật riêng cho ngày khủng hoảng");
  });

  // --- đối chứng: ngày THƯỜNG (không crisis) làm 1/2 việc thì KHÔNG đạt ---
  ca("đối chứng · ngày thường làm thiếu việc thì KHÔNG đạt", () => {
    const S = { habits: [{ id: "a" }, { id: "b" }], days: {} };
    const sb = dungSandbox(maNguon, S);
    const k = sb.today();
    sb.S.days[k] = { ...ngayRong(), t: ["a"], crisis: false };
    assert.equal(sb.isHit(k), false, "ngày thường thiếu việc phải KHÔNG đạt, không được lây luật crisis");
  });

  // --- dayIx(): ngày thứ mấy trong 66 ngày ---
  ca("dayIx đếm đúng ngày thứ mấy kể từ ngày bắt đầu", () => {
    const S = { habits: [{ id: "a" }], days: {} };
    const sb = dungSandbox(maNguon, S);
    sb.S.start = sb.addD(sb.today(), -5);
    assert.equal(sb.dayIx(), 6, "bắt đầu 5 ngày trước thì hôm nay là ngày thứ 6");
  });

  // --- rateAll(): phần trăm đạt trên toàn chặng đã qua ---
  ca("rateAll tính đúng phần trăm ngày đạt trên số ngày đã qua", () => {
    const S = { habits: [{ id: "a" }], days: {} };
    const sb = dungSandbox(maNguon, S);
    const homNay = sb.today();
    sb.S.start = sb.addD(homNay, -2);
    sb.S.days[sb.addD(homNay, -2)] = { ...ngayRong(), t: ["a"] };
    sb.S.days[sb.addD(homNay, -1)] = { ...ngayRong(), t: [] };
    sb.S.days[homNay] = { ...ngayRong(), t: ["a"] };
    assert.equal(sb.rateAll(), 67, "2/3 ngày đạt phải làm tròn ra 67%");
  });

  return ket;
}

function inKet(ket) {
  let dauLen = true;
  for (const [ten, ok, loi] of ket) {
    console.log((ok ? "✓ " : "✗ ") + ten + (ok ? "" : " — " + loi));
    if (!ok) dauLen = false;
  }
  return dauLen;
}

function tuKiem() {
  const goc = readFileSync(INDEX, "utf-8");
  // Bản HỎNG: bỏ nhánh riêng cho ngày khủng hoảng, ép mọi ngày dùng chung một luật.
  const dongThat = 'function isHit(k){var r=rec(k);if(!r)return false;var n=got(k);return r.crisis?n>=1:(n>0&&n>=need())}';
  const dongHong = 'function isHit(k){var r=rec(k);if(!r)return false;var n=got(k);return (n>0&&n>=need())}';
  if (!goc.includes(dongThat)) {
    console.log("KHÔNG dựng được bản hỏng — dòng isHit trong index.html đã đổi, sửa lại test này");
    process.exit(1);
  }
  const hong = goc.replace(dongThat, dongHong);
  const maHong = trichDaiHam(hong);
  const ket = chayCa(maHong);
  const [, okCrisis] = ket.find(([ten]) => ten.startsWith("PHẢI CHẶN"));
  if (okCrisis) {
    console.log("TRƯỢT: bản hỏng (gỡ luật ngày khủng hoảng) vẫn xanh — ca không bắt được lỗi");
    process.exit(1);
  }
  console.log("ĐẠT: bản hỏng bị ca PHẢI CHẶN bắt đúng (isHit không còn phân biệt ngày khủng hoảng)");
  process.exit(0);
}

if (process.argv.includes("--tu-kiem")) {
  tuKiem();
} else {
  const noiDung = readFileSync(INDEX, "utf-8");
  const maNguon = trichDaiHam(noiDung);
  const ket = chayCa(maNguon);
  process.exit(inKet(ket) ? 0 : 1);
}
