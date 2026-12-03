// Types and client for the one-sovereign-backend extraction API.
// The browser calls the backend directly; set NEXT_PUBLIC_API_URL if it isn't on localhost:3000.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

export type Applicant = {
  full_name: string;
  role: "primary" | "co_applicant";
  date_of_birth: string | null;
  employer: string | null;
  gross_annual_income: number | null;
};

export type Company = { name: string; value: number | null };
export type Mortgage = { balance: number; lender: string | null };
export type Property = { address: string | null; value: number | null; mortgages: Mortgage[] };

export type ApplicationData = {
  applicants: Applicant[];
  companies: Company[];
  properties_owned: Property[];
  other_assets_total: number;
  other_liabilities_total: number;
  declarations_red_flags: string[];
};

export type NetWorth = { value: number; total_assets: number; total_liabilities: number };

export type ErrorCode =
  | "missing_file"
  | "invalid_file_type"
  | "file_too_large"
  | "could_not_parse"
  | "no_applicant_found"
  | "net_worth_incomplete"
  | "internal_error";

export type ExtractResult =
  | { kind: "success"; data: ApplicationData; net_worth: NetWorth; warnings: string[]; raw: unknown }
  | {
      kind: "incomplete";
      message: string;
      missing_inputs: string[];
      data: ApplicationData;
      warnings: string[];
      raw: unknown;
    }
  | { kind: "error"; status: number; code: ErrorCode | "network_error"; message: string; raw: unknown };

export const MAX_FILE_MB = 20;

export async function extractApplication(file: Blob): Promise<ExtractResult> {
  let response: Response;
  try {
    // The API takes the raw PDF bytes as the body: no multipart, no JSON wrapper.
    response = await fetch(`${API_URL}/api/v1/extract/application`, {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: file,
    });
  } catch {
    return {
      kind: "error",
      status: 0,
      code: "network_error",
      message: "The extraction service could not be reached.",
      raw: null,
    };
  }

  // Shape is checked field by field below.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON body: usually the backend is down and the dev proxy answered instead.
  }

  if (response.ok && body?.document_type === "application") {
    return { kind: "success", data: body.data, net_worth: body.net_worth, warnings: body.warnings ?? [], raw: body };
  }
  if (body?.error?.code === "net_worth_incomplete" && body.data) {
    return {
      kind: "incomplete",
      message: body.error.message,
      missing_inputs: body.error.missing_inputs ?? [],
      data: body.data,
      warnings: body.warnings ?? [],
      raw: body,
    };
  }
  if (body?.error?.code) {
    return { kind: "error", status: response.status, code: body.error.code, message: body.error.message, raw: body };
  }
  return {
    kind: "error",
    status: response.status,
    code: response.status >= 500 ? "network_error" : "internal_error",
    message: "The extraction service returned an unexpected response.",
    raw: body,
  };
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/api/v1/health`, { cache: "no-store" });
    const body = await response.json();
    return body?.status === "ok";
  } catch {
    return false;
  }
}
