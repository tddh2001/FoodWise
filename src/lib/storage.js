// Mọi việc đọc và ghi localStorage đều đi qua file này (FR-10).

const STORAGE_KEY = "foodwise-data";
const DATA_VERSION = 1;

// Dữ liệu của cả ứng dụng, dùng chung cho mọi màn hình
let appData = createEmptyData();

// Vấn đề với bộ nhớ trình duyệt: null, "blocked" (bị chặn) hoặc "read-error" (đọc lỗi)
let storageProblem = null;

function createEmptyData() {
  return {
    version: DATA_VERSION,
    foods: [],
    transactions: [],
    // Số liệu thử nghiệm (FR-21), chỉ nằm trên thiết bị và trong tệp sao lưu
    counters: { foodsAdded: 0, alertViews: 0, usedCount: 0, discardedCount: 0 },
    // Nhóm và đơn vị chọn lần trước, để điền sẵn khi thêm món mới (NFR-07)
    settings: { lastGroup: "Khác", lastUnit: "cái" },
    // Thành viên gia đình: { id, name, avoid: [nhãn khẩu vị / dị ứng] }
    members: [],
    // Số người ăn, dùng để tính lượng nguyên liệu
    servings: 4,
    // Thực đơn theo ngày: { "YYYY-MM-DD": [ { id, recipeId, slot, cooked } ] }
    mealPlan: {},
    // Đồ đã mua trong danh sách đi chợ: { ngày đầu tuần: { mã dòng: true } }
    shoppingChecked: {},
    // Mã các món ăn cả nhà thích
    favorites: [],
    // Món ăn và nguyên liệu nhà mình tự thêm (xem custom-recipes.js)
    customRecipes: [],
    customIngredients: [],
  };
}

// Ứng dụng còn trống: chưa có thực phẩm và chưa có giao dịch nào
function isDataEmpty(data) {
  return data.foods.length === 0 && data.transactions.length === 0;
}

// Thử ghi rồi xóa một giá trị để biết trình duyệt có cho dùng localStorage không
function isStorageAvailable() {
  try {
    localStorage.setItem("foodwise-test", "1");
    localStorage.removeItem("foodwise-test");
    return true;
  } catch (error) {
    return false;
  }
}

// Đọc dữ liệu khi mở ứng dụng
function loadData() {
  if (!isStorageAvailable()) {
    storageProblem = "blocked";
    appData = createEmptyData();
    return;
  }
  const text = localStorage.getItem(STORAGE_KEY);
  if (text === null) {
    appData = createEmptyData();
    return;
  }
  try {
    const saved = JSON.parse(text);
    const check = validateAppData(saved);
    if (!check.ok) {
      throw new Error(check.message);
    }
    appData = check.data;
  } catch (error) {
    // Không ghi đè dữ liệu hỏng, để người dùng còn khôi phục được (UX spec SCR-016)
    storageProblem = "read-error";
    appData = createEmptyData();
  }
}

// Ghi dữ liệu. Trả về true nếu lưu được.
function saveData() {
  if (storageProblem === "blocked") {
    return true; // Chỉ giữ trong bộ nhớ tạm; người dùng đã được báo bằng dải cảnh báo
  }
  if (storageProblem === "read-error") {
    return false; // Không ghi đè dữ liệu cũ khi chưa khôi phục
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    return true;
  } catch (error) {
    return false;
  }
}

// Thực hiện một thay đổi rồi lưu. Nếu lưu không được thì trả dữ liệu về như cũ.
// changeFunction là hàm sửa appData. Trả về true nếu thành công.
function commitChange(changeFunction) {
  const backupText = JSON.stringify(appData);
  changeFunction();
  if (saveData()) {
    return true;
  }
  appData = JSON.parse(backupText);
  return false;
}

// Thay toàn bộ dữ liệu (dùng khi khôi phục hoặc nạp dữ liệu mẫu)
function replaceAllData(newData) {
  const oldData = appData;
  const oldProblem = storageProblem;
  appData = newData;
  if (storageProblem === "read-error") {
    storageProblem = null;
  }
  if (saveData()) {
    return true;
  }
  appData = oldData;
  storageProblem = oldProblem;
  return false;
}

// ---------- Đăng nhập đơn giản ----------
// Chỉ nhớ tên người dùng trên máy này, không có mật khẩu, không gửi đi đâu.
// Tên lưu ở một khóa riêng, không nằm trong tệp sao lưu.

const USER_KEY = "foodwise-user";
const USER_NAME_MAX_LENGTH = 30;

// Tên người đang dùng, chưa đăng nhập thì là ""
function getUserName() {
  try {
    return localStorage.getItem(USER_KEY) || "";
  } catch (error) {
    return "";
  }
}

// Kiểm tra tên nhập ở màn Đăng nhập. Trả về lời báo lỗi, hoặc "" nếu tên hợp lệ.
function validateUserName(name) {
  const text = name.trim();
  if (text === "") {
    return "Hãy nhập tên của bạn.";
  }
  if (text.length > USER_NAME_MAX_LENGTH) {
    return "Tên chỉ dài tối đa " + USER_NAME_MAX_LENGTH + " ký tự.";
  }
  return "";
}

// Lưu tên. Trả về true nếu lưu được.
function saveUserName(name) {
  try {
    localStorage.setItem(USER_KEY, name.trim());
    return true;
  } catch (error) {
    return false;
  }
}

// Đăng xuất: chỉ quên tên, dữ liệu tủ lạnh vẫn giữ nguyên
function clearUserName() {
  try {
    localStorage.removeItem(USER_KEY);
  } catch (error) {
    // Không xóa được thì thôi
  }
}
