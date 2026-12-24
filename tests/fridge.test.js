// Kiểm thử nút − / + ở Tủ lạnh, đồ dư sau khi nấu, chủ đề món, tạo món từ tủ lạnh.
// Chạy: node --test tests/*.test.js

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app.js");

const TODAY = "2026-12-24";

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

test("Bước − / +: 50 g, 50 ml; quả, bó là 1", () => {
  const app = setup();
  assert.equal(app.run("getStepAmount({ unit: 'kg' })"), 50);
  assert.equal(app.run("getStepAmount({ unit: 'lít' })"), 50);
  assert.equal(app.run("getStepAmount({ unit: 'quả' })"), 1);
  const food = app.addFood("Cà chua", "0,3", "kg");
  app.run("addFoodQuantity(data, '" + food.id + "', 50, '" + TODAY + "')");
  assert.equal(app.run("findFood(data, '" + food.id + "').quantity"), 350);
});

test("Đồ dư: cất vào ngăn mát, ngày nhắc theo nhóm (thịt 2 ngày, trứng 10, rau 3)", () => {
  const app = setup();
  const meat = app.run("addLeftoverFood(data, recipeBook.ingredientById['thit-ba-chi'], 150, 'g', 'Thịt kho trứng', '" + TODAY + "')");
  assert.equal(meat.quantity, 150);
  assert.equal(meat.group, "Thịt");
  assert.equal(meat.location, "Ngăn mát");
  assert.equal(meat.priorityDate, "2026-12-26");
  assert.match(meat.note, /Thịt kho trứng/);
  const egg = app.run("addLeftoverFood(data, recipeBook.ingredientById['trung-ga'], 2, 'quả', 'X', '" + TODAY + "')");
  assert.equal(egg.priorityDate, "2027-01-03");
  const veg = app.run("addLeftoverFood(data, recipeBook.ingredientById['rau-muong'], 1, 'bó', 'X', '" + TODAY + "')");
  assert.equal(veg.priorityDate, "2026-12-27");
});

test("Chủ đề: món gà có trong chủ đề Gà; nước mắm không làm món thành món cá", () => {
  const app = setup();
  const result = app.run(`(() => {
    const ga = findTopic("ga");
    const ca = findTopic("ca");
    const noMeat = findTopic("khong-thit");
    const egg = findRecipe("trung-xao-ca-chua");
    return {
      gaCount: recipeBook.recipes.filter((r) => recipeInTopic(r, ga)).length,
      allGaHaveChicken: recipeBook.recipes.filter((r) => recipeInTopic(r, ga))
        .every((r) => r.ingredients.some((line) => recipeBook.ingredientById[line.id].tags.includes("ga"))),
      eggIsFish: recipeInTopic(egg, ca),
      eggNoMeat: recipeInTopic(egg, noMeat),
    };
  })()`);
  assert.ok(result.gaCount > 0);
  assert.ok(result.allGaHaveChicken);
  assert.equal(result.eggIsFish, false);
  assert.equal(result.eggNoMeat, true);
});

test("Tạo món từ tủ lạnh: chỉ món dùng nguyên liệu đã chọn; bỏ chọn thì thành cần mua; đồ sắp hết hạn được ưu tiên", () => {
  const app = setup();
  app.addFood("Trứng gà", "6", "quả", "2026-12-25");
  app.addFood("Cà chua", "300", "g", "2027-01-20");
  const items = app.run("getFridgeIngredients(data, '" + TODAY + "').map((x) => x.ingredient.id)");
  assert.deepEqual([...items], ["trung-ga", "ca-chua"]); // trứng sắp hết hạn đứng trước

  const both = app.run("suggestFromIngredients(data, ['trung-ga', 'ca-chua'], '" + TODAY + "')");
  assert.ok(both.length > 0);
  assert.ok(both.every((entry) => entry.uses.length > 0));
  assert.ok(both[0].uses.includes("Trứng gà"));
  const eggTomato = both.find((entry) => entry.recipe.id === "trung-xao-ca-chua");
  assert.ok(eggTomato);

  const onlyTomato = app.run("suggestFromIngredients(data, ['ca-chua'], '" + TODAY + "')");
  assert.ok(onlyTomato.every((entry) => !entry.uses.includes("Trứng gà")));
  const eggTomato2 = onlyTomato.find((entry) => entry.recipe.id === "trung-xao-ca-chua");
  assert.ok(eggTomato2.check.missing.includes("Trứng gà"));
});
