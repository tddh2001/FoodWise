// SCR-006 — Thêm / Sửa thực phẩm (FR-01, FR-02, FR-03).
// mode: "add" (thêm mới), "edit" (sửa) hoặc "restock" (nhập lại món đã hết, điền sẵn thông tin).

function renderFoodFormPage(mode, foodId, returnRoute) {
  const oldFood = foodId ? findFood(appData, foodId) : null;
  if (mode !== "add" && !oldFood) {
    return el("div", { class: "page" },
      el("h1", { text: "Không tìm thấy thực phẩm này" }),
      linkButton("Về danh sách thực phẩm", "kitchen", "#/foods", "button"),
    );
  }

  const initial = getInitialFormValues(mode, oldFood);
  const today = todayString();

  // Các ô nhập
  const nameInput = textInput(initial.name, {
    maxlength: NAME_MAX_LENGTH, autocomplete: "off", placeholder: "Ví dụ: Thịt ba rọi, Cà chua bi, Sữa tươi…",
  });
  const groupSelect = selectInput(toOptions(FOOD_GROUPS), initial.group);
  const quantityInput = textInput(initial.quantityText, { inputmode: "decimal", autocomplete: "off", placeholder: "Ví dụ: 500" });
  const unitSelect = selectInput(toOptions(UNITS), initial.unit);
  const priorityInput = el("input", { type: "date", class: "input", value: initial.priorityDate });
  const purchaseInput = el("input", { type: "date", class: "input", value: initial.purchaseDate, max: today });
  const locationSelect = selectInput([{ value: "", label: "Chưa chọn" }].concat(toOptions(LOCATIONS)), initial.location);
  const noteInput = el("textarea", { class: "input", maxlength: NOTE_MAX_LENGTH });
  noteInput.value = initial.note;

  // Hạn đã qua thì vẫn cho lưu, chỉ nhắc nhẹ
  const pastDateHint = el("p", { class: "field-hint", "aria-live": "polite" });
  const updatePastDateHint = () => {
    const isPast = priorityInput.value && isValidDateString(priorityInput.value) && daysBetween(today, priorityInput.value) < 0;
    pastDateHint.textContent = isPast ? "Ngày này đã qua." : "";
  };
  priorityInput.addEventListener("change", updatePastDateHint);
  updatePastDateHint();

  const hasOptionalValues = initial.purchaseDate || initial.location || initial.note;
  const saveButton = button(mode === "edit" ? "Lưu thay đổi" : "Lưu", null, { type: "submit", class: "button button-primary" });

  const priorityField = formField("priorityDate", "Hạn trên bao bì (không bắt buộc)", priorityInput, "Ngày bạn nhập chỉ để nhắc việc.");
  priorityField.appendChild(pastDateHint);

  const titles = { add: "Thêm thực phẩm", edit: "Sửa thực phẩm", restock: "Nhập lại thực phẩm" };
  const form = el("form", { class: "card form form-card", novalidate: true },
    // Trên điện thoại tiêu đề đã nằm ở thanh trên cùng
    el("h1", { class: "card-title mobile-visually-hidden", text: titles[mode] }),
    mode === "edit" ? el("p", { class: "note-row" }, icon("info"),
      el("span", { class: "muted", text: "Muốn ghi nhận đã dùng hoặc bỏ đi? Dùng nút Dùng / Bỏ đi để báo cáo được chính xác. Chỉ sửa số lượng ở đây khi nhập sai." })) : null,
    formField("name", "Tên thực phẩm (bắt buộc)", nameInput),
    formField("group", "Nhóm (bắt buộc)", groupSelect),
    el("div", { class: "field-row" },
      formField("quantity", "Số lượng (bắt buộc)", quantityInput),
      formField("unit", "Đơn vị (bắt buộc)", unitSelect),
    ),
    priorityField,
    el("details", { class: "more", open: Boolean(hasOptionalValues) },
      el("summary", {}, el("span", { text: "Thêm thông tin: ngày mua, vị trí, ghi chú" }), icon("expand_more")),
      el("div", { class: "details-body" },
        formField("purchaseDate", "Ngày mua (không bắt buộc)", purchaseInput),
        formField("location", "Vị trí lưu trữ (không bắt buộc)", locationSelect),
        formField("note", "Ghi chú (không bắt buộc)", noteInput),
      ),
    ),
    el("div", { class: "form-actions" },
      linkButton("Hủy", null, returnRoute, "button cancel-button"),
      saveButton,
    ),
  );

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = {
      name: nameInput.value,
      group: groupSelect.value,
      quantityText: quantityInput.value,
      unit: unitSelect.value,
      priorityDate: priorityInput.value,
      purchaseDate: purchaseInput.value,
      location: locationSelect.value,
      note: noteInput.value,
    };
    const errors = validateFoodForm(values, mode === "edit" ? "edit" : "add");
    if (showFormErrors(form, errors)) {
      return;
    }
    saveFoodForm(mode, foodId, values, returnRoute);
  });

  return el("div", { class: "page" }, form);
}

// Giá trị ban đầu của các ô theo từng chế độ
function getInitialFormValues(mode, food) {
  if (mode === "edit") {
    return {
      name: food.name, group: food.group, unit: food.unit,
      quantityText: formatNumber(fromBaseAmount(food.quantity, food.unit)),
      priorityDate: food.priorityDate, purchaseDate: food.purchaseDate, location: food.location, note: food.note,
    };
  }
  if (mode === "restock") {
    // Điền sẵn tên, nhóm, đơn vị, vị trí; số lượng và hạn để trống (UX spec SCR-004)
    return {
      name: food.name, group: food.group, unit: food.unit, quantityText: "",
      priorityDate: "", purchaseDate: "", location: food.location, note: "",
    };
  }
  // Thêm mới: nhóm và đơn vị lấy theo lần trước (NFR-07)
  return {
    name: "", group: appData.settings.lastGroup, unit: appData.settings.lastUnit, quantityText: "",
    priorityDate: "", purchaseDate: "", location: "", note: "",
  };
}

// Lưu biểu mẫu rồi quay về nơi đã mở
function saveFoodForm(mode, foodId, values, returnRoute) {
  const today = todayString();
  let savedFood = null;
  const ok = commitChange(() => {
    savedFood = mode === "edit" ? updateFood(appData, foodId, values, today) : addFood(appData, values, today);
  });
  if (!ok) {
    showSaveErrorDialog(); // Dữ liệu đã nhập vẫn còn trong biểu mẫu
    return;
  }
  goTo(returnRoute);
  if (mode === "edit") {
    showToast(savedFood.quantity === 0 ? "Đã lưu thay đổi. Món đã chuyển sang Đã hết." : "Đã lưu thay đổi.");
  } else {
    showToast("Đã thêm " + savedFood.name + " (" + formatQuantity(savedFood.quantity, savedFood.unit) + ").");
  }
}
