// SCR-003 — Thực phẩm (FR-01, FR-11, FR-12, FR-13) và SCR-004 — Đã hết (Q11).

// Bộ lọc đang chọn, giữ lại khi quay về danh sách
const foodListFilters = { search: "", group: "", location: "", sort: "priority", panelOpen: false };

const SORT_OPTIONS = [
  { value: "priority", label: "Sắp xếp: Ngày ưu tiên" },
  { value: "name", label: "Sắp xếp: Tên" },
  { value: "newest", label: "Sắp xếp: Mới thêm" },
];

function renderFoodListPage() {
  const today = todayString();
  const inStock = getFoodsInStock(appData);
  const outCount = getOutOfStockFoods(appData).length;
  const outLink = el("a", { href: "#/foods/out", class: "link-card" },
    el("span", { text: "Đã hết (" + outCount + ")" }), icon("chevron_right"));

  const page = el("div", { class: "page" }, pageHeader("Thực phẩm", null, "Thêm"));

  if (inStock.length === 0) {
    const message = outCount > 0 ? "Tất cả thực phẩm đã dùng hết." : "Chưa có thực phẩm nào.";
    page.appendChild(emptyState(message, linkButton("Thêm thực phẩm", "add", "#/add", "button button-primary")));
    if (outCount > 0) {
      page.appendChild(outLink);
    }
    return page;
  }

  const resultArea = el("div", { class: "section" });
  const resultCount = el("p", { class: "muted", "aria-live": "polite" });
  const updateList = () => renderFoodRows(resultArea, resultCount, inStock, today);

  page.append(renderFilters(updateList), resultCount, resultArea, outLink);
  updateList();
  return page;
}

// Ô tìm, nút Lọc (nhóm, vị trí) và ô sắp xếp
function renderFilters(onChange) {
  const searchInput = textInput(foodListFilters.search, { type: "search", autocomplete: "off", placeholder: "Nhập tên thực phẩm" });
  searchInput.addEventListener("input", () => {
    foodListFilters.search = searchInput.value;
    onChange();
  });

  const groupSelect = selectInput([{ value: "", label: "Nhóm: Tất cả" }].concat(toOptions(FOOD_GROUPS)), foodListFilters.group);
  const locationSelect = selectInput([{ value: "", label: "Vị trí: Tất cả" }].concat(toOptions(LOCATIONS)), foodListFilters.location);
  const sortSelect = selectInput(SORT_OPTIONS, foodListFilters.sort);
  sortSelect.setAttribute("aria-label", "Sắp xếp");

  // Trên điện thoại, nhóm và vị trí nằm trong khung mở ra khi bấm "Lọc (N)"
  const panel = el("div", { class: "filter-panel" },
    formField("group", "Nhóm", groupSelect),
    formField("location", "Vị trí", locationSelect),
  );
  const filterButton = button("", "filter_list", { class: "button mobile-only", "aria-expanded": "false" });
  const updateFilterButton = () => {
    const activeCount = (foodListFilters.group ? 1 : 0) + (foodListFilters.location ? 1 : 0);
    filterButton.querySelector("span").textContent = "Lọc (" + activeCount + ")";
    filterButton.setAttribute("aria-expanded", String(foodListFilters.panelOpen));
    panel.classList.toggle("mobile-hidden", !foodListFilters.panelOpen);
  };
  filterButton.addEventListener("click", () => {
    foodListFilters.panelOpen = !foodListFilters.panelOpen;
    updateFilterButton();
  });
  groupSelect.addEventListener("change", () => { foodListFilters.group = groupSelect.value; updateFilterButton(); onChange(); });
  locationSelect.addEventListener("change", () => { foodListFilters.location = locationSelect.value; updateFilterButton(); onChange(); });
  sortSelect.addEventListener("change", () => { foodListFilters.sort = sortSelect.value; onChange(); });
  updateFilterButton();

  const searchField = formField("search", "Tìm theo tên", searchInput);
  searchField.classList.add("search-field");
  // Bọc ô tìm trong một khung có biểu tượng kính lúp
  const searchBox = el("div", { class: "search-box" }, icon("search"));
  searchInput.replaceWith(searchBox);
  searchBox.appendChild(searchInput);
  const sortField = formField("sort", "Sắp xếp", sortSelect);
  sortField.classList.add("sort-field");

  // Điện thoại: ô tìm một hàng, rồi "Lọc" + "Sắp xếp". Máy tính: tất cả trên một hàng.
  return el("div", { class: "filter-bar" }, searchField, filterButton, sortField, panel);
}

// Lọc và sắp xếp theo lựa chọn hiện tại
function filterAndSortFoods(foods, today) {
  const search = foodListFilters.search.trim().toLocaleLowerCase("vi");
  const result = foods.filter((food) =>
    food.name.toLocaleLowerCase("vi").includes(search)
    && (foodListFilters.group === "" || food.group === foodListFilters.group)
    && (foodListFilters.location === "" || food.location === foodListFilters.location));
  if (foodListFilters.sort === "name") {
    result.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  } else if (foodListFilters.sort === "newest") {
    result.reverse(); // Món thêm sau nằm cuối danh sách gốc
  } else {
    result.sort((a, b) => compareByPriority(a, b, today));
  }
  return result;
}

// Vẽ lại các dòng (không vẽ lại cả trang, để ô tìm không mất con trỏ)
function renderFoodRows(container, countElement, foods, today) {
  clearElement(container);
  const shown = filterAndSortFoods(foods, today);
  countElement.textContent = shown.length + " món còn hàng";
  if (shown.length === 0) {
    const clearButton = button("Xóa bộ lọc", "close", { class: "button" });
    clearButton.addEventListener("click", () => {
      Object.assign(foodListFilters, { search: "", group: "", location: "" });
      handleRoute();
    });
    container.appendChild(emptyState("Không tìm thấy thực phẩm phù hợp.", clearButton));
    return;
  }
  // Trên máy tính danh sách hiện như một bảng, có hàng tiêu đề
  const head = el("li", { class: "food-table-head", "aria-hidden": "true" },
    el("span", { text: "Tên" }), el("span", { text: "Trạng thái" }), el("span", { text: "Số lượng" }),
    el("span", { text: "Nhóm" }), el("span", { text: "Vị trí" }), el("span", { text: "Thao tác" }));
  const list = el("ul", { class: "food-table" }, head);
  for (const food of shown) {
    const statusKey = getStatusKey(getDaysLeft(food, today));
    list.appendChild(el("li", { class: "food-row" },
      el("div", { class: "cell-name" }, el("a", { class: "food-name", href: "#/food/" + food.id, text: food.name })),
      el("div", { class: "cell-status" },
        el("div", { class: "status-line" }, statusBadge(statusKey), daysLabel(food, today)),
        selfCheckNote(food, today),
      ),
      el("div", { class: "cell-qty", text: formatQuantity(food.quantity, food.unit) }),
      el("div", { class: "cell-group", text: food.group }),
      el("div", { class: "cell-location", text: food.location || "—" }),
      el("div", { class: "cell-meta muted", text: foodMetaText(food) }),
      el("div", { class: "cell-action" },
        linkButton("Dùng", null, "#/record/" + food.id + "/used", "button button-outline", "Dùng " + food.name)),
    ));
  }
  container.appendChild(list);
}

// ---------- SCR-004 — Đã hết ----------

function renderOutOfStockPage() {
  const foods = getOutOfStockFoods(appData);
  const page = el("div", { class: "page" },
    linkButton("Thực phẩm", "arrow_back", "#/foods", "button button-link desktop-only"),
    el("div", { class: "page-title" },
      el("h1", { text: "Đã hết" }),
      el("p", { class: "muted", text: "Các món đã dùng hoặc bỏ hết. Lịch sử vẫn được giữ." }),
    ),
  );
  if (foods.length === 0) {
    page.appendChild(emptyState("Chưa có món nào dùng hết."));
    return page;
  }
  const list = el("ul", { class: "food-table" });
  for (const food of foods) {
    const lastDate = getLastTransactionDate(appData, food.id);
    const deleteButton = button("Xóa", null, { class: "button button-text danger", "aria-label": "Xóa " + food.name });
    deleteButton.addEventListener("click", () => confirmDeleteFood(food, "#/foods/out"));
    list.appendChild(el("li", { class: "card simple-row" },
      el("div", { class: "page-title" },
        el("a", { class: "food-name alert-name", href: "#/food/" + food.id, text: food.name }),
        el("span", { class: "muted", text: food.group + " · " + food.unit }),
        lastDate ? el("span", { class: "muted", text: "Hết ngày " + formatShortDate(lastDate) }) : null,
      ),
      el("div", { class: "cell-action button-row" },
        linkButton("Nhập lại", null, "#/restock/" + food.id, "button button-outline", "Nhập lại " + food.name),
        deleteButton,
      ),
    ));
  }
  page.appendChild(list);
  return page;
}

// SCR-012 — Hộp thoại xóa thực phẩm (dùng ở Đã hết và Chi tiết)
function confirmDeleteFood(food, routeAfterDelete) {
  const content = ["Xóa " + food.name + " khỏi danh sách?"];
  if (countTransactionsOfFood(appData, food.id) > 0) {
    content.push("Lịch sử dùng và bỏ vẫn được giữ trong báo cáo.");
  }
  showConfirmDialog("Xóa thực phẩm", content, "Xóa thực phẩm", () => {
    if (!commitChange(() => deleteFood(appData, food.id))) {
      showSaveErrorDialog();
      return;
    }
    goTo(routeAfterDelete);
    showToast("Đã xóa " + food.name + ".");
  });
}
