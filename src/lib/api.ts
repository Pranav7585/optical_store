export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errObj = data && typeof data === 'object' ? (data as { error?: string; code?: string }) : {};
    throw new ApiError(res.status, errObj.error || `Request failed (${res.status})`, errObj.code);
  }
  return data as T;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result.replace(/^data:[^;]+;base64,/, ''));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImage(productId: string, file: File, altText = '', variantId?: string) {
  const dataBase64 = await fileToBase64(file);
  return apiFetch<{ image: { id: string; url: string; altText: string; variantId: string | null; sortOrder: number } }>(
    '/api/media',
    {
      method: 'POST',
      body: JSON.stringify({
        productId,
        altText,
        variantId: variantId || null,
        contentType: file.type,
        dataBase64,
      }),
    },
  );
}
