import { useQuery } from "@tanstack/react-query";
import { ApiError, api } from "../../lib/api";

export type Role = "ADMIN" | "MANAGER" | "STAFF";

export type Me = {
  id: string;
  name: string;
  email: string;
  memberships: { role: Role; venue: { id: string; name: string } }[];
};

async function fetchMe(): Promise<Me | null> {
  try {
    return await api<Me>("/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: fetchMe });
}
