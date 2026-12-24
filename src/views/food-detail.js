// SCR-005 — Chi tiết thực phẩm (FR-01, FR-03, FR-04, FR-06, FR-07).

function renderFoodDetailPage(foodId) {
  const food = findFood(appData, foodId);
  const backRoute = getBackRoute("#/foods");
  const backLink = linkButton("Quay lại", "arrow_back", backRoute, "button button-link back-link");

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
    ? el("div", { class: "button-row" },
      linkButton("Dùng", "check_circle", "#/record/" + food.id + "/used", "button button-primary"),
      linkButton("Bỏ đi", "delete", "#/record/" + food.id + "/discarded", "button"))
    : el("div", { class: "button-row" },
      linkButton("Nhập lại", "add_shopping_cart", "#/restock/" + food.id, "button button-primary"));

  const deleteButton = button("Xóa", "delete_forever", { class: "button" });
  deleteButton.addEventListener("click", () => confirmDeleteFood(food, hasStock ? "#/foods" : "#/foods/out"));

  return el("div", { class: "page" },
    backLink,
    el("div", { class: "section" },
      el("h1", { text: food.name }),
      hasStock ? statusBlock(food, today) : el("p", { class: "meta", text: "Món này đã hết." }),
    ),
    el("div", { class: "card section" },
      el("span", { text: "Còn lại" }),
      el("span", { class: "quantity-big", text: formatQuantity(food.quantity, food.unit) }),
      mainActions,
    ),
    el("div", { class: "two-columns" },
      el("section", { class: "section" },
        el("h2", { text: "Thông tin" }),
        renderFoodInfo(food),
        thresholdLink(),
      ),
      el("section", { class: "section" },
        el("h2", { text: "Lịch sử" }),
        renderFoodHistory(food),
      ),
    ),
    el("div", { class: "button-row" },
      linkButton("Sửa", "edit", "#/edit/" + food.id, "button"),
      deleteButton,
    ),
  );
}

// Bảng thông tin của món
function renderFoodInfo(food) {
  const rows = [
    ["Nhóm", food.group],
    ["Hạn trên bao bì", food.priorityDate ? formatDate(food.priorityDate) + " (do bạn nhập)" : "Không nhập"],
    ["Ngày mua", food.purchaseDate ? formatDate(food.purchaseDate) : "Không nhập"],
    ["Vị trí", food.location || "Không nhập"],
    ["Ghi chú", food.note || "Không có"],
    ["Cập nhật gần nhất", formatDate(food.updatedAt)],
  ];
  return el("dl", { class: "info-list" }, rows.map((row) => [el("dt", { text: row[0] }), el("dd", { text: row[1] })]));
}

// Lịch sử ghi nhận của món, mới nhất trước
function renderFoodHistory(food) {
  const transactions = getTransactionsOfFood(appData, food.id);
  if (transactions.length === 0) {
    return el("p", { class: "meta", text: "Chưa có ghi nhận dùng hoặc bỏ đi." });
  }
  return el("ul", { class: "item-list" }, transactions.map((transaction) => transactionRow(transaction, false)));
}

// Một dòng giao dịch, dùng ở Chi tiết và Nhật ký.
// showFoodName: có hiện tên món không (Nhật ký thì có, Chi tiết thì không cần).
function transactionRow(transaction, showFoodName) {
  const food = findFood(appData, transaction.foodId);
  let nameElement = null;
  if (showFoodName) {
    nameElement = food
      ? el("a", { href: "#/food/" + food.id, class: "item-name", text: transaction.foodName })
      : el("span", { class: "item-name" }, transaction.foodName, el("span", { class: "meta", text: " (đã xóa khỏi danh sách)" }));
  }
  let reasonText = "";
  if (transaction.type === "discarded") {
    reasonText = "Lý do: " + getReasonLabel(transaction.reason) + (transaction.reasonNote ? " – " + transaction.reasonNote : "");
  }
  const deleteButton = button("Xóa ghi nhận", "close", { class: "button" });
  deleteButton.addEventListener("click", () => confirmDeleteTransaction(transaction));
  return el("li", { class: "item-row" },
    el("div", { class: "item-info" },
      transactionLabel(transaction.type),
      nameElement,
      el("span", { class: "item-quantity", text: formatQuantity(transaction.quantity, transaction.unit) }),
      showFoodName ? null : el("span", { class: "meta", text: "Ngày " + formatDate(transaction.date) }),
      reasonText ? el("span", { text: reasonText }) : null,
    ),
    el("div", { class: "item-actions" }, deleteButton),
  );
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
