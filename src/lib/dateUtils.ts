export interface AnniversaryMetrics {
  daysTogether: number;
  monthsTogether: number;
  daysUntilNextAnniversary: number;
  nextAnniversaryDateLabel: string;
  upcomingAnniversaryOrdinal: string;
  isAnniversaryDay: boolean;
  isFourteenthOfMonth: boolean;
}

function parseIsoDateLocal(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return new Date(2026, 1, 14);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(year, month, day);
}

function toOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function computeAnniversaryMetrics(startDateIso: string, now = new Date()): AnniversaryMetrics {
  const start = parseIsoDateLocal(startDateIso);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffMs = today.getTime() - start.getTime();
  const daysTogether = Math.max(1, Math.floor(diffMs / 86_400_000) + 1);

  let months =
    (today.getFullYear() - start.getFullYear()) * 12 +
    (today.getMonth() - start.getMonth());
  if (today.getDate() < start.getDate()) {
    months -= 1;
  }
  const monthsTogether = Math.max(0, months);

  let nextAnniv = new Date(today.getFullYear(), start.getMonth(), start.getDate());
  if (nextAnniv.getTime() < today.getTime()) {
    nextAnniv = new Date(today.getFullYear() + 1, start.getMonth(), start.getDate());
  }

  const daysUntilNextAnniversary = Math.max(
    0,
    Math.round((nextAnniv.getTime() - today.getTime()) / 86_400_000),
  );

  const anniversaryNumber = Math.max(1, nextAnniv.getFullYear() - start.getFullYear());
  const isAnniversaryDay =
    today.getMonth() === start.getMonth() && today.getDate() === start.getDate();
  const isFourteenthOfMonth = today.getDate() === start.getDate();

  const nextAnniversaryDateLabel = nextAnniv.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return {
    daysTogether,
    monthsTogether,
    daysUntilNextAnniversary,
    nextAnniversaryDateLabel,
    upcomingAnniversaryOrdinal: toOrdinal(anniversaryNumber),
    isAnniversaryDay,
    isFourteenthOfMonth,
  };
}

export function formatEditorialDate(isoDate: string): string {
  const d = parseIsoDateLocal(isoDate);
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTabularDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return '14.02.2026';
  return `${match[3]}.${match[2]}.${match[1]}`;
}
