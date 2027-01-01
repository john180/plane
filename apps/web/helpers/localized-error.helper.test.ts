/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveLocalizedErrorMessage } from "./localized-error.helper";

describe("resolveLocalizedErrorMessage", () => {
  const zhFallback = "操作失败，请重试。";
  const enFallback = "Something went wrong. Please try again.";

  it("preserves raw English server errors when locale is en", () => {
    assert.equal(
      resolveLocalizedErrorMessage("Role cannot be downgraded.", enFallback, "en"),
      "Role cannot be downgraded."
    );
    assert.equal(
      resolveLocalizedErrorMessage({ error: "Project cannot be archived." }, enFallback, "en"),
      "Project cannot be archived."
    );
    assert.equal(resolveLocalizedErrorMessage(["Invalid token"], enFallback, "en"), "Invalid token");
  });

  it("falls back to localized Chinese message for unlocalized English server errors in zh-CN", () => {
    assert.equal(resolveLocalizedErrorMessage("Role cannot be downgraded.", zhFallback, "zh-CN"), zhFallback);
    assert.equal(resolveLocalizedErrorMessage({ detail: "Permission denied." }, zhFallback, "zh-CN"), zhFallback);
    assert.equal(resolveLocalizedErrorMessage(["Token already revoked"], zhFallback, "zh-CN"), zhFallback);
  });

  it("preserves server errors that already contain Chinese text in zh-CN", () => {
    assert.equal(
      resolveLocalizedErrorMessage("该状态已存在，请更换名称。", zhFallback, "zh-CN"),
      "该状态已存在，请更换名称。"
    );
    assert.equal(
      resolveLocalizedErrorMessage({ message: "文件大小不能超过 5 MB。" }, zhFallback, "zh-CN"),
      "文件大小不能超过 5 MB。"
    );
  });

  it("returns fallback for empty, null, undefined, or unrecognized payloads", () => {
    assert.equal(resolveLocalizedErrorMessage("", zhFallback, "zh-CN"), zhFallback);
    assert.equal(resolveLocalizedErrorMessage("   ", enFallback, "en"), enFallback);
    assert.equal(resolveLocalizedErrorMessage(null, zhFallback, "zh-CN"), zhFallback);
    assert.equal(resolveLocalizedErrorMessage(undefined, enFallback, "en"), enFallback);
    assert.equal(resolveLocalizedErrorMessage({}, zhFallback, "zh-CN"), zhFallback);
  });
});
