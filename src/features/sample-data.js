// Dữ liệu mẫu để làm quen (FR-14). Chỉ cho nạp khi ứng dụng chưa có dữ liệu (UD-16).
// Ngày được tính lệch so với hôm nay, để lúc nào nạp cũng có đủ các trạng thái.

// [tên, nhóm, số lượng, đơn vị, hạn: số ngày so với hôm nay (null = không nhập), vị trí]
// Tất cả đều là đồ để trong tủ lạnh; tên khớp với nguyên liệu để có gợi ý món (trừ đồ "Dùng ngay")
const SAMPLE_FOODS = [
  ["Sữa tươi", "Sữa & chế phẩm", 2, "hộp", 0, "Ngăn mát"],
  ["Cà chua", "Rau củ", 0.5, "kg", -1, "Ngăn mát"],
  ["Thịt bò", "Thịt", 0.5, "kg", 1, "Ngăn đông"],
  ["Trứng gà", "Trứng", 6, "quả", 4, "Cửa tủ"],
  ["Táo", "Trái cây", 1.2, "kg", 9, "Ngăn mát"],
  ["Thịt heo xay", "Thịt", 0.3, "kg", null, "Ngăn đông"],
  ["Hành lá", "Rau củ", 1, "bó", 6, "Ngăn mát"],
  ["Sữa chua", "Dùng ngay", 4, "hộp", 2, "Ngăn mát"],
];

// [vị trí món trong SAMPLE_FOODS, loại, số lượng, đơn vị, số ngày trước hôm nay, lý do]
const SAMPLE_TRANSACTIONS = [
  [3, "used", 4, "quả", 2, ""],
  [4, "used", 300, "g", 5, ""],
  [1, "discarded", 0.2, "kg", 3, "spoiled"],
  [0, "used", 1, "hộp", 9, ""],
  [2, "discarded", 200, "g", 12, "too-much"],
  [5, "used", 0.2, "kg", 16, ""],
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
