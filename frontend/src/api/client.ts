import Constants from "expo-constants";

// Derive the backend URL from the Expo dev server host automatically.
// When running on a real device via Expo Go, the dev server and backend
// share the same machine, so we just swap the Metro port (8081) for the
// FastAPI port (8000). Falls back to localhost for simulators/web.
const _host = Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost";
const BASE_URL = `http://${_host}:8000`;

export type Dog = {
  id: number;
  name: string;
  breed?: string;
  age_years?: number;
  weight_kg?: number;
  created_at: string;
};

export type FoodEntry = {
  name: string;
  amount?: string;
  time?: string;
};

export type HealthLog = {
  id: number;
  dog_id: number;
  logged_at: string;
  foods: FoodEntry[];
  stool_image_path?: string;
  stool_consistency_score?: number;
  stool_color?: string;
  stool_confidence?: number;
  temperature_c?: number;
  humidity_pct?: number;
  pollen_grass?: number;
  pollen_tree?: number;
  pollen_weed?: number;
  weather_summary?: string;
  notes?: string;
  photo_date_source?: string;
};

export type Prediction = {
  consistency_score: number;
  color: string;
  confidence: number;
  notes?: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Dogs
  listDogs: () => request<Dog[]>("/dogs"),
  createDog: (dog: Omit<Dog, "id" | "created_at">) =>
    request<Dog>("/dogs", { method: "POST", body: JSON.stringify(dog) }),
  deleteDog: (id: number) => request<void>(`/dogs/${id}`, { method: "DELETE" }),

  // Logs
  listLogs: (dogId?: number, days = 30) => {
    const params = new URLSearchParams({ days: String(days) });
    if (dogId) params.append("dog_id", String(dogId));
    return request<HealthLog[]>(`/logs?${params}`);
  },
  createLog: (log: {
    dog_id: number;
    foods: FoodEntry[];
    notes?: string;
    stool_consistency_score?: number;
    stool_color?: string;
    latitude?: number;
    longitude?: number;
    logged_at?: string;
    photo_date_source?: string;
  }) =>
    request<HealthLog>("/logs", { method: "POST", body: JSON.stringify(log) }),

  // Prediction
  predictStool: async (imageUri: string): Promise<Prediction> => {
    const formData = new FormData();
    const filename = imageUri.split("/").pop() || "photo.jpg";
    const ext = filename.split(".").pop()?.toLowerCase() || "jpg";
    formData.append("file", {
      uri: imageUri,
      name: filename,
      type: `image/${ext === "jpg" ? "jpeg" : ext}`,
    } as any);

    const res = await fetch(`${BASE_URL}/predict/stool`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) throw new Error(`Prediction failed: ${res.status}`);
    return res.json();
  },
};
