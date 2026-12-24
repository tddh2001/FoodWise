// Dữ liệu mẫu để làm quen (FR-14). Chỉ cho nạp khi ứng dụng chưa có dữ liệu (UD-16).
// Ngày được tính lệch so với hôm nay, để lúc nào nạp cũng có đủ các trạng thái.

// [tên, nhóm, số lượng, đơn vị, hạn: số ngày so với hôm nay (null = không nhập), vị trí]
const SAMPLE_FOODS = [
  ["Sữa tươi", "Sữa & chế phẩm", 2, "hộp", 0, "Tủ lạnh"],
  ["Rau cải", "Rau củ", 1, "bó", -1, "Tủ lạnh"],
  ["Thịt bò", "Thịt", 0.5, "kg", 1, "Ngăn đông"],
  ["Trứng gà", "Trứng", 6, "quả", 4, "Kệ bếp"],
  ["Táo", "Trái cây", 1.2, "kg", 9, "Tủ lạnh"],
  ["Gạo", "Ngũ cốc & tinh bột", 5, "kg", null, "Kệ bếp"],
  ["Nước mắm", "Gia vị", 0.5, "lít", 120, "Kệ bếp"],
];

// [vị trí món trong SAMPLE_FOODS, loại, số lượng, đơn vị, số ngày trước hôm nay, lý do]
const SAMPLE_TRANSACTIONS = [
  [3, "used", 4, "quả", 2, ""],
  [4, "used", 300, "g", 5, ""],
  [1, "discarded", 1, "bó", 3, "spoiled"],
  [0, "used", 1, "hộp", 9, ""],
  [2, "discarded", 200, "g", 12, "too-much"],
  [5, "used", 1, "kg", 16, ""],
  [4, "discarded", 0.3, "kg", 20, "expired"],
];

function createSampleData(today) {
  const data = createEmptyData();
  for (const item of SAMPLE_FOODS) {
    addFood(data, {
      name: item[0],
      group: item[1],
      quantityText: String(item[2]),
      unit: item[3],
      priorityDate: item[4] === null ? "" : addDays(today, item[4]),
      purchaseDate: addDays(today, -3),
      location: item[5],
      note: "",
    }, today);
  }
  for (const item of SAMPLE_TRANSACTIONS) {
    const food = data.foods[item[0]];
    // Cộng trước rồi mới ghi nhận, để tồn kho sau cùng đúng bằng số trong SAMPLE_FOODS
    food.quantity = roundTwo(food.quantity + toBaseAmount(item[2], item[3]));
    addTransaction(data, food, {
      type: item[1],
      quantityText: String(item[2]),
      unit: item[3],
      date: addDays(today, -item[4]),
      reason: item[5],
      reasonNote: "",
    });
  }
  // Dữ liệu mẫu không tính vào số liệu thử nghiệm (FR-21)
  data.counters = { foodsAdded: 0, alertViews: 0, usedCount: 0, discardedCount: 0 };
  return data;
}
