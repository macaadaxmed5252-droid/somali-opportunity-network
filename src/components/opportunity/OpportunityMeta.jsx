import { CalendarClock, CircleCheck, CircleHelp, CircleX, FlaskConical, Globe2, History } from "lucide-react";
import { Badge } from "../ui";
import { todayIso } from "../../lib/dates.js";
import { deadlineInfo, eligibilityInfo } from "./format.js";
import { useT } from "../../lib/i18n.js";

const GRADE_STYLE = {
  explicit: { tone: "success", icon: CircleCheck },
  all_countries: { tone: "success", icon: Globe2 },
  country_group: { tone: "success", icon: Globe2 },
  not_stated: { tone: "neutral", icon: CircleHelp },
  excluded: { tone: "danger", icon: CircleX },
};

/** Whether applicants from Somalia can apply, in words (never colour alone). */
export function EligibilityBadge({ grade }) {
  useT(); // labels follow the page language
  const { tone, icon } = GRADE_STYLE[grade] ?? GRADE_STYLE.not_stated;
  return (
    <Badge tone={tone} icon={icon}>
      {eligibilityInfo(grade).label}
    </Badge>
  );
}

/** Marks a record whose last check is old: confirm on the provider's site (V-4). */
export function StaleBadge() {
  const { t } = useT();
  return (
    <Badge tone="warning" icon={History}>
      {t("Needs re-check")}
    </Badge>
  );
}

/** Marks fictional demonstration content wherever a record appears. */
export function DemoBadge() {
  const { t } = useT();
  return (
    <Badge tone="accent" icon={FlaskConical}>
      {t("Demonstration")}
    </Badge>
  );
}

export function DeadlineText({ deadline, today = todayIso(), className }) {
  useT();
  const info = deadlineInfo(deadline, today);
  return (
    <span className={className}>
      <CalendarClock aria-hidden="true" className="mr-1.5 inline size-4 align-[-0.2em] text-ink-muted" />
      {info.date ? (
        <time dateTime={info.date} className="font-sans">
          {info.text}
        </time>
      ) : (
        info.text
      )}
      {info.detail && (
        <span className={info.tone === "warning" ? " font-medium text-warning" : " text-ink-muted"}>
          {" "}
          · {info.detail}
        </span>
      )}
    </span>
  );
}
