// Hộp thoại (SCR-012 đến SCR-016) và thông báo ngắn.
// Dùng thẻ <dialog> có sẵn của trình duyệt: con trỏ tự vào trong hộp thoại, phím Esc đóng được (A-08).

// Mở hộp thoại.
// options: { title, iconName, content: [phần tử hoặc chữ], buttons: [{ text, kind, onClick }], closeOnEscape }
// Nút đầu tiên là nút an toàn và nhận con trỏ trước (UX spec 2.3).
// Nếu onClick trả về false thì hộp thoại không đóng.
function showDialog(options) {
  const opener = document.activeElement;
  const titleId = newFieldId("dialog-title");
  const dialog = el("dialog", { class: "dialog", "aria-labelledby": titleId });
  const actions = el("div", { class: "dialog-actions" });
  for (const buttonInfo of options.buttons) {
    const kindClass = buttonInfo.kind ? " button-" + buttonInfo.kind : "";
    actions.appendChild(button(buttonInfo.text, buttonInfo.iconName, {
      class: "button" + kindClass,
      onclick: () => {
        const result = buttonInfo.onClick ? buttonInfo.onClick() : undefined;
        if (result !== false) {
          dialog.close();
        }
      },
    }));
  }
  const content = options.content.map((item) => (typeof item === "string" ? el("p", { text: item }) : item));
  dialog.appendChild(el("div", { class: "dialog-body" },
    el("h2", { class: "dialog-title", id: titleId }, options.iconName ? icon(options.iconName) : null, el("span", { text: options.title })),
    content,
    actions,
  ));
  // Hộp thoại báo lỗi hệ thống không đóng bằng Esc (UX spec: không tự ẩn)
  dialog.addEventListener("cancel", (event) => {
    if (options.closeOnEscape === false) {
      event.preventDefault();
    }
  });
  // Đóng xong thì đưa con trỏ về nút đã mở hộp thoại
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (opener && document.body.contains(opener)) {
      opener.focus();
    }
  });
  document.body.appendChild(dialog);
  dialog.showModal();
  actions.querySelector("button").focus();
  return dialog;
}

// Hộp thoại xác nhận có một nút nguy hiểm: "Hủy" đứng trước
function showConfirmDialog(title, content, confirmText, onConfirm) {
  showDialog({
    title: title,
    content: content,
    buttons: [
      { text: "Hủy" },
      { text: confirmText, kind: "danger", onClick: onConfirm },
    ],
  });
}

// SCR-016: lỗi lưu dữ liệu
function showSaveErrorDialog() {
  showDialog({
    title: "Chưa lưu được thay đổi",
    iconName: "error",
    closeOnEscape: false,
    content: [
      storageProblem === "read-error"
        ? "Dữ liệu cũ trên trình duyệt đang bị lỗi nên ứng dụng không ghi đè lên. Hãy khôi phục từ tệp sao lưu trước."
        : "Bộ nhớ trình duyệt có thể đã đầy. Hãy tải tệp sao lưu để giữ dữ liệu.",
    ],
    buttons: [
      { text: "Đóng" },
      { text: "Đến Dữ liệu", kind: "primary", onClick: () => { location.href = "data.html"; } },
    ],
  });
}

// SCR-016: lỗi đọc dữ liệu khi mở ứng dụng
function showReadErrorDialog() {
  showDialog({
    title: "Dữ liệu không đọc được",
    iconName: "error",
    closeOnEscape: false,
    content: [
      "Dữ liệu lưu trên trình duyệt bị lỗi. Ứng dụng sẽ không ghi đè dữ liệu cũ.",
      "Bạn có thể khôi phục từ tệp sao lưu ở mục Dữ liệu.",
    ],
    buttons: [
      { text: "Đóng" },
      { text: "Đến Dữ liệu", kind: "primary", onClick: () => { location.href = "data.html"; } },
    ],
  });
}

// Giải thích ngưỡng nhắc việc (BL-01, Q9, BR-01, BR-02)
function showThresholdDialog() {
  const rules = [
    ["today", "Hạn trên bao bì là hôm nay"],
    ["overdue", "Đã qua hạn trên bao bì"],
    ["soon", "Còn 1–2 ngày"],
    ["upcoming", "Còn 3–5 ngày"],
    ["plenty", "Còn hơn 5 ngày"],
    ["untracked", "Bạn chưa nhập hạn"],
  ];
  const list = el("ul", { class: "threshold-list" });
  for (const rule of rules) {
    list.appendChild(el("li", {}, statusBadge(rule[0]), el("span", { text: rule[1] })));
  }
  showDialog({
    title: "Ngưỡng nhắc việc là gì?",
    iconName: "info",
    content: [
      "Ứng dụng tự xếp mỗi món vào một trạng thái theo số ngày còn lại đến hạn trên bao bì mà bạn đã nhập:",
      list,
      "Đây là quy tắc nhắc việc mặc định của ứng dụng, không phải tiêu chuẩn an toàn thực phẩm, và không thay đổi được.",
      "Ứng dụng không đánh giá thực phẩm còn dùng được hay không. Hãy tự kiểm tra trước khi dùng.",
    ],
    buttons: [{ text: "Đóng", kind: "primary" }],
  });
}

// Thông báo ngắn, tự ẩn sau vài giây; trình đọc màn hình đọc to nhờ aria-live (A-07)
// Thông báo trượt lên nhờ class "visible" (xem animations.css), sau 5 giây trượt xuống rồi xóa chữ.
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.classList.add("visible");
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("visible");
    toastTimer = setTimeout(() => { toast.textContent = ""; }, 300);
  }, 5000);
}
