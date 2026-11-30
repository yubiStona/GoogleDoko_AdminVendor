const configuredStorefrontUrl = import.meta.env.VITE_STOREFRONT_URL?.trim();

export function customerStorefrontUrl(path = "/login"): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (configuredStorefrontUrl) {
    try {
      const parsed = new URL(configuredStorefrontUrl);
      if (
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
        parsed.port === "5174"
      ) {
        parsed.port = "5173";
        return `${parsed.origin}${normalizedPath}`;
      }
      return `${configuredStorefrontUrl.replace(/\/+$/, "")}${normalizedPath}`;
    } catch {
      return `${configuredStorefrontUrl.replace(/\/+$/, "")}${normalizedPath}`;
    }
  }

  const { protocol, hostname } = window.location;
  const local = hostname === "localhost" || hostname === "127.0.0.1";
  const storefrontOrigin = local
    ? `${protocol}//${hostname}:5173`
    : `${protocol}//${hostname.replace(/^admin\./, "")}`;
  return `${storefrontOrigin}${normalizedPath}`;
}
