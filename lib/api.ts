import type {
  AnnualIncomeResult,
  Application,
  ApplicationUpdate,
  ApproveResult,
  Case,
  ExecutiveSummary,
  FinancialRecord,
  Intake,
  IntakeDecision,
  NewCase,
  Property,
} from "./types";
import { clearToken, getToken } from "./auth";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1";

const EXTRACT_URL = API_URL + "/extract";

// Every backend error has the shape { error: { code, message } }.
export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function readError(response: Response): Promise<ApiError> {
  try {
    const body = await response.json();
    if (body && body.error && typeof body.error.message === "string") {
      return new ApiError(response.status, body.error.code ?? "unknown", body.error.message);
    }
  } catch {
    // Not JSON: fall through to a generic message.
  }
  return new ApiError(response.status, "unknown", `Request failed (${response.status}).`);
}

// Paths are relative to /extract; use requestUrl for other modules.
function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  return requestUrl<T>(EXTRACT_URL + path, init);
}

// The token is missing, wrong or expired: forget it and go to the login page.
function signOutAfter401() {
  clearToken();
  // A full page load also resets any state left from the old session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (window.location.pathname !== "/login") window.location.assign("/login");
}

async function requestUrl<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", "Bearer " + token);

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError(0, "network_error", "Could not reach the server. Is the backend running?");
  }

  if (!response.ok) {
    const error = await readError(response);
    // A wrong password (invalid_credentials) is also a 401, but must not sign the broker out.
    if (error.status === 401 && error.code === "unauthorized") signOutAfter401();
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

function sendJson<T>(method: string, path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// Uploads files to POST /extract/<fieldName>?case_id=<caseId>.
// The multipart field name is the same as the path.
function upload<T>(fieldName: string, caseId: string, files: File[]): Promise<T> {
  const form = new FormData();
  for (const file of files) form.append(fieldName, file);
  const query = "?case_id=" + encodeURIComponent(caseId);
  return request<T>("/" + fieldName + query, { method: "POST", body: form });
}

function caseQuery(caseId: string) {
  return "?case_id=" + encodeURIComponent(caseId);
}

// Cases

export function listCases() {
  return request<Case[]>("/cases");
}

export function getCase(caseId: string) {
  return request<Case>("/cases/" + caseId);
}

// Always send every deal field: the backend silently defaults a missing one to LAND / PURCHASE / INDIVIDUAL.
export function createCase(data: NewCase) {
  return sendJson<{ caseId: string }>("POST", "/cases", data);
}

// completionDate is "YYYY-MM-DD".
export function updateCompletionDate(caseId: string, completionDate: string) {
  return sendJson<Case>("PATCH", "/cases/" + caseId, { completionDate });
}

export function deleteCase(caseId: string) {
  return request<void>("/cases/" + caseId, { method: "DELETE" });
}

// Applications, financial records, properties

export function listApplications(caseId: string) {
  return request<Application[]>("/applications" + caseQuery(caseId));
}

export function updateApplication(applicationId: string, data: ApplicationUpdate) {
  return sendJson<Application>("PATCH", "/applications/" + applicationId, data);
}

export function deleteApplication(applicationId: string) {
  return request<void>("/applications/" + applicationId, { method: "DELETE" });
}

export function listFinancialRecords(caseId: string) {
  return request<FinancialRecord[]>("/financial-records" + caseQuery(caseId));
}

export function listProperties(caseId: string) {
  return request<Property[]>("/properties" + caseQuery(caseId));
}

// Extraction uploads (each can take 10-60s)

export function uploadApplications(caseId: string, files: File[]) {
  return upload<Application[]>("applications", caseId, files);
}

export function uploadPnw(caseId: string, files: File[]) {
  return upload<FinancialRecord[]>("pnw", caseId, files);
}

export function uploadCreditScores(caseId: string, files: File[]) {
  return upload<Application[]>("credit-scores", caseId, files);
}

export function uploadAnnualIncomes(caseId: string, files: File[]) {
  return upload<AnnualIncomeResult[]>("annual-incomes", caseId, files);
}

export function uploadAppraisal(caseId: string, files: File[]) {
  return upload<Property[]>("appraisal", caseId, files);
}

// Also saves the contract's completion date on the case; refetch the case to see it.
export function uploadCps(caseId: string, files: File[]) {
  return upload<Property[]>("cps", caseId, files);
}

// Everything about a case in one response, for the summary page.
export function getExecutiveSummary(caseId: string) {
  return requestUrl<ExecutiveSummary>(API_URL + "/executive-summary/" + caseId);
}

// Broker login

export function brokerLogin(username: string, password: string) {
  return requestUrl<{ token: string }>(API_URL + "/auth/broker/login", jsonInit("POST", { username, password }));
}

export function getBrokerMe() {
  return requestUrl<{ brokerId: string; username: string }>(API_URL + "/auth/broker/me");
}

export function changeBrokerPassword(currentPassword: string, newPassword: string) {
  return requestUrl<void>(API_URL + "/auth/broker/password", jsonInit("POST", { currentPassword, newPassword }));
}

// Borrower requests (intakes)

export function listIntakes(decision?: IntakeDecision) {
  const query = decision ? "?decision=" + decision : "";
  return requestUrl<Intake[]>(API_URL + "/intakes" + query);
}

export function getIntake(caseId: string) {
  return requestUrl<Intake>(API_URL + "/intakes/" + caseId);
}

export function approveIntake(caseId: string) {
  return requestUrl<ApproveResult>(API_URL + "/intakes/" + caseId + "/approve", { method: "POST" });
}

export function rejectIntake(caseId: string) {
  return requestUrl<Intake>(API_URL + "/intakes/" + caseId + "/reject", { method: "POST" });
}

// Extra guidance for errors that mean an earlier step is missing.
const ERROR_HINTS: Record<string, string> = {
  no_applicants: "Upload the applications (step 1) first.",
  no_properties: "Upload the appraisal first.",
  applications_exist: "Applicants were already extracted for this case.",
  applicant_count_mismatch: "Count only the real applicants, not a spouse who is only named on the form.",
  assignment_roles_missing: "An assignment needs the assignor's and the assignee's application forms.",
  cps_not_used_for_refinance: "A refinance has no purchase contract.",
  intake_locked: "This request was already decided.",
  ai_unavailable: "Set OPENAI_API_KEY on the backend.",
};

// Text for the error toast: the backend message, plus a hint when one applies.
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const hint = ERROR_HINTS[error.code];
    if (hint) return error.message + " " + hint;
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
