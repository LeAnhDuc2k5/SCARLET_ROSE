import { serializeJsonLd, type JsonLdDocument } from './seo';

// Server Component: the JSON-LD is in the response HTML, with no browser effect or extra API call.
export function StructuredData({ data }: { data: JsonLdDocument }) {
  return <script id="scarlet-rose-structured-data" type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
