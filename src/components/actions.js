// Các thao tác được dùng ở nhiều trang: xóa món, xóa ghi nhận, nạp dữ liệu mẫu.

// SCR-012 — Hộp thoại xóa thực phẩm (dùng ở Đã hết và Chi tiết).
// Xóa xong thì chuyển sang urlAfterDelete.
function confirmDeleteFood(food, urlAfterDelete) {
  const content = ["Xóa " + food.name + " khỏi danh sách?"];
  if (countTransactionsOfFood(appData, food.id) > 0) {
    content.push("Lịch sử dùng và bỏ vẫn được giữ trong báo cáo.");
  }
  showConfirmDialog("Xóa thực phẩm", content, "Xóa thực phẩm", () => {
    if (!commitChange(() => deleteFood(appData, food.id))) {
      showSaveErrorDialog();
      return;
    }
    goToPage(urlAfterDelete, "Đã xóa " + food.name + ".");
  });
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

// SCR-013 — Hộp thoại xóa ghi nhận; xóa xong thì cộng trả tồn kho (UD-05) và tải lại trang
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
    goToPage(location.href, willRestore
      ? "Đã xóa ghi nhận. Đã cộng lại " + amountText + " vào " + transaction.foodName + "."
      : "Đã xóa ghi nhận. Món đã bị xóa nên không cộng lại.");
  });
}

// Nạp dữ liệu mẫu (FR-14). Chỉ được nạp khi ứng dụng còn trống (UD-16).
function loadSampleData(sampleButton) {
  if (!isDataEmpty(appData)) {
    showToast("Ứng dụng đã có dữ liệu nên không nạp dữ liệu mẫu.");
    return;
  }
  sampleButton.disabled = true;
  sampleButton.querySelector("span").textContent = "Đang nạp…";
  if (replaceAllData(createSampleData(todayString()))) {
    goToPage("index.html", "Đã nạp dữ liệu mẫu.");
  } else {
    sampleButton.disabled = false;
    sampleButton.querySelector("span").textContent = "Dùng thử với dữ liệu mẫu";
    showSaveErrorDialog();
  }
}

// ---------- Món ăn ----------

function recipeDetailUrl(recipeId) {
  return "recipe.html?id=" + encodeURIComponent(recipeId);
}

// Ô ảnh món: màu theo loại món (mặn, rau, canh). size: "" (thường), "small" hoặc "hero".
function dishThumb(recipe, size) {
  return el("span", { class: "dish-thumb " + recipe.type + (size ? " " + size : ""), "aria-hidden": "true" }, icon("rice_bowl"));
}

// Các nguyên liệu chính của món (bỏ gia vị), ví dụ "Thịt ba chỉ, Trứng gà"
function mainIngredientsText(recipe) {
  return recipe.ingredients
    .map((line) => recipeBook.ingredientById[line.id])
    .filter((ingredient) => !ingredient.pantry)
    .map((ingredient) => ingredient.name)
    .join(", ");
}

// Thẻ một món ăn: tên, loại, thời gian, tủ lạnh có sẵn bao nhiêu nguyên liệu, có hợp khẩu vị không.
// stock: kết quả getStockByIngredient.
function recipeCard(recipe, stock) {
  const check = checkRecipe(recipe, stock, appData.servings);
  const conflicts = getRecipeConflicts(recipe, appData.members);
  let availability;
  if (check.missing.length === 0) {
    availability = el("span", { class: "tag ok" }, icon("check_circle"), "Đủ nguyên liệu trong tủ");
  } else if (check.haveCount > 0) {
    availability = el("span", { class: "tag" }, "Có sẵn " + check.haveCount + "/" + check.total + " · cần mua: " + check.missing.join(", "));
  } else {
    availability = el("span", { class: "tag" }, "Cần mua: " + check.missing.join(", "));
  }
  return el("li", { class: "card recipe-card" },
    el("a", { class: "recipe-name", href: recipeDetailUrl(recipe.id), text: recipe.name }),
    el("div", { class: "tag-row" },
      el("span", { class: "tag", text: RECIPE_TYPES[recipe.type] }),
      el("span", { class: "tag" }, icon("timer"), recipe.minutes + " phút · " + recipe.difficulty),
      isCustomRecipe(recipe.id) ? el("span", { class: "tag ok", text: "Món nhà mình" }) : null,
      isFavorite(appData, recipe.id) ? el("span", { class: "tag ok" }, icon("favorite_filled"), "Cả nhà thích") : null,
      check.usesUrgent ? el("span", { class: "tag urgent" }, icon("hourglass_bottom"), "Dùng đồ sắp hết hạn") : null,
    ),
    el("div", { class: "tag-row" }, availability),
    conflicts.length > 0 ? el("p", { class: "warn-note" }, icon("warning"), el("span", { text: "Không hợp: " + conflictText(conflicts) })) : null,
  );
}

// ---------- Đã nấu: hỏi rồi trừ nguyên liệu trong tủ lạnh ----------

// Hiện các món trong tủ sẽ bị trừ khi nấu recipe. Người dùng bỏ tick hoặc sửa số lượng rồi bấm Xác nhận.
// Mỗi dòng thành một ghi nhận "Đã dùng" (nên Nhật ký và Báo cáo vẫn đúng).
// extraChange (không bắt buộc): việc làm thêm trong cùng lần lưu, ví dụ đánh dấu món đã nấu.
function confirmCook(recipe, extraChange, afterUrl) {
  const today = todayString();
  const deductions = getCookDeductions(appData, recipe, today);
  const leftovers = getLeftoverCandidates(recipe, today); // tính trước khi trừ tủ lạnh
  const errorBox = el("p", { class: "field-error", role: "alert" });
  const rows = deductions.map((item) => {
    const food = item.food;
    const checkbox = el("input", { type: "checkbox", checked: true, "aria-label": "Trừ " + food.name });
    const input = el("input", {
      type: "text", class: "input", inputmode: "decimal",
      value: formatNumber(fromBaseAmount(item.amount, food.unit)), "aria-label": "Số lượng trừ " + food.name,
    });
    const hint = food.priorityDate ? " · hạn " + formatShortDate(food.priorityDate) : "";
    return {
      food: food, checkbox: checkbox, input: input,
      element: el("li", { class: "cook-row" }, checkbox,
        el("span", { text: food.name + hint }),
        el("span", { class: "stepper" }, input, el("span", { text: food.unit }))),
    };
  });

  const content = rows.length > 0
    ? ["Trừ nguyên liệu của món này khỏi tủ lạnh. Bỏ tick hoặc sửa số lượng nếu cần.",
      el("ul", { class: "divided-list" }, rows.map((row) => row.element)), errorBox]
    : ["Trong tủ lạnh không có nguyên liệu nào khớp với món này, nên không có gì để trừ."];

  showDialog({
    title: "Đã nấu " + recipe.name,
    iconName: "skillet",
    content: content,
    buttons: [
      { text: "Hủy" },
      {
        text: "Xác nhận",
        kind: "primary",
        onClick: () => {
          // Kiểm tra từng dòng có tick như một lần ghi nhận "Đã dùng"
          const chosen = rows.filter((row) => row.checkbox.checked);
          for (const row of chosen) {
            const values = { type: "used", quantityText: row.input.value, unit: row.food.unit, date: today, reason: "", reasonNote: "" };
            const errors = validateTransactionForm(row.food, values, today);
            if (Object.keys(errors).length > 0) {
              errorBox.textContent = row.food.name + ": " + Object.values(errors)[0];
              row.input.focus();
              return false; // Giữ hộp thoại mở để sửa
            }
          }
          const ok = commitChange(() => {
            for (const row of chosen) {
              // Tìm lại món trong dữ liệu hiện tại (commitChange có thể đã thay appData)
              const food = findFood(appData, row.food.id);
              addTransaction(appData, food, { type: "used", quantityText: row.input.value, unit: food.unit, date: today, reason: "", reasonNote: "" });
            }
            if (extraChange) {
              extraChange();
            }
          });
          if (!ok) {
            showSaveErrorDialog();
            return;
          }
          const message = chosen.length > 0
            ? "Đã nấu " + recipe.name + ". Đã trừ " + chosen.length + " nguyên liệu trong tủ lạnh."
            : "Đã đánh dấu đã nấu " + recipe.name + ".";
          if (leftovers.length > 0) {
            // Đợi hộp thoại này đóng hẳn rồi mới hỏi đồ dư
            setTimeout(() => askLeftovers(recipe, leftovers, afterUrl || location.href, message), 0);
          } else {
            goToPage(afterUrl || location.href, message);
          }
        },
      },
    ],
  });
}

// ---------- Nấu xong: còn dư gì không? ----------

// Nguyên liệu của món không lấy từ tủ lạnh (mua ngoài), có thể còn dư sau khi nấu.
// Trả về [{ ingredient, unit, used }]: unit là đơn vị để cất vào tủ, used là chữ "món dùng bao nhiêu".
function getLeftoverCandidates(recipe, today) {
  const check = checkRecipe(recipe, getStockByIngredient(appData, today), appData.servings);
  const result = [];
  for (const item of check.items) {
    if (item.pantry || item.have) {
      continue;
    }
    const unit = UNITS.includes(item.ingredient.unit) ? item.ingredient.unit : item.unit;
    if (UNITS.includes(unit)) {
      result.push({ ingredient: item.ingredient, unit: unit, used: formatAmount(item.amount, item.unit) });
    }
  }
  return result;
}

// Hộp thoại "Còn dư gì không?": mỗi nguyên liệu một dòng − số lượng +, mặc định 0.
// Dòng nào lớn hơn 0 thì cất vào tủ lạnh. Đóng hộp thoại thì chuyển sang afterUrl.
function askLeftovers(recipe, candidates, afterUrl, cookMessage) {
  const today = todayString();
  let message = cookMessage;
  const rows = candidates.map((candidate) => {
    const step = getStepAmount({ unit: candidate.unit });
    const row = { candidate: candidate, amount: 0 };
    const valueText = el("span", { class: "qty-value", "aria-live": "polite" });
    const show = () => { valueText.textContent = formatNumber(row.amount) + " " + candidate.unit; };
    const minus = button("", "remove", { class: "square-button", "aria-label": "Bớt " + candidate.ingredient.name });
    const plus = button("", "add", { class: "square-button", "aria-label": "Thêm " + candidate.ingredient.name });
    minus.addEventListener("click", () => { row.amount = Math.max(0, roundTwo(row.amount - step)); show(); });
    plus.addEventListener("click", () => { row.amount = roundTwo(row.amount + step); show(); });
    show();
    row.element = el("li", { class: "fridge-row" },
      el("span", { class: "fridge-text" },
        el("strong", { text: candidate.ingredient.name }),
        el("span", { class: "meta", text: "Món dùng " + candidate.used })),
      el("span", { class: "qty-stepper" }, minus, valueText, plus));
    return row;
  });

  const dialog = showDialog({
    title: "Nấu xong " + recipe.name + "! Còn dư gì không?",
    iconName: "kitchen",
    content: [
      "Nguyên liệu mua ngoài còn dư thì ghi lại, ứng dụng cất vào tủ lạnh để nhắc dùng sớm. Gia vị không cần ghi.",
      el("ul", { class: "list-card" }, rows.map((row) => row.element)),
      el("p", { class: "meta", text: "Ngày nhắc dùng đặt sẵn: thịt, cá 2 ngày; trứng 10 ngày; còn lại 3 ngày. Đây chỉ là ngày nhắc, không phải hạn an toàn. Sửa được ở Chi tiết." }),
    ],
    buttons: [
      { text: "Không dư gì" },
      {
        text: "Cất vào tủ lạnh",
        kind: "primary",
        onClick: () => {
          const chosen = rows.filter((row) => row.amount > 0);
          if (chosen.length === 0) {
            return;
          }
          const ok = commitChange(() => {
            for (const row of chosen) {
              addLeftoverFood(appData, row.candidate.ingredient, row.amount, row.candidate.unit, recipe.name, today);
            }
          });
          if (!ok) {
            showSaveErrorDialog();
            return false;
          }
          message = cookMessage + " Đã cất " + chosen.length + " món còn dư vào tủ lạnh.";
        },
      },
    ],
  });
  dialog.addEventListener("close", () => goToPage(afterUrl, message));
}
