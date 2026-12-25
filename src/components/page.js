// Những việc mọi trang đều làm: đọc dữ liệu, chuyển trang, quay lại, thông báo.
// Mỗi màn hình là một file HTML riêng; file này được nạp vào tất cả các trang.

// Bắt đầu một trang. Chưa đăng nhập thì chuyển sang màn Đăng nhập.
// needsData = true nghĩa là trang cần có dữ liệu,
// nếu ứng dụng còn trống thì chuyển sang màn Bắt đầu (UF-01).
// Trả về false nếu đã chuyển đi, khi đó trang không cần vẽ gì nữa.
function startPage(needsData) {
  loadData();
  // Trình duyệt chặn lưu dữ liệu thì không nhớ được tên, nên bỏ qua đăng nhập
  if (getUserName() === "" && storageProblem !== "blocked") {
    location.replace("login.html");
    return false;
  }
  syncServingsWithMembers(appData);
  renderNav();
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

// ---------- Thanh điều hướng ----------
// Điện thoại: 4 mục chính + "Thêm" ở cạnh dưới. Máy tính: mọi mục ở cột trái.
// Mỗi trang ghi mục đang chọn trong HTML: <nav id="main-nav" data-active="menu">.

const NAV_ITEMS = [
  { key: "index", href: "index.html", label: "Tổng quan", icon: "dashboard", main: true },
  { key: "recipes", href: "recipes.html", label: "Món ăn", icon: "menu_book", main: true },
  { key: "menu", href: "menu.html", label: "Thực đơn", icon: "restaurant_menu", main: true },
  { key: "shopping", href: "shopping.html", label: "Đi chợ", icon: "shopping_cart", main: true },
  { key: "fridge", href: "foods.html", label: "Tủ lạnh", icon: "kitchen" },
  { key: "family", href: "family.html", label: "Gia đình", icon: "group" },
  { key: "data", href: "data.html", label: "Dữ liệu", icon: "database" },
];

function renderNav() {
  const nav = document.getElementById("main-nav");
  if (!nav) {
    return;
  }
  const active = nav.dataset.active;
  const activeItem = NAV_ITEMS.find((item) => item.key === active);
  const list = el("ul");
  for (const item of NAV_ITEMS) {
    list.appendChild(el("li", { class: item.main ? "" : "nav-extra" },
      el("a", { href: item.href, "aria-current": item.key === active ? "page" : null },
        icon(item.icon), el("span", { text: item.label }),
        item.key === "shopping" ? el("span", { class: "nav-badge", id: "shopping-badge", hidden: true }) : null)));
  }
  // Mục "Thêm" chỉ có trên điện thoại; đang ở một mục phụ thì "Thêm" được tô đậm
  const moreIsActive = active === "more" || (activeItem && !activeItem.main);
  list.appendChild(el("li", { class: "nav-more" },
    el("a", { href: "more.html", "aria-current": moreIsActive ? "page" : null },
      icon("more_horiz"), el("span", { text: "Thêm" }))));
  clearElement(nav);
  nav.append(
    el("div", { class: "nav-logo" },
      el("a", { href: "index.html", class: "logo", "aria-label": "FoodWise, về Tổng quan" }, icon("nutrition"), el("span", { text: "FoodWise" }))),
    list,
    userBox("nav-user"),
  );
  updateShoppingBadge();
}

// ---------- Người đang dùng ----------

// Ô "tên người dùng + Đăng xuất" (cuối cột trái trên máy tính, và ở trang "Thêm" trên điện thoại)
function userBox(className) {
  const name = getUserName();
  if (name === "") {
    return null;
  }
  return el("div", { class: className },
    icon("person"),
    el("span", { class: "user-name", text: name }),
    button("Đăng xuất", null, { class: "button button-text", onclick: confirmLogout }),
  );
}

function confirmLogout() {
  showDialog({
    title: "Đăng xuất",
    content: ["Đăng xuất khỏi FoodWise? Dữ liệu tủ lạnh, thực đơn… vẫn được giữ trên máy này."],
    buttons: [
      { text: "Hủy" },
      { text: "Đăng xuất", kind: "primary", onClick: () => {
        clearUserName();
        location.replace("login.html");
      } },
    ],
  });
}

// Số nhỏ trên mục "Đi chợ": số món tuần này còn phải mua (chỉ khi tuần này có thực đơn)
function updateShoppingBadge() {
  const badge = document.getElementById("shopping-badge");
  if (!badge || !appData) {
    return;
  }
  const today = todayString();
  const weekStart = startOfWeek(today);
  if (!weekHasMenu(appData, weekStart)) {
    return;
  }
  loadRecipeBook().then((loaded) => {
    if (!loaded) {
      return;
    }
    const left = buildShoppingList(appData, weekStart, today).filter((item) => !isBought(appData, weekStart, item.key)).length;
    badge.textContent = String(left);
    badge.setAttribute("aria-label", "còn " + left + " món phải mua");
    badge.hidden = left === 0;
  });
}

// ---------- Sổ món ăn ----------

// Đọc hai tệp JSON món ăn và nguyên liệu. Trả về Promise: true nếu đọc được.
// Trình duyệt chỉ đọc được tệp JSON khi app chạy qua địa chỉ web (Vercel hoặc server trên máy),
// không đọc được khi mở file HTML bằng cách nhấp đúp.
// Mỗi trang chỉ đọc một lần; gọi lại thì dùng kết quả đã đọc.
let recipeBookPromise = null;
function loadRecipeBook() {
  if (recipeBookPromise) {
    return recipeBookPromise;
  }
  const readJson = (url) => fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(url);
    }
    return response.json();
  });
  recipeBookPromise = Promise.all([readJson("data/ingredients.json"), readJson("data/recipes.json")])
    .then((results) => {
      setRecipeData(results[0], results[1]);
      mergeCustomRecipes(appData);
      return true;
    })
    .catch(() => false);
  return recipeBookPromise;
}

// Lời báo khi không đọc được sổ món ăn
function recipeLoadError() {
  return emptyState("Không tải được danh sách món ăn. Hãy mở FoodWise qua địa chỉ web (ví dụ https://foodwise-gray.vercel.app), không mở bằng cách nhấp đúp file.");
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
