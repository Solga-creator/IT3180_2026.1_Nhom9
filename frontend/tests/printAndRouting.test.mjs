import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(__dirname, "../src");

test("Task 4 @media print: isolates open printable-doc modal and hides non-printable modals", () => {
  const css = fs.readFileSync(path.join(srcRoot, "styles/global.css"), "utf8");
  const printBlockIndex = css.indexOf("@media print");
  assert.ok(printBlockIndex !== -1, "global.css must have @media print block");
  const printBlock = css.slice(printBlockIndex);

  assert.match(
    printBlock,
    /body:has\(\s*dialog\.financial-modal\[open\]\s+\.printable-doc\s*\)\s*>\s*\*:not\(\s*dialog\.financial-modal\[open\]\s*\)/,
    "must hide background body children (e.g. #root) when a printable-doc dialog is open",
  );
  assert.match(
    printBlock,
    /dialog\.financial-modal\[open\]:not\(:has\(\s*\.printable-doc\s*\)\)/,
    "must hide open financial modals that do not contain a .printable-doc",
  );
});

test("Task 4 Routing: RequireAuth redirects mustChangePassword users to /profile", () => {
  const appSource = fs.readFileSync(path.join(srcRoot, "App.jsx"), "utf8");
  assert.match(
    appSource,
    /import\s*\{[^}]*\buseLocation\b[^}]*\}\s*from\s*["']react-router-dom["']/,
    "App.jsx must import useLocation from react-router-dom",
  );

  const requireAuthMatch = appSource.match(
    /function\s+RequireAuth\s*\([^)]*\)\s*\{[\s\S]*?\n\}/,
  );
  assert.ok(requireAuthMatch, "RequireAuth component must exist in App.jsx");
  const body = requireAuthMatch[0];
  assert.match(body, /useLocation\s*\(\s*\)/);
  assert.match(
    body,
    /user\.mustChangePassword[\s\S]*?location\.pathname\s*!==\s*["']\/profile["'][\s\S]*?<Navigate\s+to=["']\/profile["']\s+replace\s*\/>/,
    "RequireAuth must redirect mustChangePassword users to /profile when on another route",
  );
});

test("Task 4 ProfilePage: hides contact info form while user.mustChangePassword is true", () => {
  const profileSource = fs.readFileSync(
    path.join(srcRoot, "pages/ProfilePage.jsx"),
    "utf8",
  );
  assert.match(
    profileSource,
    /!isResident\s*&&\s*!user\.mustChangePassword/,
    "ProfilePage must gate the contact-info form on !isResident && !user.mustChangePassword",
  );
});

test("Task 4 AppLayout: clicking sidebar NavLink closes mobile drawer even on active route", () => {
  const layoutSource = fs.readFileSync(
    path.join(srcRoot, "layouts/AppLayout.jsx"),
    "utf8",
  );
  const navBlockMatch = layoutSource.match(
    /<nav\s+className="sidebar-nav">[\s\S]*?<\/nav>/,
  );
  assert.ok(navBlockMatch, "sidebar-nav block must exist in AppLayout.jsx");
  assert.match(
    navBlockMatch[0],
    /<NavLink[\s\S]*?onClick=\{\(\)\s*=>\s*setOpenedAtRoute\(null\)\}/,
    "sidebar NavLink items must call setOpenedAtRoute(null) onClick",
  );
});
