// SCR-009 — Báo cáo (FR-09, FR-15, BR-05, BR-06).

// Lựa chọn khoảng thời gian: một mục trong PERIOD_OPTIONS, hoặc "custom" (tự chọn)
const reportState = { period: "4w", customStart: "", customEnd: "", chartMode: "week" };

function renderReportPage() {
  const today = todayString();
  const resultArea = el("div", { class: "section" });
  const page = el("div", { class: "page" },
    el("div", { class: "page-header" },
      el("h1", { text: "Báo cáo" }),
      button("In báo cáo", "print", { class: "button no-print", onclick: () => window.print() }),
    ),
    renderPeriodChooser(today, () => renderReportResult(resultArea, today)),
    resultArea,
  );
  renderReportResult(resultArea, today);
  return page;
}

// Chọn khoảng thời gian: lựa chọn nhanh hoặc tự chọn ngày đầu, ngày cuối
function renderPeriodChooser(today, onChange) {
  const choices = el("div", { class: "choice-list horizontal" });
  const options = PERIOD_OPTIONS.map((p) => ({ value: p.key, label: p.label })).concat([{ value: "custom", label: "Tự chọn" }]);
  const startInput = el("input", { type: "date", class: "input", value: reportState.customStart || addDays(today, -27) });
  const endInput = el("input", { type: "date", class: "input", value: reportState.customEnd || today });
  const customArea = el("div", { class: "field-row" },
    formField("start", "Từ ngày", startInput),
    formField("end", "Đến ngày", endInput),
  );
  customArea.hidden = reportState.period !== "custom";

  for (const option of options) {
    const radio = el("input", { type: "radio", name: "report-period", value: option.value, checked: option.value === reportState.period });
    radio.addEventListener("change", () => {
      reportState.period = option.value;
      customArea.hidden = option.value !== "custom";
      readCustomDates();
      onChange();
    });
    choices.appendChild(el("label", { class: "choice" }, radio, option.label));
  }

  function readCustomDates() {
    reportState.customStart = startInput.value;
    reportState.customEnd = endInput.value;
  }
  startInput.addEventListener("change", () => { readCustomDates(); onChange(); });
  endInput.addEventListener("change", () => { readCustomDates(); onChange(); });

  return el("fieldset", { class: "field no-print" },
    el("legend", { text: "Khoảng thời gian" }),
    choices,
    customArea,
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
  container.appendChild(el("h2", { "aria-live": "polite", text: "Từ " + rangeText }));

  if (transactions.length === 0) {
    container.appendChild(emptyState("Không có ghi nhận nào từ " + formatShortDate(range.start) + " đến " + formatDate(range.end) + "."));
    return;
  }

  const counts = countByType(transactions);
  container.append(
    // (2) Tóm tắt: đếm số lần ghi nhận
    el("div", { class: "stat-grid" },
      statCard(counts.used + " lần", "Đã dùng", "Đơn vị: số lần ghi nhận"),
      statCard(counts.discarded + " lần", "Đã bỏ", "Đơn vị: số lần ghi nhận"),
    ),
    chartSection(appData, range, reportState.chartMode, (mode) => {
      reportState.chartMode = mode;
      renderReportResult(container, today);
    }),
    el("div", { class: "two-columns" },
      discardBreakdown("Số lần bỏ theo nhóm", countDiscardedByGroup(transactions)),
      discardBreakdown("Số lần bỏ theo lý do", countDiscardedByReason(transactions)),
    ),
    quantityDetails(transactions),
    el("section", { class: "card section" },
      el("h3", { text: "Cách tính" }),
      el("p", { text: "Các con số tổng hợp đếm số lần ghi nhận dùng hoặc bỏ đi trong khoảng " + rangeText + ", tính theo ngày ghi nhận." }),
      el("p", { text: "Số lượng không được cộng chung giữa các đơn vị khác nhau. g và kg được cộng với nhau, ml và lít được cộng với nhau; các đơn vị khác (quả, hộp…) để riêng." }),
      el("p", { text: "Ít lần bỏ đi hơn chưa chắc là lãng phí đã giảm, vì có thể do ghi nhận ít hơn." }),
    ),
  );
}

// Thẻ thanh ngang: số lần bỏ theo nhóm hoặc theo lý do
function discardBreakdown(title, items) {
  return el("section", { class: "card section" },
    el("h3", { text: title }),
    el("p", { class: "meta", text: "Đơn vị: số lần ghi nhận bỏ đi" }),
    items.length ? horizontalBars(items) : el("p", { text: "Không có ghi nhận bỏ đi." }),
  );
}

// (5) Chi tiết số lượng, tách theo từng đơn vị (BR-05)
function quantityDetails(transactions) {
  const row = (type) => {
    const parts = sumQuantitiesByUnit(transactions, type);
    return el("tr", {},
      el("th", { scope: "row" }, transactionLabel(type)),
      el("td", { text: parts.length ? parts.join(" · ") : "Không có" }),
    );
  };
  return el("section", { class: "card section" },
    el("h3", { text: "Chi tiết số lượng" }),
    el("div", { class: "table-scroll" },
      el("table", { class: "data-table" },
        el("thead", {}, el("tr", {},
          el("th", { scope: "col", text: "Loại" }),
          el("th", { scope: "col", text: "Số lượng theo từng đơn vị" }),
        )),
        el("tbody", {}, row("used"), row("discarded")),
      ),
    ),
  );
}
