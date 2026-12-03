/**
 * Builds the browser URL for a static asset stored by the engine. The engine
 * stores assets relative to `static/` (e.g. `users/images/avatar.png`) and
 * serves them from `NEXT_PUBLIC_STATIC_URL` — falling back to the API origin
 * + `/static`. Absolute URLs (e.g. external avatars) pass through unchanged.
 */
function getStaticAssetUrl(assetPath: string): string {
  if (/^https?:\/\//.test(assetPath)) return assetPath;

  const staticUrl =
    process.env.NEXT_PUBLIC_STATIC_URL ??
    `${new URL(
      process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api"
    ).origin}/static`;

  return `${staticUrl.replace(/\/+$/, "")}/${assetPath.replace(/^\/+/, "")}`;
}

export { getStaticAssetUrl };
