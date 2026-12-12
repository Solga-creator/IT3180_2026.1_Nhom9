export function validateAccountIssue(
  usernameInput,
  fullNameInput,
  passwordInput,
) {
  const username = String(usernameInput || "").trim();
  const fullName = String(fullNameInput || "").trim();
  const password = String(passwordInput || "");

  if (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    return "Tên đăng nhập từ 3 ký tự, không dấu cách.";
  }
  if (username.length > 50) {
    return "Tên đăng nhập tối đa 50 ký tự.";
  }

  if (fullName.length < 2) {
    return "Nhập họ tên thành viên BQT.";
  }
  if (fullName.length > 120) {
    return "Họ tên tối đa 120 ký tự.";
  }

  if (password.length < 6) {
    return "Mật khẩu khởi tạo tối thiểu 6 ký tự.";
  }
  if (password.length > 72) {
    return "Mật khẩu khởi tạo tối đa 72 ký tự.";
  }
  return null;
}

export const ASSIGNABLE_STAFF_ROLES = [
  "ADMIN",
  "ACCOUNTANT",
  "TREASURER",
  "BQT",
];

export function validateAccountRole(roleInput) {
  const role = String(roleInput || "").trim();
  if (!ASSIGNABLE_STAFF_ROLES.includes(role)) {
    return "Vai trò tài khoản phải là ADMIN, ACCOUNTANT, TREASURER hoặc BQT.";
  }
  return null;
}

export function validateResidentAccount(usernameInput, passwordInput) {
  const username = String(usernameInput || "").trim();
  const password = String(passwordInput || "");

  if (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    return "Tên đăng nhập từ 3 ký tự, không dấu cách.";
  }
  if (username.length > 50) {
    return "Tên đăng nhập tối đa 50 ký tự.";
  }
  if (password.length < 6) {
    return "Mật khẩu khởi tạo tối thiểu 6 ký tự.";
  }
  if (password.length > 72) {
    return "Mật khẩu khởi tạo tối đa 72 ký tự.";
  }
  return null;
}
