/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { observer } from "mobx-react";
// plane imports
import { ISSUE_PRIORITIES } from "@plane/constants";
import { i18nInstance, loadLanguageNamespace, useTranslation } from "@plane/i18n";
import { PriorityIcon } from "@plane/blocks/icons";
import type { TIssue, TIssuePriorities } from "@plane/types";
// local imports
import { PowerKModalCommandItem } from "../../../modal/command-item";
import { getPowerKCommandKeywords } from "../../../renderer/command";

const PRIORITY_SEARCH_NAMESPACE = "work-item-activity" as const;

type Props = {
  handleSelect: (priority: TIssuePriorities) => void;
  workItemDetails: TIssue;
};

export const PowerKWorkItemPrioritiesMenu = observer(function PowerKWorkItemPrioritiesMenu(props: Props) {
  const { handleSelect, workItemDetails } = props;
  const { t } = useTranslation();
  const [, setZhKeywordsLoaded] = useState(() => i18nInstance.hasResourceBundle("zh-CN", PRIORITY_SEARCH_NAMESPACE));

  useEffect(() => {
    if (i18nInstance.hasResourceBundle("zh-CN", PRIORITY_SEARCH_NAMESPACE)) return;
    let isCancelled = false;
    void (async () => {
      try {
        await loadLanguageNamespace("zh-CN", PRIORITY_SEARCH_NAMESPACE);
        if (!isCancelled) {
          setZhKeywordsLoaded(true);
        }
      } catch {
        // Non-blocking: English and priority key search remain available
      }
    })();
    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <Command.Group>
      {ISSUE_PRIORITIES.map((priority) => {
        const label = t(priority.i18n_title);
        return (
          <PowerKModalCommandItem
            key={priority.key}
            iconNode={<PriorityIcon priority={priority.key} />}
            label={label}
            keywords={getPowerKCommandKeywords(priority.i18n_title, label, [priority.key])}
            isSelected={priority.key === workItemDetails.priority}
            onSelect={() => handleSelect(priority.key)}
          />
        );
      })}
    </Command.Group>
  );
});
