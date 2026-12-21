"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useToast } from "@/components/toast-provider";
import { brokerLogin, errorMessage } from "@/lib/api";
import { setToken } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [usernameError, setUsernameError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signingIn) return;

    const name = username.trim();
    setUsernameError(name === "" ? "Enter your username." : "");
    setPasswordError(password === "" ? "Enter your password." : "");
    if (name === "" || password === "") return;

    setSigningIn(true);
    try {
      const result = await brokerLogin(name, password);
      setToken(result.token);
      router.replace("/");
    } catch (error) {
      toast.showError(errorMessage(error));
      setSigningIn(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center gap-2.5 text-[17px] font-semibold tracking-[-0.01em]">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-black text-[14px] font-semibold text-white">O</span>
          OneSovereign
        </div>

        <form onSubmit={handleSubmit} noValidate className="card flex flex-col gap-5 p-6 sm:p-8">
          <div>
            <h1 className="text-xl font-medium tracking-[-0.01em]">Broker sign in</h1>
            <p className="mt-1 text-sm text-[var(--color-muted)]">Sign in to see cases and borrower requests.</p>
          </div>

          <label className="flex flex-col gap-2 text-sm font-medium">
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              aria-invalid={usernameError !== ""}
              className="input input-lg"
            />
            {usernameError && <span className="text-[13px] font-normal text-[#b3261e]">{usernameError}</span>}
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              aria-invalid={passwordError !== ""}
              className="input input-lg"
            />
            {passwordError && <span className="text-[13px] font-normal text-[#b3261e]">{passwordError}</span>}
          </label>

          <button type="submit" disabled={signingIn} className="btn btn-primary btn-lg mt-1 w-full">
            {signingIn ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
