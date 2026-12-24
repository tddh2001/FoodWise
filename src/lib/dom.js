// Các hàm nhỏ giúp tạo phần tử giao diện.
// Chữ luôn được gán bằng textContent (không dùng innerHTML) để tránh chèn mã (CLAUDE.md §9).

// Tạo một phần tử HTML.
// props: { class: "...", text: "...", onclick: hàm, ...các thuộc tính khác }
// children: các phần tử con hoặc chuỗi chữ
function el(tag, props, ...children) {
  const element = document.createElement(tag);
  const options = props || {};
  for (const name in options) {
    const value = options[name];
    if (value === null || value === undefined || value === false) {
      continue;
    }
    if (name === "class") {
      element.className = value;
    } else if (name === "text") {
      element.textContent = value;
    } else if (name.startsWith("on")) {
      element.addEventListener(name.slice(2), value);
    } else if (value === true) {
      element.setAttribute(name, "");
    } else {
      element.setAttribute(name, value);
    }
  }
  appendChildren(element, children);
  return element;
}

// Gắn các con vào phần tử. Bỏ qua giá trị rỗng để viết điều kiện cho gọn.
function appendChildren(element, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    if (Array.isArray(child)) {
      appendChildren(element, child);
    } else if (typeof child === "string" || typeof child === "number") {
      element.appendChild(document.createTextNode(String(child)));
    } else {
      element.appendChild(child);
    }
  }
}

// Tạo biểu tượng SVG. Biểu tượng chỉ để trang trí nên được ẩn khỏi trình đọc màn hình.
function icon(name) {
  const svgNamespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("viewBox", "0 -960 960 960");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS(svgNamespace, "path");
  path.setAttribute("d", ICON_PATHS[name]);
  svg.appendChild(path);
  return svg;
}

// Nút có biểu tượng và chữ
function button(text, iconName, props) {
  const options = Object.assign({ type: "button" }, props);
  return el("button", options, iconName ? icon(iconName) : null, el("span", { text: text }));
}

// Đường dẫn trông như nút.
// fullName (không bắt buộc) là tên đầy đủ cho trình đọc màn hình, ví dụ "Dùng Sữa tươi".
function linkButton(text, iconName, href, className, fullName) {
  return el("a", { href: href, class: className, "aria-label": fullName }, iconName ? icon(iconName) : null, el("span", { text: text }));
}

// Xóa hết nội dung bên trong một phần tử
function clearElement(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

// Tạo mã riêng cho thẻ label và ô nhập
let nextFieldNumber = 1;
function newFieldId(prefix) {
  nextFieldNumber = nextFieldNumber + 1;
  return prefix + "-" + nextFieldNumber;
}
