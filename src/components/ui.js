// Các thành phần giao diện nhỏ, dùng lại ở nhiều màn hình.

// Nhãn trạng thái: biểu tượng + chữ (P-05: không phân biệt chỉ bằng màu)
function statusBadge(statusKey) {
  const status = STATUSES[statusKey];
  return el("span", { class: "status-badge status-" + statusKey }, icon(status.icon), el("span", { text: status.label }));
}

// Dòng số ngày ("Còn 2 ngày", "Quá 1 ngày"), cùng màu với trạng thái. Không nhập hạn thì trả về null.
function daysLabel(food, today) {
  const daysLeft = getDaysLeft(food, today);
  const text = getDaysText(daysLeft);
  return text ? el("span", { class: "days-text days-" + getStatusKey(daysLeft), text: text }) : null;
}

// Lời nhắc tự kiểm tra, chỉ có khi đã quá hoặc hết hạn hôm nay (BR-02)
function selfCheckNote(food, today) {
  const statusKey = getStatusKey(getDaysLeft(food, today));
  return needsSelfCheck(statusKey) ? el("p", { class: "muted", text: SELF_CHECK_TEXT }) : null;
}

// Nhãn trạng thái và dòng số ngày nằm cùng một hàng, lời nhắc ở dưới (UX spec 2.1)
function statusBlock(food, today) {
  return el("div", { class: "section" },
    el("div", { class: "status-line" }, statusBadge(getStatusKey(getDaysLeft(food, today))), daysLabel(food, today)),
    selfCheckNote(food, today),
  );
}

// Nhãn loại giao dịch: "Đã dùng" hoặc "Đã bỏ" kèm biểu tượng
function transactionLabel(type) {
  const info = TRANSACTION_TYPES[type];
  return el("span", { class: "tx-label tx-" + type }, icon(info.icon), el("span", { text: info.label }));
}

// Dòng thông tin phụ của một món: nhóm · vị trí
function foodMetaText(food) {
  return food.location ? food.group + " · " + food.location : food.group;
}

// Người dùng có bật "giảm chuyển động" trong hệ điều hành không (A-10)
function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Hiệu ứng số đếm dần từ 0 lên target trong khoảng 0,6 giây
function countUp(element, target) {
  if (target <= 0 || prefersReducedMotion()) {
    element.textContent = String(target);
    return;
  }
  const duration = 600;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    // Chạy nhanh lúc đầu, chậm dần về cuối
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = String(Math.round(target * eased));
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }
  element.textContent = "0";
  requestAnimationFrame(step);
}

// Khung trạng thái trống: một câu và các nút tùy chọn
function emptyState(message, ...actions) {
  return el("div", { class: "empty-state" }, el("p", { text: message }), actions.length ? el("div", { class: "button-row" }, actions) : null);
}

// Đường dẫn "Ngưỡng nhắc việc là gì?" (Q9, BL-01)
function thresholdLink() {
  return el("button", { type: "button", class: "button button-link", text: "Ngưỡng nhắc việc là gì?", onclick: showThresholdDialog });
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
  let hasError = false;
  let firstInvalid = null;
  for (const field of form.querySelectorAll("[data-field]")) {
    const message = errors[field.dataset.field] || "";
    const errorBox = field.querySelector(".field-error");
    if (errorBox) {
      clearElement(errorBox);
      if (message) {
        errorBox.append(icon("error"), el("span", { text: message }));
      }
    }
    const input = field.querySelector("input, select, textarea");
    if (input) {
      input.setAttribute("aria-invalid", message ? "true" : "false");
    }
    if (message) {
      hasError = true;
      // Ô đầu tiên bị lỗi nhận con trỏ; ô lỗi không còn ô nhập nào (ví dụ đã bỏ hết nguyên liệu)
      // thì đưa con trỏ tới nút trong ô đó, như nút "Thêm nguyên liệu"
      if (!firstInvalid) {
        firstInvalid = input || field.querySelector("button");
      }
    }
  }
  if (firstInvalid) {
    firstInvalid.focus();
  }
  return hasError;
}
