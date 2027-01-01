/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { AxiosHeaders } from "axios";
import { describe, expect, it, vi } from "vitest";
import { InstanceNotRegisteredError, InstanceService } from "./instance.service";

const instance = { is_setup_done: true };
const config = {
  is_email_password_enabled: false,
  is_magic_login_enabled: false,
  is_google_enabled: false,
  is_github_enabled: false,
  is_gitlab_enabled: false,
  is_gitea_enabled: false,
};

function fetchInfo(data: unknown) {
  const service = new InstanceService();
  vi.spyOn(service, "get").mockResolvedValue({
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
  return service.info();
}

describe("InstanceService.info", () => {
  it.each([
    { instance, config },
    { instance, config: { ...config, is_email_password_enabled: true } },
    { instance: { is_setup_done: false }, config },
  ])("preserves explicit login and setup settings %#", async (data) => {
    await expect(fetchInfo(data)).resolves.toEqual(data);
  });

  it("recognizes the API's pre-registration response", async () => {
    await expect(fetchInfo({ is_activated: false, is_setup_done: false })).rejects.toBeInstanceOf(
      InstanceNotRegisteredError
    );
  });

  it.each([
    "<!DOCTYPE html><html></html>",
    null,
    { config },
    { instance },
    { instance, config: {} },
    { instance: { is_setup_done: "false" }, config },
    { instance, config: { ...config, is_email_password_enabled: "false" } },
  ])("rejects malformed HTTP 200 response %#", async (data) => {
    await expect(fetchInfo(data)).rejects.toThrow("Invalid response from /api/instances/");
  });
});
