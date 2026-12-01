const configuredStorefrontUrl = import.meta.env.VITE_STOREFRONT_URL?.trim();

export function storefrontUrl(path = "/"): string {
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

  const storefront = new URL(window.location.origin);
  if (["localhost", "127.0.0.1"].includes(storefront.hostname)) {
    storefront.hostname = "127.0.0.1";
    storefront.port = "5173";
  } else {
    storefront.hostname = storefront.hostname.replace(/^admin\./i, "");
  }

  return `${storefront.origin}${normalizedPath}`;
}

export function storefrontHomeUrl(): string {
  return storefrontUrl("/");
}
