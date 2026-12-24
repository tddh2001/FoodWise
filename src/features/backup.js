// Sao lưu và khôi phục bằng tệp JSON (FR-16).
// Trước khi nhận dữ liệu từ tệp, phải kiểm tra cấu trúc thật kỹ (CLAUDE.md §9).

const BACKUP_APP_NAME = "FoodWise";

// Tạo nội dung tệp sao lưu
function createBackup(data, today) {
  return { app: BACKUP_APP_NAME, exportedAt: today, data: data };
}

// Tên tệp, ví dụ "foodwise-2026-12-24.json"
function getBackupFileName(today) {
  return "foodwise-" + today + ".json";
}

function isNonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isOptionalDate(value) {
  return value === "" || isValidDateString(value);
}

function isShortText(value, maxLength) {
  return typeof value === "string" && value.length <= maxLength;
}

// Kiểm tra một thực phẩm trong tệp
function isValidFood(food) {
  return food !== null && typeof food === "object"
    && isShortText(food.id, 100)
    && isShortText(food.name, NAME_MAX_LENGTH) && food.name.trim() !== ""
    && FOOD_GROUPS.includes(food.group)
    && UNITS.includes(food.unit)
    && isNonNegativeNumber(food.quantity)
    && isOptionalDate(food.priorityDate)
    && isOptionalDate(food.purchaseDate)
    && (food.location === "" || LOCATIONS.includes(food.location))
    && isShortText(food.note, NOTE_MAX_LENGTH)
    && isValidDateString(food.createdAt)
    && isValidDateString(food.updatedAt);
}

// Kiểm tra một giao dịch trong tệp
function isValidTransaction(transaction) {
  return transaction !== null && typeof transaction === "object"
    && isShortText(transaction.id, 100)
    && isShortText(transaction.foodId, 100)
    && isShortText(transaction.foodName, NAME_MAX_LENGTH)
    && FOOD_GROUPS.includes(transaction.foodGroup)
    && (transaction.type === "used" || transaction.type === "discarded")
    && isNonNegativeNumber(transaction.quantity) && transaction.quantity > 0
    && UNITS.includes(transaction.unit)
    && isValidDateString(transaction.date)
    && (transaction.type === "used"
      ? transaction.reason === ""
      : DISCARD_REASONS.some((item) => item.key === transaction.reason))
    && isShortText(transaction.reasonNote, REASON_NOTE_MAX_LENGTH);
}

// Kiểm tra toàn bộ dữ liệu của ứng dụng (dùng cho cả tệp sao lưu và dữ liệu trong localStorage).
// Trả về { ok: true, data } hoặc { ok: false, message }.
function validateAppData(data) {
  if (data === null || typeof data !== "object") {
    return { ok: false, message: "Tệp không chứa dữ liệu FoodWise." };
  }
  if (data.version !== DATA_VERSION) {
    return { ok: false, message: "Tệp được tạo bởi phiên bản FoodWise khác nên chưa đọc được." };
  }
  if (!Array.isArray(data.foods)) {
    return { ok: false, message: "Danh sách thực phẩm trong tệp bị lỗi." };
  }
  // Dữ liệu bản cũ có vị trí ngoài tủ lạnh: đổi sang vị trí mới trước khi kiểm tra
  const foods = data.foods.map((food) => (food && food.location in OLD_LOCATIONS
    ? Object.assign({}, food, { location: OLD_LOCATIONS[food.location] })
    : food));
  if (!foods.every(isValidFood)) {
    return { ok: false, message: "Danh sách thực phẩm trong tệp bị lỗi." };
  }
  if (!Array.isArray(data.transactions) || !data.transactions.every(isValidTransaction)) {
    return { ok: false, message: "Danh sách ghi nhận dùng và bỏ đi trong tệp bị lỗi." };
  }
  const counters = data.counters || {};
  const counterNames = ["foodsAdded", "alertViews", "usedCount", "discardedCount"];
  if (!counterNames.every((name) => isNonNegativeNumber(counters[name]))) {
    return { ok: false, message: "Số liệu thử nghiệm trong tệp bị lỗi." };
  }
  // Chỉ chép những trường đã biết, bỏ qua mọi thứ lạ trong tệp
  const extras = validateFamilyAndMenu(data);
  if (!extras.ok) {
    return extras;
  }
  const clean = createEmptyData();
  clean.foods = foods.map((food) => ({
    id: food.id, name: food.name, group: food.group, unit: food.unit, quantity: food.quantity,
    priorityDate: food.priorityDate, purchaseDate: food.purchaseDate, location: food.location,
    note: food.note, createdAt: food.createdAt, updatedAt: food.updatedAt,
  }));
  clean.transactions = data.transactions.map((item) => ({
    id: item.id, foodId: item.foodId, foodName: item.foodName, foodGroup: item.foodGroup,
    type: item.type, quantity: item.quantity, unit: item.unit, date: item.date,
    reason: item.reason, reasonNote: item.reasonNote,
  }));
  counterNames.forEach((name) => { clean.counters[name] = counters[name]; });
  const settings = data.settings || {};
  if (FOOD_GROUPS.includes(settings.lastGroup)) {
    clean.settings.lastGroup = settings.lastGroup;
  }
  if (UNITS.includes(settings.lastUnit)) {
    clean.settings.lastUnit = settings.lastUnit;
  }
  clean.members = extras.members;
  clean.servings = extras.servings;
  clean.mealPlan = extras.mealPlan;
  clean.shoppingChecked = extras.shoppingChecked;
  clean.favorites = extras.favorites;
  const custom = validateCustomRecipes(data);
  if (!custom.ok) {
    return custom;
  }
  clean.customRecipes = custom.customRecipes;
  clean.customIngredients = custom.customIngredients;
  return { ok: true, data: clean };
}

// Danh sách nguyên liệu của một món hoặc một bữa: 1–20 dòng { id, amount > 0, unit }
function isValidIngredientLines(lines) {
  return Array.isArray(lines) && lines.length >= 1 && lines.length <= MAX_RECIPE_INGREDIENTS
    && lines.every((line) => line !== null && typeof line === "object" && isShortText(line.id, 100)
      && isNonNegativeNumber(line.amount) && line.amount > 0 && RECIPE_UNITS.includes(line.unit));
}

// Chép thực đơn, chỉ giữ các trường đã biết của từng bữa
function copyMealPlan(mealPlan) {
  const copy = {};
  for (const date of Object.keys(mealPlan)) {
    copy[date] = mealPlan[date].map((meal) => {
      const clean = { id: meal.id, recipeId: meal.recipeId, slot: meal.slot, cooked: meal.cooked };
      if (meal.ingredients) {
        clean.ingredients = meal.ingredients.map((line) => ({ id: line.id, amount: line.amount, unit: line.unit }));
      }
      return clean;
    });
  }
  return copy;
}

// Kiểm tra món ăn và nguyên liệu tự thêm. Tệp bản cũ chưa có thì là danh sách rỗng.
// Chỉ chép các trường đã biết.
function validateCustomRecipes(data) {
  const error = { ok: false, message: "Phần món ăn tự thêm trong tệp bị lỗi." };
  const avoidKeys = AVOID_OPTIONS.map((option) => option.key);
  const isId = (value, prefix) => typeof value === "string" && value.startsWith(prefix) && value.length <= 100;
  const isName = (value, max) => isShortText(value, max) && value.trim() !== "";

  const ingredients = data.customIngredients === undefined ? [] : data.customIngredients;
  const ingredientsOk = Array.isArray(ingredients) && ingredients.every((item) =>
    item !== null && typeof item === "object" && isId(item.id, "my-ing")
    && isName(item.name, CUSTOM_INGREDIENT_NAME_MAX_LENGTH) && FOOD_GROUPS.includes(item.group)
    && UNITS.includes(item.unit) && Array.isArray(item.tags) && item.tags.every((key) => avoidKeys.includes(key)));

  const recipes = data.customRecipes === undefined ? [] : data.customRecipes;
  const recipesOk = Array.isArray(recipes) && recipes.every((recipe) =>
    recipe !== null && typeof recipe === "object" && isId(recipe.id, "my-") && !recipe.id.startsWith("my-ing")
    && isName(recipe.name, RECIPE_NAME_MAX_LENGTH) && Boolean(RECIPE_TYPES[recipe.type])
    && Number.isInteger(recipe.servings) && recipe.servings >= 1 && recipe.servings <= 12
    && Number.isInteger(recipe.minutes) && recipe.minutes >= 1 && recipe.minutes <= MAX_RECIPE_MINUTES
    && DIFFICULTIES.includes(recipe.difficulty)
    && Array.isArray(recipe.tags) && recipe.tags.every((key) => avoidKeys.includes(key))
    && isValidIngredientLines(recipe.ingredients)
    && Array.isArray(recipe.steps) && recipe.steps.length >= 1 && recipe.steps.length <= MAX_RECIPE_STEPS
    && recipe.steps.every((step) => isName(step, RECIPE_STEP_MAX_LENGTH)));

  if (!ingredientsOk || !recipesOk) {
    return error;
  }
  return {
    ok: true,
    customIngredients: ingredients.map((item) => ({
      id: item.id, name: item.name, aliases: [item.name.toLocaleLowerCase("vi")], group: item.group, unit: item.unit, tags: item.tags.slice(),
    })),
    customRecipes: recipes.map((recipe) => ({
      id: recipe.id, name: recipe.name, type: recipe.type, servings: recipe.servings, minutes: recipe.minutes,
      difficulty: recipe.difficulty, tags: recipe.tags.slice(),
      ingredients: recipe.ingredients.map((line) => ({ id: line.id, amount: line.amount, unit: line.unit })),
      steps: recipe.steps.slice(),
    })),
  };
}

// Kiểm tra phần gia đình, thực đơn, đi chợ. Tệp của bản cũ chưa có các phần này thì dùng giá trị mặc định.
// Trả về { ok: true, members, servings, mealPlan, shoppingChecked, favorites } hoặc { ok: false, message }.
function validateFamilyAndMenu(data) {
  const error = { ok: false, message: "Phần gia đình hoặc thực đơn trong tệp bị lỗi." };
  const avoidKeys = AVOID_OPTIONS.map((option) => option.key);
  const isText = (value) => typeof value === "string" && value.length > 0 && value.length <= 100;

  const members = data.members === undefined ? [] : data.members;
  const membersOk = Array.isArray(members) && members.every((member) =>
    member !== null && typeof member === "object" && isText(member.id)
    && isShortText(member.name, MEMBER_NAME_MAX_LENGTH) && member.name.trim() !== ""
    && Array.isArray(member.avoid) && member.avoid.every((key) => avoidKeys.includes(key)));

  const servings = data.servings === undefined ? 4 : data.servings;
  const servingsOk = Number.isInteger(servings) && servings >= 1 && servings <= 12;

  const mealPlan = data.mealPlan === undefined ? {} : data.mealPlan;
  const mealPlanOk = mealPlan !== null && typeof mealPlan === "object" && !Array.isArray(mealPlan)
    && Object.keys(mealPlan).every((date) => isValidDateString(date) && Array.isArray(mealPlan[date])
      && mealPlan[date].every((meal) => meal !== null && typeof meal === "object" && isText(meal.id)
        && isText(meal.recipeId) && ["man", "rau", "canh", "them"].includes(meal.slot) && typeof meal.cooked === "boolean"
        && (meal.ingredients === undefined || isValidIngredientLines(meal.ingredients))));

  const checked = data.shoppingChecked === undefined ? {} : data.shoppingChecked;
  const checkedOk = checked !== null && typeof checked === "object" && !Array.isArray(checked)
    && Object.keys(checked).every((date) => isValidDateString(date) && checked[date] !== null
      && typeof checked[date] === "object" && Object.values(checked[date]).every((value) => value === true));

  const favorites = data.favorites === undefined ? [] : data.favorites;
  const favoritesOk = Array.isArray(favorites) && favorites.every(isText);

  if (!membersOk || !servingsOk || !mealPlanOk || !checkedOk || !favoritesOk) {
    return error;
  }
  return {
    ok: true,
    members: members.map((member) => ({ id: member.id, name: member.name, avoid: member.avoid.slice() })),
    servings: servings,
    mealPlan: copyMealPlan(mealPlan),
    shoppingChecked: JSON.parse(JSON.stringify(checked)),
    favorites: favorites.slice(),
  };
}

// Đọc chữ trong tệp sao lưu. Trả về { ok: true, data, exportedAt } hoặc { ok: false, message }.
function parseBackupText(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch (error) {
    return { ok: false, message: "Tệp không đọc được. Hãy chọn đúng tệp sao lưu .json của FoodWise." };
  }
  if (backup === null || typeof backup !== "object" || backup.app !== BACKUP_APP_NAME) {
    return { ok: false, message: "Đây không phải tệp sao lưu của FoodWise." };
  }
  const check = validateAppData(backup.data);
  if (!check.ok) {
    return check;
  }
  const exportedAt = isValidDateString(backup.exportedAt) ? backup.exportedAt : "";
  return { ok: true, data: check.data, exportedAt: exportedAt };
}
