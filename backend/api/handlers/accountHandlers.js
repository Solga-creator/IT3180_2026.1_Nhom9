import {
  assignAccountRole,
  getAccounts as listAccounts,
  issueAccount as createAccount,
  removeAccount as deleteAccount,
  resetStaffPassword as resetPassword,
} from "../../services/accountService.js";

export async function issueAccount(req, res) {
  const user = await createAccount(req.body, req.user || null);
  return res.status(201).json({
    success: true,
    user,
  });
}

export async function getAccounts(_req, res) {
  const users = await listAccounts();
  return res.json({
    success: true,
    users,
  });
}

export async function removeAccount(req, res) {
  const username = await deleteAccount(req.params.id, req.user.id);
  return res.json({
    success: true,
    username,
  });
}

export async function resetStaffPassword(req, res) {
  const result = await resetPassword(
    req.params.id,
    req.body?.newPassword,
    req.user || null,
  );
  res.set("Cache-Control", "no-store");
  return res.json({
    success: true,
    ...result,
  });
}

export async function updateAccountRole(req, res) {
  const user = await assignAccountRole(
    req.params.id,
    req.body?.role,
    req.user.id,
  );
  return res.json({
    success: true,
    user,
  });
}
