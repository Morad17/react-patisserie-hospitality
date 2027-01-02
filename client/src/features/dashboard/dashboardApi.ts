export type WeekFigures = { week: string; hours: number; wageCost: number; sales: number; labourPercent: number };

export type VenueDashboard = {
  venue: { id: string; name: string; type: "PATISSERIE" | "KIOSK" };
  weeks: WeekFigures[];
  compliance: { expired: number; expiring: number; noFoodSafety: number };
  today: { checksDone: number; checksTotal: number; temperaturesLogged: number; temperaturesOutOfRange: number };
  recruitment: { openRoles: number; activeApplicants: number };
};

export type Dashboard = { week: string; weeks: string[]; venues: VenueDashboard[] };

export const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });
