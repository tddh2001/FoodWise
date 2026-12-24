// Đơn vị và số lượng (FR-03, BR-07).
// Khối lượng lưu bằng g, thể tích lưu bằng ml ("đơn vị gốc").
// Chỉ khi hiển thị mới đổi sang kg hoặc lít.

const UNITS = ["g", "kg", "ml", "lít", "quả", "cái", "bó", "hộp", "gói", "chai", "túi"];

// Mỗi đơn vị bằng bao nhiêu đơn vị gốc
const UNIT_FACTORS = { g: 1, kg: 1000, ml: 1, "lít": 1000 };

// Loại của đơn vị: "khối lượng", "thể tích", hoặc chính tên đơn vị (quả, hộp...)
function getUnitKind(unit) {
  if (unit === "g" || unit === "kg") {
    return "weight";
  }
  if (unit === "ml" || unit === "lít") {
    return "volume";
  }
  return unit;
}

// Các đơn vị đổi qua lại được với đơn vị đã cho (UD-03)
function getCompatibleUnits(unit) {
  const kind = getUnitKind(unit);
  if (kind === "weight") {
    return ["g", "kg"];
  }
  if (kind === "volume") {
    return ["ml", "lít"];
  }
  return [unit];
}

// Làm tròn tối đa 2 chữ số thập phân
function roundTwo(number) {
  return Math.round((number + Number.EPSILON) * 100) / 100;
}

// Đổi số lượng theo đơn vị người dùng chọn sang đơn vị gốc. Ví dụ 1,5 kg -> 1500
function toBaseAmount(amount, unit) {
  const factor = UNIT_FACTORS[unit] || 1;
  return roundTwo(amount * factor);
}

// Đổi từ đơn vị gốc sang đơn vị hiển thị. Ví dụ 1500 (g) sang kg -> 1,5
function fromBaseAmount(baseAmount, unit) {
  const factor = UNIT_FACTORS[unit] || 1;
  return roundTwo(baseAmount / factor);
}

// Đếm số chữ số sau dấu phẩy (hoặc dấu chấm) trong chữ người dùng gõ
function countDecimals(text) {
  const parts = String(text).trim().replace(",", ".").split(".");
  return parts.length > 1 ? parts[1].length : 0;
}

// Đọc số người dùng gõ. Nhận cả "0,5" và "0.5". Không phải số thì trả về NaN.
function parseQuantity(text) {
  const clean = String(text).trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) {
    return NaN;
  }
  return Number(clean);
}

// Viết số kiểu Việt Nam: 0.5 -> "0,5"
function formatNumber(number) {
  return String(roundTwo(number)).replace(".", ",");
}

// Số lượng kèm đơn vị, ví dụ formatQuantity(1500, "kg") -> "1,5 kg"
function formatQuantity(baseAmount, unit) {
  return formatNumber(fromBaseAmount(baseAmount, unit)) + " " + unit;
}
