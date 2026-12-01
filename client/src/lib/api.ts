import type {
  ActiveSessionResponse,
  ApiErrorBody,
  CalendarResponse,
  CreateRoutineInput,
  Exercise,
  ExportSnapshot,
  FinishSessionInput,
  HealthResponse,
  HistoryResponse,
  RoutineDetail,
  RoutineSummary,
  SessionDetail,
  SessionSetInput,
  StatsRange,
  StatsSummary,
  UpdateRoutineInput,
} from "@shared/types";

const API_BASE = "/api";

/**
 * PIN-upscale hook (future feature, disabled for v1 single-user mode).
 * When APP_PIN is configured the server's authGuard answers 401; flip this to
 * true in the same change that adds the `/unlock` screen.
 */
const PIN_MODE_ENABLED = false;
const UNLOCK_PATH = "/unlock";

function handleUnauthorized(): void {
  if (!PIN_MODE_ENABLED) return;
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith(UNLOCK_PATH)) return;
  window.location.assign(UNLOCK_PATH);
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;

  constructor(status: number, message: string, body: ApiErrorBody | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });

  if (!response.ok) {
    if (response.status === 401) handleUnauthorized();
    let body: ApiErrorBody | null = null;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      body = null;
    }
    throw new ApiError(response.status, body?.message ?? `Request failed (${response.status})`, body);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  get<T>(path: string): Promise<T> {
    return request<T>(path, { method: "GET" });
  },
  post<T>(path: string, body?: unknown): Promise<T> {
    return request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  put<T>(path: string, body?: unknown): Promise<T> {
    return request<T>(path, {
      method: "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  delete<T>(path: string): Promise<T> {
    return request<T>(path, { method: "DELETE" });
  },
};

export function getHealth(): Promise<HealthResponse> {
  return api.get<HealthResponse>("/health");
}

export interface ExerciseQuery {
  category?: string;
  equipment?: string;
  search?: string;
}

export function getExercises(query: ExerciseQuery = {}): Promise<{ exercises: Exercise[] }> {
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.equipment) params.set("equipment", query.equipment);
  if (query.search) params.set("search", query.search);
  const suffix = params.toString();
  return api.get<{ exercises: Exercise[] }>(`/exercises${suffix ? `?${suffix}` : ""}`);
}

export function getRoutines(): Promise<{ routines: RoutineSummary[] }> {
  return api.get<{ routines: RoutineSummary[] }>("/routines");
}

export function getRoutine(id: number): Promise<{ routine: RoutineDetail }> {
  return api.get<{ routine: RoutineDetail }>(`/routines/${id}`);
}

export function createRoutine(input: CreateRoutineInput): Promise<{ routine: RoutineDetail }> {
  return api.post<{ routine: RoutineDetail }>("/routines", input);
}

export function updateRoutine(id: number, input: UpdateRoutineInput): Promise<{ routine: RoutineDetail }> {
  return api.put<{ routine: RoutineDetail }>(`/routines/${id}`, input);
}

export function deleteRoutine(id: number): Promise<{ ok: boolean }> {
  return api.delete<{ ok: boolean }>(`/routines/${id}`);
}

export function duplicateRoutine(id: number): Promise<{ routine: RoutineDetail }> {
  return api.post<{ routine: RoutineDetail }>(`/routines/${id}/duplicate`);
}

export function getActiveSession(): Promise<ActiveSessionResponse> {
  return api.get<ActiveSessionResponse>("/sessions/active");
}

export function startSession(routineId: number): Promise<{ session: SessionDetail }> {
  return api.post<{ session: SessionDetail }>("/sessions", { routineId });
}

export function getSession(id: number): Promise<{ session: SessionDetail }> {
  return api.get<{ session: SessionDetail }>(`/sessions/${id}`);
}

export function syncSession(id: number, sets: SessionSetInput[]): Promise<{ ok: boolean; savedAt: number }> {
  return request<{ ok: boolean; savedAt: number }>(`/sessions/${id}/sync`, {
    method: "PATCH",
    body: JSON.stringify({ sets }),
  });
}

export function finishSession(id: number, input: FinishSessionInput): Promise<{ session: SessionDetail; completedSets: number }> {
  return api.post<{ session: SessionDetail; completedSets: number }>(`/sessions/${id}/finish`, input);
}

export function discardSession(id: number): Promise<{ ok: boolean }> {
  return api.delete<{ ok: boolean }>(`/sessions/${id}`);
}

export interface HistoryQuery {
  date?: string;
  limit?: number;
  offset?: number;
}

function withTz(params: URLSearchParams): string {
  params.set("tzOffset", String(new Date().getTimezoneOffset()));
  return params.toString();
}

export function getStatsSummary(range: StatsRange): Promise<StatsSummary> {
  const params = new URLSearchParams();
  params.set("range", range);
  return api.get<StatsSummary>(`/stats/summary?${withTz(params)}`);
}

export function getCalendar(year: number, month: number): Promise<CalendarResponse> {
  const params = new URLSearchParams();
  params.set("year", String(year));
  params.set("month", String(month));
  return api.get<CalendarResponse>(`/stats/calendar?${withTz(params)}`);
}

export function getHistory(query: HistoryQuery = {}): Promise<HistoryResponse> {
  const params = new URLSearchParams();
  if (query.date) params.set("date", query.date);
  params.set("limit", String(query.limit ?? 20));
  params.set("offset", String(query.offset ?? 0));
  return api.get<HistoryResponse>(`/stats/history?${withTz(params)}`);
}

export function getHistoryDetail(sessionId: number): Promise<{ session: SessionDetail }> {
  return api.get<{ session: SessionDetail }>(`/stats/history/${sessionId}`);
}

export function getExportSnapshot(): Promise<ExportSnapshot> {
  return api.get<ExportSnapshot>("/export");
}
