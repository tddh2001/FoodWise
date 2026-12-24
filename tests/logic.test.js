// Kiểm thử phần nghiệp vụ theo PRD mục 11.
// Chạy: node --test tests/

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app.js");

const TODAY = "2026-12-24";

// Tạo ứng dụng mới với dữ liệu trống và các hàm tiện dùng
function setup() {
  const app = loadApp();
  app.run("var data = createEmptyData();");
  app.addFood = (fields) => {
    const values = Object.assign({
      name: "Sữa tươi", group: "Sữa & chế phẩm", quantityText: "2", unit: "hộp",
      priorityDate: "", purchaseDate: "", location: "", note: "",
    }, fields);
    app.context.values = values;
    return app.run("addFood(data, values, '" + TODAY + "')");
  };
  app.addTransaction = (food, fields) => {
    app.context.food = food;
    app.context.values = Object.assign({
      type: "used", quantityText: "1", unit: food.unit, date: TODAY, reason: "", reasonNote: "",
    }, fields);
    return app.run("addTransaction(data, food, values)");
  };
  return app;
}

test("BR-01: trạng thái nhắc việc theo số ngày còn lại", () => {
  const app = setup();
  const cases = [
    ["2026-12-20", "overdue", "Quá 4 ngày"],
    ["2026-12-23", "overdue", "Quá 1 ngày"],
    ["2026-12-24", "today", "Hôm nay"],
    ["2026-12-25", "soon", "Còn 1 ngày"],
    ["2026-12-26", "soon", "Còn 2 ngày"],
    ["2026-12-27", "upcoming", "Còn 3 ngày"],
    ["2026-12-29", "upcoming", "Còn 5 ngày"],
    ["2026-12-30", "plenty", "Còn 6 ngày"],
    ["", "untracked", ""],
  ];
  for (const [date, expectedKey, expectedText] of cases) {
    app.context.food = { priorityDate: date };
    const days = app.run("getDaysLeft(food, '" + TODAY + "')");
    assert.equal(app.run("getStatusKey(" + days + ")"), expectedKey, "hạn " + date);
    assert.equal(app.run("getDaysText(" + days + ")"), expectedText, "hạn " + date);
  }
});

test("FR-04: số ngày còn lại tính đúng qua tháng và năm", () => {
  const app = setup();
  assert.equal(app.run("daysBetween('2026-12-30', '2027-01-02')"), 3);
  assert.equal(app.run("daysBetween('2027-02-27', '2027-03-01')"), 2);
});

test("FR-05/FR-08: danh sách cần chú ý chỉ gồm món còn hàng, đúng thứ tự", () => {
  const app = setup();
  app.addFood({ name: "Còn lâu", priorityDate: "2027-01-30" });
  app.addFood({ name: "Quá 3 ngày", priorityDate: "2026-12-21" });
  app.addFood({ name: "Quá 1 ngày", priorityDate: "2026-12-23" });
  app.addFood({ name: "Còn 2 ngày", priorityDate: "2026-12-26" });
  app.addFood({ name: "Hôm nay", priorityDate: "2026-12-24" });
  app.addFood({ name: "Không theo dõi" });
  const usedUp = app.addFood({ name: "Đã hết nhưng hôm nay", priorityDate: "2026-12-24" });
  app.addTransaction(usedUp, { quantityText: "2" });
  const names = app.run("getAlertFoods(data, '" + TODAY + "').map((f) => f.name)");
  assert.deepEqual([...names], ["Hôm nay", "Quá 3 ngày", "Quá 1 ngày", "Còn 2 ngày"]);
});

test("BR-07: khối lượng lưu bằng g, hiển thị theo đơn vị của món", () => {
  const app = setup();
  const food = app.addFood({ name: "Thịt bò", group: "Thịt", quantityText: "1,5", unit: "kg" });
  assert.equal(food.quantity, 1500);
  assert.equal(app.run("formatQuantity(1500, 'kg')"), "1,5 kg");
  assert.equal(app.run("formatQuantity(1234.5, 'kg')"), "1,23 kg");
});

test("FR-06/BR-03: ghi nhận đã dùng trừ đúng tồn kho, kể cả khác đơn vị cùng loại", () => {
  const app = setup();
  const food = app.addFood({ name: "Thịt bò", group: "Thịt", quantityText: "1,5", unit: "kg" });
  app.addTransaction(food, { quantityText: "300", unit: "g" });
  assert.equal(food.quantity, 1200);
  app.addTransaction(food, { quantityText: "0,2", unit: "kg" });
  assert.equal(food.quantity, 1000);
  assert.equal(app.run("data.counters.usedCount"), 2);
});

test("BR-03: số lượng giao dịch phải > 0, không vượt tồn, không ở tương lai", () => {
  const app = setup();
  const food = app.addFood({ quantityText: "2" });
  app.context.food = food;
  const check = (fields) => {
    app.context.values = Object.assign({
      type: "used", quantityText: "1", unit: "hộp", date: TODAY, reason: "", reasonNote: "",
    }, fields);
    return app.run("validateTransactionForm(food, values, '" + TODAY + "')");
  };
  assert.deepEqual(Object.keys(check({})), []);
  assert.ok(check({ quantityText: "0" }).quantity);
  assert.ok(check({ quantityText: "-1" }).quantity);
  assert.ok(check({ quantityText: "abc" }).quantity);
  assert.match(check({ quantityText: "3" }).quantity, /Chỉ còn 2 hộp/);
  assert.ok(check({ quantityText: "1,234" }).quantity);
  assert.ok(check({ date: "2026-12-25" }).date);
  assert.deepEqual(Object.keys(check({ date: "2026-12-01" })), []);
  assert.ok(check({ unit: "kg" }).unit, "hộp không đổi được sang kg");
});

test("FR-07/BR-04: bỏ đi bắt buộc có lý do", () => {
  const app = setup();
  const food = app.addFood({});
  app.context.food = food;
  app.context.values = { type: "discarded", quantityText: "1", unit: "hộp", date: TODAY, reason: "", reasonNote: "" };
  assert.ok(app.run("validateTransactionForm(food, values, '" + TODAY + "')").reason);
  app.context.values.reason = "other";
  assert.equal(app.run("Object.keys(validateTransactionForm(food, values, '" + TODAY + "')).length"), 0);
});

test("Q11: tồn kho về 0 thì món chuyển sang Đã hết", () => {
  const app = setup();
  const food = app.addFood({ quantityText: "2" });
  app.addTransaction(food, { quantityText: "2", type: "discarded", reason: "spoiled" });
  assert.equal(food.quantity, 0);
  assert.equal(app.run("getFoodsInStock(data).length"), 0);
  assert.equal(app.run("getOutOfStockFoods(data).length"), 1);
});

test("UD-05: xóa giao dịch cộng trả tồn kho; món đã xóa thì không cộng", () => {
  const app = setup();
  const food = app.addFood({ quantityText: "2" });
  const transaction = app.addTransaction(food, { quantityText: "1,5" });
  assert.equal(food.quantity, 0.5);
  assert.equal(app.run("deleteTransaction(data, '" + transaction.id + "', '" + TODAY + "')"), true);
  assert.equal(food.quantity, 2);
  assert.equal(app.run("data.transactions.length"), 0);

  const other = app.addFood({ name: "Rau" });
  const second = app.addTransaction(other, {});
  app.run("deleteFood(data, '" + other.id + "')");
  assert.equal(app.run("data.transactions.length"), 1, "UD-04: xóa món không xóa giao dịch");
  assert.equal(app.run("deleteTransaction(data, '" + second.id + "', '" + TODAY + "')"), false);
});

test("FR-01: kiểm tra biểu mẫu thêm thực phẩm", () => {
  const app = setup();
  const check = (fields, mode) => {
    app.context.values = Object.assign({
      name: "Sữa", group: "Sữa & chế phẩm", quantityText: "1", unit: "hộp",
      priorityDate: "", purchaseDate: "", location: "", note: "",
    }, fields);
    return app.run("validateFoodForm(values, '" + (mode || "add") + "')");
  };
  assert.deepEqual(Object.keys(check({})), []);
  assert.ok(check({ name: "   " }).name);
  assert.ok(check({ group: "" }).group);
  assert.ok(check({ unit: "tấn" }).unit);
  assert.ok(check({ quantityText: "0" }).quantity, "thêm mới phải > 0");
  assert.deepEqual(Object.keys(check({ quantityText: "0" }, "edit")), [], "sửa cho phép 0");
  assert.ok(check({ quantityText: "1.555" }).quantity);
  assert.deepEqual(Object.keys(check({ quantityText: "0,25" })), []);
});

test("BR-05: báo cáo đếm số lần, số lượng tách theo đơn vị", () => {
  const app = setup();
  const meat = app.addFood({ name: "Thịt", group: "Thịt", quantityText: "2", unit: "kg" });
  const eggs = app.addFood({ name: "Trứng", group: "Trứng", quantityText: "10", unit: "quả" });
  const milk = app.addFood({ name: "Sữa", quantityText: "1", unit: "lít" });
  app.addTransaction(meat, { type: "discarded", quantityText: "700", unit: "g", reason: "spoiled" });
  app.addTransaction(meat, { type: "discarded", quantityText: "0,5", unit: "kg", reason: "expired" });
  app.addTransaction(eggs, { type: "discarded", quantityText: "3", reason: "spoiled" });
  app.addTransaction(milk, { type: "discarded", quantityText: "500", unit: "ml", reason: "too-much" });
  app.addTransaction(eggs, { type: "used", quantityText: "2", date: "2026-12-01" });

  const all = "getTransactionsInRange(data, '2026-12-18', '" + TODAY + "')";
  assert.deepEqual({ ...app.run("countByType(" + all + ")") }, { used: 0, discarded: 4 });
  assert.deepEqual([...app.run("sumQuantitiesByUnit(" + all + ", 'discarded')")], ["1,2 kg", "3 quả", "500 ml"]);
  assert.deepEqual([...app.run("getMostDiscardedGroups(" + all + ")")], ["Thịt"]);
  const reasons = app.run("countDiscardedByReason(" + all + ").map((r) => r.name + ':' + r.count)");
  assert.deepEqual([...reasons], ["Hư hỏng:2", "Mua quá nhiều:1", "Quá ngày ưu tiên:1"]);
});

test("Biểu đồ: chia cột theo tuần và tháng, đếm đúng", () => {
  const app = setup();
  const food = app.addFood({ quantityText: "10" });
  app.addTransaction(food, { date: "2026-12-24" });
  app.addTransaction(food, { date: "2026-12-21" });
  app.addTransaction(food, { date: "2026-12-20", type: "discarded", reason: "spoiled" });
  app.addTransaction(food, { date: "2026-11-30" });
  const weeks = app.run("buildChartBuckets(data, '2026-11-27', '2026-12-24', 'week')");
  assert.equal(weeks.length, 5);
  assert.equal(weeks[0].start, "2026-11-27");
  assert.equal(weeks[weeks.length - 1].start, "2026-12-21");
  assert.equal(weeks[weeks.length - 1].used, 2);
  assert.equal(weeks[weeks.length - 2].discarded, 1);
  const months = app.run("buildChartBuckets(data, '2026-11-27', '2026-12-24', 'month')");
  assert.deepEqual([...months.map((m) => m.label + ":" + m.used)], ["T11:1", "T12:2"]);
});

test("Khoảng thời gian: 7 ngày, 30 ngày, tháng này, biểu đồ 4 tuần", () => {
  const app = setup();
  const range = (code) => {
    const r = app.run(code);
    return r.start + ".." + r.end;
  };
  assert.equal(range("getPeriodRange('7d', '" + TODAY + "')"), "2026-12-18.." + TODAY);
  assert.equal(range("getPeriodRange('30d', '" + TODAY + "')"), "2026-11-25.." + TODAY);
  assert.equal(range("getPeriodRange('month', '" + TODAY + "')"), "2026-12-01.." + TODAY);
  // 24/12/2026 là thứ Năm; tuần bắt đầu thứ Hai 21/12, lùi 3 tuần là 30/11
  assert.equal(range("getChartRange('week', '" + TODAY + "')"), "2026-11-30.." + TODAY);
  assert.equal(range("getChartRange('month', '" + TODAY + "')"), "2026-07-01.." + TODAY);
});

test("FR-10: dữ liệu còn sau khi lưu và đọc lại", () => {
  const app = setup();
  app.run("appData = createEmptyData();");
  app.run("addFood(appData, { name: 'Táo', group: 'Trái cây', quantityText: '1', unit: 'kg', priorityDate: '', purchaseDate: '', location: '', note: '' }, '" + TODAY + "')");
  assert.equal(app.run("saveData()"), true);
  app.run("appData = createEmptyData(); loadData();");
  assert.equal(app.run("appData.foods[0].name"), "Táo");
  assert.equal(app.run("storageProblem"), null);
});

test("FR-10: dữ liệu hỏng thì báo lỗi đọc và không ghi đè", () => {
  const app = setup();
  app.run("localStorage.setItem(STORAGE_KEY, '{hỏng');");
  app.run("loadData();");
  assert.equal(app.run("storageProblem"), "read-error");
  assert.equal(app.run("saveData()"), false);
  assert.equal(app.run("localStorage.getItem(STORAGE_KEY)"), "{hỏng");
});

test("FR-16: sao lưu rồi khôi phục giữ nguyên dữ liệu; tệp sai bị từ chối", () => {
  const app = setup();
  app.run("var sample = createSampleData('" + TODAY + "');");
  const text = app.run("JSON.stringify(createBackup(sample, '" + TODAY + "'))");
  app.context.text = text;
  const result = app.run("parseBackupText(text)");
  assert.equal(result.ok, true);
  assert.equal(result.exportedAt, TODAY);
  assert.equal(result.data.foods.length, app.run("sample.foods.length"));
  assert.equal(result.data.transactions.length, app.run("sample.transactions.length"));

  const bad = [
    "không phải json",
    JSON.stringify({ app: "Khác", data: {} }),
    text.replace('"quantity":', '"quantity":-'),
    text.replace('"type":"used"', '"type":"stolen"'),
  ];
  for (const badText of bad) {
    app.context.text = badText;
    assert.equal(app.run("parseBackupText(text).ok"), false, badText.slice(0, 40));
  }
});

test("FR-14: dữ liệu mẫu có đủ 6 trạng thái và tồn kho hợp lệ", () => {
  const app = setup();
  app.run("var sample = createSampleData('" + TODAY + "');");
  const keys = app.run("sample.foods.map((f) => getStatusKey(getDaysLeft(f, '" + TODAY + "')))");
  for (const key of ["overdue", "today", "soon", "upcoming", "plenty", "untracked"]) {
    assert.ok(keys.includes(key), "thiếu trạng thái " + key);
  }
  assert.ok(app.run("sample.foods.every((f) => f.quantity > 0)"));
  assert.equal(app.run("validateAppData(sample).ok"), true);
});
