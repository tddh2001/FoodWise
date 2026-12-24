// Biểu đồ tự vẽ bằng SVG và CSS, không dùng thư viện (NFR-01, design-spec §11).

const SVG_NS = "http://www.w3.org/2000/svg";

// Tạo một phần tử SVG với các thuộc tính
function svgEl(tag, attributes) {
  const element = document.createElementNS(SVG_NS, tag);
  for (const name in attributes) {
    element.setAttribute(name, attributes[name]);
  }
  return element;
}

// Chọn bước chia trục tung: số nguyên, khoảng 4 vạch
function getAxisStep(maxValue) {
  return Math.max(1, Math.ceil(maxValue / 4));
}

// Biểu đồ cột ghép: Đã dùng (tô đặc) và Đã bỏ (tô sọc) cạnh nhau.
// buckets: kết quả của buildChartBuckets. title: tiêu đề có ghi khoảng thời gian.
let chartCount = 0;
function groupedBarChart(buckets, title) {
  chartCount = chartCount + 1;
  const patternId = "stripes-" + chartCount;
  const maxValue = Math.max(1, ...buckets.map((b) => Math.max(b.used, b.discarded)));
  const step = getAxisStep(maxValue);
  const axisMax = Math.ceil(maxValue / step) * step;

  // Kích thước khung vẽ (đơn vị của SVG)
  const left = 40;
  const top = 16;
  const plotHeight = 160;
  const columnWidth = 56;
  const width = left + buckets.length * columnWidth + 8;
  const height = top + plotHeight + 28;
  const toY = (value) => top + plotHeight - (value / axisMax) * plotHeight;

  // Vẽ đúng kích thước thật; nếu màn hình hẹp hơn thì khung bao ngoài tự cuộn ngang
  const svg = svgEl("svg", { viewBox: "0 0 " + width + " " + height, width: width, height: height, class: "chart", role: "img" });
  const titleElement = svgEl("title", {});
  titleElement.textContent = title + ". Xem bảng số liệu bên dưới.";
  svg.appendChild(titleElement);

  // Mẫu tô sọc chéo cho cột "Đã bỏ"
  const defs = svgEl("defs", {});
  const pattern = svgEl("pattern", { id: patternId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
  pattern.appendChild(svgEl("rect", { width: 6, height: 6, class: "stripe-background" }));
  pattern.appendChild(svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "stripe-line" }));
  defs.appendChild(pattern);
  svg.appendChild(defs);

  // Đường lưới ngang và số trên trục tung
  for (let value = 0; value <= axisMax; value = value + step) {
    svg.appendChild(svgEl("line", { x1: left, x2: width, y1: toY(value), y2: toY(value), class: "chart-grid-line" }));
    const label = svgEl("text", { x: left - 8, y: toY(value) + 4, "text-anchor": "end", class: "chart-axis-text" });
    label.textContent = String(value);
    svg.appendChild(label);
  }

  // Hai cột cho mỗi tuần hoặc tháng
  buckets.forEach((bucket, index) => {
    const x = left + index * columnWidth + 8;
    const barWidth = 18;
    addBar(svg, x, bucket.used, barWidth, toY, "bar-used", null);
    addBar(svg, x + barWidth + 2, bucket.discarded, barWidth, toY, "bar-discarded", "url(#" + patternId + ")");
    const label = svgEl("text", { x: x + barWidth, y: top + plotHeight + 20, "text-anchor": "middle", class: "chart-axis-text" });
    label.textContent = bucket.label;
    svg.appendChild(label);
  });

  return el("div", { class: "chart-scroll" }, svg);
}

// Vẽ một cột và ghi số trên đầu cột
function addBar(svg, x, value, barWidth, toY, className, fill) {
  const y = toY(value);
  const bottom = toY(0);
  if (value > 0) {
    const bar = svgEl("rect", { x: x, y: y, width: barWidth, height: bottom - y, class: className });
    if (fill) {
      bar.setAttribute("fill", fill);
    }
    svg.appendChild(bar);
  }
  const text = svgEl("text", { x: x + barWidth / 2, y: y - 4, "text-anchor": "middle", class: "chart-value-text" });
  text.textContent = String(value);
  svg.appendChild(text);
}

// Chú thích: hình mẫu + chữ
function chartLegend() {
  return el("div", { class: "legend" },
    el("span", { class: "legend-item" }, el("span", { class: "legend-swatch used" }), "Đã dùng (tô đặc)"),
    el("span", { class: "legend-item" }, el("span", { class: "legend-swatch discarded" }), "Đã bỏ (tô sọc)"),
  );
}

// Bảng số liệu tương đương với biểu đồ (A-09)
function chartTable(buckets, mode) {
  const rows = buckets.map((bucket) => el("tr", {},
    el("th", { scope: "row", text: formatRange(bucket.start, bucket.end) }),
    el("td", { class: "number", text: String(bucket.used) }),
    el("td", { class: "number", text: String(bucket.discarded) }),
  ));
  return el("details", { class: "more" },
    el("summary", { text: "Xem bảng số liệu" }),
    el("div", { class: "details-body table-scroll" },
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

// Thanh ngang bằng CSS, xếp từ nhiều đến ít. items: [{ name, count }]
function horizontalBars(items) {
  const maxCount = Math.max(1, ...items.map((item) => item.count));
  return el("ul", { class: "hbar-list" }, items.map((item) => {
    const fill = el("div", { class: "hbar-fill" });
    fill.style.width = (item.count / maxCount) * 100 + "%";
    return el("li", {},
      el("div", { class: "hbar-label" }, el("span", { text: item.name }), el("strong", { text: item.count + " lần" })),
      el("div", { class: "hbar-track", "aria-hidden": "true" }, fill),
    );
  }));
}
