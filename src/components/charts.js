// Biểu đồ tự vẽ bằng CSS, không dùng thư viện (NFR-01, design-spec §11).
// Chiều dài mỗi thanh tính bằng phần trăm, nên biểu đồ tự giãn theo chiều ngang màn hình.

// Thanh ngang: tên · thanh · số lần, xếp từ nhiều đến ít. items: [{ name, count }]
function horizontalBars(items) {
  const maxCount = Math.max(1, ...items.map((item) => item.count));
  return el("ul", { class: "hbar-list" }, items.map((item) => {
    const fill = el("div", { class: "hbar-fill" });
    fill.style.width = (item.count / maxCount) * 100 + "%";
    return el("li", {},
      el("span", { text: item.name }),
      el("div", { class: "hbar-track", "aria-hidden": "true" }, fill),
      el("span", { class: "hbar-count", text: item.count + " lần" }),
    );
  }));
}
