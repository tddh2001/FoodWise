// Nạp các file JavaScript của ứng dụng vào một "trình duyệt giả" để kiểm thử bằng Node.
// Ứng dụng dùng script thường (không có import/export), nên ta chạy các file
// theo đúng thứ tự như trong index.html, trong cùng một ngữ cảnh.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const LOGIC_FILES = [
  "src/lib/dates.js",
  "src/lib/units.js",
  "src/lib/status.js",
  "src/lib/storage.js",
  "src/features/foods.js",
  "src/features/transactions.js",
  "src/features/reports.js",
  "src/features/recipes.js",
  "src/features/meal-plan.js",
  "src/features/family.js",
  "src/features/custom-recipes.js",
  "src/features/backup.js",
  "src/features/sample-data.js",
];

// localStorage giả, lưu trong một đối tượng
function createFakeLocalStorage() {
  const items = {};
  return {
    getItem: (key) => (key in items ? items[key] : null),
    setItem: (key, value) => { items[key] = String(value); },
    removeItem: (key) => { delete items[key]; },
  };
}

// Trả về một hàm "run" để chạy biểu thức trong ngữ cảnh của ứng dụng
function loadApp() {
  const context = vm.createContext({ localStorage: createFakeLocalStorage(), console: console });
  const root = path.join(__dirname, "..");
  for (const file of LOGIC_FILES) {
    const code = fs.readFileSync(path.join(root, file), "utf8");
    vm.runInContext(code, context, { filename: file });
  }
  // Nạp sổ món ăn từ hai tệp JSON (trên trình duyệt, page.js đọc bằng fetch)
  context.ingredientsJson = JSON.parse(fs.readFileSync(path.join(root, "src/data/ingredients.json"), "utf8"));
  context.recipesJson = JSON.parse(fs.readFileSync(path.join(root, "src/data/recipes.json"), "utf8"));
  vm.runInContext("setRecipeData(ingredientsJson, recipesJson);", context);
  return {
    context: context,
    run: (code) => vm.runInContext(code, context),
  };
}

module.exports = { loadApp };
