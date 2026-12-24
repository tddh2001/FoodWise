// SCR-002 — Tổng quan (FR-08).

// Lựa chọn của người dùng, giữ lại khi chuyển qua lại giữa các màn hình
let dashboardPeriod = "7d";
let dashboardChartMode = "week";

const WEEK_DAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

// "Thứ Năm, 24/12/2026"
function formatToday(today) {
  const parts = today.split("-").map(Number);
  const weekDay = new Date(parts[0], parts[1] - 1, parts[2]).getDay();
  return WEEK_DAYS[weekDay] + ", " + formatDate(today);
}

function renderDashboardPage() {
  const today = todayString();
  const alertFoods = getAlertFoods(appData, today);

  // Đếm số lần xem danh sách cảnh báo (FR-21)
  if (alertFoods.length > 0) {
    appData.counters.alertViews = appData.counters.alertViews + 1;
    saveData();
  }

  const statsArea = el("div", { class: "section" });
  const chartArea = el("div", { class: "section" });
  const page = el("div", { class: "page" },
    pageHeader("Tổng quan", formatToday(today), "Thêm thực phẩm"),
    renderAlertCard(alertFoods, today),
    statsArea,
    chartArea,
    el("p", { class: "footer-note", text: "Tổng số loại thực phẩm đang quản lý: " + getFoodsInStock(appData).length }),
  );
  renderDashboardStats(statsArea, today);
  renderDashboardChart(chartArea, today);
  return page;
}

// (1) Thẻ "Cần chú ý"
function renderAlertCard(alertFoods, today) {
  const card = el("section", { class: "card", "aria-labelledby": "alert-title" },
    el("div", { class: "card-header" },
      el("div", { class: "page-title" },
        el("h2", { id: "alert-title", class: "card-title", text: "Cần chú ý (" + alertFoods.length + " món)" }),
        el("p", { class: "muted", text: "Hãy tự kiểm tra trước khi dùng." }),
      ),
      thresholdLink(),
    ),
  );
  if (alertFoods.length === 0) {
    card.append(
      el("p", { text: "Không có thực phẩm cần chú ý lúc này." }),
      el("a", { href: "#/foods", text: "Xem danh sách thực phẩm" }),
    );
    return card;
  }
  const list = el("ul", { class: "divided-list" });
  for (const food of alertFoods) {
    const statusKey = getStatusKey(getDaysLeft(food, today));
    list.appendChild(el("li", { class: "alert-row" },
      el("div", { class: "section" },
        el("div", { class: "alert-head" },
          el("a", { class: "alert-name", href: "#/food/" + food.id, text: food.name }),
          statusBadge(statusKey),
        ),
        el("p", { class: "muted", text: getDaysText(getDaysLeft(food, today)) + " • Còn " + formatQuantity(food.quantity, food.unit) }),
      ),
      el("div", { class: "alert-actions button-pair" },
        linkButton("Dùng", null, "#/record/" + food.id + "/used", "button button-outline", "Dùng " + food.name),
        linkButton("Bỏ đi", null, "#/record/" + food.id + "/discarded", "button", "Bỏ đi " + food.name),
      ),
    ));
  }
  card.appendChild(list);
  return card;
}

// (2) Chọn khoảng thời gian và các thẻ số liệu
function renderDashboardStats(container, today) {
  clearElement(container);
  const range = getPeriodRange(dashboardPeriod, today);
  const transactions = getTransactionsInRange(appData, range.start, range.end);
  const counts = countByType(transactions);
  const topGroups = countDiscardedByGroup(transactions);
  const topCount = topGroups.length ? topGroups[0].count : 0;
  const topNames = getMostDiscardedGroups(transactions);

  // Ô chọn dạng viên thuốc, ví dụ "7 ngày gần nhất (18/12 – 24/12/2026)"
  const periodSelect = selectInput(PERIOD_OPTIONS.map((p) => {
    const r = getPeriodRange(p.key, today);
    return { value: p.key, label: p.label + (p.key === "month" ? "" : " gần nhất") + " (" + formatRange(r.start, r.end) + ")" };
  }), dashboardPeriod);
  periodSelect.setAttribute("aria-label", "Khoảng thời gian");
  periodSelect.className = "";
  periodSelect.addEventListener("change", () => {
    dashboardPeriod = periodSelect.value;
    renderDashboardStats(container, today);
    container.querySelector("select").focus();
  });

  container.append(
    el("div", { class: "pill-select" }, icon("calendar_today"), periodSelect),
    el("div", { class: "stat-grid" },
      statCard(String(counts.used), "Lần đã dùng", "đơn vị: lần ghi nhận", "used"),
      statCard(String(counts.discarded), "Lần đã bỏ", "đơn vị: lần ghi nhận", ""),
      el("div", { class: "card stat-card stat-wide" },
        el("p", { class: "stat-label", text: topNames.length
          ? "Nhóm bị bỏ nhiều nhất: " + topNames.join(", ") + " (" + topCount + " lần)"
          : "Chưa có lần bỏ đi nào trong khoảng này." }),
      ),
    ),
  );
}

// Thẻ số liệu: con số lớn + nhãn + dòng ghi đơn vị (P-06)
function statCard(valueText, label, metaText, valueClass) {
  return el("div", { class: "card stat-card" },
    el("span", { class: "stat-value " + valueClass, text: valueText }),
    el("span", { class: "stat-label", text: label }),
    el("span", { class: "meta", text: metaText }),
  );
}

// (3) Biểu đồ số lần dùng và bỏ theo tuần hoặc tháng
function renderDashboardChart(container, today) {
  clearElement(container);
  const range = getChartRange(dashboardChartMode, today);
  const transactions = getTransactionsInRange(appData, range.start, range.end);
  const modeText = dashboardChartMode === "month" ? "tháng" : "tuần";
  const title = "Số lần dùng và bỏ theo " + modeText;

  // Nút chuyển Theo tuần / Theo tháng
  const modes = el("div", { class: "segmented", role: "radiogroup", "aria-label": "Xem theo" });
  for (const option of [{ value: "week", label: "Theo tuần" }, { value: "month", label: "Theo tháng" }]) {
    const radio = el("input", { type: "radio", name: "chart-mode", value: option.value, checked: option.value === dashboardChartMode });
    radio.addEventListener("change", () => {
      dashboardChartMode = option.value;
      renderDashboardChart(container, today);
      container.querySelector("input:checked").focus();
    });
    modes.appendChild(el("label", {}, radio, option.label));
  }

  const card = el("section", { class: "card" },
    el("div", { class: "card-header" }, el("h2", { class: "card-title", text: title }), chartLegend()),
    el("div", { class: "card-header" },
      el("p", { class: "meta", text: formatRange(range.start, range.end) + " · Trục tung: số lần ghi nhận" }),
      modes,
    ),
  );
  if (transactions.length === 0) {
    card.appendChild(el("p", { text: "Chưa có ghi nhận dùng hoặc bỏ đi trong khoảng này." }));
  } else {
    const buckets = buildChartBuckets(appData, range.start, range.end, dashboardChartMode);
    card.append(groupedBarChart(buckets, title + " · " + formatRange(range.start, range.end)), chartTable(buckets, dashboardChartMode));
  }
  container.appendChild(card);
}
