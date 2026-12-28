const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function readResponse(response) {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("application/json")
    ? response.json()
    : response.text();
}

async function getCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  const result = await readResponse(response);

  if (!response.ok) {
    throw new ApiError(
      result?.message || "Could not initialize a secure request.",
      response.status,
    );
  }

  return result.csrfToken;
}

async function apiClient(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers.set("X-CSRF-Token", await getCsrfToken());
  }

  let body = options.body;
  if (body && typeof body === "object" && !(body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }

  const response = await fetch(
    `${API_BASE_URL}/${path.replace(/^\/+/, "")}`,
    { ...options, method, headers, body, credentials: "include" },
  );
  const result = await readResponse(response);

  if (!response.ok) {
    const message = typeof result === "object" && result !== null
      ? Array.isArray(result.message)
        ? result.message.join(", ")
        : result.message || JSON.stringify(result)
      : result;
    throw new ApiError(message || `API request failed with status ${response.status}`, response.status);
  }

  return result;
}

export default apiClient;
