// Điểm bắt đầu của ứng dụng: đọc dữ liệu, chọn màn hình theo địa chỉ (phần sau dấu #).
// Ví dụ "#/foods" là danh sách thực phẩm, "#/food/abc" là chi tiết món có mã "abc".

// 5 mục của điều hướng chính
const MAIN_NAV = [
  { route: "#/dashboard", label: "Tổng quan", icon: "dashboard" },
  { route: "#/foods", label: "Thực phẩm", icon: "kitchen" },
  { route: "#/journal", label: "Nhật ký", icon: "menu_book" },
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

// Tìm màn hình theo địa chỉ.
// Trả về { page, title, navRoute, layout, header }:
// - layout: "main" (có điều hướng), "form" (biểu mẫu), "start" (màn Bắt đầu)
// - header: nội dung thanh trên cùng khi xem trên điện thoại
function findPage(route) {
  const parts = route.replace(/^#\/?/, "").split("/");
  const name = parts[0];
  const id = parts[1];
  const mainHeader = { kind: "main", addText: "Thêm thực phẩm" };

  // Ứng dụng còn trống thì các màn hình danh sách hiện màn Bắt đầu (UF-01)
  const needsData = ["", "start", "dashboard", "foods", "journal", "report"];
  if (isDataEmpty(appData) && needsData.includes(name)) {
    return { page: renderStartPage(), title: "Bắt đầu", layout: "start" };
  }

  if (name === "foods" && id === "out") {
    return {
      page: renderOutOfStockPage(), title: "Đã hết", navRoute: "#/foods", layout: "main",
      header: { kind: "back", text: "Thực phẩm", href: "#/foods" },
    };
  }
  if (name === "foods") {
    return {
      page: renderFoodListPage(), title: "Thực phẩm", navRoute: "#/foods", layout: "main",
      header: { kind: "main", addText: "Thêm" },
    };
  }
  if (name === "food") {
    const backRoute = getBackRoute("#/foods");
    return {
      page: renderFoodDetailPage(id, backRoute), title: "Chi tiết thực phẩm", navRoute: "#/foods", layout: "main",
      header: { kind: "back", text: "Chi tiết", href: backRoute, plain: true },
    };
  }
  if (name === "add" || name === "edit" || name === "restock") {
    const returnRoute = name === "edit" ? "#/food/" + id : getBackRoute("#/foods");
    const titles = { add: "Thêm thực phẩm", edit: "Sửa thực phẩm", restock: "Nhập lại thực phẩm" };
    return {
      page: renderFoodFormPage(name, id || null, returnRoute), title: titles[name], navRoute: "#/foods", layout: "form",
      header: { kind: "form", title: titles[name], cancelHref: returnRoute },
    };
  }
  if (name === "record") {
    const returnRoute = getBackRoute("#/foods");
    const title = parts[2] === "discarded" ? "Ghi nhận bỏ đi" : "Ghi nhận đã dùng";
    return {
      page: renderRecordPage(id, parts[2], returnRoute), title: title, navRoute: "#/foods", layout: "form",
      header: { kind: "form", title: title, cancelHref: returnRoute },
    };
  }
  if (name === "journal") {
    return { page: renderJournalPage(), title: "Nhật ký", navRoute: "#/journal", layout: "main", header: mainHeader };
  }
  if (name === "report") {
    return { page: renderReportPage(), title: "Báo cáo", navRoute: "#/report", layout: "main", header: mainHeader };
  }
  if (name === "data") {
    return { page: renderDataPage(), title: "Dữ liệu", navRoute: "#/data", layout: "main", header: mainHeader };
  }
  return { page: renderDashboardPage(), title: "Tổng quan", navRoute: "#/dashboard", layout: "main", header: mainHeader };
}

// Logo FoodWise: biểu tượng quả táo và chữ
function logo() {
  return el("a", { href: "#/dashboard", class: "logo", "aria-label": "FoodWise, về Tổng quan" },
    icon("nutrition"), el("span", { text: "FoodWise" }));
}

// Vẽ thanh trên cùng (chỉ hiện trên điện thoại)
function renderMobileHeader(header) {
  const bar = document.getElementById("mobile-header");
  clearElement(bar);
  bar.className = "mobile-header";
  if (!header) {
    return;
  }
  if (header.kind === "main") {
    bar.append(logo(), linkButton("+ " + header.addText, null, "#/add", "button button-primary"));
  } else if (header.kind === "back") {
    bar.append(
      el("a", { href: header.href, class: header.plain ? "header-back plain" : "header-back" },
        icon("arrow_back"), el("span", { text: header.text })),
      logo(),
    );
  } else if (header.kind === "form") {
    bar.classList.add("form-header");
    bar.append(
      el("a", { href: header.cancelHref, class: "header-back", text: "Hủy" }),
      el("span", { class: "header-title", text: header.title }),
    );
  }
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
  document.body.className = "layout-" + result.layout;
  renderMobileHeader(result.header);
  for (const link of document.querySelectorAll(".main-nav li a")) {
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

// Tạo thanh điều hướng chính (trên máy tính có thêm logo ở trên)
function renderMainNav() {
  const list = el("ul");
  for (const item of MAIN_NAV) {
    list.appendChild(el("li", {}, el("a", { href: item.route }, icon(item.icon), el("span", { text: item.label }))));
  }
  const nav = document.getElementById("main-nav");
  nav.append(el("div", { class: "nav-logo" }, logo()), list);
}

// Dải cảnh báo khi trình duyệt không cho lưu dữ liệu (E12-1)
function renderStorageBanner() {
  if (storageProblem !== "blocked") {
    return;
  }
  const banner = el("div", { class: "storage-banner", role: "alert" }, icon("warning"),
    el("span", { text: "Trình duyệt không cho lưu dữ liệu. Bạn vẫn xem thử được nhưng dữ liệu sẽ mất khi đóng trang." }));
  document.getElementById("app").before(banner);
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
