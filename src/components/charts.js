// Biểu đồ tự vẽ bằng CSS, không dùng thư viện (NFR-01, design-spec §11).
// Chiều cao của mỗi cột tính bằng phần trăm, nên biểu đồ tự giãn theo chiều ngang màn hình.

// Chọn bước chia trục tung: số nguyên, khoảng 3–4 vạch
function getAxisStep(maxValue) {
  return Math.max(1, Math.ceil(maxValue / 3));
}

// Biểu đồ cột ghép: Đã dùng (tô đặc) và Đã bỏ (tô sọc) cạnh nhau.
// buckets: kết quả của buildChartBuckets. title: mô tả cho trình đọc màn hình.
function groupedBarChart(buckets, title) {
  const maxValue = Math.max(1, ...buckets.map((b) => Math.max(b.used, b.discarded)));
  const step = getAxisStep(maxValue);
  const axisMax = Math.ceil(maxValue / step) * step;
  const toPercent = (value) => (value / axisMax) * 100 + "%";

  const yAxis = el("div", { class: "chart-y-axis", "aria-hidden": "true" });
  const plot = el("div", { class: "chart-plot", "aria-hidden": "true" });
  for (let value = 0; value <= axisMax; value = value + step) {
    const label = el("span", { text: String(value) });
    label.style.bottom = toPercent(value);
    yAxis.appendChild(label);
    const line = el("div", { class: "chart-grid-line" });
    line.style.bottom = toPercent(value);
    plot.appendChild(line);
  }

  const columns = el("div", { class: "chart-columns" });
  const xLabels = el("div", { class: "chart-x-labels", "aria-hidden": "true" });
  for (const bucket of buckets) {
    columns.appendChild(el("div", { class: "chart-column" },
      chartBar(bucket.used, "used", toPercent),
      chartBar(bucket.discarded, "discarded", toPercent),
    ));
    xLabels.appendChild(el("span", { text: bucket.label }));
  }
  plot.appendChild(columns);

  const chart = el("div", { class: "chart", role: "img", "aria-label": title + ". Xem bảng số liệu bên dưới." },
    yAxis, plot, xLabels);
  // Nhiều cột quá thì cho cuộn ngang trong khung, không làm cả trang cuộn
  chart.style.minWidth = 40 + buckets.length * 56 + "px";
  return el("div", { class: "chart-scroll" }, chart);
}

// Một cột, có ghi số ở trên đầu
function chartBar(value, type, toPercent) {
  const bar = el("div", { class: "chart-bar " + type }, el("span", { class: "chart-bar-value", text: String(value) }));
  bar.style.height = toPercent(value);
  return bar;
}

// Chú thích: hình mẫu + chữ
function chartLegend() {
  return el("div", { class: "legend" },
    el("span", { class: "legend-item" }, el("span", { class: "legend-swatch used" }), "Đã dùng"),
    el("span", { class: "legend-item" }, el("span", { class: "legend-swatch discarded" }), "Đã bỏ"),
  );
}

// Bảng số liệu tương đương với biểu đồ (A-09)
function chartTable(buckets, mode) {
  const rows = buckets.map((bucket) => el("tr", {},
    el("th", { scope: "row", text: formatRange(bucket.start, bucket.end) }),
    el("td", { class: "number", text: String(bucket.used) }),
    el("td", { class: "number", text: String(bucket.discarded) }),
  ));
  return el("details", { class: "link-details" },
    el("summary", { text: "Xem bảng số liệu" }),
    el("div", { class: "table-scroll" },
      el("table", { class: "data-table" },
        el("caption", { text: "Số lần ghi nhận theo " + (mode === "month" ? "tháng" : "tuần") }),
        el("thead", {}, el("tr", {},
          el("th", { scope: "col", text: mode === "month" ? "Tháng" : "Tuần" }),
          el("th", { scope: "col", text: "Đã dùng (lần)" }),
          el("th", { scope: "col", text: "Đã bỏ (lần)" }),
        )),
        el("tbody", {}, rows),
      ),
    ),
  );
}

// Thanh ngang: tên · thanh · số lần, xếp từ nhiều đến ít. items: [{ name, count }]
function horizontalBars(items) {
  const maxCount = Math.max(1, ...items.map((item) => item.count));
  return el("ul", { class: "hbar-list" }, items.map((item) => {
    const fill = el("div", { class: "hbar-fill" });
    fill.style.width = (item.count / maxCount) * 100 + "%";
    return el("li", {},
      el("span", { text: item.name }),
      el("div", { class: "hbar-track", "aria-hidden": "true" }, fill),
      el("span", { class: "hbar-count", text: item.count + " lần" }),
    );
  }));
}
