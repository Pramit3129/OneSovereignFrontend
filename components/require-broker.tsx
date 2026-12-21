"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useBrokerToken } from "@/lib/auth";

// Shows its children only to a signed-in broker; everyone else is sent to /login.
export function RequireBroker({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const token = useBrokerToken();

  useEffect(() => {
    if (token === null) router.replace("/login");
  }, [token, router]);

  if (!token) return null;
  return <>{children}</>;
}
