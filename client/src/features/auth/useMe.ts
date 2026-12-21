import { useQuery } from "@tanstack/react-query";

export type Role = "ADMIN" | "MANAGER" | "STAFF";

export type Me = {
  id: string;
  name: string;
  email: string;
  memberships: { role: Role; venue: { id: string; name: string } }[];
};

async function fetchMe(): Promise<Me | null> {
  const response = await fetch("/api/me");

  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Could not load your account");

  return response.json();
}

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: fetchMe });
}
