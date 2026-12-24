// SCR-010 — Dữ liệu: sao lưu, khôi phục, dữ liệu mẫu (FR-14, FR-16, FR-21).

function renderDataPage() {
  const isEmpty = isDataEmpty(appData);

  const backupButton = button("Tải tệp sao lưu", "download", { class: "button button-primary", disabled: isEmpty });
  backupButton.addEventListener("click", downloadBackup);

  // Ô chọn tệp được ẩn; người dùng bấm nút "Chọn tệp sao lưu…"
  const fileInput = el("input", { type: "file", accept: ".json,application/json", hidden: true });
  const restoreButton = button("Chọn tệp sao lưu…", "upload", { class: "button" });
  restoreButton.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => readBackupFile(fileInput, restoreButton));

  const counters = appData.counters;
  return el("div", { class: "page narrow" },
    el("h1", { text: "Dữ liệu" }),
    el("p", { class: "note" }, icon("info"),
      el("span", { text: "Dữ liệu chỉ lưu trên trình duyệt của thiết bị này. Hãy sao lưu thường xuyên." })),

    el("section", { class: "card section" },
      el("h2", { text: "Sao lưu" }),
      el("p", { text: "Tải về một tệp chứa toàn bộ thực phẩm, nhật ký và số liệu thử nghiệm." }),
      el("div", {}, backupButton),
      isEmpty ? el("p", { class: "meta", text: "Chưa có dữ liệu để sao lưu." }) : null,
    ),

    el("section", { class: "card section" },
      el("h2", { text: "Khôi phục" }),
      el("p", { class: "note" }, icon("warning"),
        el("span", { text: "Khôi phục sẽ thay thế toàn bộ dữ liệu hiện tại bằng dữ liệu trong tệp." })),
      el("div", {}, restoreButton),
      fileInput,
    ),

    isEmpty ? renderSampleSection() : null,

    el("section", { class: "card section" },
      el("h2", { text: "Số liệu thử nghiệm" }),
      el("p", { class: "meta", text: "Ứng dụng tự đếm trên thiết bị này, không gửi đi đâu. Số liệu nằm trong tệp sao lưu." }),
      el("dl", { class: "info-list" },
        el("dt", { text: "Số thực phẩm đã nhập" }), el("dd", { text: String(counters.foodsAdded) }),
        el("dt", { text: "Số lần xem cảnh báo" }), el("dd", { text: String(counters.alertViews) }),
        el("dt", { text: "Số lần ghi nhận đã dùng" }), el("dd", { text: String(counters.usedCount) }),
        el("dt", { text: "Số lần ghi nhận bỏ đi" }), el("dd", { text: String(counters.discardedCount) }),
      ),
    ),
  );
}

// Dữ liệu mẫu chỉ hiện khi ứng dụng còn trống (UD-16)
function renderSampleSection() {
  const sampleButton = button("Nạp dữ liệu mẫu", null, { class: "button" });
  sampleButton.addEventListener("click", () => loadSampleData(sampleButton));
  return el("section", { class: "card section" },
    el("h2", { text: "Dữ liệu mẫu" }),
    el("p", { text: "Nạp một ít thực phẩm và ghi nhận mẫu để làm quen với ứng dụng." }),
    el("div", {}, sampleButton),
  );
}

// Tải tệp sao lưu về máy
function downloadBackup() {
  const today = todayString();
  const fileName = getBackupFileName(today);
  const text = JSON.stringify(createBackup(appData, today), null, 2);
  try {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = el("a", { href: url, download: fileName });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Đã tạo tệp sao lưu " + fileName + ".");
  } catch (error) {
    showToast("Không tải được tệp sao lưu. Hãy thử trình duyệt khác.");
  }
}

// Đọc tệp người dùng chọn, kiểm tra, rồi hỏi xác nhận
function readBackupFile(fileInput, restoreButton) {
  const file = fileInput.files[0];
  fileInput.value = ""; // Để chọn lại cùng tệp vẫn được
  if (!file) {
    return;
  }
  const label = restoreButton.querySelector("span");
  restoreButton.disabled = true;
  label.textContent = "Đang đọc tệp…";
  const reader = new FileReader();
  reader.onload = () => {
    restoreButton.disabled = false;
    label.textContent = "Chọn tệp sao lưu…";
    const result = parseBackupText(String(reader.result));
    if (result.ok) {
      confirmRestore(result);
    } else {
      showFileErrorDialog(result.message);
    }
  };
  reader.onerror = () => {
    restoreButton.disabled = false;
    label.textContent = "Chọn tệp sao lưu…";
    showFileErrorDialog("Tệp không đọc được.");
  };
  reader.readAsText(file);
}

// SCR-015 — Lỗi tệp
function showFileErrorDialog(message) {
  showDialog({
    title: "Không khôi phục được",
    iconName: "error",
    content: [message, "Dữ liệu hiện tại không bị thay đổi."],
    buttons: [{ text: "Đóng", kind: "primary" }],
  });
}

// SCR-014 — Xác nhận khôi phục (ghi đè), gợi ý sao lưu trước (UD-16)
function confirmRestore(result) {
  const fileInfo = result.data.foods.length + " thực phẩm và " + result.data.transactions.length + " ghi nhận"
    + (result.exportedAt ? ", sao lưu ngày " + formatDate(result.exportedAt) : "") + ".";
  showDialog({
    title: "Khôi phục dữ liệu?",
    iconName: "warning",
    content: [
      "Toàn bộ dữ liệu hiện tại sẽ bị thay bằng dữ liệu trong tệp. Không thể hoàn tác.",
      "Tệp có " + fileInfo,
    ],
    buttons: [
      { text: "Hủy" },
      {
        text: "Sao lưu trước",
        iconName: "download",
        onClick: () => {
          if (isDataEmpty(appData)) {
            showToast("Chưa có dữ liệu để sao lưu.");
          } else {
            downloadBackup();
          }
          return false; // Giữ hộp thoại mở để khôi phục tiếp
        },
      },
      {
        text: "Khôi phục",
        kind: "danger",
        onClick: () => {
          if (!replaceAllData(result.data)) {
            showSaveErrorDialog();
            return;
          }
          goTo("#/dashboard");
          showToast(result.exportedAt
            ? "Đã khôi phục dữ liệu từ tệp ngày " + formatDate(result.exportedAt) + "."
            : "Đã khôi phục dữ liệu.");
        },
      },
    ],
  });
}
