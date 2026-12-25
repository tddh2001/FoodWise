// Món ăn, nguyên liệu, khẩu vị: khớp đồ trong tủ lạnh với công thức và gợi ý món nấu được.
// Dữ liệu món ăn nằm trong src/data/recipes.json và src/data/ingredients.json.

// Ba loại món của một bữa cơm
const RECIPE_TYPES = {
  man: "Món mặn",
  rau: "Món rau",
  canh: "Món canh",
};

// Các lựa chọn khẩu vị và dị ứng / không ăn của từng thành viên.
// key trùng với "tags" của nguyên liệu và món ăn trong dữ liệu.
const AVOID_OPTIONS = [
  { key: "cay", label: "Không ăn cay", kind: "taste" },
  { key: "hai-san", label: "Tôm, mực, hải sản", kind: "avoid" },
  { key: "ca", label: "Cá", kind: "avoid" },
  { key: "bo", label: "Thịt bò", kind: "avoid" },
  { key: "heo", label: "Thịt heo", kind: "avoid" },
  { key: "ga", label: "Thịt gà", kind: "avoid" },
  { key: "trung", label: "Trứng", kind: "avoid" },
  { key: "dau-nanh", label: "Đậu nành, đậu phụ", kind: "avoid" },
  { key: "sua", label: "Sữa", kind: "avoid" },
  { key: "dau-phong", label: "Đậu phộng", kind: "avoid" },
];

// Sổ món ăn: món có sẵn (đọc từ tệp JSON) cộng món nhà mình tự thêm (lưu trên máy)
const recipeBook = { ingredients: [], ingredientById: {}, recipes: [], recipeById: {}, base: null };

// Nạp dữ liệu đã đọc từ hai tệp JSON vào sổ món ăn
function setRecipeData(ingredientsJson, recipesJson) {
  recipeBook.base = { ingredients: ingredientsJson.ingredients, recipes: recipesJson.recipes };
  rebuildRecipeBook([], []);
}

// Dựng lại sổ món ăn từ món có sẵn cộng thêm nguyên liệu và món tự thêm
function rebuildRecipeBook(extraIngredients, extraRecipes) {
  recipeBook.ingredients = recipeBook.base.ingredients.concat(extraIngredients);
  recipeBook.ingredientById = {};
  for (const item of recipeBook.ingredients) {
    recipeBook.ingredientById[item.id] = item;
  }
  // Bỏ qua món tự thêm nào trỏ tới nguyên liệu không còn (để app không bị lỗi)
  const usable = extraRecipes.filter((recipe) => recipe.ingredients.every((line) => recipeBook.ingredientById[line.id]));
  recipeBook.recipes = recipeBook.base.recipes.concat(usable);
  recipeBook.recipeById = {};
  for (const recipe of recipeBook.recipes) {
    recipeBook.recipeById[recipe.id] = recipe;
  }
}

function findRecipe(recipeId) {
  return recipeBook.recipeById[recipeId] || null;
}

function getAvoidLabel(key) {
  const option = AVOID_OPTIONS.find((item) => item.key === key);
  return option ? option.label : key;
}

// ---------- Khớp tên thực phẩm với nguyên liệu ----------

// Chuẩn hóa tên: chữ thường, bỏ khoảng trắng thừa. Giữ dấu tiếng Việt (vì "bò" khác "bơ").
function normalizeName(text) {
  return String(text).normalize("NFC").toLocaleLowerCase("vi").replace(/\s+/g, " ").trim();
}

// Tìm nguyên liệu ứng với tên một món trong tủ lạnh.
// So theo từng từ: "Thịt bò Úc" khớp với "thịt bò"; khi khớp nhiều, chọn tên dài nhất
// (để "Trứng gà" là Trứng gà chứ không phải Thịt gà).
function findIngredientForFood(foodName) {
  const name = " " + normalizeName(foodName) + " ";
  let best = null;
  let bestLength = 0;
  for (const ingredient of recipeBook.ingredients) {
    for (const alias of ingredient.aliases) {
      const target = normalizeName(alias);
      if (name.includes(" " + target + " ") && target.length > bestLength) {
        best = ingredient;
        bestLength = target.length;
      }
    }
  }
  return best;
}

// Gom các món còn hàng trong tủ theo nguyên liệu.
// Trả về { mã nguyên liệu: { foods: [...], urgent: có món cần dùng sớm không } }
function getStockByIngredient(data, today) {
  const stock = {};
  for (const food of getFoodsInStock(data)) {
    // Đồ "Dùng ngay" (bánh, kẹo, sữa chua…) không phải nguyên liệu nấu ăn
    const ingredient = isReadyToEat(food) ? null : findIngredientForFood(food.name);
    if (!ingredient) {
      continue;
    }
    if (!stock[ingredient.id]) {
      stock[ingredient.id] = { foods: [], urgent: false };
    }
    stock[ingredient.id].foods.push(food);
    if (isAlertStatus(getStatusKey(getDaysLeft(food, today)))) {
      stock[ingredient.id].urgent = true;
    }
  }
  return stock;
}

// Tổng số lượng (đơn vị gốc) của các món cùng loại đơn vị với unit
function sumStock(stockEntry, unit) {
  if (!stockEntry) {
    return 0;
  }
  let total = 0;
  for (const food of stockEntry.foods) {
    if (getUnitKind(food.unit) === getUnitKind(unit)) {
      total = roundTwo(total + food.quantity);
    }
  }
  return total;
}

// ---------- Số người ăn ----------

// Nhân/chia lượng nguyên liệu theo số người ăn.
// Đơn vị đếm (quả, bó, cái…) làm tròn lên số nguyên; g, ml làm tròn 2 chữ số.
function scaleAmount(amount, unit, servings, baseServings) {
  const scaled = amount * servings / baseServings;
  const kind = getUnitKind(unit);
  if (UNITS.includes(unit) && kind !== "weight" && kind !== "volume") {
    return Math.max(1, Math.ceil(scaled - 0.001));
  }
  return roundTwo(scaled);
}

// Lượng của một nguyên liệu trong món, viết thành chữ: "500 g", "6 quả", "2 muỗng canh"
function formatAmount(amount, unit) {
  return formatNumber(amount) + " " + unit;
}

// ---------- Khẩu vị, dị ứng ----------

// Các nhãn kiêng của một món (của món và của từng nguyên liệu)
function getRecipeAvoidTags(recipe) {
  const tags = new Set(recipe.tags);
  for (const line of recipe.ingredients) {
    const ingredient = recipeBook.ingredientById[line.id];
    for (const tag of ingredient.tags) {
      tags.add(tag);
    }
  }
  return tags;
}

// Món có hợp với cả nhà không. Trả về [{ member, tags: [nhãn bị trùng] }]; rỗng là hợp.
function getRecipeConflicts(recipe, members) {
  const tags = getRecipeAvoidTags(recipe);
  const conflicts = [];
  for (const member of members) {
    const hit = member.avoid.filter((key) => tags.has(key));
    if (hit.length > 0) {
      conflicts.push({ member: member, tags: hit });
    }
  }
  return conflicts;
}

// Câu ngắn nói món không hợp với ai, ví dụ "Bé Na: Tôm, mực, hải sản"
function conflictText(conflicts) {
  return conflicts.map((item) => item.member.name + ": " + item.tags.map(getAvoidLabel).join(", ")).join(" · ");
}

// ---------- Kiểm tra nguyên liệu của một món với tủ lạnh ----------

// Trả về thông tin từng nguyên liệu (đã nhân theo số người) và tủ lạnh có sẵn hay không.
// items: [{ ingredient, amount, unit, pantry, have, enough, urgent }]
function checkRecipe(recipe, stock, servings) {
  const items = [];
  let haveCount = 0;
  let total = 0;
  let usesUrgent = false;
  for (const line of recipe.ingredients) {
    const ingredient = recipeBook.ingredientById[line.id];
    const amount = scaleAmount(line.amount, line.unit, servings, recipe.servings);
    const item = { ingredient: ingredient, amount: amount, unit: line.unit, pantry: Boolean(ingredient.pantry) };
    if (!item.pantry) {
      total = total + 1;
      const entry = stock[ingredient.id];
      item.have = Boolean(entry);
      item.urgent = Boolean(entry && entry.urgent);
      // Chỉ so được số lượng khi cùng loại đơn vị (g với kg, ml với lít)
      const inStock = sumStock(entry, line.unit);
      item.enough = item.have && UNITS.includes(line.unit) && inStock > 0 ? inStock >= toBaseAmount(amount, line.unit) : item.have;
      if (item.have) {
        haveCount = haveCount + 1;
      }
      if (item.urgent) {
        usesUrgent = true;
      }
    }
    items.push(item);
  }
  const missing = items.filter((item) => !item.pantry && !item.have).map((item) => item.ingredient.name);
  return { items: items, haveCount: haveCount, total: total, missing: missing, usesUrgent: usesUrgent };
}

// Gợi ý món nấu được từ đồ trong tủ lạnh:
// chỉ món hợp khẩu vị cả nhà và dùng được ít nhất 1 nguyên liệu đang có;
// món dùng đồ sắp hết hạn đứng trước, rồi món thiếu ít nguyên liệu nhất.
function suggestRecipes(data, today) {
  const stock = getStockByIngredient(data, today);
  const result = [];
  for (const recipe of recipeBook.recipes) {
    if (getRecipeConflicts(recipe, data.members).length > 0) {
      continue;
    }
    const check = checkRecipe(recipe, stock, data.servings);
    if (check.haveCount > 0) {
      result.push({ recipe: recipe, check: check });
    }
  }
  result.sort((a, b) =>
    Number(b.check.usesUrgent) - Number(a.check.usesUrgent)
    || a.check.missing.length - b.check.missing.length
    || b.check.haveCount - a.check.haveCount
    || a.recipe.name.localeCompare(b.recipe.name, "vi"));
  return result;
}

// Tìm món theo tên món hoặc tên nguyên liệu
function recipeMatchesSearch(recipe, text) {
  const search = normalizeName(text);
  if (search === "") {
    return true;
  }
  if (normalizeName(recipe.name).includes(search)) {
    return true;
  }
  return recipe.ingredients.some((line) => normalizeName(recipeBook.ingredientById[line.id].name).includes(search));
}

// ---------- Chủ đề món ăn (theo nguyên liệu chính) ----------

// Mỗi chủ đề gom các món có nguyên liệu mang thẻ hoặc mã trong danh sách. Một món có thể thuộc nhiều chủ đề.
// Gia vị không tính (nước mắm không làm món thành "món cá").
const MEAT_TAGS = ["heo", "bo", "ga", "ca", "hai-san"];
const RECIPE_TOPICS = [
  { key: "ga", name: "Gà", tags: ["ga"] },
  { key: "heo", name: "Heo", tags: ["heo"] },
  { key: "bo", name: "Bò", tags: ["bo"] },
  { key: "ca", name: "Cá", tags: ["ca"] },
  { key: "hai-san", name: "Tôm & hải sản", tags: ["hai-san"] },
  { key: "trung", name: "Trứng", tags: ["trung"] },
  { key: "dau-nam", name: "Đậu phụ & nấm", ids: ["dau-phu", "nam"] },
  { key: "khong-thit", name: "Không thịt, cá", noTags: MEAT_TAGS },
];

function findTopic(key) {
  return RECIPE_TOPICS.find((topic) => topic.key === key) || null;
}

// Món có thuộc chủ đề không
function recipeInTopic(recipe, topic) {
  const lines = recipe.ingredients
    .map((line) => recipeBook.ingredientById[line.id])
    .filter((ingredient) => !ingredient.pantry);
  const hasTag = (tags) => lines.some((ingredient) => ingredient.tags.some((tag) => tags.includes(tag)));
  if (topic.noTags) {
    return !hasTag(topic.noTags);
  }
  if (topic.ids) {
    return lines.some((ingredient) => topic.ids.includes(ingredient.id));
  }
  return hasTag(topic.tags);
}

// ---------- Tạo món từ tủ lạnh ----------

// Các nguyên liệu (không tính gia vị) đang có trong tủ, đồ sắp hết hạn đứng trước.
// Trả về [{ ingredient, foods, urgent }]
function getFridgeIngredients(data, today) {
  const stock = getStockByIngredient(data, today);
  const result = [];
  for (const id of Object.keys(stock)) {
    const ingredient = recipeBook.ingredientById[id];
    if (!ingredient.pantry) {
      result.push({ ingredient: ingredient, foods: stock[id].foods, urgent: stock[id].urgent });
    }
  }
  result.sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.ingredient.name.localeCompare(b.ingredient.name, "vi"));
  return result;
}

// Món nấu được từ các nguyên liệu đã chọn (chosenIds). Món phải dùng ít nhất 1 nguyên liệu đã chọn
// và hợp khẩu vị cả nhà. Nguyên liệu không được chọn coi như phải mua.
// Điểm xếp hạng: +10 mỗi nguyên liệu sắp hết hạn được dùng, +5 × tỉ lệ có sẵn, −2 mỗi nguyên liệu phải mua.
// Trả về [{ recipe, check, uses: [tên nguyên liệu dùng từ tủ], score }]
function suggestFromIngredients(data, chosenIds, today) {
  const fullStock = getStockByIngredient(data, today);
  const stock = {};
  for (const id of chosenIds) {
    if (fullStock[id]) {
      stock[id] = fullStock[id];
    }
  }
  const result = [];
  for (const recipe of recipeBook.recipes) {
    if (getRecipeConflicts(recipe, data.members).length > 0) {
      continue;
    }
    const check = checkRecipe(recipe, stock, data.servings);
    if (check.haveCount === 0) {
      continue;
    }
    const usedItems = check.items.filter((item) => !item.pantry && item.have);
    const urgentCount = usedItems.filter((item) => item.urgent).length;
    const score = urgentCount * 10 + 5 * check.haveCount / check.total - 2 * check.missing.length;
    result.push({ recipe: recipe, check: check, uses: usedItems.map((item) => item.ingredient.name), score: score });
  }
  result.sort((a, b) => b.score - a.score || a.recipe.name.localeCompare(b.recipe.name, "vi"));
  return result;
}
