// SCR-005 — Chi tiết thực phẩm (FR-01, FR-03, FR-04, FR-06, FR-07).

function renderFoodDetailPage(foodId, backRoute) {
  const food = findFood(appData, foodId);
  // Trên điện thoại nút quay lại nằm ở thanh trên cùng
  const backLink = linkButton("Quay lại", "arrow_back", backRoute, "button button-link desktop-only");

  // Món không còn (ví dụ đã bị xóa ở tab khác), E04-2
  if (!food) {
    return el("div", { class: "page" },
      backLink,
      el("h1", { text: "Không tìm thấy thực phẩm này" }),
      emptyState("Món này có thể đã bị xóa.", linkButton("Về danh sách thực phẩm", "kitchen", "#/foods", "button")),
    );
  }

  const today = todayString();
  const hasStock = food.quantity > 0;

  const mainActions = hasStock
    ? el("div", { class: "button-pair" },
      linkButton("Dùng", "check_circle", "#/record/" + food.id + "/used", "button button-primary"),
      linkButton("Bỏ đi", "delete", "#/record/" + food.id + "/discarded", "button"))
    : el("div", { class: "button-row" },
      linkButton("Nhập lại", "add_shopping_cart", "#/restock/" + food.id, "button button-primary"));

  const deleteButton = button("Xóa", null, { class: "button button-text danger" });
  deleteButton.addEventListener("click", () => confirmDeleteFood(food, hasStock ? "#/foods" : "#/foods/out"));

  return el("div", { class: "page" },
    backLink,
    el("section", { class: "card" },
      el("h1", { class: "detail-name", text: food.name }),
      hasStock ? statusBlock(food, today) : el("p", { class: "muted", text: "Món này đã hết." }),
      el("p", { class: "quantity-big", text: "Còn " + formatQuantity(food.quantity, food.unit) }),
      mainActions,
    ),
    el("div", { class: "two-columns" },
      el("section", { class: "card" },
        el("h2", { class: "card-title", text: "Thông tin" }),
        renderFoodInfo(food),
        thresholdLink(),
      ),
      el("section", { class: "card" },
        el("h2", { class: "card-title", text: "Lịch sử" }),
        renderFoodHistory(food),
      ),
    ),
    el("div", { class: "bottom-actions" },
      linkButton("Sửa", null, "#/edit/" + food.id, "button button-text"),
      deleteButton,
    ),
  );
}

// Bảng thông tin của món: tên trường bên trái, giá trị bên phải
function renderFoodInfo(food) {
  const rows = [
    ["Nhóm", food.group],
    ["Hạn trên bao bì", food.priorityDate ? formatDate(food.priorityDate) + " (do bạn nhập)" : "—"],
    ["Ngày mua", food.purchaseDate ? formatDate(food.purchaseDate) : "—"],
    ["Vị trí", food.location || "—"],
    ["Ghi chú", food.note || "—"],
    ["Cập nhật gần nhất", formatDate(food.updatedAt)],
  ];
  return el("dl", { class: "info-list" }, rows.map((row) => el("div", {}, el("dt", { text: row[0] }), el("dd", { text: row[1] }))));
}

// Lịch sử ghi nhận của món, mới nhất trước: "21/12 · Đã dùng · 0,3 kg"
function renderFoodHistory(food) {
  const transactions = getTransactionsOfFood(appData, food.id);
  if (transactions.length === 0) {
    return el("p", { class: "muted", text: "Chưa có ghi nhận dùng hoặc bỏ đi." });
  }
  return el("ul", { class: "divided-list" }, transactions.map((transaction) => {
    const info = TRANSACTION_TYPES[transaction.type];
    let text = formatShortDate(transaction.date) + " · " + info.label + " · " + formatQuantity(transaction.quantity, transaction.unit);
    if (transaction.type === "discarded") {
      text = text + " · " + reasonText(transaction);
    }
    return el("li", { class: "history-row" },
      el("span", { class: "history-text " + transaction.type }, icon(info.icon), el("span", { text: text })),
      deleteTransactionButton(transaction),
    );
  }));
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

// SCR-013 — Hộp thoại xóa ghi nhận; xóa xong thì cộng trả tồn kho (UD-05)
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
    handleRoute();
    showToast(willRestore
      ? "Đã xóa ghi nhận. Đã cộng lại " + amountText + " vào " + transaction.foodName + "."
      : "Đã xóa ghi nhận. Món đã bị xóa nên không cộng lại.");
  });
}
