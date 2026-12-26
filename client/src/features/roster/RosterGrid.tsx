import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
} from "@dnd-kit/core";
import { jobRoleLabels, type RosterWarning } from "@velvet-cakes/shared";
import { useState } from "react";
import { formatDay, perthDate, perthTime } from "./dates";
import styles from "./Roster.module.scss";
import type { Editing, Shift } from "./rosterApi";

type Props = {
  days: string[];
  shifts: Shift[];
  warnings: RosterWarning[];
  holidays: { date: string; name: string }[];
  onEdit: (editing: Editing) => void;
  onMove: (shift: Shift, date: string) => void;
};

// The short label shown on a card for warnings about a single shift
const shiftWarningLabels: Partial<Record<RosterWarning["kind"], string>> = {
  DOUBLE_BOOKED: "Double booked",
  UNAVAILABLE: "Unavailable",
};

const shiftOf = (active: Active) =>
  active.data.current?.shift as Shift | undefined;
const describe = (active: Active) => {
  const shift = shiftOf(active);
  return shift
    ? `${shift.user.name}'s ${perthTime(shift.startsAt)} shift`
    : "the shift";
};

// What a screen reader says at each step of a drag
const announcements: Announcements = {
  onDragStart: ({ active }) =>
    `Picked up ${describe(active)}. Use the arrow keys to move it to another day, Space to drop it, or Escape to cancel.`,
  onDragOver: ({ active, over }) =>
    over
      ? `${describe(active)} is over ${formatDay(String(over.id))}.`
      : `${describe(active)} is not over a day.`,
  onDragEnd: ({ active, over }) =>
    over
      ? `Dropped ${describe(active)} on ${formatDay(String(over.id))}.`
      : `${describe(active)} was not moved.`,
  onDragCancel: ({ active }) => `Cancelled. ${describe(active)} was not moved.`,
};

export function RosterGrid({ days, shifts, warnings, holidays, onEdit, onMove }: Props) {
  const [dragging, setDragging] = useState<Shift | null>(null);

  // For each shift, the warning labels that apply to it, e.g. ["Double booked", "Unavailable"]
  const labelsByShift = new Map<string, string[]>();
  for (const warning of warnings) {
    const label = shiftWarningLabels[warning.kind];
    if (!label) continue;

    for (const id of warning.shiftIds) {
      const labels = labelsByShift.get(id) ?? [];
      if (!labels.includes(label)) labelsByShift.set(id, [...labels, label]);
    }
  }

  const sensors = useSensors(
    // Only start dragging after the pointer moves 5px, so a normal click still works
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{ announcements }}
      onDragStart={({ active }) => setDragging(shiftOf(active) ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ active, over }) => {
        setDragging(null);
        const shift = shiftOf(active);

        // Only save if it was dropped on a different day
        if (shift && over && over.id !== perthDate(shift.startsAt)) {
          onMove(shift, String(over.id));
        }
      }}
    >
      <div className={styles.gridWrapper}>
        <div className={styles.grid}>
          {days.map((date) => (
            <DayColumn
              key={date}
              date={date}
              shifts={shifts.filter(
                (shift) => perthDate(shift.startsAt) === date,
              )}
              dayWarnings={warnings.filter(
                (warning) =>
                  warning.date === date && warning.shiftIds.length === 0,
              )}
              labelsByShift={labelsByShift}
              holiday={holidays.find((holiday) => holiday.date === date)?.name}
              onEdit={onEdit}
            />
          ))}
        </div>
      </div>

      {/* The copy that follows the pointer. It's drawn above the page, so it isn't clipped by the scrolling grid. */}
      <DragOverlay dropAnimation={null}>
        {dragging && (
          <div className={styles.shift} data-role={dragging.role} data-overlay>
            <ShiftDetails shift={dragging} labels={[]} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

type DayColumnProps = {
  date: string;
  shifts: Shift[];
  dayWarnings: RosterWarning[];
  labelsByShift: Map<string, string[]>;
  holiday?: string;
  onEdit: (editing: Editing) => void;
};

function DayColumn({
  date,
  shifts,
  dayWarnings,
  labelsByShift,
  holiday,
  onEdit,
}: DayColumnProps) {
  // The day's date is the drop target's id, so onDragEnd knows which day it was dropped on
  const { setNodeRef, isOver } = useDroppable({ id: date });

  return (
    <section
      ref={setNodeRef}
      className={styles.day}
      data-over={isOver || undefined}
      data-holiday={holiday ? true : undefined}
      aria-labelledby={`day-${date}`}
    >
      <h3 id={`day-${date}`}>{formatDay(date)}</h3>

      {holiday && <p className={styles.holiday}>Public holiday: {holiday}</p>}

      {dayWarnings.map((warning) => (
        <p key={warning.kind} className={styles.dayWarning}>
          ⚠ {warning.message}
        </p>
      ))}

      <ul className={styles.shifts}>
        {shifts.map((shift) => (
          <li key={shift.id}>
            <ShiftCard
              shift={shift}
              labels={labelsByShift.get(shift.id) ?? []}
              onEdit={onEdit}
            />
          </li>
        ))}
      </ul>

      <button
        type="button"
        className={styles.addShift}
        onClick={() => onEdit({ date })}
        aria-label={`Add shift on ${formatDay(date)}`}
      >
        + Add shift
      </button>
    </section>
  );
}

type ShiftCardProps = {
  shift: Shift;
  labels: string[];
  onEdit: (editing: Editing) => void;
};

function ShiftCard({ shift, labels, onEdit }: ShiftCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: shift.id,
    data: { shift },
  });

  return (
    <div
      ref={setNodeRef}
      className={styles.shift}
      data-role={shift.role}
      data-warning={labels.length > 0 || undefined}
      data-dragging={isDragging || undefined}
      data-draft={!shift.publishedAt || undefined}
    >
      <button
        type="button"
        className={styles.editButton}
        onClick={() => onEdit({ shift })}
      >
        <ShiftDetails shift={shift} labels={labels} />
      </button>

      <button
        type="button"
        className={styles.dragHandle}
        aria-label={`Move ${shift.user.name}'s ${perthTime(shift.startsAt)} shift to another day`}
        {...attributes}
        {...listeners}
      >
        ⠿
      </button>
    </div>
  );
}

function ShiftDetails({ shift, labels }: { shift: Shift; labels: string[] }) {
  return (
    <>
      <strong>{shift.user.name}</strong>
      <span>
        {perthTime(shift.startsAt)}–{perthTime(shift.endsAt)}
      </span>
      <span>{jobRoleLabels[shift.role]}</span>
      {!shift.publishedAt && <span className={styles.draftLabel}>Draft</span>}
      {labels.map((label) => (
        <span key={label} className={styles.shiftWarning}>
          ⚠ {label}
        </span>
      ))}
    </>
  );
}
