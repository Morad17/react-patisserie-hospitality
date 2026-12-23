import { onboardingItems, type OnboardingItemKey } from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

// Returns every checklist item, marked done or not, in the order of the shared list.
export async function getChecklist(staffProfileId: string) {
  const completed = await prisma.onboardingTask.findMany({
    where: { staffProfileId },
    select: {
      item: true,
      completedAt: true,
      completedBy: { select: { name: true } },
    },
  });

  return onboardingItems.map(({ key, label }) => {
    const task = completed.find((row) => row.item === key);

    return {
      key,
      label,
      done: task !== undefined,
      completedAt: task?.completedAt ?? null,
      completedBy: task?.completedBy?.name ?? null,
    };
  });
}

export async function setItemDone(
  staffProfileId: string,
  item: OnboardingItemKey,
  done: boolean,
  managerId: string,
) {
  if (done) {
    await prisma.onboardingTask.upsert({
      where: { staffProfileId_item: { staffProfileId, item } },
      update: {},
      create: { staffProfileId, item, completedById: managerId },
    });
  } else {
    await prisma.onboardingTask.deleteMany({ where: { staffProfileId, item } });
  }

  return getChecklist(staffProfileId);
}
