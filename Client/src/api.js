export async function getResponseError(response, fallback) {
  try {
    const result = await response.json();
    return typeof result?.error === "string" ? result.error : fallback;
  } catch {
    return fallback;
  }
}
