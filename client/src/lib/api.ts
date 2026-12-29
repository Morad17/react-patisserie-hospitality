type FieldErrors = Record<string, string[] | undefined>;

export class ApiError extends Error {
  status: number;
  fields?: FieldErrors;

  constructor(status: number, message: string, fields?: FieldErrors) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

export async function api<T>(
  path: string,
  { method = "GET", body }: Options = {},
): Promise<T> {
  // FormData (e.g. a file upload) is sent as-is: the browser sets its own Content-Type.
  // Anything else is sent as JSON.
  const isForm = body instanceof FormData;

  const response = await fetch(`/api${path}`, {
    method,
    headers:
      body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      data.error ?? "Something went wrong",
      data.fields,
    );
  }

  if (response.status === 204) return undefined as T;

  return response.json();
}
