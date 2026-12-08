const localesByCountry = {
  BR: ['pt-BR'],
  CA: ['fr'],
  BE: ['nl-BE', 'fr', 'de-BE'],
};

export function onRequestGet({ request }) {
  return Response.json({ locales: localesByCountry[request.cf?.country] ?? [] }, {
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
