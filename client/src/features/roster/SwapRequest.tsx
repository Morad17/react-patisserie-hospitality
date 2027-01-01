import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { swapRequestSchema, type SwapRequestInput } from "@velvet-cakes/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../../lib/api";
import formStyles from "../staff/Staff.module.scss";
import styles from "./MyShifts.module.scss";
import { Spinner } from "../../components/Spinner";

type Props = {
  shiftId: string;
  pending?: { id: string; target: { name: string } };
};

export function SwapRequest({ shiftId, pending }: Props) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["my-shifts"] });

  const cancel = useMutation({
    mutationFn: (id: string) => api<void>(`/me/swap-requests/${id}/cancel`, { method: "POST" }),
    onSuccess: refresh,
  });

  // Already asked: show the status instead of the form
  if (pending) {
    return (
      <div className={styles.swapStatus}>
        <p>
          Swap requested with <strong>{pending.target.name}</strong>. Waiting for your manager.
        </p>
        <button type="button" onClick={() => cancel.mutate(pending.id)} disabled={cancel.isPending}>
          Cancel request
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" className={styles.swapButton} onClick={() => setOpen(true)}>
        Ask to swap
      </button>
    );
  }

  return <SwapForm shiftId={shiftId} onDone={() => setOpen(false)} onSent={refresh} />;
}

type SwapFormProps = {
  shiftId: string;
  onDone: () => void;
  onSent: () => Promise<void>;
};

function SwapForm({ shiftId, onDone, onSent }: SwapFormProps) {
  // Only fetched when someone opens the form, not for every shift on the page
  const candidates = useQuery({
    queryKey: ["swap-candidates", shiftId],
    queryFn: () => api<{ id: string; name: string }[]>(`/me/shifts/${shiftId}/swap-candidates`),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SwapRequestInput>({
    resolver: zodResolver(swapRequestSchema),
    defaultValues: { shiftId, targetUserId: "", note: "" },
  });

  const send = useMutation({
    mutationFn: (input: SwapRequestInput) =>
      api("/me/swap-requests", { method: "POST", body: input }),
    onSuccess: async () => {
      await onSent();
      onDone();
    },
  });

  if (candidates.isPending) return <Spinner label="Loading colleagues..." />;
  if (candidates.error) return <p role="alert">{candidates.error.message}</p>;

  if (candidates.data.length === 0) {
    return (
      <div className={styles.swapStatus}>
        <p>Nobody else at your venue is trained for this role.</p>
        <button type="button" onClick={onDone}>
          Close
        </button>
      </div>
    );
  }

  return (
    <form
      className={`${formStyles.form} ${styles.swapForm}`}
      onSubmit={handleSubmit((input) => send.mutate(input))}
      noValidate
    >
      <div className={formStyles.field}>
        <label htmlFor={`swap-target-${shiftId}`}>Swap with</label>
        <select id={`swap-target-${shiftId}`} {...register("targetUserId")}>
          <option value="">Choose...</option>
          {candidates.data.map((colleague) => (
            <option key={colleague.id} value={colleague.id}>
              {colleague.name}
            </option>
          ))}
        </select>
        {errors.targetUserId && <p className={formStyles.error}>{errors.targetUserId.message}</p>}
      </div>

      <div className={formStyles.field}>
        <label htmlFor={`swap-note-${shiftId}`}>Note for your manager (optional)</label>
        <input id={`swap-note-${shiftId}`} {...register("note")} />
        {errors.note && <p className={formStyles.error}>{errors.note.message}</p>}
      </div>

      {send.isError && (
        <p role="alert" className={formStyles.error}>
          {send.error.message}
        </p>
      )}

      <div className={styles.swapActions}>
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" disabled={send.isPending}>
          {send.isPending ? "Sending..." : "Send request"}
        </button>
      </div>
    </form>
  );
}
