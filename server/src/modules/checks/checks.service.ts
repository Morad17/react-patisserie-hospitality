import {
  checklistItems,
  checklistKinds,
  perthDateOf,
  temperatureInRange,
  temperatureUnit,
  type ChecklistKind,
  type TemperatureLogInput,
} from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

export function todayInPerth() {
  return perthDateOf(new Date());
}

// Every checklist with each item marked done or not, plus the day's temperature readings
export async function getDailyChecks(venueId: string, date: string) {
  const [ticks, temperatures] = await Promise.all([
    prisma.checklistTick.findMany({
      where: { venueId, date },
      select: { kind: true, item: true, completedAt: true, completedBy: { select: { name: true } } },
    }),
    prisma.temperatureLog.findMany({
      where: { venueId, date },
      select: {
        id: true,
        unit: true,
        reading: true,
        inRange: true,
        note: true,
        recordedAt: true,
        recordedBy: { select: { name: true } },
      },
      orderBy: { recordedAt: "desc" },
    }),
  ]);

  const checklists = checklistKinds.map((kind) => ({
    kind,
    items: checklistItems[kind].map(({ key, label }) => {
      const tick = ticks.find((row) => row.kind === kind && row.item === key);

      return {
        key,
        label,
        done: tick !== undefined,
        completedAt: tick?.completedAt ?? null,
        completedBy: tick?.completedBy?.name ?? null,
      };
    }),
  }));

  return {
    date,
    checklists,
    temperatures: temperatures.map(({ recordedBy, ...log }) => ({
      ...log,
      recordedBy: recordedBy?.name ?? null,
    })),
  };
}

// Checks are always for today: you can't tick off yesterday's closing check after the fact
export async function setCheck(
  venueId: string,
  kind: ChecklistKind,
  item: string,
  done: boolean,
  userId: string,
) {
  const date = todayInPerth();

  if (done) {
    await prisma.checklistTick.upsert({
      where: { venueId_date_kind_item: { venueId, date, kind, item } },
      update: {},
      create: { venueId, date, kind, item, completedById: userId },
    });
  } else {
    await prisma.checklistTick.deleteMany({ where: { venueId, date, kind, item } });
  }

  return getDailyChecks(venueId, date);
}

// Records a reading. If it's out of range, the venue's managers are told straight away.
export async function logTemperature(venueId: string, input: TemperatureLogInput, userId: string) {
  const date = todayInPerth();
  const inRange = temperatureInRange(input.unit, input.reading);

  await prisma.temperatureLog.create({
    data: {
      venueId,
      date,
      unit: input.unit,
      reading: input.reading,
      inRange,
      note: input.note || null,
      recordedById: userId,
    },
  });

  if (!inRange) {
    const [venue, managers] = await Promise.all([
      prisma.venue.findUniqueOrThrow({ where: { id: venueId }, select: { name: true } }),
      prisma.venueMember.findMany({ where: { venueId, role: "MANAGER" }, select: { userId: true } }),
    ]);
    const unit = temperatureUnit(input.unit);

    await prisma.notification.createMany({
      data: managers.map((manager) => ({
        userId: manager.userId,
        message: `${unit.label} at ${venue.name} read ${input.reading}°C, which is out of range (must be ${unit.max}°C or colder)`,
        link: `/venues/${venueId}/checks`,
      })),
    });
  }

  return getDailyChecks(venueId, date);
}
