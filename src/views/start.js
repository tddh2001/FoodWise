// SCR-001 — Bắt đầu. Chỉ hiện khi ứng dụng chưa có dữ liệu (UF-01).

function renderStartPage() {
  const sampleButton = button("Dùng thử với dữ liệu mẫu", null, { class: "button" });
  sampleButton.addEventListener("click", () => loadSampleData(sampleButton));

  return el("div", { class: "page start-page" },
    el("h1", { class: "start-title", text: "FoodWise" }),
    el("p", { text: "Ghi lại thực phẩm nhà bạn đang có, biết món nào nên dùng trước, và xem gia đình đã dùng hay bỏ đi bao nhiêu." }),
    el("div", { class: "button-row" },
      linkButton("Thêm thực phẩm đầu tiên", "add", "#/add", "button button-primary"),
      sampleButton,
    ),
    el("a", { href: "#/data", text: "Khôi phục từ tệp sao lưu" }),
    el("div", { class: "section" },
      el("p", { class: "note" }, icon("info"), el("span", { text: "Dữ liệu chỉ lưu trên thiết bị này." })),
      el("p", { class: "note" }, icon("info"), el("span", { text: "Ngày bạn nhập chỉ để nhắc việc. Ứng dụng không đánh giá thực phẩm còn dùng được hay không." })),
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
