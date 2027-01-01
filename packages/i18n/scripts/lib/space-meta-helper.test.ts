/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { describe, expect, it } from "vitest";
import { parseAcceptLanguageHeader, resolveRequestLocale } from "../../../../apps/space/helpers/meta.helper";
import { getSpaceMeta } from "../../src/core/space-meta";

describe("apps/space SSR Accept-Language parsing and request isolation", () => {
  it("parses valid Accept-Language entries sorted by descending q-value and preserves tie order", () => {
    expect(parseAcceptLanguageHeader(null)).toEqual([]);
    expect(parseAcceptLanguageHeader(undefined)).toEqual([]);
    expect(parseAcceptLanguageHeader("")).toEqual([]);
    expect(parseAcceptLanguageHeader("zh-CN,zh;q=0.9,en;q=0.8")).toEqual(["zh-CN", "zh", "en"]);
    expect(parseAcceptLanguageHeader("en;q=0.5, zh-CN;q=0.9")).toEqual(["zh-CN", "en"]);
    expect(parseAcceptLanguageHeader("zh-CN;Q=0.9, en;q=0.8")).toEqual(["zh-CN", "en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=1.0, en;q=0.9")).toEqual(["zh-CN", "en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=1.000, en;q=0.999")).toEqual(["zh-CN", "en"]);
    expect(parseAcceptLanguageHeader("en;q=0.5, zh-CN;q=0.555")).toEqual(["zh-CN", "en"]);
    expect(parseAcceptLanguageHeader("en;q=0.8, zh-CN;q=0.8")).toEqual(["en", "zh-CN"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=0.8, en;q=0.8")).toEqual(["zh-CN", "en"]);
    expect(parseAcceptLanguageHeader(";;;, zh-CN;q=0.7")).toEqual(["zh-CN"]);
  });

  it("rejects q=0, missing equals, missing value, >3 decimals, non-numeric/out-of-range q, duplicate/non-q params, and wildcard tags", () => {
    // q=0 / q=0.0 / q=0.000
    expect(parseAcceptLanguageHeader("zh-CN;q=0, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=0.0, zh;q=0.000, en;q=0.1")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("en;q=0, zh-CN;q=0.4")).toEqual(["zh-CN"]);

    // missing equals, missing value, and trailing semicolon
    expect(parseAcceptLanguageHeader("zh;q, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=, zh;q= , en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;, en;q=0.5")).toEqual(["en"]);

    // more than 3 decimal places
    expect(parseAcceptLanguageHeader("zh-CN;q=0.5555, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=1.0000, zh;q=0.0001, en;q=0.5")).toEqual(["en"]);

    // non-numeric q
    expect(parseAcceptLanguageHeader("zh-CN;q=abc, zh;q=NaN, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=Infinity, en;q=0.5")).toEqual(["en"]);

    // out of [0, 1] range
    expect(parseAcceptLanguageHeader("zh-CN;q=1.5, zh;q=1.001, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=-0.5, zh;q=+0.5, en;q=0.5")).toEqual(["en"]);

    // illegal suffixes & scientific notation
    expect(parseAcceptLanguageHeader("zh-CN;q=0.9abc, zh;q=0.8px, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=1e-1, zh;q=.8, zh-Hans;q=0., en;q=0.5")).toEqual(["en"]);

    // duplicate q parameters, extra/non-q parameters & wildcard
    expect(parseAcceptLanguageHeader("zh-CN;q=0.9;q=0.1, *;q=0.9, en;q=0.5")).toEqual(["en"]);
    expect(parseAcceptLanguageHeader("zh-CN;q=0.9;, zh;foo=bar, zh-Hans;foo=bar;q=0.9, en;q=0.5")).toEqual(["en"]);

    // end-to-end locale resolution rejects malformed preferred zh entries
    expect(
      resolveRequestLocale(
        new Request("https://space.plane.so/", {
          headers: { "accept-language": "zh;q, en;q=0.5" },
        })
      )
    ).toBe("en");
    expect(
      resolveRequestLocale(
        new Request("https://space.plane.so/", {
          headers: { "accept-language": "zh-CN;q=0.5555, en;q=0.5" },
        })
      )
    ).toBe("en");
    expect(
      resolveRequestLocale(
        new Request("https://space.plane.so/", {
          headers: { "accept-language": "zh-CN;q=0.555, en;q=0.5" },
        })
      )
    ).toBe("zh-CN");
  });

  it("resolves locale per request independently without leaking state across SSR requests", async () => {
    const zhRequest = new Request("https://space.plane.so/", {
      headers: { "accept-language": "zh-CN,zh;q=0.9,en;q=0.8" },
    });
    const enRequest = new Request("https://space.plane.so/", {
      headers: { "accept-language": "en-US,en;q=0.9" },
    });
    const invalidQZhRequest = new Request("https://space.plane.so/", {
      headers: { "accept-language": "zh-CN;q=1.5, zh;q=0.8foo, zh-Hans;q=0, en;q=0.5" },
    });
    const emptyRequest = new Request("https://space.plane.so/");

    const [zhLocale, enLocale, invalidQLocale, emptyLocale, zhLocaleAgain] = await Promise.all([
      Promise.resolve().then(() => resolveRequestLocale(zhRequest)),
      Promise.resolve().then(() => resolveRequestLocale(enRequest)),
      Promise.resolve().then(() => resolveRequestLocale(invalidQZhRequest)),
      Promise.resolve().then(() => resolveRequestLocale(emptyRequest)),
      Promise.resolve().then(() => resolveRequestLocale(zhRequest)),
    ]);

    expect(zhLocale).toBe("zh-CN");
    expect(enLocale).toBe("en");
    expect(invalidQLocale).toBe("en");
    expect(emptyLocale).toBe("en");
    expect(zhLocaleAgain).toBe("zh-CN");

    expect(getSpaceMeta(zhLocale).title).not.toBe(getSpaceMeta(enLocale).title);
    expect(getSpaceMeta(emptyLocale)).toEqual(getSpaceMeta("en"));
  });
});
