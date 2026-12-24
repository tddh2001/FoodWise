// Thống kê cho Tổng quan và Báo cáo (FR-08, FR-09, BR-05).
// Chỉ số tổng hợp ĐẾM SỐ LẦN GHI NHẬN, không cộng số lượng khác đơn vị.

// Các lựa chọn khoảng thời gian nhanh
const PERIOD_OPTIONS = [
  { key: "7d", label: "7 ngày" },
  { key: "30d", label: "30 ngày" },
  { key: "month", label: "Tháng này" },
];

// Khoảng thời gian kết thúc hôm nay (tính cả hôm nay)
function getPeriodRange(periodKey, today) {
  if (periodKey === "month") {
    return { start: startOfMonth(today), end: today };
  }
  const days = periodKey === "30d" ? 30 : 7;
  return { start: addDays(today, -(days - 1)), end: today };
}

// Khoảng thời gian của biểu đồ trên Tổng quan:
// theo tuần là 4 tuần gần nhất, theo tháng là 6 tháng gần nhất
function getChartRange(mode, today) {
  if (mode === "month") {
    return { start: addMonths(startOfMonth(today), -5), end: today };
  }
  return { start: addDays(startOfWeek(today), -21), end: today };
}

// Giao dịch có ngày nằm trong khoảng [start, end]
function getTransactionsInRange(data, start, end) {
  return data.transactions.filter((item) => item.date >= start && item.date <= end);
}

// Đếm số lần dùng và số lần bỏ
function countByType(transactions) {
  let used = 0;
  let discarded = 0;
  for (const item of transactions) {
    if (item.type === "used") {
      used = used + 1;
    } else {
      discarded = discarded + 1;
    }
  }
  return { used: used, discarded: discarded };
}

// Đếm số lần bỏ theo một trường (nhóm hoặc lý do), xếp từ nhiều đến ít
function countDiscardedBy(transactions, getName) {
  const counts = {};
  for (const item of transactions) {
    if (item.type !== "discarded") {
      continue;
    }
    const name = getName(item);
    counts[name] = (counts[name] || 0) + 1;
  }
  return Object.keys(counts)
    .map((name) => ({ name: name, count: counts[name] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
}

function countDiscardedByGroup(transactions) {
  return countDiscardedBy(transactions, (item) => item.foodGroup);
}

function countDiscardedByReason(transactions) {
  return countDiscardedBy(transactions, (item) => getReasonLabel(item.reason));
}

// Các nhóm có số lần bỏ nhiều nhất (có thể nhiều nhóm bằng nhau)
function getMostDiscardedGroups(transactions) {
  const list = countDiscardedByGroup(transactions);
  if (list.length === 0) {
    return [];
  }
  return list.filter((item) => item.count === list[0].count).map((item) => item.name);
}

// Cộng số lượng, tách riêng theo từng loại đơn vị (BR-05).
// g và kg được cộng chung; ml và lít được cộng chung; quả, hộp... để riêng.
// Trả về danh sách chữ, ví dụ ["1,2 kg", "3 quả"].
function sumQuantitiesByUnit(transactions, type) {
  const totals = {};
  const order = [];
  for (const item of transactions) {
    if (item.type !== type) {
      continue;
    }
    const kind = getUnitKind(item.unit);
    if (!(kind in totals)) {
      totals[kind] = 0;
      order.push(kind);
    }
    totals[kind] = roundTwo(totals[kind] + item.quantity);
  }
  return order.map((kind) => formatTotal(kind, totals[kind]));
}

// Số lượng của từng món (theo tên món lúc ghi nhận), mỗi món tách theo loại đơn vị.
// Trả về [{ name: "Cà chua", parts: ["200 g"] }], xếp theo tên món.
function sumQuantitiesByFood(transactions, type) {
  const byName = {};
  for (const item of transactions) {
    if (item.type !== type) {
      continue;
    }
    if (!byName[item.foodName]) {
      byName[item.foodName] = [];
    }
    byName[item.foodName].push(item);
  }
  return Object.keys(byName)
    .sort((a, b) => a.localeCompare(b, "vi"))
    .map((name) => ({ name: name, parts: sumQuantitiesByUnit(byName[name], type) }));
}

// Chọn đơn vị hiển thị cho tổng: từ 1000 g trở lên thì đổi sang kg (lít cũng vậy)
function formatTotal(kind, baseAmount) {
  if (kind === "weight") {
    return formatQuantity(baseAmount, baseAmount >= 1000 ? "kg" : "g");
  }
  if (kind === "volume") {
    return formatQuantity(baseAmount, baseAmount >= 1000 ? "lít" : "ml");
  }
  return formatQuantity(baseAmount, kind);
}

// Chia khoảng thời gian thành các cột theo tuần (bắt đầu thứ Hai) hoặc theo tháng,
// rồi đếm số lần dùng và bỏ trong từng cột.
function buildChartBuckets(data, start, end, mode) {
  const buckets = [];
  let bucketStart = mode === "month" ? startOfMonth(start) : startOfWeek(start);
  while (bucketStart <= end) {
    const nextStart = mode === "month" ? addMonths(bucketStart, 1) : addDays(bucketStart, 7);
    // Cột đầu và cột cuối được cắt cho vừa khoảng thời gian đã chọn
    const from = bucketStart < start ? start : bucketStart;
    const lastDay = addDays(nextStart, -1);
    const to = lastDay > end ? end : lastDay;
    const counts = countByType(getTransactionsInRange(data, from, to));
    buckets.push({
      label: mode === "month" ? "T" + Number(from.slice(5, 7)) : formatShortDate(from),
      start: from,
      end: to,
      used: counts.used,
      discarded: counts.discarded,
    });
    bucketStart = nextStart;
  }
  return buckets;
}
