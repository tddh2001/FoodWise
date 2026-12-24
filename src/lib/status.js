// Trạng thái nhắc việc theo số ngày còn lại (BR-01).
// Đây là quy tắc nhắc việc mặc định, KHÔNG phải tiêu chuẩn an toàn thực phẩm (BR-02).

// "order" là thứ tự ưu tiên khi sắp xếp (UX spec 2.1): số nhỏ đứng trước
const STATUSES = {
  today: { label: "Hết hạn hôm nay", icon: "today", order: 1 },
  overdue: { label: "Đã quá ngày ưu tiên", icon: "assignment_late", order: 2 },
  soon: { label: "Cần sử dụng sớm", icon: "hourglass_bottom", order: 3 },
  upcoming: { label: "Sắp đến hạn", icon: "schedule", order: 4 },
  plenty: { label: "Còn thời gian", icon: "calendar_today", order: 5 },
  untracked: { label: "Không theo dõi ngày", icon: "notifications_off", order: 6 },
};

const SELF_CHECK_TEXT = "Hãy tự kiểm tra trước khi dùng.";

// Số ngày còn lại = hạn trên bao bì − hôm nay (FR-04).
// Món không nhập hạn thì trả về null.
function getDaysLeft(food, today) {
  if (!food.priorityDate) {
    return null;
  }
  return daysBetween(today, food.priorityDate);
}

// Tìm trạng thái theo số ngày còn lại
function getStatusKey(daysLeft) {
  if (daysLeft === null) {
    return "untracked";
  }
  if (daysLeft < 0) {
    return "overdue";
  }
  if (daysLeft === 0) {
    return "today";
  }
  if (daysLeft <= 2) {
    return "soon";
  }
  if (daysLeft <= 5) {
    return "upcoming";
  }
  return "plenty";
}

// Dòng số ngày đi kèm nhãn: "Quá 3 ngày", "Hôm nay", "Còn 2 ngày"
function getDaysText(daysLeft) {
  if (daysLeft === null) {
    return "";
  }
  if (daysLeft < 0) {
    return "Quá " + -daysLeft + " ngày";
  }
  if (daysLeft === 0) {
    return "Hôm nay";
  }
  return "Còn " + daysLeft + " ngày";
}

// Hai trạng thái này phải kèm lời nhắc tự kiểm tra (BR-02)
function needsSelfCheck(statusKey) {
  return statusKey === "overdue" || statusKey === "today";
}

// Trạng thái được đưa vào danh sách "Cần chú ý" trên Tổng quan (FR-08)
function isAlertStatus(statusKey) {
  return statusKey === "today" || statusKey === "overdue" || statusKey === "soon";
}

// So sánh hai món để sắp xếp: theo trạng thái, rồi số ngày còn lại, rồi tên
function compareByPriority(foodA, foodB, today) {
  const daysA = getDaysLeft(foodA, today);
  const daysB = getDaysLeft(foodB, today);
  const orderA = STATUSES[getStatusKey(daysA)].order;
  const orderB = STATUSES[getStatusKey(daysB)].order;
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  if (daysA !== null && daysB !== null && daysA !== daysB) {
    return daysA - daysB;
  }
  return foodA.name.localeCompare(foodB.name, "vi");
}
