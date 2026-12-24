// Các thành phần giao diện nhỏ, dùng lại ở nhiều màn hình.

// Nhãn trạng thái: biểu tượng + chữ (P-05: không phân biệt chỉ bằng màu)
function statusBadge(statusKey) {
  const status = STATUSES[statusKey];
  return el("span", { class: "status-badge status-" + statusKey }, icon(status.icon), el("span", { text: status.label }));
}

// Nhãn trạng thái + dòng số ngày + lời nhắc tự kiểm tra khi cần (UX spec 2.1)
function statusBlock(food, today) {
  const daysLeft = getDaysLeft(food, today);
  const statusKey = getStatusKey(daysLeft);
  const daysText = getDaysText(daysLeft);
  return el("div", { class: "item-status" },
    statusBadge(statusKey),
    daysText ? el("span", { class: "days-text", text: daysText }) : null,
    needsSelfCheck(statusKey) ? el("span", { class: "self-check", text: SELF_CHECK_TEXT }) : null,
  );
}

// Nhãn loại giao dịch: "Đã dùng" hoặc "Đã bỏ" kèm biểu tượng
function transactionLabel(type) {
  const info = TRANSACTION_TYPES[type];
  return el("span", { class: "tx-label tx-" + type }, icon(info.icon), el("span", { text: info.label }));
}

// Dòng thông tin phụ của một món: nhóm · vị trí · hạn (để phân biệt các bản ghi cùng tên)
function foodMetaText(food) {
  const parts = [food.group];
  if (food.location) {
    parts.push(food.location);
  }
  if (food.priorityDate) {
    parts.push("Hạn " + formatDate(food.priorityDate));
  } else if (food.purchaseDate) {
    parts.push("Mua " + formatDate(food.purchaseDate));
  }
  return parts.join(" · ");
}

// Khung trạng thái trống: một câu và các nút tùy chọn
function emptyState(message, ...actions) {
  return el("div", { class: "empty-state" }, el("p", { text: message }), actions.length ? el("div", { class: "button-row" }, actions) : null);
}

// Đường dẫn "Ngưỡng nhắc việc là gì?" (Q9, BL-01)
function thresholdLink() {
  return el("button", { type: "button", class: "button button-link", text: "Ngưỡng nhắc việc là gì?", onclick: showThresholdDialog });
}

// Lời nhắc chung về ngày (BR-02)
function dateReminderNote() {
  return el("p", { class: "note" }, icon("info"),
    el("span", { text: "Ngày do bạn nhập, chỉ để nhắc việc. Ứng dụng không đánh giá thực phẩm còn dùng được hay không. Hãy tự kiểm tra trước khi dùng." }));
}

// ---------- Ô nhập trong biểu mẫu ----------

// Tạo một ô trong biểu mẫu gồm: nhãn, ô nhập, gợi ý (nếu có) và chỗ hiện lỗi.
// name là tên trường, dùng để gắn lỗi từ hàm kiểm tra.
function formField(name, labelText, input, hintText) {
  const id = input.id || newFieldId(name);
  input.id = id;
  const errorId = id + "-error";
  const hintId = id + "-hint";
  input.setAttribute("aria-describedby", (hintText ? hintId + " " : "") + errorId);
  return el("div", { class: "field", "data-field": name },
    el("label", { for: id, text: labelText }),
    input,
    hintText ? el("p", { class: "field-hint", id: hintId, text: hintText }) : null,
    el("p", { class: "field-error", id: errorId }),
  );
}

function textInput(value, props) {
  return el("input", Object.assign({ type: "text", class: "input", value: value }, props));
}

// Ô chọn. options là danh sách { value, label }.
function selectInput(options, selectedValue) {
  const select = el("select", { class: "input" });
  for (const option of options) {
    const optionElement = el("option", { value: option.value, text: option.label });
    if (option.value === selectedValue) {
      optionElement.selected = true;
    }
    select.appendChild(optionElement);
  }
  return select;
}

// Đổi danh sách chữ thành danh sách { value, label }
function toOptions(values) {
  return values.map((value) => ({ value: value, label: value }));
}

// Hiện lỗi dưới từng ô, rồi đưa con trỏ tới ô lỗi đầu tiên (UX spec 2.3).
// Trả về true nếu có lỗi.
function showFormErrors(form, errors) {
  let firstInvalid = null;
  for (const field of form.querySelectorAll("[data-field]")) {
    const message = errors[field.dataset.field] || "";
    const errorBox = field.querySelector(".field-error");
    clearElement(errorBox);
    if (message) {
      errorBox.append(icon("error"), el("span", { text: message }));
    }
    const input = field.querySelector("input, select, textarea");
    if (input) {
      input.setAttribute("aria-invalid", message ? "true" : "false");
    }
    if (message && !firstInvalid) {
      firstInvalid = input;
    }
  }
  if (firstInvalid) {
    firstInvalid.focus();
  }
  return firstInvalid !== null;
}
