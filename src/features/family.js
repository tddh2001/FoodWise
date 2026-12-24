// Thành viên gia đình, khẩu vị, dị ứng và số người ăn.
// Chỉ lưu tên gọi và các ô đã tick, không lưu tên thật hay bệnh; dữ liệu chỉ nằm trên máy.

const MEMBER_NAME_MAX_LENGTH = 30;
const MIN_SERVINGS = 1;
const MAX_SERVINGS = 12;

function findMember(data, memberId) {
  return data.members.find((member) => member.id === memberId) || null;
}

// Kiểm tra biểu mẫu thành viên. values: { name, avoid: [...] }
function validateMemberForm(values) {
  const errors = {};
  const name = values.name.trim();
  if (name === "") {
    errors.name = "Hãy nhập tên gọi, ví dụ: Mẹ, Bé Na.";
  } else if (name.length > MEMBER_NAME_MAX_LENGTH) {
    errors.name = "Tên gọi chỉ dài tối đa " + MEMBER_NAME_MAX_LENGTH + " ký tự.";
  }
  return errors;
}

function addMember(data, values) {
  const member = { id: createId("member"), name: values.name.trim(), avoid: values.avoid.slice() };
  data.members.push(member);
  return member;
}

function updateMember(data, memberId, values) {
  const member = findMember(data, memberId);
  member.name = values.name.trim();
  member.avoid = values.avoid.slice();
  return member;
}

function deleteMember(data, memberId) {
  data.members = data.members.filter((member) => member.id !== memberId);
}

// Đổi số người ăn, giữ trong khoảng 1–12
function setServings(data, servings) {
  data.servings = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(servings)));
}

// Đánh dấu / bỏ đánh dấu món cả nhà thích
function toggleFavorite(data, recipeId) {
  if (data.favorites.includes(recipeId)) {
    data.favorites = data.favorites.filter((id) => id !== recipeId);
  } else {
    data.favorites.push(recipeId);
  }
}

function isFavorite(data, recipeId) {
  return data.favorites.includes(recipeId);
}
