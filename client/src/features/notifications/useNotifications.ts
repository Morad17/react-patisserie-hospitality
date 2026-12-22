import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";

export type Notification = {
  id: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<Notification[]>("/notifications"),
    refetchInterval: 60_000,
  });
}
