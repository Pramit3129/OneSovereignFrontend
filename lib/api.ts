import type {
  AcceptEmailChangeResult,
  Application,
  ApplicationUpdate,
  ApproveResult,
  Case,
  CaseDocument,
  CaseDocuments,
  CaseUpdate,
  ConsentEmailResult,
  ConsentRecords,
  CustomRequestDraft,
  DealStoryResult,
  DocumentPreview,
  DocumentRequest,
  DocumentType,
  EmailChange,
  ExecutiveSummary,
  FinancialRecord,
  Intake,
  IntakeDecision,
  NewCase,
  Notifications,
  PipelineMode,
  Property,
  PropertyUpdate,
  SummaryPicture,
} from "./types";
import { clearToken, getToken } from "./auth";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1";

const EXTRACT_URL = API_URL + "/extract";

// The borrower's own app: the broker shares links into it.
export const BORROWER_URL = process.env.NEXT_PUBLIC_BORROWER_URL ?? "http://localhost:3002";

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

// Dates are "YYYY-MM-DD".
export function updateCase(caseId: string, changes: CaseUpdate) {
  return sendJson<Case>("PATCH", "/cases/" + caseId, changes);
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

export function updateProperty(propertyId: string, changes: PropertyUpdate) {
  return sendJson<Property>("PATCH", "/properties/" + propertyId, changes);
}

export function createFinancialRecord(data: { applicationId: string; netWorthType: "INDIVIDUAL"; netWorth: number | null }) {
  return sendJson<FinancialRecord>("POST", "/financial-records", data);
}

export function updateFinancialRecord(financialRecordId: string, data: { netWorth: number | null }) {
  return sendJson<FinancialRecord>("PATCH", "/financial-records/" + financialRecordId, data);
}

// Stored documents

function caseUrl(caseId: string) {
  return API_URL + "/cases/" + caseId;
}

export function getCaseDocuments(caseId: string) {
  return requestUrl<CaseDocuments>(caseUrl(caseId) + "/documents");
}

// customRequests left out: the broker's own fields stay as they are. Given: a saved field that is not
// listed is deleted.
export function saveDocumentRequests(caseId: string, requests: DocumentRequest[], customRequests?: CustomRequestDraft[]) {
  return requestUrl<DocumentRequest[]>(caseUrl(caseId) + "/document-requests", jsonInit("PUT", { requests, customRequests }));
}

// Three steps: register the file, send it straight to storage, then confirm it arrived.
export async function uploadDocument(caseId: string, type: DocumentType, file: File) {
  const created = await requestUrl<{ documentId: string; uploadUrl: string }>(
    caseUrl(caseId) + "/documents",
    jsonInit("POST", { type, filename: file.name, mimeType: file.type, sizeBytes: file.size }),
  );

  // No Authorization header: the signed URL is the permission.
  let response: Response;
  try {
    response = await fetch(created.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  } catch {
    throw new ApiError(0, "upload_failed", `Could not send ${file.name} to storage.`);
  }
  if (!response.ok) throw new ApiError(response.status, "upload_failed", `Storage refused ${file.name}.`);

  return requestUrl<CaseDocument>(caseUrl(caseId) + "/documents/" + created.documentId + "/complete", { method: "POST" });
}

export function moveDocument(caseId: string, documentId: string, type: DocumentType) {
  return requestUrl<CaseDocument>(caseUrl(caseId) + "/documents/" + documentId, jsonInit("PATCH", { type }));
}

export function deleteDocument(caseId: string, documentId: string) {
  return requestUrl<void>(caseUrl(caseId) + "/documents/" + documentId, { method: "DELETE" });
}

export function getDocumentPreview(caseId: string, documentId: string) {
  return requestUrl<DocumentPreview>(caseUrl(caseId) + "/documents/" + documentId + "/preview");
}

// Every consent signature on the case, newest first, each checked again by the server.
export function getConsentRecords(caseId: string) {
  return requestUrl<ConsentRecords>(caseUrl(caseId) + "/consent");
}

// Starts reading in the background; poll getCaseDocuments until `running` is false.
export function runPipeline(caseId: string, mode: PipelineMode, type?: DocumentType) {
  return requestUrl<{ running: boolean }>(caseUrl(caseId) + "/pipeline", jsonInit("POST", { mode, type }));
}

// Notifications

export function listNotifications() {
  return requestUrl<Notifications>(API_URL + "/notifications");
}

export function markNotificationsRead() {
  return requestUrl<void>(API_URL + "/notifications/read", { method: "POST" });
}

// Everything about a case in one response, for the summary page.
export function getExecutiveSummary(caseId: string) {
  return requestUrl<ExecutiveSummary>(API_URL + "/executive-summary/" + caseId);
}

// Writes the blank ones of purpose, use of funds and exit strategy. The AI takes up to a minute.
export function writeDealStory(caseId: string) {
  return requestUrl<DealStoryResult>(API_URL + "/executive-summary/" + caseId + "/deal-story", { method: "POST" });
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

export function getIntake(intakeId: string) {
  return requestUrl<Intake>(API_URL + "/intakes/" + intakeId);
}

// Makes the case from the request.
export function approveIntake(intakeId: string) {
  return requestUrl<ApproveResult>(API_URL + "/intakes/" + intakeId + "/approve", { method: "POST" });
}

// No case is made.
export function rejectIntake(intakeId: string) {
  return requestUrl<Intake>(API_URL + "/intakes/" + intakeId + "/reject", { method: "POST" });
}

// Emails the borrower the link to sign the consent and upload documents. The server picks the
// address and the link from the request, so nothing is sent from here but the request id.
export function emailConsentLink(intakeId: string) {
  return requestUrl<ConsentEmailResult>(API_URL + "/intakes/" + intakeId + "/email", { method: "POST" });
}

// Email change requests

export function listEmailChanges(decision?: IntakeDecision) {
  const query = decision ? "?decision=" + decision : "";
  return requestUrl<EmailChange[]>(API_URL + "/email-changes" + query);
}

// Changes the address, then emails the consent link there for every approved open case.
export function acceptEmailChange(emailChangeId: string) {
  return requestUrl<AcceptEmailChangeResult>(API_URL + "/email-changes/" + emailChangeId + "/accept", { method: "POST" });
}

export function rejectEmailChange(emailChangeId: string) {
  return requestUrl<EmailChange>(API_URL + "/email-changes/" + emailChangeId + "/reject", { method: "POST" });
}

// Extra guidance for errors that mean an earlier step is missing.
export const ERROR_HINTS: Record<string, string> = {
  no_applicants: "Read the mortgage applications (step 1) first.",
  no_properties: "Read the appraisal first.",
  applicant_count_mismatch: "Count only the real applicants, not a spouse who is only named on the form.",
  assignment_roles_missing: "An assignment needs the assignor's and the assignee's application forms.",
  cps_not_used_for_refinance: "A refinance has no purchase contract.",
  intake_locked: "This request was already decided.",
  email_change_not_found: "The borrower may have asked for a different address since.",
  ai_unavailable: "Set OPENAI_API_KEY on the backend.",
  storage_unavailable: "Set the GCS settings on the backend.",
  upload_missing: "Add the file again.",
  too_many_documents: "Delete one of them first.",
  pipeline_running: "Wait for it to finish, then try again.",
  nothing_to_run: "Add a document, or choose Read all again.",
  consent_locked: "The consent cannot be moved or added by the broker.",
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

// The pictures of the summary. Every call answers with the whole list: the shown ones in order,
// then the rest.

async function pictureRequest(caseId: string, path: string, init: RequestInit = {}) {
  const result = await requestUrl<{ pictures: SummaryPicture[] }>(caseUrl(caseId) + "/pictures" + path, init);
  return result.pictures;
}

export function listPictures(caseId: string) {
  return pictureRequest(caseId, "");
}

export function uploadPicture(caseId: string, file: File) {
  const body = new FormData();
  body.append("pictures", file);
  return pictureRequest(caseId, "", { method: "POST", body });
}

// Exactly these are shown, in this order.
export function setPictureOrder(caseId: string, pictureIds: string[]) {
  return pictureRequest(caseId, "/order", jsonInit("PUT", { pictureIds }));
}

export function updatePictureCaption(caseId: string, pictureId: string, caption: string | null) {
  return pictureRequest(caseId, "/" + pictureId, jsonInit("PATCH", { caption }));
}

export function deletePicture(caseId: string, pictureId: string) {
  return pictureRequest(caseId, "/" + pictureId, { method: "DELETE" });
}

// Reads the uploaded appraisal again. Takes up to a minute.
export function extractPictures(caseId: string) {
  return pictureRequest(caseId, "/extract", { method: "POST" });
}
