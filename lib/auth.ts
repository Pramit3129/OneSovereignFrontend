"use client";

import { useSyncExternalStore } from "react";

const TOKEN_KEY = "os.broker.token";
const AUTH_EVENT = "os-broker-auth";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

function notify() {
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
  notify();
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
  notify();
}

function subscribe(onChange: () => void) {
  window.addEventListener(AUTH_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(AUTH_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getClientToken(): string | null | undefined {
  return getToken();
}

function getServerToken(): string | null | undefined {
  return undefined;
}

// undefined before hydration, null signed out, string signed in.
export function useBrokerToken(): string | null | undefined {
  return useSyncExternalStore(subscribe, getClientToken, getServerToken);
}
