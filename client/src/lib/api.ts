import type {
  ActiveSessionResponse,
  ApiErrorBody,
  CreateRoutineInput,
  Exercise,
  HealthResponse,
  RoutineDetail,
  RoutineSummary,
  UpdateRoutineInput,
  WorkoutSession,
} from "@shared/types";

const API_BASE = "/api";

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

export function startSession(routineId: number): Promise<{ session: WorkoutSession }> {
  return api.post<{ session: WorkoutSession }>("/sessions", { routineId });
}
