// Các thao tác được dùng ở nhiều trang: xóa món, xóa ghi nhận, nạp dữ liệu mẫu.

// SCR-012 — Hộp thoại xóa thực phẩm (dùng ở Đã hết và Chi tiết).
// Xóa xong thì chuyển sang urlAfterDelete.
function confirmDeleteFood(food, urlAfterDelete) {
  const content = ["Xóa " + food.name + " khỏi danh sách?"];
  if (countTransactionsOfFood(appData, food.id) > 0) {
    content.push("Lịch sử dùng và bỏ vẫn được giữ trong báo cáo.");
  }
  showConfirmDialog("Xóa thực phẩm", content, "Xóa thực phẩm", () => {
    if (!commitChange(() => deleteFood(appData, food.id))) {
      showSaveErrorDialog();
      return;
    }
    goToPage(urlAfterDelete, "Đã xóa " + food.name + ".");
  });
}

// Lý do bỏ đi, kèm mô tả nếu có
function reasonText(transaction) {
  const label = getReasonLabel(transaction.reason);
  return transaction.reasonNote ? label + " – " + transaction.reasonNote : label;
}

// Nút "Xóa ghi nhận", dùng ở Chi tiết và Nhật ký
function deleteTransactionButton(transaction) {
  const deleteButton = button("Xóa ghi nhận", null, { class: "button button-text" });
  deleteButton.addEventListener("click", () => confirmDeleteTransaction(transaction));
  return deleteButton;
}

// SCR-013 — Hộp thoại xóa ghi nhận; xóa xong thì cộng trả tồn kho (UD-05) và tải lại trang
function confirmDeleteTransaction(transaction) {
  const typeText = transaction.type === "used" ? "dùng" : "bỏ đi";
  const amountText = formatQuantity(transaction.quantity, transaction.unit);
  const willRestore = canRestoreTransaction(appData, transaction);
  showConfirmDialog("Xóa ghi nhận", [
    "Xóa ghi nhận " + typeText + " " + amountText + " ngày " + formatShortDate(transaction.date) + "?",
    willRestore
      ? amountText + " sẽ được cộng lại vào " + transaction.foodName + "."
      : "Món đã bị xóa nên không cộng lại.",
  ], "Xóa ghi nhận", () => {
    const ok = commitChange(() => deleteTransaction(appData, transaction.id, todayString()));
    if (!ok) {
      showSaveErrorDialog();
      return;
    }
    goToPage(location.href, willRestore
      ? "Đã xóa ghi nhận. Đã cộng lại " + amountText + " vào " + transaction.foodName + "."
      : "Đã xóa ghi nhận. Món đã bị xóa nên không cộng lại.");
  });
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
    goToPage("index.html", "Đã nạp dữ liệu mẫu.");
  } else {
    sampleButton.disabled = false;
    sampleButton.querySelector("span").textContent = "Dùng thử với dữ liệu mẫu";
    showSaveErrorDialog();
  }
}
