// Điểm bắt đầu của ứng dụng: đọc dữ liệu, chọn màn hình theo địa chỉ (phần sau dấu #).
// Ví dụ "#/foods" là danh sách thực phẩm, "#/food/abc" là chi tiết món có mã "abc".

// 5 mục của điều hướng chính
const MAIN_NAV = [
  { route: "#/dashboard", label: "Tổng quan", icon: "space_dashboard" },
  { route: "#/foods", label: "Thực phẩm", icon: "kitchen" },
  { route: "#/journal", label: "Nhật ký", icon: "receipt_long" },
  { route: "#/report", label: "Báo cáo", icon: "bar_chart" },
  { route: "#/data", label: "Dữ liệu", icon: "database" },
];

// Các màn hình danh sách: được dùng làm nơi "quay về"
const LIST_ROUTES = ["#/dashboard", "#/foods", "#/foods/out", "#/journal"];

let currentRoute = "";
let previousRoute = "";

// Nơi quay về sau khi lưu hoặc bấm Hủy/Quay lại.
// Nếu màn trước là danh sách hay chi tiết món thì quay về đó, nếu không thì về defaultRoute.
function getBackRoute(defaultRoute) {
  if (LIST_ROUTES.includes(previousRoute) || previousRoute.startsWith("#/food/")) {
    return previousRoute;
  }
  return defaultRoute;
}

// Chuyển sang màn hình khác. Nếu địa chỉ không đổi thì vẽ lại màn hình hiện tại
// (trình duyệt không báo "hashchange" khi gán cùng một địa chỉ).
function goTo(route) {
  if (location.hash === route) {
    handleRoute();
  } else {
    location.hash = route;
  }
}

// Tìm màn hình theo địa chỉ. Trả về { page, title, navRoute, showNav }.
function findPage(route) {
  const parts = route.replace(/^#\/?/, "").split("/");
  const name = parts[0];
  const id = parts[1];

  // Ứng dụng còn trống thì các màn hình danh sách hiện màn Bắt đầu (UF-01)
  const needsData = ["", "start", "dashboard", "foods", "journal", "report"];
  if (isDataEmpty(appData) && needsData.includes(name)) {
    return { page: renderStartPage(), title: "Bắt đầu", showNav: false };
  }

  if (name === "foods" && id === "out") {
    return { page: renderOutOfStockPage(), title: "Đã hết", navRoute: "#/foods" };
  }
  if (name === "foods") {
    return { page: renderFoodListPage(), title: "Thực phẩm", navRoute: "#/foods" };
  }
  if (name === "food") {
    return { page: renderFoodDetailPage(id), title: "Chi tiết thực phẩm", navRoute: "#/foods" };
  }
  if (name === "add") {
    return { page: renderFoodFormPage("add", null), title: "Thêm thực phẩm", showNav: false };
  }
  if (name === "edit") {
    return { page: renderFoodFormPage("edit", id), title: "Sửa thực phẩm", showNav: false };
  }
  if (name === "restock") {
    return { page: renderFoodFormPage("restock", id), title: "Nhập lại thực phẩm", showNav: false };
  }
  if (name === "record") {
    return { page: renderRecordPage(id, parts[2]), title: "Ghi nhận", showNav: false };
  }
  if (name === "journal") {
    return { page: renderJournalPage(), title: "Nhật ký", navRoute: "#/journal" };
  }
  if (name === "report") {
    return { page: renderReportPage(), title: "Báo cáo", navRoute: "#/report" };
  }
  if (name === "data") {
    return { page: renderDataPage(), title: "Dữ liệu", navRoute: "#/data" };
  }
  return { page: renderDashboardPage(), title: "Tổng quan", navRoute: "#/dashboard" };
}

// Vẽ màn hình ứng với địa chỉ hiện tại
function handleRoute() {
  const route = location.hash || "#/dashboard";
  const isNewPage = route !== currentRoute;
  if (isNewPage) {
    previousRoute = currentRoute;
    currentRoute = route;
  }

  const result = findPage(route);
  const main = document.getElementById("app");
  clearElement(main);
  main.appendChild(result.page);

  document.title = result.title + " · FoodWise";
  document.body.classList.toggle("no-nav", result.showNav === false);
  for (const link of document.querySelectorAll(".main-nav a")) {
    if (link.getAttribute("href") === result.navRoute) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  // Sang màn hình mới thì cuộn lên đầu và đưa con trỏ tới tiêu đề,
  // để người dùng trình đọc màn hình biết đã sang trang khác
  if (isNewPage) {
    window.scrollTo(0, 0);
    const heading = main.querySelector("h1");
    if (heading && !main.contains(document.activeElement)) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }
}

// Tạo thanh điều hướng chính
function renderMainNav() {
  const list = el("ul");
  for (const item of MAIN_NAV) {
    list.appendChild(el("li", {}, el("a", { href: item.route }, icon(item.icon), el("span", { text: item.label }))));
  }
  document.getElementById("main-nav").appendChild(list);
}

// Dải cảnh báo khi trình duyệt không cho lưu dữ liệu (E12-1)
function renderStorageBanner() {
  if (storageProblem !== "blocked") {
    return;
  }
  const banner = el("div", { class: "storage-banner", role: "alert" }, icon("warning"),
    el("span", { text: "Trình duyệt không cho lưu dữ liệu. Bạn vẫn xem thử được nhưng dữ liệu sẽ mất khi đóng trang." }));
  document.querySelector(".app-header").after(banner);
}

function startApp() {
  loadData();
  renderMainNav();
  renderStorageBanner();
  window.addEventListener("hashchange", handleRoute);
  handleRoute();
  if (storageProblem === "read-error") {
    showReadErrorDialog();
  }
}

startApp();
