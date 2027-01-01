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

  it("falls back to localized Chinese message for unlocalized English and mixed EN/ZH server errors in zh-CN", () => {
    assert.equal(resolveLocalizedErrorMessage("Role cannot be downgraded.", zhFallback, "zh-CN"), zhFallback);
    assert.equal(resolveLocalizedErrorMessage({ detail: "Permission denied." }, zhFallback, "zh-CN"), zhFallback);
    assert.equal(resolveLocalizedErrorMessage(["Token already revoked"], zhFallback, "zh-CN"), zhFallback);
    // Mixed Chinese-English backend errors (e.g. Chinese entity name inside an English server error)
    assert.equal(resolveLocalizedErrorMessage('Project "测试项目" already exists', zhFallback, "zh-CN"), zhFallback);
    assert.equal(
      resolveLocalizedErrorMessage({ error: 'State "进行中" cannot be deleted.' }, zhFallback, "zh-CN"),
      zhFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ detail: 'Label "高优先级" already exists in this project.' }, zhFallback, "zh-CN"),
      zhFallback
    );
  });

  it("maps explicit known business error codes to localized messages across locales", () => {
    const knownErrorMessages = {
      PROJECT_NAME_ALREADY_EXIST: "项目名称已被使用。",
      LABEL_NAME_ALREADY_EXISTS: "标签名称已存在。",
    };

    assert.equal(
      resolveLocalizedErrorMessage(
        { error_code: "PROJECT_NAME_ALREADY_EXIST", error: 'Project "测试项目" already exists' },
        zhFallback,
        "zh-CN",
        { knownErrorMessages }
      ),
      "项目名称已被使用。"
    );
    assert.equal(
      resolveLocalizedErrorMessage({ error: ["LABEL_NAME_ALREADY_EXISTS"] }, zhFallback, "zh-CN", {
        knownErrorMessages,
      }),
      "标签名称已存在。"
    );
    assert.equal(
      resolveLocalizedErrorMessage(
        { code: "PROJECT_NAME_ALREADY_EXIST", message: "Duplicate project" },
        enFallback,
        "en",
        { knownErrorMessages: { PROJECT_NAME_ALREADY_EXIST: "Project name is already taken." } }
      ),
      "Project name is already taken."
    );
  });

  it("blocks sensitive tokens, credentials, and raw stack traces in all locales", () => {
    assert.equal(
      resolveLocalizedErrorMessage("Invalid Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig", enFallback, "en"),
      enFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ error: "Token plane_api_1234567890abcdef is invalid" }, enFallback, "en"),
      enFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ message: "secret_key=super-secret-value" }, zhFallback, "zh-CN"),
      zhFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage("Traceback (most recent call last):\n  File app.py", enFallback, "en"),
      enFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage("<html><body>502 Bad Gateway</body></html>", enFallback, "en"),
      enFallback
    );
  });

  it("ignores prototype properties and non-string/blank values in knownErrorMessages", () => {
    const knownErrorMessages = {
      PROJECT_NAME_ALREADY_EXIST: "项目名称已被使用。",
      BLANK_MESSAGE: "   ",
      EMPTY_MESSAGE: "",
      NON_STRING: 123 as unknown as string,
    };

    // Prototype keys must never return functions or objects
    assert.equal(resolveLocalizedErrorMessage("constructor", zhFallback, "zh-CN", { knownErrorMessages }), zhFallback);
    assert.equal(resolveLocalizedErrorMessage("constructor", enFallback, "en", { knownErrorMessages }), "constructor");
    assert.equal(
      resolveLocalizedErrorMessage({ error_code: "constructor" }, zhFallback, "zh-CN", { knownErrorMessages }),
      zhFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ error_code: "constructor" }, enFallback, "en", { knownErrorMessages }),
      enFallback
    );
    assert.equal(resolveLocalizedErrorMessage("__proto__", zhFallback, "zh-CN", { knownErrorMessages }), zhFallback);
    assert.equal(resolveLocalizedErrorMessage("__proto__", enFallback, "en", { knownErrorMessages }), "__proto__");
    assert.equal(
      resolveLocalizedErrorMessage({ code: "__proto__" }, zhFallback, "zh-CN", { knownErrorMessages }),
      zhFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ code: "__proto__" }, enFallback, "en", { knownErrorMessages }),
      enFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage(
        { error_code: "toString", error: 'Project "测试项目" already exists' },
        zhFallback,
        "zh-CN",
        {
          knownErrorMessages,
        }
      ),
      zhFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ reason: "valueOf" }, enFallback, "en", { knownErrorMessages }),
      enFallback
    );

    // Blank, empty, or non-string own values must fall back instead of matching
    assert.equal(
      resolveLocalizedErrorMessage({ error_code: "BLANK_MESSAGE" }, zhFallback, "zh-CN", { knownErrorMessages }),
      zhFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ error_code: "EMPTY_MESSAGE" }, enFallback, "en", { knownErrorMessages }),
      enFallback
    );
    assert.equal(
      resolveLocalizedErrorMessage({ error_code: "NON_STRING" }, zhFallback, "zh-CN", { knownErrorMessages }),
      zhFallback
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
