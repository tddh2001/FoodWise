// Kiểm thử món ăn, gợi ý từ tủ lạnh, thực đơn tuần, đi chợ, gia đình.
// Chạy: node --test tests/*.test.js

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app.js");

const TODAY = "2026-12-24"; // thứ Năm
const WEEK = "2026-12-21";  // thứ Hai của tuần đó

// Ứng dụng với dữ liệu trống và hàm thêm món vào tủ cho gọn
function setup() {
  const app = loadApp();
  app.run("var data = createEmptyData();");
  app.addFood = (name, quantityText, unit, priorityDate) => {
    app.context.values = {
      name: name, group: "Khác", quantityText: quantityText, unit: unit,
      priorityDate: priorityDate || "", purchaseDate: "", location: "Ngăn mát", note: "",
    };
    return app.run("addFood(data, values, '" + TODAY + "')");
  };
  return app;
}

test("Dữ liệu: đúng 50 món, mỗi nguyên liệu đều có trong bảng, đơn vị hợp lệ", () => {
  const app = setup();
  const problems = app.run(`(() => {
    const list = [];
    const ids = new Set();
    for (const recipe of recipeBook.recipes) {
      if (ids.has(recipe.id)) list.push("trùng mã " + recipe.id);
      ids.add(recipe.id);
      if (!RECIPE_TYPES[recipe.type]) list.push(recipe.id + ": loại món sai");
      if (!(recipe.steps.length > 0)) list.push(recipe.id + ": thiếu cách làm");
      for (const line of recipe.ingredients) {
        const ingredient = recipeBook.ingredientById[line.id];
        if (!ingredient) { list.push(recipe.id + ": không có nguyên liệu " + line.id); continue; }
        if (!ingredient.pantry && !UNITS.includes(line.unit)) list.push(recipe.id + ": đơn vị lạ " + line.unit);
        if (!(line.amount > 0)) list.push(recipe.id + ": lượng sai");
      }
    }
    for (const item of recipeBook.ingredients) {
      if (!FOOD_GROUPS.includes(item.group)) list.push(item.id + ": nhóm sai");
      for (const tag of item.tags) if (!AVOID_OPTIONS.some((o) => o.key === tag)) list.push(item.id + ": nhãn lạ " + tag);
    }
    return list;
  })()`);
  assert.deepEqual([...problems], []);
  assert.equal(app.run("recipeBook.recipes.length"), 50);
  const counts = app.run("['man','rau','canh'].map((t) => recipeBook.recipes.filter((r) => r.type === t).length)");
  assert.deepEqual([...counts], [20, 15, 15]);
});

test("Khớp tên món trong tủ với nguyên liệu, chọn tên dài nhất", () => {
  const app = setup();
  const match = (name) => { app.context.n = name; return app.run("(findIngredientForFood(n) || { id: null }).id"); };
  assert.equal(match("Trứng gà"), "trung-ga");
  assert.equal(match("Cánh gà"), "canh-ga");
  assert.equal(match("Thịt bò Úc"), "thit-bo");
  assert.equal(match("Thịt ba rọi"), "thit-ba-chi");
  assert.equal(match("Bơ"), null, "bơ không phải bò");
  assert.equal(match("Táo"), null);
  assert.equal(match("  CÀ   CHUA bi "), "ca-chua");
});

test("Số người ăn: nhân lượng nguyên liệu, đơn vị đếm làm tròn lên", () => {
  const app = setup();
  assert.equal(app.run("scaleAmount(500, 'g', 2, 4)"), 250);
  assert.equal(app.run("scaleAmount(6, 'quả', 3, 4)"), 5);
  assert.equal(app.run("scaleAmount(1, 'bó', 1, 4)"), 1);
  assert.equal(app.run("scaleAmount(3, 'muỗng canh', 6, 4)"), 4.5);
});

test("Dị ứng / không ăn: món có tôm bị tránh với người dị ứng hải sản", () => {
  const app = setup();
  app.run("data.members = [{ id: 'm1', name: 'Bé Na', avoid: ['hai-san'] }, { id: 'm2', name: 'Bố', avoid: ['cay'] }];");
  const conflicts = app.run("getRecipeConflicts(findRecipe('canh-bi-do-nau-tom'), data.members).map((c) => c.member.name + ':' + c.tags.join(','))");
  assert.deepEqual([...conflicts], ["Bé Na:hai-san"]);
  const spicy = app.run("getRecipeConflicts(findRecipe('ga-xao-sa-ot'), data.members).map((c) => c.member.name)");
  assert.deepEqual([...spicy], ["Bố"]);
  assert.equal(app.run("getRecipeConflicts(findRecipe('rau-muong-xao-toi'), data.members).length"), 0);
});

test("Gợi ý từ tủ lạnh: ưu tiên món dùng đồ sắp hết hạn và thiếu ít nguyên liệu", () => {
  const app = setup();
  app.addFood("Trứng gà", "6", "quả", "2026-12-25");   // còn 1 ngày → cần dùng sớm
  app.addFood("Cà chua", "0,5", "kg", "2026-12-30");
  app.addFood("Hành lá", "1", "bó", "");
  const top = app.run("suggestRecipes(data, '" + TODAY + "').slice(0, 2).map((s) => s.recipe.id + ':' + s.check.missing.length)");
  // Hai món đứng đầu dùng trứng (sắp hết hạn), cà chua, hành lá và không thiếu nguyên liệu nào
  assert.deepEqual([...top].sort(), ["canh-trung-ca-chua:0", "trung-xao-ca-chua:0"]);
  const all = app.run("suggestRecipes(data, '" + TODAY + "').map((s) => s.recipe.id)");
  assert.ok(!all.includes("rau-muong-xao-toi"), "món không dùng đồ trong tủ thì không gợi ý");
  // Món dùng trứng nhưng thiếu thịt xay đứng sau
  assert.ok(all.indexOf("trung-chien-thit-bam") > 1);
});

test("Thực đơn tuần: 7 ngày × 3 món, không lặp, tránh món dị ứng", () => {
  const app = setup();
  app.run("data.members = [{ id: 'm1', name: 'Bé Na', avoid: ['hai-san', 'ca'] }];");
  app.run("var plan = generateWeekMenu(data, '" + WEEK + "', '" + TODAY + "');");
  assert.equal(app.run("Object.keys(plan).length"), 7);
  assert.ok(app.run("Object.values(plan).every((meals) => meals.map((m) => m.slot).join() === 'man,rau,canh')"));
  const ids = app.run("Object.values(plan).flat().map((m) => m.recipeId)");
  assert.equal(new Set(ids).size, 21, "21 món khác nhau");
  assert.ok(app.run("Object.values(plan).flat().every((m) => getRecipeConflicts(findRecipe(m.recipeId), data.members).length === 0)"));
  // Cùng tuần, cùng dữ liệu → cùng kết quả
  const again = app.run("Object.values(generateWeekMenu(data, '" + WEEK + "', '" + TODAY + "')).flat().map((m) => m.recipeId)");
  assert.deepEqual([...again], [...ids]);
});

test("Đi chợ: cộng nguyên liệu cả tuần theo số người, trừ đồ đang có, bỏ gia vị", () => {
  const app = setup();
  app.run("data.servings = 4;");
  app.run("data.mealPlan['" + WEEK + "'] = [{ id: 'a', recipeId: 'trung-xao-ca-chua', slot: 'man', cooked: false }];");
  app.run("data.mealPlan['2026-12-23'] = [{ id: 'b', recipeId: 'canh-trung-ca-chua', slot: 'canh', cooked: false }];");
  app.addFood("Trứng gà", "2", "quả", "");
  app.addFood("Cà chua", "100", "g", "");
  const list = app.run("buildShoppingList(data, '" + WEEK + "', '" + TODAY + "').map((i) => i.ingredient.id + '=' + i.text)");
  // Trứng: 5 + 3 = 8, có 2 → mua 6. Cà chua: 300 + 300 = 600 g, có 100 → mua 500 g.
  // Hành lá: 0,5 + 0,5 = 1 bó (cộng số lẻ trước, làm tròn một lần ở cuối).
  assert.deepEqual([...list].sort(), ["ca-chua=500 g", "hanh-la=1 bó", "trung-ga=6 quả"]);
  // Món đã nấu thì không cần mua nữa: còn 1 món → trứng 5 − 2 = 3, cà chua 300 − 100 = 200 g, hành lá 0,5 → 1 bó
  app.run("data.mealPlan['2026-12-23'][0].cooked = true;");
  const after = app.run("buildShoppingList(data, '" + WEEK + "', '" + TODAY + "').map((i) => i.ingredient.id + '=' + i.text)");
  assert.deepEqual([...after].sort(), ["ca-chua=200 g", "hanh-la=1 bó", "trung-ga=3 quả"]);
  // 2 người ăn thì lượng giảm một nửa: trứng 2,5 + 1,5 = 4, có 2 → 2 quả; cà chua 150 + 150 − 100 = 200 g
  app.run("data.mealPlan['2026-12-23'][0].cooked = false; data.servings = 2;");
  const half = app.run("buildShoppingList(data, '" + WEEK + "', '" + TODAY + "').map((i) => i.ingredient.id + '=' + i.text)");
  assert.deepEqual([...half].sort(), ["ca-chua=200 g", "hanh-la=1 bó", "trung-ga=2 quả"]);
  // Không cân lẻ: số gam làm tròn lên bội số 10
  app.run("data.servings = 3;");
  const odd = app.run("buildShoppingList(data, '" + WEEK + "', '" + TODAY + "').find((i) => i.ingredient.id === 'ca-chua').text");
  assert.equal(odd, "350 g"); // 225 + 225 − 100 = 350
});

test("Đã nấu: trừ nguyên liệu trong tủ, lấy món sắp hết hạn trước", () => {
  const app = setup();
  app.addFood("Trứng gà", "4", "quả", "2026-12-30");
  const older = app.addFood("Trứng gà", "2", "quả", "2026-12-25");
  app.addFood("Cà chua", "1", "kg", "");
  const plan = app.run("getCookDeductions(data, findRecipe('trung-xao-ca-chua'), '" + TODAY + "').map((d) => d.food.name + ':' + d.food.priorityDate + ':' + d.amount)");
  assert.deepEqual([...plan], ["Trứng gà:2026-12-25:2", "Trứng gà:2026-12-30:3", "Cà chua::300"]);
  assert.equal(older.priorityDate, "2026-12-25");
});

test("Đổi món, thêm món, bỏ món trong thực đơn", () => {
  const app = setup();
  app.run("data.mealPlan['" + TODAY + "'] = [{ id: 'x', recipeId: 'thit-luoc', slot: 'man', cooked: true }];");
  app.run("swapMeal(data, '" + TODAY + "', 'x', 'thit-kho-trung');");
  assert.equal(app.run("data.mealPlan['" + TODAY + "'][0].recipeId + ':' + data.mealPlan['" + TODAY + "'][0].cooked"), "thit-kho-trung:false");
  assert.equal(app.run("addMealToDay(data, '" + TODAY + "', 'canh-trung-ca-chua').slot"), "canh");
  assert.equal(app.run("addMealToDay(data, '" + TODAY + "', 'canh-chua-tom').slot"), "them");
  app.run("removeMeal(data, '" + TODAY + "', 'x');");
  assert.equal(app.run("getDayMeals(data, '" + TODAY + "').length"), 2);
});

test("Sao lưu giữ đủ gia đình, thực đơn, đi chợ; dữ liệu bản cũ vẫn đọc được", () => {
  const app = setup();
  app.run("data.members = [{ id: 'm1', name: 'Mẹ', avoid: ['cay'] }]; data.servings = 3;");
  app.run("data.mealPlan['" + WEEK + "'] = [{ id: 'a', recipeId: 'thit-luoc', slot: 'man', cooked: false }];");
  app.run("data.shoppingChecked['" + WEEK + "'] = { 'tom|weight': true }; data.favorites = ['thit-luoc'];");
  app.context.text = app.run("JSON.stringify(createBackup(data, '" + TODAY + "'))");
  const result = app.run("parseBackupText(text)");
  assert.equal(result.ok, true);
  assert.equal(result.data.members[0].name, "Mẹ");
  assert.equal(result.data.servings, 3);
  assert.equal(result.data.mealPlan[WEEK][0].recipeId, "thit-luoc");
  assert.equal(result.data.favorites[0], "thit-luoc");

  // Tệp của bản cũ: chưa có phần gia đình, vị trí "Tủ lạnh" / "Kệ bếp"
  app.context.old = {
    version: 1,
    foods: [
      { id: "f1", name: "Sữa", group: "Sữa & chế phẩm", unit: "hộp", quantity: 1, priorityDate: "", purchaseDate: "", location: "Tủ lạnh", note: "", createdAt: TODAY, updatedAt: TODAY },
      { id: "f2", name: "Gạo", group: "Ngũ cốc & tinh bột", unit: "kg", quantity: 1000, priorityDate: "", purchaseDate: "", location: "Kệ bếp", note: "", createdAt: TODAY, updatedAt: TODAY },
    ],
    transactions: [],
    counters: { foodsAdded: 2, alertViews: 0, usedCount: 0, discardedCount: 0 },
  };
  const old = app.run("validateAppData(old)");
  assert.equal(old.ok, true);
  assert.deepEqual([...old.data.foods.map((f) => f.location)], ["Ngăn mát", ""]);
  assert.equal(old.data.servings, 4);

  // Thành viên có nhãn lạ thì từ chối
  app.context.bad = Object.assign({}, app.context.old, { members: [{ id: "m", name: "A", avoid: ["xyz"] }] });
  assert.equal(app.run("validateAppData(bad).ok"), false);
});

// ---------- Món nhà mình (tự thêm) ----------

// Giá trị biểu mẫu món ăn mẫu: Trứng chiên hành, dùng 1 nguyên liệu có sẵn + 1 nguyên liệu tự gõ
function recipeValues(fields) {
  return Object.assign({
    name: "Trứng chiên hành", type: "man", servingsText: "2", minutesText: "10", difficulty: "Dễ", tags: [],
    rows: [
      { ingredientId: "trung-ga", customName: "", amountText: "3", unit: "quả" },
      { ingredientId: "", customName: "Lá lốt", amountText: "50", unit: "g" },
    ],
    stepsText: "Đánh trứng với hành.\n\nChiên vàng hai mặt.",
  }, fields);
}

test("Món tự thêm: kiểm tra biểu mẫu", () => {
  const app = setup();
  const check = (fields) => { app.context.values = recipeValues(fields); return app.run("validateRecipeForm(values)"); };
  assert.deepEqual(Object.keys(check({})), []);
  assert.ok(check({ name: "  " }).name);
  assert.ok(check({ type: "che" }).type);
  assert.ok(check({ servingsText: "0" }).servings);
  assert.ok(check({ minutesText: "1,5" }).minutes);
  assert.ok(check({ rows: [] }).ingredients);
  assert.match(check({ rows: [{ ingredientId: "", customName: "", amountText: "1", unit: "g" }] }).ingredients, /Nguyên liệu 1/);
  assert.match(check({ rows: [{ ingredientId: "trung-ga", customName: "", amountText: "0", unit: "quả" }] }).ingredients, /lớn hơn 0/);
  assert.ok(check({ stepsText: " \n " }).steps);
});

test("Món tự thêm: lưu, dùng lại nguyên liệu trùng tên, có trong gợi ý, thực đơn, đi chợ", () => {
  const app = setup();
  app.context.values = recipeValues({});
  const recipe = app.run("saveCustomRecipe(data, null, values)");
  assert.ok(recipe.id.startsWith("my-"));
  assert.deepEqual([...recipe.steps], ["Đánh trứng với hành.", "Chiên vàng hai mặt."]);
  assert.equal(app.run("recipeBook.recipes.length"), 51);
  assert.equal(app.run("data.customIngredients.length"), 1, "Lá lốt là nguyên liệu mới");

  // Gõ tay "Cà chua" thì dùng lại nguyên liệu có sẵn, không tạo mới
  app.context.values = recipeValues({ name: "Món 2", rows: [{ ingredientId: "", customName: "cà chua", amountText: "200", unit: "g" }] });
  const second = app.run("saveCustomRecipe(data, null, values)");
  assert.equal(second.ingredients[0].id, "ca-chua");
  assert.equal(app.run("data.customIngredients.length"), 1);

  // Có lá lốt và trứng trong tủ → món tự thêm được gợi ý, đủ nguyên liệu
  app.addFood("Lá lốt", "100", "g", "");
  app.addFood("Trứng gà", "6", "quả", "");
  app.context.id = recipe.id;
  const found = app.run("suggestRecipes(data, '" + TODAY + "').find((s) => s.recipe.id === id)");
  assert.equal(found.check.missing.length, 0);

  // Đưa vào thực đơn: đi chợ tính theo số người (2 người trong công thức → 4 người ăn)
  app.run("data.servings = 4; addMealToDay(data, '" + WEEK + "', id);");
  app.run("data.foods = [];"); // tủ trống để thấy đủ lượng cần mua
  const list = app.run("buildShoppingList(data, '" + WEEK + "', '" + TODAY + "').map((i) => i.ingredient.name + '=' + i.text)");
  assert.deepEqual([...list].sort(), ["Lá lốt=100 g", "Trứng gà=6 quả"]);
});

test("Món tự thêm: sửa, xóa (bỏ khỏi thực đơn và yêu thích), sao lưu giữ nguyên", () => {
  const app = setup();
  app.context.values = recipeValues({});
  const recipe = app.run("saveCustomRecipe(data, null, values)");
  app.context.id = recipe.id;
  app.context.values = recipeValues({ name: "Trứng chiên lá lốt", minutesText: "15" });
  app.run("saveCustomRecipe(data, id, values)");
  assert.equal(app.run("findRecipe(id).name + ':' + findRecipe(id).minutes"), "Trứng chiên lá lốt:15");
  assert.equal(app.run("data.customRecipes.length"), 1);

  // Sao lưu rồi đọc lại
  app.context.text = app.run("JSON.stringify(createBackup(data, '" + TODAY + "'))");
  const result = app.run("parseBackupText(text)");
  assert.equal(result.ok, true);
  assert.equal(result.data.customRecipes[0].name, "Trứng chiên lá lốt");
  assert.equal(result.data.customIngredients[0].name, "Lá lốt");

  // Xóa: bỏ khỏi sổ, thực đơn, yêu thích
  app.run("addMealToDay(data, '" + TODAY + "', id); toggleFavorite(data, id); deleteCustomRecipe(data, id);");
  assert.equal(app.run("findRecipe(id)"), null);
  assert.equal(app.run("getDayMeals(data, '" + TODAY + "').length"), 0);
  assert.equal(app.run("data.favorites.length"), 0);
  assert.equal(app.run("recipeBook.recipes.length"), 50);

  // Món tự thêm có bước làm rỗng thì tệp bị từ chối
  app.context.bad = JSON.parse(app.context.text);
  app.context.bad.data.customRecipes[0].steps = [""];
  assert.equal(app.run("parseBackupText(JSON.stringify(bad)).ok"), false);
});

// ---------- Chỉnh nguyên liệu cho một món trong thực đơn ----------

test("Chỉnh nguyên liệu trong thực đơn: đi chợ và đã nấu dùng bản chỉnh, công thức gốc không đổi", () => {
  const app = setup();
  app.run("data.servings = 4;");
  app.run("data.mealPlan['" + TODAY + "'] = [{ id: 'x', recipeId: 'trung-xao-ca-chua', slot: 'man', cooked: false }];");
  const original = app.run("JSON.stringify(findRecipe('trung-xao-ca-chua').ingredients)");

  // Điền sẵn khi chưa chỉnh: công thức gốc nhân theo 4 người (công thức cho 4 người → y nguyên)
  const prefill = app.run("getMealIngredientsForEdit(data, findMeal(data, '" + TODAY + "', 'x')).map((l) => l.id + ':' + l.amount + ' ' + l.unit)");
  assert.ok(prefill.includes("trung-ga:5 quả"));

  // Thay trứng gà bằng trứng vịt tự gõ (trùng tên gọi khác của Trứng gà → dùng lại), bỏ hành lá, sửa cà chua 500 g
  app.context.rows = [
    { ingredientId: "", customName: "Lá lốt", amountText: "100", unit: "g" },
    { ingredientId: "ca-chua", customName: "", amountText: "0,5", unit: "kg" },
    { ingredientId: "trung-ga", customName: "", amountText: "3", unit: "quả" },
  ];
  assert.deepEqual(Object.keys(app.run("validateMealIngredients(rows)")), []);
  app.run("setMealIngredients(data, '" + TODAY + "', 'x', rows);");

  // Công thức gốc giữ nguyên
  assert.equal(app.run("JSON.stringify(findRecipe('trung-xao-ca-chua').ingredients)"), original);

  // Đi chợ theo bản chỉnh, không nhân thêm theo số người
  const list = app.run("buildShoppingList(data, '" + WEEK + "', '" + TODAY + "').map((i) => i.ingredient.name + '=' + i.text)");
  assert.deepEqual([...list].sort(), ["Cà chua=500 g", "Lá lốt=100 g", "Trứng gà=3 quả"]);
  app.run("data.servings = 6;");
  const after = app.run("buildShoppingList(data, '" + WEEK + "', '" + TODAY + "').map((i) => i.ingredient.name + '=' + i.text)");
  assert.deepEqual([...after].sort(), ["Cà chua=500 g", "Lá lốt=100 g", "Trứng gà=3 quả"], "lượng của bữa đã chỉnh giữ nguyên");

  // Đã nấu trừ theo bản chỉnh
  app.addFood("Trứng gà", "10", "quả", "");
  const cook = app.run("getCookDeductions(data, getMealRecipe(data, findMeal(data, '" + TODAY + "', 'x')), '" + TODAY + "').map((d) => d.food.name + ':' + d.amount)");
  assert.deepEqual([...cook], ["Trứng gà:3"]);

  // Có ghi khác công thức gốc ở đâu
  const changes = app.run("describeMealChanges(data, findMeal(data, '" + TODAY + "', 'x'))");
  // Các dòng ở trên không giữ nước mắm, dầu ăn nên cũng được ghi là đã bỏ
  assert.deepEqual([...changes], ["thêm Lá lốt", "bỏ Hành lá", "bỏ Nước mắm", "bỏ Dầu ăn"]);

  // Dùng lại công thức gốc; đổi món thì bỏ phần chỉnh
  app.run("resetMealIngredients(data, '" + TODAY + "', 'x');");
  assert.equal(app.run("findMeal(data, '" + TODAY + "', 'x').ingredients"), undefined);
  app.run("setMealIngredients(data, '" + TODAY + "', 'x', rows); swapMeal(data, '" + TODAY + "', 'x', 'thit-luoc');");
  assert.equal(app.run("findMeal(data, '" + TODAY + "', 'x').ingredients"), undefined);
});

test("Chỉnh nguyên liệu: sao lưu giữ phần chỉnh, tệp sai bị từ chối", () => {
  const app = setup();
  app.run("data.mealPlan['" + TODAY + "'] = [{ id: 'x', recipeId: 'thit-luoc', slot: 'man', cooked: false, ingredients: [{ id: 'thit-ba-chi', amount: 300, unit: 'g' }] }];");
  app.context.text = app.run("JSON.stringify(createBackup(data, '" + TODAY + "'))");
  const result = app.run("parseBackupText(text)");
  assert.equal(result.ok, true);
  assert.equal(result.data.mealPlan[TODAY][0].ingredients[0].amount, 300);
  app.context.bad = JSON.parse(app.context.text);
  app.context.bad.data.mealPlan[TODAY][0].ingredients = [{ id: "thit-ba-chi", amount: -1, unit: "g" }];
  assert.equal(app.run("parseBackupText(JSON.stringify(bad)).ok"), false);
});

test("Báo cáo: số lượng tách theo từng món, mỗi món tách theo đơn vị", () => {
  const app = setup();
  const meat = app.addFood("Thịt bò", "2", "kg", "");
  const eggs = app.addFood("Trứng gà", "10", "quả", "");
  for (const [food, quantityText, unit] of [[meat, "300", "g"], [meat, "0,2", "kg"], [eggs, "3", "quả"]]) {
    app.context.food = food;
    app.context.values = { type: "discarded", quantityText: quantityText, unit: unit, date: TODAY, reason: "spoiled", reasonNote: "" };
    app.run("addTransaction(data, food, values)");
  }
  const rows = app.run("sumQuantitiesByFood(data.transactions, 'discarded').map((r) => r.name + ': ' + r.parts.join(' · '))");
  assert.deepEqual([...rows], ["Thịt bò: 500 g", "Trứng gà: 3 quả"]);
  assert.equal(app.run("sumQuantitiesByFood(data.transactions, 'used').length"), 0);
});

test("Gia đình: số người ăn theo số thành viên, chưa có ai thì 4 người", () => {
  const app = setup();
  assert.equal(app.run("data.servings"), 4);
  app.run("addMember(data, { name: 'Mẹ', avoid: [] }); addMember(data, { name: 'Bố', avoid: [] });");
  assert.equal(app.run("data.servings"), 2);
  app.run("deleteMember(data, data.members[0].id);");
  assert.equal(app.run("data.servings"), 1);
  app.run("deleteMember(data, data.members[0].id);");
  assert.equal(app.run("data.servings"), 4);
});

test("Đăng nhập: kiểm tra tên, lưu, đăng xuất chỉ quên tên", () => {
  const app = setup();
  assert.equal(app.run("getUserName()"), "");
  assert.ok(app.run("validateUserName('   ')"));
  assert.ok(app.run("validateUserName('" + "a".repeat(31) + "')"));
  assert.equal(app.run("validateUserName(' Mai ')"), "");
  assert.equal(app.run("saveUserName(' Mai ')"), true);
  assert.equal(app.run("getUserName()"), "Mai");
  app.run("appData = createEmptyData(); appData.members.push({ id: 'm1', name: 'Mẹ', avoid: [] }); saveData();");
  app.run("clearUserName(); loadData();");
  assert.equal(app.run("getUserName()"), "");
  assert.equal(app.run("appData.members.length"), 1);
});

test("Nhóm Dùng ngay: không tính là nguyên liệu nấu ăn", () => {
  const app = setup();
  app.addFood("Thịt bò", "500", "g");
  assert.ok(app.run("getStockByIngredient(data, '" + TODAY + "')['thit-bo']"));
  app.run("data.foods[0].group = READY_GROUP;");
  assert.equal(app.run("isReadyToEat(data.foods[0])"), true);
  assert.equal(app.run("getStockByIngredient(data, '" + TODAY + "')['thit-bo']"), undefined);
});
