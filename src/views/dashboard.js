// SCR-002 — Tổng quan (FR-08).

// Lựa chọn của người dùng, giữ lại khi chuyển qua lại giữa các màn hình
let dashboardPeriod = "4w";
let dashboardChartMode = "week";

function renderDashboardPage() {
  const today = todayString();
  const alertFoods = getAlertFoods(appData, today);

  // Đếm số lần xem danh sách cảnh báo (FR-21)
  if (alertFoods.length > 0) {
    appData.counters.alertViews = appData.counters.alertViews + 1;
    saveData();
  }

  const statsArea = el("div", { class: "section" });
  const page = el("div", { class: "page" },
    el("div", { class: "page-header" },
      el("h1", { text: "Tổng quan" }),
      linkButton("Thêm thực phẩm", "add", "#/add", "button button-primary"),
    ),
    renderAlertSection(alertFoods, today),
    statsArea,
  );
  renderDashboardStats(statsArea, today);
  return page;
}

// (1) Danh sách "Cần chú ý"
function renderAlertSection(alertFoods, today) {
  const section = el("section", { class: "section", "aria-labelledby": "alert-title" },
    el("h2", { id: "alert-title", text: "Cần chú ý (" + alertFoods.length + " món)" }),
    dateReminderNote(),
    thresholdLink(),
  );
  if (alertFoods.length === 0) {
    section.appendChild(emptyState("Không có thực phẩm cần chú ý lúc này.",
      linkButton("Xem danh sách thực phẩm", "kitchen", "#/foods", "button")));
    return section;
  }
  const list = el("ul", { class: "item-list" });
  for (const food of alertFoods) {
    list.appendChild(el("li", { class: "item-row" },
      el("div", { class: "item-info" },
        el("a", { class: "item-name stretched", href: "#/food/" + food.id, text: food.name }),
        statusBlock(food, today),
        el("span", { class: "item-quantity", text: "Còn " + formatQuantity(food.quantity, food.unit) }),
      ),
      el("div", { class: "item-actions" },
        linkButton("Dùng", "check_circle", "#/record/" + food.id + "/used", "button button-primary", "Dùng " + food.name),
        linkButton("Bỏ đi", "delete", "#/record/" + food.id + "/discarded", "button", "Bỏ đi " + food.name),
      ),
    ));
  }
  section.appendChild(list);
  return section;
}

// (2)–(4) Chỉ số và biểu đồ trong khoảng thời gian đã chọn
function renderDashboardStats(container, today) {
  clearElement(container);
  const range = getPeriodRange(dashboardPeriod, today);
  const transactions = getTransactionsInRange(appData, range.start, range.end);
  const counts = countByType(transactions);
  const topGroups = getMostDiscardedGroups(transactions);
  const rangeText = formatRange(range.start, range.end);

  const periodSelect = selectInput(PERIOD_OPTIONS.map((p) => ({ value: p.key, label: p.label + " gần nhất" })), dashboardPeriod);
  periodSelect.addEventListener("change", () => {
    dashboardPeriod = periodSelect.value;
    renderDashboardStats(container, today);
    container.querySelector("select").focus();
  });

  container.append(
    el("h2", { text: "Dùng và bỏ đi" }),
    formField("period", "Khoảng thời gian", periodSelect),
    el("p", { class: "meta", "aria-live": "polite", text: "Từ " + rangeText }),
    el("div", { class: "stat-grid" },
      statCard(counts.used + " lần", "Đã dùng", "Đơn vị: số lần ghi nhận · " + rangeText),
      statCard(counts.discarded + " lần", "Đã bỏ", "Đơn vị: số lần ghi nhận · " + rangeText),
      statCard(topGroups.length ? topGroups.join(", ") : "Chưa có", "Nhóm bỏ đi nhiều nhất", "Theo số lần bỏ · " + rangeText, true),
      statCard(getFoodsInStock(appData).length + " món", "Đang quản lý", "Số món còn hàng"),
    ),
  );

  if (transactions.length === 0) {
    container.appendChild(emptyState("Chưa có ghi nhận dùng hoặc bỏ đi trong khoảng này."));
  } else {
    container.appendChild(chartSection(appData, range, dashboardChartMode, (mode) => {
      dashboardChartMode = mode;
      renderDashboardStats(container, today);
    }));
  }
  container.appendChild(el("div", {}, linkButton("Xem báo cáo", "bar_chart", "#/report", "button")));
}

// Thẻ số liệu: con số + nhãn + dòng ghi đơn vị và khoảng thời gian (P-06)
function statCard(valueText, label, metaText, isSmallValue) {
  return el("div", { class: "card stat-card" },
    el("span", { text: label }),
    el("span", { class: isSmallValue ? "stat-value small" : "stat-value", text: valueText }),
    el("span", { class: "meta", text: metaText }),
  );
}

// Khu biểu đồ: chọn tuần/tháng, biểu đồ, chú thích, bảng số liệu.
// Dùng chung cho Tổng quan và Báo cáo.
function chartSection(data, range, mode, onModeChange) {
  const buckets = buildChartBuckets(data, range.start, range.end, mode);
  const modeName = newFieldId("chart-mode");
  const choices = el("div", { class: "choice-list horizontal", role: "radiogroup", "aria-label": "Xem theo" });
  for (const option of [{ value: "week", label: "Theo tuần" }, { value: "month", label: "Theo tháng" }]) {
    const radio = el("input", { type: "radio", name: modeName, value: option.value, checked: option.value === mode });
    radio.addEventListener("change", () => onModeChange(option.value));
    choices.appendChild(el("label", { class: "choice" }, radio, option.label));
  }
  const title = "Số lần dùng và bỏ · " + formatRange(range.start, range.end);
  return el("div", { class: "card section" },
    el("h3", { text: title }),
    el("p", { class: "meta", text: "Trục tung: số lần ghi nhận" }),
    choices,
    groupedBarChart(buckets, title),
    chartLegend(),
    chartTable(buckets, mode),
  );
}
