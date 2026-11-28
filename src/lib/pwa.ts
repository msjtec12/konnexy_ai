export async function initializePwa() {
  const host = window.location.hostname.toLowerCase();
  const isIframe = window.self !== window.top;
  const swDisabled = new URLSearchParams(window.location.search).get("sw") === "off";
  const isLocal = host === "localhost" || host === "127.0.0.1";
  const refused = !import.meta.env.PROD || isIframe || swDisabled || isLocal;

  if (!("serviceWorker" in navigator)) return;

  if (refused) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((r) =>
          [r.active?.scriptURL, r.waiting?.scriptURL, r.installing?.scriptURL].some(
            (url) => url && new URL(url).pathname === "/sw.js",
          ),
        )
        .map((r) => r.unregister()),
    );
    return;
  }

  // No private app pages are cached: only icons and versioned static assets.
  const registration = await navigator.serviceWorker.register("/sw.js");
  void registration.update();
}
