// SCR-008 — Nhật ký: mọi giao dịch, gom theo ngày, mới nhất trước (FR-06, FR-07).

let journalFilter = "all";

function renderJournalPage() {
  const page = el("div", { class: "page" }, pageHeader("Nhật ký", null, "Thêm thực phẩm"));
  if (appData.transactions.length === 0) {
    page.appendChild(emptyState("Chưa có ghi nhận nào. Khi bạn dùng hoặc bỏ thực phẩm, nhật ký sẽ hiện ở đây."));
    return page;
  }

  // Bộ lọc: Tất cả / Đã dùng / Đã bỏ
  const filterOptions = [
    { value: "all", label: "Tất cả" },
    { value: "used", label: "Đã dùng" },
    { value: "discarded", label: "Đã bỏ" },
  ];
  const choices = el("div", { class: "chip-list tabs", role: "radiogroup", "aria-label": "Lọc theo loại" });
  for (const option of filterOptions) {
    const radio = el("input", { type: "radio", name: "journal-filter", value: option.value, checked: option.value === journalFilter });
    radio.addEventListener("change", () => {
      journalFilter = option.value;
      handleRoute();
    });
    choices.appendChild(el("label", { class: "chip" }, radio, option.label));
  }
  page.appendChild(choices);

  const transactions = sortNewestFirst(appData.transactions)
    .filter((item) => journalFilter === "all" || item.type === journalFilter);
  if (transactions.length === 0) {
    page.appendChild(emptyState("Không có ghi nhận nào thuộc loại này."));
    return page;
  }

  // Gom theo ngày: mỗi ngày một tiêu đề và một danh sách thẻ
  const today = todayString();
  let currentDate = "";
  let currentList = null;
  for (const transaction of transactions) {
    if (transaction.date !== currentDate) {
      currentDate = transaction.date;
      currentList = el("ul", { class: "food-table" });
      const heading = currentDate === today ? "Hôm nay, " + formatDate(currentDate) : formatDate(currentDate);
      page.appendChild(el("section", { class: "section" },
        el("h2", { class: "day-heading", text: heading }),
        currentList,
      ));
    }
    currentList.appendChild(journalRow(transaction));
  }
  return page;
}

// Một thẻ ghi nhận: loại + nút xóa ở hàng trên; tên món + số lượng ở hàng dưới
function journalRow(transaction) {
  const food = findFood(appData, transaction.foodId);
  const name = food
    ? el("a", { href: "#/food/" + food.id, class: "journal-name", text: transaction.foodName })
    : el("span", { class: "journal-name", text: transaction.foodName + " (đã xóa khỏi danh sách)" });
  return el("li", { class: "card journal-row" },
    transactionLabel(transaction.type),
    deleteTransactionButton(transaction),
    name,
    el("span", { class: "journal-qty", text: formatQuantity(transaction.quantity, transaction.unit) }),
    transaction.type === "discarded"
      ? el("span", { class: "journal-reason muted", text: "Lý do: " + reasonText(transaction) })
      : null,
  );
}
