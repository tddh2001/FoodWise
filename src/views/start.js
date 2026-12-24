// SCR-001 — Bắt đầu. Chỉ hiện khi ứng dụng chưa có dữ liệu (UF-01).

function renderStartPage() {
  const sampleButton = button("Dùng thử với dữ liệu mẫu", null, { class: "button button-block" });
  sampleButton.addEventListener("click", () => loadSampleData(sampleButton));

  return el("div", { class: "page start-page" },
    el("div", { class: "start-logo" },
      el("div", { class: "start-logo-tile" }, icon("nutrition")),
      el("span", { text: "FoodWise" }),
    ),
    el("h1", { text: "Chào mừng đến với FoodWise" }),
    el("p", { class: "muted", text: "Ghi lại thực phẩm trong nhà, biết món nào cần dùng trước và xem gia đình đã bỏ đi bao nhiêu." }),
    el("div", { class: "start-actions" },
      linkButton("Thêm thực phẩm đầu tiên", null, "#/add", "button button-primary button-block"),
      sampleButton,
    ),
    el("a", { href: "#/data", class: "start-restore", text: "Khôi phục từ tệp sao lưu" }),
    el("ul", { class: "card divided-list" },
      el("li", { class: "note-row" }, icon("smartphone"),
        el("span", { class: "muted", text: "Dữ liệu chỉ lưu trên thiết bị này. Hãy sao lưu thường xuyên." })),
      el("li", { class: "note-row" }, icon("calendar_today"),
        el("span", { class: "muted", text: "Ngày bạn nhập chỉ để nhắc việc. FoodWise không đánh giá thực phẩm còn dùng được hay không." })),
    ),
  );
}

// Nạp dữ liệu mẫu (FR-14). Chỉ được nạp khi ứng dụng còn trống (UD-16).
function loadSampleData(sampleButton) {
  if (!isDataEmpty(appData)) {
    showToast("Ứng dụng đã có dữ liệu nên không nạp dữ liệu mẫu.");
    return;
  }
  sampleButton.disabled = true;
  sampleButton.querySelector("span").textContent = "Đang nạp…";
  if (replaceAllData(createSampleData(todayString()))) {
    goTo("#/dashboard");
    showToast("Đã nạp dữ liệu mẫu.");
  } else {
    sampleButton.disabled = false;
    sampleButton.querySelector("span").textContent = "Dùng thử với dữ liệu mẫu";
    showSaveErrorDialog();
  }
}
