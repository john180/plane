/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { i18nInstance } from "@plane/i18n";
import { isCommentEmpty } from "@plane/utils";
import { getStickyEditorPlaceholder } from "../../../helpers/module-quick-add-error.helper";

export const resolveStickyEditorPlaceholder = (_isFocused: boolean, value: string): string =>
  getStickyEditorPlaceholder(isCommentEmpty(value), (key) => i18nInstance.t(key));
