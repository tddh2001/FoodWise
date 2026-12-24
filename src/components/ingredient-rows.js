// Các dòng nguyên liệu trong biểu mẫu: dùng ở "Thêm món ăn" và "Sửa nguyên liệu" của một bữa.
// Mỗi dòng: ô chọn nguyên liệu (hoặc "Nguyên liệu khác" rồi gõ tên), lượng, đơn vị, nút bỏ.

const OTHER_INGREDIENT = "";   // giá trị "Nguyên liệu khác (tự gõ)"
const NOT_CHOSEN = "?";        // giá trị "Chọn nguyên liệu"

// Thêm một dòng vào danh sách list. line (không bắt buộc): { id, amount, unit } để điền sẵn.
function addIngredientRow(list, line) {
  const select = el("select", { class: "input", "aria-label": "Nguyên liệu" });
  select.appendChild(el("option", { value: NOT_CHOSEN, text: "Chọn nguyên liệu" }));
  const sorted = recipeBook.ingredients.slice().sort((a, b) => a.name.localeCompare(b.name, "vi"));
  for (const item of sorted) {
    select.appendChild(el("option", { value: item.id, text: item.name + (item.pantry ? " (gia vị)" : "") }));
  }
  select.appendChild(el("option", { value: OTHER_INGREDIENT, text: "Nguyên liệu khác (tự gõ)…" }));

  const customName = el("input", { type: "text", class: "input", maxlength: 40, placeholder: "Tên nguyên liệu", "aria-label": "Tên nguyên liệu khác" });
  const amount = el("input", { type: "text", class: "input quantity-input", inputmode: "decimal", placeholder: "Lượng", "aria-label": "Lượng" });
  const unit = el("select", { class: "input", "aria-label": "Đơn vị" });
  for (const name of RECIPE_UNITS) {
    unit.appendChild(el("option", { value: name, text: name }));
  }
  const removeButton = button("Bỏ", "close", { class: "button button-text", "aria-label": "Bỏ nguyên liệu này" });

  const row = el("li", { class: "section ingredient-input" },
    select, customName, el("div", { class: "quantity-row" }, amount, unit, removeButton));
  row.controls = { select: select, customName: customName, amount: amount, unit: unit };

  // Chọn nguyên liệu trong bảng thì điền sẵn đơn vị thường dùng của nó
  select.addEventListener("change", () => {
    customName.hidden = select.value !== OTHER_INGREDIENT;
    const ingredient = recipeBook.ingredientById[select.value];
    if (ingredient) {
      unit.value = ingredient.pantry ? "muỗng canh" : ingredient.unit;
    }
    if (select.value === OTHER_INGREDIENT) {
      customName.focus();
    }
  });
  removeButton.addEventListener("click", () => row.remove());

  select.value = line ? line.id : NOT_CHOSEN;
  customName.hidden = true;
  amount.value = line ? formatNumber(line.amount) : "";
  unit.value = line ? line.unit : "g";
  list.appendChild(row);
  return row;
}

// Đọc các dòng trong danh sách: [{ ingredientId, customName, amountText, unit }]
function readIngredientRows(list) {
  return [...list.children].map((row) => ({
    ingredientId: row.controls.select.value,
    customName: row.controls.customName.value,
    amountText: row.controls.amount.value,
    unit: row.controls.unit.value,
  }));
}
