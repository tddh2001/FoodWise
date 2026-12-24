// SCR-003 — Thực phẩm (FR-01, FR-11, FR-12, FR-13) và SCR-004 — Đã hết (Q11).

// Bộ lọc đang chọn, giữ lại khi quay về danh sách
const foodListFilters = { search: "", group: "", location: "", sort: "priority" };

const SORT_OPTIONS = [
  { value: "priority", label: "Theo ngày ưu tiên" },
  { value: "name", label: "Theo tên" },
  { value: "newest", label: "Mới thêm gần đây" },
];

function renderFoodListPage() {
  const today = todayString();
  const inStock = getFoodsInStock(appData);
  const outCount = getOutOfStockFoods(appData).length;

  const page = el("div", { class: "page" },
    el("div", { class: "page-header" },
      el("h1", { text: "Thực phẩm" }),
      linkButton("Thêm thực phẩm", "add", "#/add", "button button-primary"),
    ),
  );

  if (inStock.length === 0) {
    const message = outCount > 0 ? "Tất cả thực phẩm đã dùng hết." : "Chưa có thực phẩm nào.";
    page.appendChild(emptyState(message, linkButton("Thêm thực phẩm", "add", "#/add", "button button-primary")));
    if (outCount > 0) {
      page.appendChild(el("a", { href: "#/foods/out", text: "Đã hết (" + outCount + ")" }));
    }
    return page;
  }

  const resultArea = el("div", { class: "section" });
  const resultCount = el("p", { class: "meta", "aria-live": "polite" });
  const updateList = () => renderFoodRows(resultArea, resultCount, inStock, today);

  page.append(
    renderFilters(updateList),
    resultCount,
    resultArea,
    thresholdLink(),
    el("a", { href: "#/foods/out", text: "Đã hết (" + outCount + ")" }),
  );
  updateList();
  return page;
}

// Ô tìm, bộ lọc nhóm, vị trí và cách sắp xếp
function renderFilters(onChange) {
  const searchInput = textInput(foodListFilters.search, { type: "search", autocomplete: "off" });
  searchInput.addEventListener("input", () => {
    foodListFilters.search = searchInput.value;
    onChange();
  });

  const groupSelect = selectInput([{ value: "", label: "Tất cả nhóm" }].concat(toOptions(FOOD_GROUPS)), foodListFilters.group);
  const locationSelect = selectInput([{ value: "", label: "Mọi vị trí" }].concat(toOptions(LOCATIONS)), foodListFilters.location);
  const sortSelect = selectInput(SORT_OPTIONS, foodListFilters.sort);

  const summary = el("summary");
  const updateSummary = () => {
    const activeCount = (foodListFilters.group ? 1 : 0) + (foodListFilters.location ? 1 : 0);
    summary.textContent = "Lọc và sắp xếp" + (activeCount ? " (" + activeCount + " bộ lọc đang bật)" : "");
  };
  groupSelect.addEventListener("change", () => { foodListFilters.group = groupSelect.value; updateSummary(); onChange(); });
  locationSelect.addEventListener("change", () => { foodListFilters.location = locationSelect.value; updateSummary(); onChange(); });
  sortSelect.addEventListener("change", () => { foodListFilters.sort = sortSelect.value; onChange(); });
  updateSummary();

  // Trên máy tính bộ lọc mở sẵn; trên điện thoại gom lại sau nút "Lọc" (UX spec SCR-003)
  const isWideScreen = window.matchMedia("(min-width: 768px)").matches;
  return el("div", { class: "section" },
    formField("search", "Tìm theo tên", searchInput),
    el("details", { class: "more", open: isWideScreen || foodListFilters.group !== "" || foodListFilters.location !== "" },
      summary,
      el("div", { class: "details-body filters" },
        formField("group", "Nhóm", groupSelect),
        formField("location", "Vị trí", locationSelect),
        formField("sort", "Sắp xếp", sortSelect),
      ),
    ),
  );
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
  countElement.textContent = "Đang hiện " + shown.length + " món";
  if (shown.length === 0) {
    const clearButton = button("Xóa bộ lọc", "close", { class: "button" });
    clearButton.addEventListener("click", () => {
      Object.assign(foodListFilters, { search: "", group: "", location: "" });
      handleRoute();
    });
    container.appendChild(emptyState("Không tìm thấy thực phẩm phù hợp.", clearButton));
    return;
  }
  const list = el("ul", { class: "item-list" });
  for (const food of shown) {
    list.appendChild(el("li", { class: "item-row" },
      el("div", { class: "item-info" },
        el("a", { class: "item-name stretched", href: "#/food/" + food.id, text: food.name }),
        statusBlock(food, today),
        el("span", { class: "item-quantity", text: formatQuantity(food.quantity, food.unit) }),
        el("span", { class: "meta", text: foodMetaText(food) }),
      ),
      el("div", { class: "item-actions" },
        linkButton("Dùng", "check_circle", "#/record/" + food.id + "/used", "button", "Dùng " + food.name),
      ),
    ));
  }
  container.appendChild(list);
}

// ---------- SCR-004 — Đã hết ----------

function renderOutOfStockPage() {
  const foods = getOutOfStockFoods(appData);
  const page = el("div", { class: "page" },
    linkButton("Thực phẩm", "arrow_back", "#/foods", "button button-link back-link"),
    el("h1", { text: "Đã hết" }),
    el("p", { text: "Các món đã dùng hoặc bỏ hết. Lịch sử vẫn được giữ." }),
  );
  if (foods.length === 0) {
    page.appendChild(emptyState("Chưa có món nào dùng hết."));
    return page;
  }
  const list = el("ul", { class: "item-list" });
  for (const food of foods) {
    const lastDate = getLastTransactionDate(appData, food.id);
    const deleteButton = button("Xóa", "delete_forever", { class: "button", "aria-label": "Xóa " + food.name });
    deleteButton.addEventListener("click", () => confirmDeleteFood(food, "#/foods/out"));
    list.appendChild(el("li", { class: "item-row" },
      el("div", { class: "item-info" },
        el("a", { class: "item-name stretched", href: "#/food/" + food.id, text: food.name }),
        el("span", { class: "meta", text: food.group + " · Đơn vị: " + food.unit + (lastDate ? " · Hết ngày " + formatDate(lastDate) : "") }),
      ),
      el("div", { class: "item-actions" },
        linkButton("Nhập lại", "add_shopping_cart", "#/restock/" + food.id, "button button-primary", "Nhập lại " + food.name),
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
