// SCR-008 — Nhật ký: mọi giao dịch, gom theo ngày, mới nhất trước (FR-06, FR-07).

let journalFilter = "all";

function renderJournalPage() {
  const page = el("div", { class: "page" }, el("h1", { text: "Nhật ký" }));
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
  const choices = el("div", { class: "choice-list horizontal", role: "radiogroup", "aria-label": "Lọc theo loại" });
  for (const option of filterOptions) {
    const radio = el("input", { type: "radio", name: "journal-filter", value: option.value, checked: option.value === journalFilter });
    radio.addEventListener("change", () => {
      journalFilter = option.value;
      handleRoute();
    });
    choices.appendChild(el("label", { class: "choice" }, radio, option.label));
  }
  page.appendChild(choices);

  const transactions = sortNewestFirst(appData.transactions)
    .filter((item) => journalFilter === "all" || item.type === journalFilter);
  if (transactions.length === 0) {
    page.appendChild(emptyState("Không có ghi nhận nào thuộc loại này."));
    return page;
  }

  // Gom theo ngày: mỗi ngày một tiêu đề và một danh sách
  let currentDate = "";
  let currentList = null;
  for (const transaction of transactions) {
    if (transaction.date !== currentDate) {
      currentDate = transaction.date;
      currentList = el("ul", { class: "item-list" });
      page.appendChild(el("section", { class: "section" },
        el("h2", { text: formatDate(currentDate) }),
        currentList,
      ));
    }
    currentList.appendChild(transactionRow(transaction, true));
  }
  return page;
}
