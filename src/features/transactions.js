// Ghi nhận đã dùng và đã bỏ đi (FR-06, FR-07, BR-03, BR-04).

const TRANSACTION_TYPES = {
  used: { label: "Đã dùng", icon: "rice_bowl" },
  discarded: { label: "Đã bỏ", icon: "delete" },
};

const DISCARD_REASONS = [
  { key: "spoiled", label: "Hư hỏng" },
  { key: "expired", label: "Quá ngày ưu tiên" },
  { key: "too-much", label: "Mua quá nhiều" },
  { key: "not-needed", label: "Không còn nhu cầu" },
  { key: "other", label: "Lý do khác" },
];

const REASON_NOTE_MAX_LENGTH = 200;

function getReasonLabel(reasonKey) {
  const reason = DISCARD_REASONS.find((item) => item.key === reasonKey);
  return reason ? reason.label : "";
}

// Kiểm tra biểu mẫu ghi nhận. Trả về đối tượng lỗi giống validateFoodForm.
// values: { type, quantityText, unit, date, reason, reasonNote }
function validateTransactionForm(food, values, today) {
  const errors = {};
  const quantity = parseQuantity(values.quantityText);
  const allowedUnits = getCompatibleUnits(food.unit);
  if (!allowedUnits.includes(values.unit)) {
    errors.unit = "Hãy chọn đơn vị.";
  }
  if (Number.isNaN(quantity) || quantity <= 0) {
    errors.quantity = "Số lượng phải lớn hơn 0.";
  } else if (countDecimals(values.quantityText) > 2) {
    errors.quantity = "Chỉ nhập tối đa 2 chữ số sau dấu phẩy.";
  } else if (!errors.unit && toBaseAmount(quantity, values.unit) > food.quantity) {
    const left = formatQuantity(food.quantity, values.unit);
    errors.quantity = "Chỉ còn " + left + ". Hãy nhập số nhỏ hơn hoặc bằng " + left + ".";
  }
  if (!isValidDateString(values.date)) {
    errors.date = "Hãy chọn ngày ghi nhận.";
  } else if (daysBetween(today, values.date) > 0) {
    errors.date = "Không chọn được ngày trong tương lai.";
  }
  if (values.type === "discarded" && !DISCARD_REASONS.some((item) => item.key === values.reason)) {
    errors.reason = "Hãy chọn lý do bỏ đi.";
  }
  if (values.reasonNote && values.reasonNote.length > REASON_NOTE_MAX_LENGTH) {
    errors.reasonNote = "Mô tả chỉ dài tối đa " + REASON_NOTE_MAX_LENGTH + " ký tự.";
  }
  return errors;
}

// Tạo giao dịch và trừ tồn kho. Giao dịch lưu kèm tên và nhóm của món (PRD mục 9).
function addTransaction(data, food, values) {
  const amount = toBaseAmount(parseQuantity(values.quantityText), values.unit);
  const transaction = {
    id: createId("tx"),
    foodId: food.id,
    foodName: food.name,
    foodGroup: food.group,
    type: values.type,
    quantity: amount,
    unit: values.unit,
    date: values.date,
    reason: values.type === "discarded" ? values.reason : "",
    reasonNote: values.type === "discarded" && values.reason === "other" ? values.reasonNote.trim() : "",
  };
  data.transactions.push(transaction);
  food.quantity = roundTwo(food.quantity - amount);
  food.updatedAt = values.date > food.updatedAt ? values.date : food.updatedAt;
  if (values.type === "used") {
    data.counters.usedCount = data.counters.usedCount + 1;
  } else {
    data.counters.discardedCount = data.counters.discardedCount + 1;
  }
  return transaction;
}

// Giao dịch xóa xong có cộng trả lại vào món được không?
// Chỉ cộng khi món còn trong danh sách và cùng loại đơn vị.
function canRestoreTransaction(data, transaction) {
  const food = findFood(data, transaction.foodId);
  return food !== null && getUnitKind(food.unit) === getUnitKind(transaction.unit);
}

// Xóa giao dịch nhập nhầm, cộng trả lại tồn kho (UD-05).
// Trả về true nếu đã cộng trả.
function deleteTransaction(data, transactionId, today) {
  const transaction = data.transactions.find((item) => item.id === transactionId);
  const restored = canRestoreTransaction(data, transaction);
  if (restored) {
    const food = findFood(data, transaction.foodId);
    food.quantity = roundTwo(food.quantity + transaction.quantity);
    food.updatedAt = today;
  }
  data.transactions = data.transactions.filter((item) => item.id !== transactionId);
  return restored;
}

// Giao dịch của một món, mới nhất trước
function getTransactionsOfFood(data, foodId) {
  return sortNewestFirst(data.transactions.filter((item) => item.foodId === foodId));
}

// Sắp xếp giao dịch: ngày mới nhất trước; cùng ngày thì cái ghi sau đứng trước
function sortNewestFirst(transactions) {
  return transactions
    .map((item, index) => ({ item: item, index: index }))
    .sort((a, b) => {
      if (a.item.date !== b.item.date) {
        return a.item.date < b.item.date ? 1 : -1;
      }
      return b.index - a.index;
    })
    .map((entry) => entry.item);
}

// Ngày cuối cùng món được ghi nhận (dùng làm "ngày hết" ở màn Đã hết)
function getLastTransactionDate(data, foodId) {
  const list = getTransactionsOfFood(data, foodId);
  return list.length > 0 ? list[0].date : "";
}
