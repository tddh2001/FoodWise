// Các hàm làm việc với ngày.
// Trong dữ liệu, ngày luôn được lưu dạng chuỗi "YYYY-MM-DD", ví dụ "2026-12-24".

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Thêm số 0 phía trước cho đủ 2 chữ số: 5 -> "05"
function padTwo(number) {
  return String(number).padStart(2, "0");
}

// Đổi một đối tượng Date thành chuỗi "YYYY-MM-DD" theo giờ trên thiết bị
function toDateString(date) {
  return date.getFullYear() + "-" + padTwo(date.getMonth() + 1) + "-" + padTwo(date.getDate());
}

// Ngày hôm nay trên thiết bị (FR-04)
function todayString() {
  return toDateString(new Date());
}

// Kiểm tra chuỗi có đúng dạng "YYYY-MM-DD" và là ngày có thật không
function isValidDateString(text) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const parts = text.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.getFullYear() === parts[0] && date.getMonth() === parts[1] - 1 && date.getDate() === parts[2];
}

// Đổi chuỗi ngày thành số ngày tính từ mốc 1970 (dùng giờ UTC để không bị lệch giờ mùa hè)
function dayNumber(text) {
  const parts = text.split("-").map(Number);
  return Math.round(Date.UTC(parts[0], parts[1] - 1, parts[2]) / MS_PER_DAY);
}

// Số ngày từ ngày "from" đến ngày "to". Ví dụ từ 24/12 đến 26/12 là 2.
function daysBetween(fromText, toText) {
  return dayNumber(toText) - dayNumber(fromText);
}

// Cộng thêm (hoặc trừ đi, nếu số âm) một số ngày
function addDays(text, days) {
  const parts = text.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2] + days);
  return toDateString(date);
}

// Cộng thêm một số tháng, giữ ngày 1 của tháng: "2026-12-01" + 1 -> "2027-01-01"
function addMonths(text, months) {
  const parts = text.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1 + months, 1);
  return toDateString(date);
}

// Ngày thứ Hai của tuần chứa ngày đã cho
function startOfWeek(text) {
  const parts = text.split("-").map(Number);
  const weekDay = new Date(parts[0], parts[1] - 1, parts[2]).getDay(); // 0 = Chủ nhật
  const daysSinceMonday = (weekDay + 6) % 7;
  return addDays(text, -daysSinceMonday);
}

// Ngày 1 của tháng chứa ngày đã cho
function startOfMonth(text) {
  return text.slice(0, 8) + "01";
}

// "2026-12-24" -> "24/12/2026"
function formatDate(text) {
  const parts = text.split("-");
  return parts[2] + "/" + parts[1] + "/" + parts[0];
}

// "2026-12-24" -> "24/12"
function formatShortDate(text) {
  const parts = text.split("-");
  return parts[2] + "/" + parts[1];
}

// Khoảng thời gian, ví dụ "16/12 – 22/12/2026".
// Nếu hai ngày khác năm thì ghi đủ năm cho cả hai.
function formatRange(startText, endText) {
  if (startText.slice(0, 4) === endText.slice(0, 4)) {
    return formatShortDate(startText) + " – " + formatDate(endText);
  }
  return formatDate(startText) + " – " + formatDate(endText);
}
