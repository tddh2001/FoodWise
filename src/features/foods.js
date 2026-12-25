// Quản lý thực phẩm (FR-01, FR-02, FR-03).
// Các hàm ở đây nhận "data" làm tham số để dễ kiểm thử.

const FOOD_GROUPS = [
  "Rau củ", "Trái cây", "Thịt", "Cá & hải sản", "Trứng", "Sữa & chế phẩm",
  "Đồ uống", "Ngũ cốc & tinh bột", "Gia vị", "Đồ khô & đóng hộp", "Dùng ngay", "Khác",
];

// Nhóm "Dùng ngay": sữa chua, bánh, kẹo, đồ ăn nhanh… ăn được luôn, không cần nấu.
// Món nhóm này không được dùng để gợi ý món nấu; ở Tổng quan có nút "Dùng" thay cho "Đề xuất món".
const READY_GROUP = "Dùng ngay";

function isReadyToEat(food) {
  return food.group === READY_GROUP;
}

// FoodWise chỉ quản lý đồ ăn trong tủ lạnh, nên vị trí là các ngăn của tủ
const LOCATIONS = ["Ngăn mát", "Ngăn đông", "Cửa tủ"];

// Vị trí ở bản cũ (khi còn quản lý cả ngoài tủ lạnh) đổi sang vị trí mới; "" là chưa chọn
const OLD_LOCATIONS = { "Tủ lạnh": "Ngăn mát", "Kệ bếp": "", "Khác": "" };

const NAME_MAX_LENGTH = 60;
const NOTE_MAX_LENGTH = 200;

// Tạo mã riêng cho mỗi bản ghi, ví dụ "food-lq3k9x-ab12"
function createId(prefix) {
  const randomPart = Math.random().toString(36).slice(2, 6);
  return prefix + "-" + Date.now().toString(36) + "-" + randomPart;
}

function findFood(data, foodId) {
  return data.foods.find((food) => food.id === foodId) || null;
}

// Món còn hàng (hiện ở danh sách chính)
function getFoodsInStock(data) {
  return data.foods.filter((food) => food.quantity > 0);
}

// Món đã hết (Q11)
function getOutOfStockFoods(data) {
  return data.foods.filter((food) => food.quantity === 0);
}

// Danh sách "Cần chú ý" trên Tổng quan, đã sắp xếp (FR-05, FR-08)
function getAlertFoods(data, today) {
  return getFoodsInStock(data)
    .filter((food) => isAlertStatus(getStatusKey(getDaysLeft(food, today))))
    .sort((a, b) => compareByPriority(a, b, today));
}

// Kiểm tra biểu mẫu thêm/sửa. Trả về đối tượng lỗi { tênTrường: "câu báo lỗi" }.
// mode là "add" (thêm) hoặc "edit" (sửa).
function validateFoodForm(values, mode) {
  const errors = {};
  const name = values.name.trim();
  if (name === "") {
    errors.name = "Hãy nhập tên thực phẩm.";
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.name = "Tên chỉ dài tối đa " + NAME_MAX_LENGTH + " ký tự.";
  }
  if (!FOOD_GROUPS.includes(values.group)) {
    errors.group = "Hãy chọn nhóm thực phẩm.";
  }
  if (!UNITS.includes(values.unit)) {
    errors.unit = "Hãy chọn đơn vị.";
  }
  const quantity = parseQuantity(values.quantityText);
  if (Number.isNaN(quantity)) {
    errors.quantity = mode === "add"
      ? "Số lượng phải là số lớn hơn 0."
      : "Số lượng phải là số lớn hơn hoặc bằng 0.";
  } else if (countDecimals(values.quantityText) > 2) {
    errors.quantity = "Chỉ nhập tối đa 2 chữ số sau dấu phẩy.";
  } else if (mode === "add" && quantity === 0) {
    errors.quantity = "Số lượng phải là số lớn hơn 0.";
  }
  if (values.priorityDate && !isValidDateString(values.priorityDate)) {
    errors.priorityDate = "Ngày không hợp lệ.";
  }
  if (values.purchaseDate && !isValidDateString(values.purchaseDate)) {
    errors.purchaseDate = "Ngày không hợp lệ.";
  }
  if (values.note.length > NOTE_MAX_LENGTH) {
    errors.note = "Ghi chú chỉ dài tối đa " + NOTE_MAX_LENGTH + " ký tự.";
  }
  return errors;
}

// Lấy các trường từ biểu mẫu (đã kiểm tra) thành dữ liệu để lưu
function foodFieldsFromForm(values) {
  return {
    name: values.name.trim(),
    group: values.group,
    unit: values.unit,
    quantity: toBaseAmount(parseQuantity(values.quantityText), values.unit),
    priorityDate: values.priorityDate || "",
    purchaseDate: values.purchaseDate || "",
    location: LOCATIONS.includes(values.location) ? values.location : "",
    note: values.note.trim(),
  };
}

// Thêm món mới. Mỗi lần mua là một bản ghi riêng (UD-02).
function addFood(data, values, today) {
  const food = foodFieldsFromForm(values);
  food.id = createId("food");
  food.createdAt = today;
  food.updatedAt = today;
  data.foods.push(food);
  data.counters.foodsAdded = data.counters.foodsAdded + 1;
  data.settings.lastGroup = food.group;
  data.settings.lastUnit = food.unit;
  return food;
}

// Sửa món (chỉ để chữa lỗi nhập, UD-02)
function updateFood(data, foodId, values, today) {
  const food = findFood(data, foodId);
  Object.assign(food, foodFieldsFromForm(values));
  food.updatedAt = today;
  return food;
}

// Xóa món. Giao dịch đã có vẫn được giữ (UD-04).
function deleteFood(data, foodId) {
  data.foods = data.foods.filter((food) => food.id !== foodId);
}

// Đếm số giao dịch của một món
function countTransactionsOfFood(data, foodId) {
  return data.transactions.filter((transaction) => transaction.foodId === foodId).length;
}

// ---------- Nút − / + ở Tủ lạnh ----------

// Mỗi lần bấm − hoặc + đổi bao nhiêu (đơn vị gốc): 50 g hoặc 50 ml, còn quả, bó, hộp… là 1
function getStepAmount(food) {
  const kind = getUnitKind(food.unit);
  return kind === "weight" || kind === "volume" ? 50 : 1;
}

// Nút +: cộng thêm số lượng cho món (amount tính bằng đơn vị gốc)
function addFoodQuantity(data, foodId, amount, today) {
  const food = findFood(data, foodId);
  food.quantity = roundTwo(food.quantity + amount);
  food.updatedAt = today;
  return food;
}

// ---------- Đồ dư sau khi nấu ----------

// Số ngày nhắc dùng sớm cho đồ dư, theo nhóm. Chỉ là ngày nhắc việc mặc định,
// không phải hạn an toàn (BR-01, BR-02); người dùng sửa được ở Chi tiết.
const LEFTOVER_DAYS = { "Thịt": 2, "Cá & hải sản": 2, "Trứng": 10 };
const LEFTOVER_DEFAULT_DAYS = 3;

function getLeftoverDays(group) {
  return LEFTOVER_DAYS[group] || LEFTOVER_DEFAULT_DAYS;
}

// Cất một nguyên liệu còn dư vào tủ lạnh (ngăn mát), ngày ưu tiên đặt sẵn theo nhóm.
// amount: số lượng theo unit (không phải đơn vị gốc).
function addLeftoverFood(data, ingredient, amount, unit, recipeName, today) {
  const group = FOOD_GROUPS.includes(ingredient.group) ? ingredient.group : "Khác";
  return addFood(data, {
    name: ingredient.name,
    group: group,
    unit: unit,
    quantityText: formatNumber(amount),
    priorityDate: addDays(today, getLeftoverDays(group)),
    purchaseDate: today,
    location: "Ngăn mát",
    note: "Còn dư sau khi nấu " + recipeName,
  }, today);
}
