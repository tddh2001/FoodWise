// Thực đơn tuần và danh sách đi chợ.
// Thực đơn lưu trong data.mealPlan dạng { "2026-12-21": [ { id, recipeId, slot, cooked } ] }.
// slot: "man", "rau", "canh" (3 món chính của ngày) hoặc "them" (món thêm).

const MEAL_SLOTS = ["man", "rau", "canh"];
const SHORT_DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

// 7 ngày của tuần bắt đầu từ weekStart (thứ Hai)
function getWeekDates(weekStart) {
  const dates = [];
  for (let i = 0; i < 7; i = i + 1) {
    dates.push(addDays(weekStart, i));
  }
  return dates;
}

// "T2", "T3"... "CN"
function shortDayName(date) {
  const parts = date.split("-").map(Number);
  return SHORT_DAY_NAMES[new Date(parts[0], parts[1] - 1, parts[2]).getDay()];
}

function getDayMeals(data, date) {
  return data.mealPlan[date] || [];
}

// Tuần đã có thực đơn chưa (có ít nhất một ngày có món)
function weekHasMenu(data, weekStart) {
  return getWeekDates(weekStart).some((date) => getDayMeals(data, date).length > 0);
}

// Số nhỏ cố định tính từ một chuỗi, dùng để xáo món mà mỗi tuần vẫn ra cùng kết quả
function hashString(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i = i + 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 1000003;
  }
  return hash;
}

// Tạo thực đơn 7 ngày × 3 món (mặn, rau, canh):
// - bỏ món không hợp khẩu vị / dị ứng của cả nhà;
// - không lặp món trong tuần nếu còn món khác;
// - 3 ngày đầu ưu tiên món dùng đồ sắp hết hạn trong tủ; ngày nào cũng ưu tiên món dùng đồ đang có.
function generateWeekMenu(data, weekStart, today) {
  const stock = getStockByIngredient(data, today);
  const usedIds = new Set();
  const plan = {};
  getWeekDates(weekStart).forEach((date, dayIndex) => {
    plan[date] = [];
    for (const slot of MEAL_SLOTS) {
      const candidates = recipeBook.recipes.filter((recipe) =>
        recipe.type === slot && getRecipeConflicts(recipe, data.members).length === 0);
      const unused = candidates.filter((recipe) => !usedIds.has(recipe.id));
      const pool = unused.length > 0 ? unused : candidates;
      if (pool.length === 0) {
        continue; // Cả nhà kiêng hết món loại này
      }
      const scored = pool.map((recipe) => {
        const check = checkRecipe(recipe, stock, data.servings);
        const urgentBonus = check.usesUrgent && dayIndex < 3 ? 2 : 0;
        return { recipe: recipe, score: check.haveCount + urgentBonus, order: hashString(date + recipe.id) };
      });
      scored.sort((a, b) => b.score - a.score || a.order - b.order);
      const chosen = scored[0].recipe;
      usedIds.add(chosen.id);
      plan[date].push({ id: createId("meal"), recipeId: chosen.id, slot: slot, cooked: false });
    }
  });
  return plan;
}

// Các món có thể đổi cho một món: cùng loại, hợp khẩu vị; chia hai nhóm chưa có / đã có trong tuần
function getSwapOptions(data, weekStart, slot, currentRecipeId) {
  const usedDays = {};
  for (const date of getWeekDates(weekStart)) {
    for (const meal of getDayMeals(data, date)) {
      usedDays[meal.recipeId] = (usedDays[meal.recipeId] || []).concat(shortDayName(date));
    }
  }
  const options = recipeBook.recipes
    .filter((recipe) => recipe.id !== currentRecipeId && (slot === "them" || recipe.type === slot))
    .filter((recipe) => getRecipeConflicts(recipe, data.members).length === 0)
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return {
    unused: options.filter((recipe) => !usedDays[recipe.id]),
    used: options.filter((recipe) => usedDays[recipe.id]).map((recipe) => ({ recipe: recipe, days: usedDays[recipe.id] })),
  };
}

function findMeal(data, date, mealId) {
  return getDayMeals(data, date).find((meal) => meal.id === mealId) || null;
}

function swapMeal(data, date, mealId, recipeId) {
  const meal = findMeal(data, date, mealId);
  meal.recipeId = recipeId;
  meal.cooked = false;
  delete meal.ingredients; // Nguyên liệu đã chỉnh là của món cũ
}

// ---------- Chỉnh nguyên liệu cho một món trong thực đơn ----------
// meal.ingredients (không bắt buộc): nguyên liệu dùng cho đúng bữa này, lượng đã tính cho cả nhà.
// Công thức gốc trong sổ món ăn không bị thay đổi.

// Món dùng để tính đi chợ / đã nấu cho một bữa.
// Bữa đã chỉnh nguyên liệu: giống công thức gốc nhưng thay nguyên liệu,
// và servings = số người ăn hiện tại để lượng không bị nhân thêm lần nữa.
function getMealRecipe(data, meal) {
  const recipe = findRecipe(meal.recipeId);
  if (!recipe || !meal.ingredients) {
    return recipe;
  }
  const lines = meal.ingredients.filter((line) => recipeBook.ingredientById[line.id]);
  return Object.assign({}, recipe, { ingredients: lines, servings: data.servings, edited: true });
}

// Nguyên liệu điền sẵn vào biểu mẫu chỉnh: đã chỉnh thì lấy bản đã chỉnh,
// chưa chỉnh thì lấy công thức gốc nhân theo số người ăn.
function getMealIngredientsForEdit(data, meal) {
  if (meal.ingredients) {
    return meal.ingredients.map((line) => Object.assign({}, line));
  }
  const recipe = findRecipe(meal.recipeId);
  return recipe.ingredients.map((line) => ({
    id: line.id,
    amount: scaleAmount(line.amount, line.unit, data.servings, recipe.servings),
    unit: line.unit,
  }));
}

// Kiểm tra các dòng nguyên liệu khi chỉnh. Trả về { ingredients: "câu lỗi" } hoặc {}.
function validateMealIngredients(rows) {
  if (rows.length === 0) {
    return { ingredients: "Hãy giữ ít nhất một nguyên liệu." };
  }
  if (rows.length > MAX_RECIPE_INGREDIENTS) {
    return { ingredients: "Một món có tối đa " + MAX_RECIPE_INGREDIENTS + " nguyên liệu." };
  }
  for (let i = 0; i < rows.length; i = i + 1) {
    const message = checkIngredientRow(rows[i]);
    if (message) {
      return { ingredients: "Nguyên liệu " + (i + 1) + ": " + message };
    }
  }
  return {};
}

// Lưu nguyên liệu đã chỉnh cho một bữa. rows giống biểu mẫu món ăn: [{ ingredientId, customName, amountText, unit }]
function setMealIngredients(data, date, mealId, rows) {
  const meal = findMeal(data, date, mealId);
  meal.ingredients = rows.map((row) => ({
    id: resolveIngredientId(data, row),
    amount: parseQuantity(row.amountText),
    unit: row.unit,
  }));
  return meal;
}

// Bỏ phần chỉnh, dùng lại công thức gốc
function resetMealIngredients(data, date, mealId) {
  delete findMeal(data, date, mealId).ingredients;
}

// Nguyên liệu của bữa này khác công thức gốc ở đâu (để hiện cho người dùng biết)
function describeMealChanges(data, meal) {
  if (!meal.ingredients) {
    return [];
  }
  const recipe = findRecipe(meal.recipeId);
  const originalIds = recipe.ingredients.map((line) => line.id);
  const newIds = meal.ingredients.map((line) => line.id);
  const changes = [];
  for (const id of newIds) {
    if (!originalIds.includes(id) && recipeBook.ingredientById[id]) {
      changes.push("thêm " + recipeBook.ingredientById[id].name);
    }
  }
  for (const id of originalIds) {
    if (!newIds.includes(id)) {
      changes.push("bỏ " + recipeBook.ingredientById[id].name);
    }
  }
  return changes;
}

// Thêm món vào một ngày. Ngày chưa có món loại đó thì điền vào chỗ trống, nếu không là "món thêm".
function addMealToDay(data, date, recipeId) {
  const recipe = findRecipe(recipeId);
  const meals = getDayMeals(data, date);
  const slotTaken = meals.some((meal) => meal.slot === recipe.type);
  const meal = { id: createId("meal"), recipeId: recipeId, slot: slotTaken ? "them" : recipe.type, cooked: false };
  data.mealPlan[date] = meals.concat([meal]);
  return meal;
}

function removeMeal(data, date, mealId) {
  data.mealPlan[date] = getDayMeals(data, date).filter((meal) => meal.id !== mealId);
}

// ---------- Đã nấu: trừ nguyên liệu trong tủ lạnh ----------

// Tính sẽ trừ những món nào trong tủ khi nấu một món.
// Lấy từ món sắp hết hạn trước. Chỉ trừ món cùng loại đơn vị với công thức.
// Trả về [{ food, amount (đơn vị gốc) }]
function getCookDeductions(data, recipe, today) {
  const stock = getStockByIngredient(data, today);
  const result = [];
  for (const line of recipe.ingredients) {
    const ingredient = recipeBook.ingredientById[line.id];
    const entry = stock[line.id];
    if (ingredient.pantry || !entry || !UNITS.includes(line.unit)) {
      continue;
    }
    let need = toBaseAmount(scaleAmount(line.amount, line.unit, data.servings, recipe.servings), line.unit);
    const foods = entry.foods
      .filter((food) => getUnitKind(food.unit) === getUnitKind(line.unit))
      .sort((a, b) => compareByPriority(a, b, today));
    for (const food of foods) {
      if (need <= 0) {
        break;
      }
      const take = Math.min(need, food.quantity);
      result.push({ food: food, amount: roundTwo(take) });
      need = roundTwo(need - take);
    }
  }
  return result;
}

// ---------- Danh sách đi chợ ----------

// Gộp nguyên liệu của mọi món trong tuần (đã nhân theo số người ăn), trừ đi đồ đang có trong tủ.
// Không cộng khác loại đơn vị (BR-05): mỗi nguyên liệu + loại đơn vị là một dòng.
// Gia vị coi như có sẵn nên không đưa vào.
function buildShoppingList(data, weekStart, today) {
  const stock = getStockByIngredient(data, today);
  const lines = {};
  for (const date of getWeekDates(weekStart)) {
    for (const meal of getDayMeals(data, date)) {
      // Bữa đã chỉnh nguyên liệu thì tính theo nguyên liệu đã chỉnh
      const recipe = getMealRecipe(data, meal);
      if (!recipe || meal.cooked) {
        continue;
      }
      for (const line of recipe.ingredients) {
        const ingredient = recipeBook.ingredientById[line.id];
        if (ingredient.pantry || !UNITS.includes(line.unit)) {
          continue;
        }
        const kind = getUnitKind(line.unit);
        const key = ingredient.id + "|" + kind;
        if (!lines[key]) {
          lines[key] = { key: key, ingredient: ingredient, kind: kind, need: 0, dishes: [], days: [] };
        }
        // Cộng số lẻ của cả tuần trước, làm tròn một lần ở cuối (tránh mỗi món làm tròn lên 1 bó)
        const amount = line.amount * data.servings / recipe.servings;
        lines[key].need = roundTwo(lines[key].need + toBaseAmount(amount, line.unit));
        lines[key].dishes.push(recipe.name + " · " + shortDayName(date));
        if (!lines[key].days.includes(shortDayName(date))) {
          lines[key].days.push(shortDayName(date));
        }
      }
    }
  }
  const items = [];
  for (const key of Object.keys(lines)) {
    const line = lines[key];
    const entry = stock[line.ingredient.id];
    line.have = sumStock(entry, line.kind === "weight" ? "g" : line.kind === "volume" ? "ml" : line.kind);
    line.buy = roundTwo(Math.max(0, line.need - line.have));
    if (line.kind === "weight" || line.kind === "volume") {
      // Đi chợ không cân lẻ: làm tròn lên bội số 10 g / 10 ml
      line.buy = Math.ceil(line.buy / 10 - 0.001) * 10;
    } else {
      line.buy = Math.ceil(line.buy - 0.001);
    }
    if (line.buy > 0) {
      line.text = formatTotal(line.kind, line.buy);
      // Dùng cho món nào: ít món thì ghi tên, nhiều món thì ghi số món và các ngày
      line.usage = line.dishes.length <= 2
        ? line.dishes.join(", ")
        : line.dishes.length + " món · " + line.days.join(", ");
      items.push(line);
    }
  }
  items.sort((a, b) => a.ingredient.group.localeCompare(b.ingredient.group, "vi")
    || a.ingredient.name.localeCompare(b.ingredient.name, "vi"));
  return items;
}

// Đánh dấu đã mua / bỏ đánh dấu
function isBought(data, weekStart, key) {
  return Boolean(data.shoppingChecked[weekStart] && data.shoppingChecked[weekStart][key]);
}

function setBought(data, weekStart, key, bought) {
  const checked = Object.assign({}, data.shoppingChecked[weekStart]);
  if (bought) {
    checked[key] = true;
  } else {
    delete checked[key];
  }
  data.shoppingChecked[weekStart] = checked;
}

// Danh sách dạng chữ để chia sẻ qua tin nhắn
function shoppingListText(items, data, weekStart) {
  const lines = ["Đi chợ tuần " + formatRange(weekStart, addDays(weekStart, 6)) + " (" + data.servings + " người):"];
  for (const item of items) {
    const mark = isBought(data, weekStart, item.key) ? "[x] " : "[ ] ";
    lines.push(mark + item.ingredient.name + ": " + item.text);
  }
  return lines.join("\n");
}
