// Những việc mọi trang đều làm: đọc dữ liệu, chuyển trang, quay lại, thông báo.
// Mỗi màn hình là một file HTML riêng; file này được nạp vào tất cả các trang.

// Bắt đầu một trang. needsData = true nghĩa là trang cần có dữ liệu,
// nếu ứng dụng còn trống thì chuyển sang màn Bắt đầu (UF-01).
// Trả về false nếu đã chuyển đi, khi đó trang không cần vẽ gì nữa.
function startPage(needsData) {
  loadData();
  if (needsData && isDataEmpty(appData) && storageProblem !== "read-error") {
    location.replace("start.html");
    return false;
  }
  showStorageBanner();
  showPendingToast();
  if (storageProblem === "read-error") {
    showReadErrorDialog();
  }
  return true;
}

// Lấy một giá trị trên địa chỉ trang, ví dụ "food-detail.html?id=abc" → getQueryParam("id") = "abc"
function getQueryParam(name) {
  return new URLSearchParams(location.search).get(name) || "";
}

// ---------- Nhớ trang trước để quay lại ----------
// Trang danh sách và trang chi tiết ghi lại địa chỉ của mình;
// biểu mẫu đọc địa chỉ đó để biết lưu xong thì quay về đâu.

const LAST_PAGE_KEY = "foodwise-last-page";

// Đọc/ghi sessionStorage có thể bị trình duyệt chặn, nên luôn bọc trong try
function readSession(key) {
  try {
    return sessionStorage.getItem(key) || "";
  } catch (error) {
    return "";
  }
}

function writeSession(key, value) {
  try {
    if (value) {
      sessionStorage.setItem(key, value);
    } else {
      sessionStorage.removeItem(key);
    }
  } catch (error) {
    // Không nhớ được thì thôi, các nút sẽ quay về trang mặc định
  }
}

// Ghi lại trang hiện tại (gọi ở trang danh sách và trang chi tiết)
function rememberThisPage() {
  const fileName = location.pathname.split("/").pop() || "index.html";
  writeSession(LAST_PAGE_KEY, fileName + location.search);
}

// Trang để quay về; chưa nhớ trang nào thì dùng defaultUrl
function getReturnUrl(defaultUrl) {
  return readSession(LAST_PAGE_KEY) || defaultUrl;
}

// ---------- Chuyển trang ----------

// Chuyển sang trang khác, kèm một thông báo sẽ hiện ở trang mới
function goToPage(url, toastMessage) {
  writeSession("foodwise-toast", toastMessage || "");
  location.href = url;
}

// Hiện thông báo mà trang trước để lại (nếu có)
function showPendingToast() {
  const message = readSession("foodwise-toast");
  if (message) {
    writeSession("foodwise-toast", "");
    showToast(message);
  }
}

// Dải cảnh báo khi trình duyệt không cho lưu dữ liệu (E12-1)
function showStorageBanner() {
  if (storageProblem !== "blocked") {
    return;
  }
  const banner = el("div", { class: "storage-banner", role: "alert" }, icon("warning"),
    el("span", { text: "Trình duyệt không cho lưu dữ liệu. Bạn vẫn xem thử được nhưng dữ liệu sẽ mất khi đóng trang." }));
  document.getElementById("app").before(banner);
}

// Vẽ các biểu tượng đã khai báo sẵn trong HTML bằng thuộc tính data-icon,
// ví dụ <span data-icon="kitchen"></span> trong thanh điều hướng
function drawIcons() {
  for (const holder of document.querySelectorAll("[data-icon]")) {
    holder.replaceWith(icon(holder.dataset.icon));
  }
}

// ---------- Địa chỉ các trang ----------

function foodDetailUrl(foodId) {
  return "food-detail.html?id=" + encodeURIComponent(foodId);
}

function recordUrl(foodId, type) {
  return "record.html?id=" + encodeURIComponent(foodId) + "&type=" + type;
}

function foodFormUrl(mode, foodId) {
  return "food-form.html?mode=" + mode + (foodId ? "&id=" + encodeURIComponent(foodId) : "");
}
