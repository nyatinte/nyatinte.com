const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "long",
  timeZone: "UTC",
});

const dayMs = 24 * 60 * 60 * 1000;

function isLastDayOfMonth(year: number, month: number, day: number) {
  return day === new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function millisecondsUntilNextLocalDay(now: Date) {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next.getTime() - now.getTime();
}

export function formatLogDate(value: string) {
  return dateFormatter.format(new Date(`${value}T00:00:00.000Z`));
}

export function formatRelativeDate(value: string, now: Date) {
  const [year, month, day] = value.split("-").map(Number);
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();
  const days =
    (Date.UTC(todayYear, todayMonth - 1, todayDay) -
      Date.UTC(year, month - 1, day)) /
    dayMs;

  if (days === 0) {
    return "今日";
  }

  const past = days > 0;
  const suffix = past ? "前" : "後";
  const distance = Math.abs(days);
  if (distance <= 30) {
    return `${distance}日${suffix}`;
  }

  const [fromYear, fromMonth, fromDay] = past
    ? [todayYear, todayMonth, todayDay]
    : [year, month, day];
  const [toYear, toMonth, toDay] = past
    ? [year, month, day]
    : [todayYear, todayMonth, todayDay];
  let months = (fromYear - toYear) * 12 + (fromMonth - toMonth);
  const bothMonthEnds =
    isLastDayOfMonth(fromYear, fromMonth, fromDay) &&
    isLastDayOfMonth(toYear, toMonth, toDay);
  if (fromDay < toDay && !bothMonthEnds) {
    months -= 1;
  }
  if (months < 12) {
    return `${months}か月${suffix}`;
  }
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest === 0 ? `${years}年${suffix}` : `${years}年${rest}か月${suffix}`;
}

export function rssDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`).toUTCString();
}
