// SCR-007 — Ghi nhận dùng / bỏ (FR-06, FR-07, BR-03, BR-04).
// type: "used" (đã dùng) hoặc "discarded" (bỏ đi).

function renderRecordPage(foodId, type) {
  const food = findFood(appData, foodId);
  const returnRoute = getBackRoute("#/foods");
  if (!food || food.quantity <= 0 || !TRANSACTION_TYPES[type]) {
    return el("div", { class: "page" },
      el("h1", { text: "Không ghi nhận được" }),
      emptyState("Món này không còn hoặc đã hết.", linkButton("Về danh sách thực phẩm", "kitchen", "#/foods", "button")),
    );
  }

  const today = todayString();
  const isUsed = type === "used";
  const remainingText = formatQuantity(food.quantity, food.unit);

  // Số lượng điền sẵn bằng số còn lại (P-03)
  const quantityInput = textInput(formatNumber(fromBaseAmount(food.quantity, food.unit)), { inputmode: "decimal", autocomplete: "off" });
  const unitSelect = selectInput(toOptions(getCompatibleUnits(food.unit)), food.unit);
  const allButton = button((isUsed ? "Dùng hết " : "Bỏ hết ") + remainingText, null, { class: "button" });
  allButton.addEventListener("click", () => {
    unitSelect.value = food.unit;
    quantityInput.value = formatNumber(fromBaseAmount(food.quantity, food.unit));
    form.querySelector("button[type=submit]").focus();
  });
  const dateInput = el("input", { type: "date", class: "input", value: today, max: today });

  const quantityField = formField("quantity", "Số lượng", quantityInput);
  quantityField.appendChild(allButton);

  const form = el("form", { class: "form", novalidate: true },
    el("div", { class: "field-row" }, quantityField, formField("unit", "Đơn vị", unitSelect)),
    isUsed ? null : renderReasonField(),
    formField("date", "Ngày ghi nhận", dateInput, "Mặc định là hôm nay. Có thể chọn ngày trước đó."),
    el("div", { class: "form-actions" },
      button("Xác nhận", null, { type: "submit", class: "button button-primary" }),
      linkButton("Hủy", null, returnRoute, "button"),
    ),
  );

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const reasonInput = form.querySelector("input[name=reason]:checked");
    const noteInput = form.querySelector("textarea");
    const values = {
      type: type,
      quantityText: quantityInput.value,
      unit: unitSelect.value,
      date: dateInput.value,
      reason: reasonInput ? reasonInput.value : "",
      reasonNote: noteInput ? noteInput.value : "",
    };
    const errors = validateTransactionForm(food, values, todayString());
    if (showFormErrors(form, errors)) {
      return;
    }
    saveRecord(food, values, returnRoute);
  });

  const title = (isUsed ? "Ghi nhận đã dùng: " : "Ghi nhận bỏ đi: ") + food.name;
  const page = el("div", { class: "page narrow" },
    el("h1", { text: title }),
    el("div", { class: "section" },
      el("p", { class: "item-quantity", text: "Còn lại: " + remainingText }),
      statusBlock(food, today),
    ),
    form,
  );

  // Con trỏ đặt sẵn ở ô số lượng, chữ đã được chọn để gõ đè (P-03)
  setTimeout(() => {
    quantityInput.focus();
    quantityInput.select();
  }, 0);
  return page;
}

// Nhóm lựa chọn lý do bỏ đi (BR-04); "Lý do khác" có ô mô tả không bắt buộc (UD-15)
function renderReasonField() {
  const noteInput = el("textarea", { class: "input", maxlength: REASON_NOTE_MAX_LENGTH });
  const noteField = formField("reasonNote", "Mô tả lý do (không bắt buộc)", noteInput);
  noteField.hidden = true;

  const choices = el("div", { class: "choice-list" });
  for (const reason of DISCARD_REASONS) {
    const radio = el("input", { type: "radio", name: "reason", value: reason.key });
    radio.addEventListener("change", () => { noteField.hidden = reason.key !== "other"; });
    choices.appendChild(el("label", { class: "choice" }, radio, reason.label));
  }
  const errorId = newFieldId("reason") + "-error";
  return el("div", { class: "section" },
    el("fieldset", { class: "field", "data-field": "reason", "aria-describedby": errorId },
      el("legend", { text: "Lý do bỏ đi (bắt buộc)" }),
      choices,
      el("p", { class: "field-error", id: errorId }),
    ),
    noteField,
  );
}

// Lưu giao dịch rồi quay về nơi đã mở
function saveRecord(food, values, returnRoute) {
  const ok = commitChange(() => addTransaction(appData, food, values));
  if (!ok) {
    showSaveErrorDialog(); // Tồn kho không bị trừ
    return;
  }
  // Lấy lại món sau khi lưu (commitChange có thể đã thay appData)
  const savedFood = findFood(appData, food.id);
  const amountText = formatNumber(parseQuantity(values.quantityText)) + " " + values.unit;
  const action = values.type === "used" ? "Đã ghi nhận dùng " : "Đã ghi nhận bỏ đi ";
  const after = savedFood.quantity === 0
    ? " Món đã chuyển sang Đã hết."
    : " Còn " + formatQuantity(savedFood.quantity, savedFood.unit) + ".";
  goTo(returnRoute);
  showToast(action + amountText + " " + savedFood.name + "." + after);
}
