import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getNavGroups } from "../src/layouts/navigation.js";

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

test("Task 1 CSS: defines .page-header, .page-header-title-row, .row-pick, .is-focused, flex meter track, and dark-mode print reset", () => {
  const css = fs.readFileSync(path.join(srcRoot, "styles/global.css"), "utf8");
  assert.match(css, /\.page-header\s*\{[\s\S]*?display:\s*flex;/, "must define flex .page-header");
  assert.match(
    css,
    /\.page-header-title-row\s*\{[\s\S]*?display:\s*flex;/,
    "must define flex .page-header-title-row",
  );
  assert.match(
    css,
    /\.row-pick\s*\{[\s\S]*?background:\s*transparent;/,
    "must define transparent button reset for .row-pick",
  );
  assert.match(
    css,
    /\.is-focused\b/,
    "must define focused row styling .is-focused",
  );
  assert.match(
    css,
    /\.analytics-meter-track[\s\S]*?display:\s*flex;/,
    ".analytics-meter-track must use display: flex so stacked segments stay side-by-side",
  );

  const printBlock = css.slice(css.indexOf("@media print"));
  assert.match(
    printBlock,
    /html\[data-theme="dark"\][\s\S]*?--bg-surface:\s*#ffffff/i,
    "@media print must reset dark theme --bg-surface to #ffffff",
  );
  assert.match(
    printBlock,
    /html\[data-theme="dark"\][\s\S]*?--text-primary:\s*#(000000|0f172a)/i,
    "@media print must reset dark theme --text-primary to dark ink",
  );
  assert.match(
    printBlock,
    /\.printable-doc[\s\S]*?color:\s*#000000/i,
    "@media print must enforce black text on .printable-doc",
  );
});

test("RBAC nav & routing: /resident-accounts is restricted to ADMIN and BQT", () => {
  const routesFor = (role) =>
    getNavGroups(role).flatMap((g) => g.items.map((i) => i.to));
  assert.ok(routesFor("ADMIN").includes("/resident-accounts"));
  assert.ok(routesFor("BQT").includes("/resident-accounts"));
  assert.ok(!routesFor("ACCOUNTANT").includes("/resident-accounts"));
  assert.ok(!routesFor("TREASURER").includes("/resident-accounts"));

  const appSource = fs.readFileSync(path.join(srcRoot, "App.jsx"), "utf8");
  assert.match(
    appSource,
    /path="\/resident-accounts"[\s\S]*?<RequireStaff\s+roles=\{\["ADMIN",\s*"BQT"\]\}>/,
    "/resident-accounts route must require ADMIN or BQT",
  );
});
