// Món nhà mình: món ăn do gia đình tự thêm vào sổ công thức.
// Lưu trong appData (localStorage) và có trong tệp sao lưu; không ghi vào recipes.json.
//   data.customRecipes: món tự thêm, cùng dạng với món trong recipes.json, mã bắt đầu bằng "my-"
//   data.customIngredients: nguyên liệu tự gõ ("Nguyên liệu khác"), mã bắt đầu bằng "my-ing-"

const RECIPE_NAME_MAX_LENGTH = 60;
const CUSTOM_INGREDIENT_NAME_MAX_LENGTH = 40;
const RECIPE_STEP_MAX_LENGTH = 300;
const MAX_RECIPE_INGREDIENTS = 20;
const MAX_RECIPE_STEPS = 15;
const MAX_RECIPE_MINUTES = 600;
const DIFFICULTIES = ["Dễ", "Vừa", "Khó"];
// Đơn vị trong công thức: đơn vị của tủ lạnh cộng đơn vị đong gia vị
const RECIPE_UNITS = UNITS.concat(["muỗng canh", "muỗng cà phê"]);

function isCustomRecipe(recipeId) {
  return recipeId.startsWith("my-");
}

// Đưa món tự thêm vào sổ món ăn (gọi sau khi đọc tệp JSON và sau mỗi lần thêm/sửa/xóa)
function mergeCustomRecipes(data) {
  rebuildRecipeBook(data.customIngredients, data.customRecipes);
}

// Tìm nguyên liệu theo đúng tên gọi (trong bảng có sẵn và nguyên liệu tự gõ)
function findIngredientByName(name) {
  const target = normalizeName(name);
  return recipeBook.ingredients.find((item) =>
    normalizeName(item.name) === target || item.aliases.some((alias) => normalizeName(alias) === target)) || null;
}

// Kiểm tra biểu mẫu món ăn. Trả về đối tượng lỗi { tênTrường: "câu báo lỗi" }.
// values: { name, type, servingsText, minutesText, difficulty, tags, rows: [{ ingredientId, customName, amountText, unit }], stepsText }
// ingredientId = "" nghĩa là dòng đó gõ "Nguyên liệu khác" (customName).
function validateRecipeForm(values) {
  const errors = {};
  const name = values.name.trim();
  if (name === "") {
    errors.name = "Hãy nhập tên món.";
  } else if (name.length > RECIPE_NAME_MAX_LENGTH) {
    errors.name = "Tên món chỉ dài tối đa " + RECIPE_NAME_MAX_LENGTH + " ký tự.";
  }
  if (!RECIPE_TYPES[values.type]) {
    errors.type = "Hãy chọn loại món.";
  }
  const servings = Number(values.servingsText);
  if (!Number.isInteger(servings) || servings < MIN_SERVINGS || servings > MAX_SERVINGS) {
    errors.servings = "Số người là số nguyên từ " + MIN_SERVINGS + " đến " + MAX_SERVINGS + ".";
  }
  const minutes = Number(values.minutesText);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_RECIPE_MINUTES) {
    errors.minutes = "Thời gian nấu là số phút, từ 1 đến " + MAX_RECIPE_MINUTES + ".";
  }
  if (!DIFFICULTIES.includes(values.difficulty)) {
    errors.difficulty = "Hãy chọn độ khó.";
  }

  // Nguyên liệu: ít nhất 1 dòng; báo lỗi đầu tiên kèm số thứ tự dòng
  const rows = values.rows;
  if (rows.length === 0) {
    errors.ingredients = "Hãy thêm ít nhất một nguyên liệu.";
  } else if (rows.length > MAX_RECIPE_INGREDIENTS) {
    errors.ingredients = "Một món có tối đa " + MAX_RECIPE_INGREDIENTS + " nguyên liệu.";
  } else {
    for (let i = 0; i < rows.length; i = i + 1) {
      const message = checkIngredientRow(rows[i]);
      if (message) {
        errors.ingredients = "Nguyên liệu " + (i + 1) + ": " + message;
        break;
      }
    }
  }

  const steps = splitSteps(values.stepsText);
  if (steps.length === 0) {
    errors.steps = "Hãy viết ít nhất một bước làm.";
  } else if (steps.length > MAX_RECIPE_STEPS) {
    errors.steps = "Tối đa " + MAX_RECIPE_STEPS + " bước.";
  } else if (steps.some((step) => step.length > RECIPE_STEP_MAX_LENGTH)) {
    errors.steps = "Mỗi bước dài tối đa " + RECIPE_STEP_MAX_LENGTH + " ký tự.";
  }
  return errors;
}

// Kiểm tra một dòng nguyên liệu. Trả về câu lỗi, hoặc "" nếu đúng.
function checkIngredientRow(row) {
  if (row.ingredientId === "") {
    const customName = row.customName.trim();
    if (customName === "") {
      return "hãy chọn hoặc gõ tên nguyên liệu.";
    }
    if (customName.length > CUSTOM_INGREDIENT_NAME_MAX_LENGTH) {
      return "tên nguyên liệu dài tối đa " + CUSTOM_INGREDIENT_NAME_MAX_LENGTH + " ký tự.";
    }
  } else if (!recipeBook.ingredientById[row.ingredientId]) {
    return "hãy chọn nguyên liệu.";
  }
  const amount = parseQuantity(row.amountText);
  if (Number.isNaN(amount) || amount <= 0) {
    return "lượng phải là số lớn hơn 0.";
  }
  if (countDecimals(row.amountText) > 2) {
    return "chỉ nhập tối đa 2 chữ số sau dấu phẩy.";
  }
  if (!RECIPE_UNITS.includes(row.unit)) {
    return "hãy chọn đơn vị.";
  }
  return "";
}

// Mỗi dòng trong ô "Cách làm" là một bước; bỏ dòng trống
function splitSteps(text) {
  return text.split("\n").map((line) => line.trim()).filter((line) => line !== "");
}

// Mã nguyên liệu cho một dòng: chọn từ bảng thì dùng luôn;
// gõ tên khác thì tìm nguyên liệu trùng tên, không có thì tạo nguyên liệu mới.
function resolveIngredientId(data, row) {
  if (row.ingredientId !== "") {
    return row.ingredientId;
  }
  const existing = findIngredientByName(row.customName);
  if (existing) {
    return existing.id;
  }
  const name = row.customName.trim();
  const ingredient = {
    id: createId("my-ing"),
    name: name,
    aliases: [name.toLocaleLowerCase("vi")],
    group: "Khác",
    unit: UNITS.includes(row.unit) ? row.unit : "g",
    tags: [],
  };
  data.customIngredients.push(ingredient);
  // Đưa vào sổ ngay để dòng sau cùng tên dùng lại nguyên liệu này
  mergeCustomRecipes(data);
  return ingredient.id;
}

// Thêm món mới (recipeId = null) hoặc sửa món tự thêm. Trả về món đã lưu.
function saveCustomRecipe(data, recipeId, values) {
  const recipe = {
    id: recipeId || createId("my"),
    name: values.name.trim(),
    type: values.type,
    servings: Number(values.servingsText),
    minutes: Number(values.minutesText),
    difficulty: values.difficulty,
    tags: values.tags.slice(),
    ingredients: values.rows.map((row) => ({
      id: resolveIngredientId(data, row),
      amount: parseQuantity(row.amountText),
      unit: row.unit,
    })),
    steps: splitSteps(values.stepsText),
  };
  if (recipeId) {
    data.customRecipes = data.customRecipes.map((item) => (item.id === recipeId ? recipe : item));
  } else {
    data.customRecipes.push(recipe);
  }
  mergeCustomRecipes(data);
  return recipe;
}

// Xóa món tự thêm; bỏ luôn khỏi thực đơn và "Cả nhà thích"
function deleteCustomRecipe(data, recipeId) {
  data.customRecipes = data.customRecipes.filter((recipe) => recipe.id !== recipeId);
  data.favorites = data.favorites.filter((id) => id !== recipeId);
  for (const date of Object.keys(data.mealPlan)) {
    data.mealPlan[date] = data.mealPlan[date].filter((meal) => meal.recipeId !== recipeId);
  }
  mergeCustomRecipes(data);
}
