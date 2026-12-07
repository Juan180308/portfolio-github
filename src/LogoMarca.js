const LOGO_MARCA_CACHE_KEY_ = 'A3_LOGO_MARCA_DATA_URI_V1';
const LOGO_MARCA_CACHE_TTL_ = 21600;

function logoMarcaFallback_() {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1152">' +
    '<rect x="432" y="454" width="140" height="242" rx="28" fill="#FA4B00"/>' +
    '<path d="M462 508 L502 642 L542 508" stroke="#ffffff" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<text x="628" y="632" font-family="Schibsted Grotesk,Inter,Segoe UI,Arial,sans-serif" font-weight="800" font-size="164" letter-spacing="-4" fill="#ffffff">vértice ooh</text>' +
    '</svg>';
  return 'data:image/svg+xml;base64,' + Utilities.base64Encode(Utilities.newBlob(svg, 'image/svg+xml').getBytes ? Utilities.newBlob(svg, 'image/svg+xml').getBytes() : svg);
}

function logoMarca_() {
  try {
    const cache = typeof CacheService !== 'undefined' && CacheService.getScriptCache ? CacheService.getScriptCache() : null;
    if (cache) {
      const emCache = cache.get(LOGO_MARCA_CACHE_KEY_);
      if (emCache && emCache.indexOf('data:image/') === 0) return emCache;
    }
    const uri = logoMarcaFallback_();
    if (cache && uri.length <= 95000) {
      try { cache.put(LOGO_MARCA_CACHE_KEY_, uri, LOGO_MARCA_CACHE_TTL_); } catch (_) {}
    }
    return uri;
  } catch (_) {
    return logoMarcaFallback_();
  }
}

function autorizarLogoMarca() {
  return logoMarca_();
}
