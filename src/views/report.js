// SCR-009 — Báo cáo (FR-09, FR-15, BR-05, BR-06).

// Lựa chọn khoảng thời gian: một mục trong PERIOD_OPTIONS, hoặc "custom" (tự chọn)
const reportState = { period: "7d", customStart: "", customEnd: "" };

function renderReportPage() {
  const today = todayString();
  const resultArea = el("div", { class: "section" });
  const page = el("div", { class: "page" },
    pageHeader("Báo cáo", null, "Thêm thực phẩm"),
    renderPeriodChooser(today, () => renderReportResult(resultArea, today)),
    resultArea,
  );
  renderReportResult(resultArea, today);
  return page;
}

// Thẻ chọn khoảng thời gian: các viên lựa chọn nhanh, hoặc tự chọn ngày đầu, ngày cuối
function renderPeriodChooser(today, onChange) {
  const choices = el("div", { class: "chip-list" });
  const options = PERIOD_OPTIONS.map((p) => ({ value: p.key, label: p.label })).concat([{ value: "custom", label: "Tự chọn" }]);
  const startInput = el("input", { type: "date", class: "input", value: reportState.customStart || addDays(today, -6) });
  const endInput = el("input", { type: "date", class: "input", value: reportState.customEnd || today });
  const customArea = el("div", { class: "field-row" },
    formField("start", "Từ ngày", startInput),
    formField("end", "Đến ngày", endInput),
  );
  customArea.hidden = reportState.period !== "custom";
  const rangeText = el("p", { class: "muted", "aria-live": "polite" });

  function update() {
    reportState.customStart = startInput.value;
    reportState.customEnd = endInput.value;
    customArea.hidden = reportState.period !== "custom";
    const range = getReportRange(today);
    rangeText.textContent = range.error ? "" : formatRange(range.start, range.end);
    onChange();
  }

  for (const option of options) {
    const radio = el("input", { type: "radio", name: "report-period", value: option.value, checked: option.value === reportState.period });
    radio.addEventListener("change", () => {
      reportState.period = option.value;
      update();
    });
    choices.appendChild(el("label", { class: "chip" }, radio, option.label));
  }
  startInput.addEventListener("change", update);
  endInput.addEventListener("change", update);

  const range = getReportRange(today);
  rangeText.textContent = range.error ? "" : formatRange(range.start, range.end);

  return el("fieldset", { class: "card no-print" },
    el("legend", { class: "card-title", text: "Khoảng thời gian" }),
    choices,
    customArea,
    rangeText,
  );
}

// Khoảng thời gian đang chọn. Trả về { start, end } hoặc { error }.
function getReportRange(today) {
  if (reportState.period !== "custom") {
    return getPeriodRange(reportState.period, today);
  }
  const start = reportState.customStart;
  const end = reportState.customEnd;
  if (!isValidDateString(start) || !isValidDateString(end)) {
    return { error: "Hãy chọn đủ ngày bắt đầu và ngày kết thúc." };
  }
  if (start > end) {
    return { error: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." };
  }
  return { start: start, end: end };
}

// Vẽ phần kết quả của báo cáo
function renderReportResult(container, today) {
  clearElement(container);
  const range = getReportRange(today);
  if (range.error) {
    container.appendChild(el("p", { class: "field-error", role: "alert" }, icon("error"), el("span", { text: range.error })));
    return;
  }
  const rangeText = formatRange(range.start, range.end);
  const transactions = getTransactionsInRange(appData, range.start, range.end);
  // Tiêu đề chỉ hiện khi in, để bản in ghi rõ khoảng thời gian
  container.appendChild(el("h2", { class: "print-only", text: "Báo cáo " + rangeText }));

  if (transactions.length === 0) {
    container.appendChild(emptyState("Không có ghi nhận nào từ " + formatShortDate(range.start) + " đến " + formatDate(range.end) + "."));
    return;
  }

  const counts = countByType(transactions);
  container.append(
    // Tóm tắt: đếm số lần ghi nhận (BR-05)
    el("section", { class: "card" },
      el("p", { class: "summary-row used" }, icon(TRANSACTION_TYPES.used.icon), el("span", { text: "Đã dùng: " + counts.used + " lần" })),
      el("p", { class: "summary-row discarded" }, icon(TRANSACTION_TYPES.discarded.icon), el("span", { text: "Đã bỏ: " + counts.discarded + " lần" })),
      el("p", { class: "meta", text: "Đơn vị: số lần ghi nhận" }),
    ),
    el("div", { class: "report-grid" },
      discardBreakdown("Số lần bỏ theo nhóm", countDiscardedByGroup(transactions)),
      discardBreakdown("Số lần bỏ theo lý do", countDiscardedByReason(transactions)),
    ),
    quantityDetails(transactions),
    el("p", { class: "muted", text: "Cách tính: đếm mỗi lần ghi nhận dùng hoặc bỏ trong khoảng " + rangeText + ", theo ngày ghi nhận. Ít lần bỏ đi hơn chưa chắc là lãng phí đã giảm, vì có thể do ghi nhận ít hơn." }),
    button("In báo cáo", "print", { class: "button button-block no-print", onclick: () => window.print() }),
  );
}

// Thẻ thanh ngang: số lần bỏ theo nhóm hoặc theo lý do
function discardBreakdown(title, items) {
  return el("section", { class: "card" },
    el("h2", { class: "card-title", text: title }),
    items.length ? horizontalBars(items) : el("p", { class: "muted", text: "Không có ghi nhận bỏ đi." }),
  );
}

// Chi tiết số lượng, tách theo từng đơn vị (BR-05)
function quantityDetails(transactions) {
  const section = (type) => {
    const parts = sumQuantitiesByUnit(transactions, type);
    return el("div", { class: "section" },
      el("h3", {}, transactionLabel(type)),
      parts.length
        ? el("ul", { class: "divided-list" }, parts.map((part) => el("li", { text: part })))
        : el("p", { class: "muted", text: "Không có" }),
    );
  };
  return el("section", { class: "card" },
    el("h2", { class: "card-title", text: "Chi tiết số lượng (theo đơn vị)" }),
    el("div", { class: "report-grid" }, section("discarded"), section("used")),
    el("p", { class: "muted", text: "Không cộng các đơn vị khác nhau. g và kg được cộng với nhau, ml và lít được cộng với nhau." }),
  );
}
