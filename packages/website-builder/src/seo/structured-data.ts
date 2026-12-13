import { resolveCanonicalUrl } from "./canonical";

export interface StructuredDataInput {
  schoolName: string;
  canonicalHostname: string | null;
  defaultLocale?: string;
  pageTitle: string;
  pageSlug: string;
  pageDescription?: string;
  organizationType?: "School" | "EducationalOrganization" | "Organization";
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  logoUrl?: string | null;
  event?: {
    title: string;
    startAt: string;
    endAt?: string | null;
    venue?: string | null;
    description?: string;
  } | null;
  jobPosting?: {
    title: string;
    description: string;
    employmentType: string;
    postedAt?: string;
    validThrough?: string | null;
  } | null;
}

export function buildValidatedJsonLdGraph(input: StructuredDataInput): Record<string, unknown> {
  const pageUrl = resolveCanonicalUrl({
    canonicalHostname: input.canonicalHostname,
    pageSlug: input.pageSlug,
    locale: input.defaultLocale ?? "en",
    defaultLocale: input.defaultLocale ?? "en",
  });
  const rootUrl = resolveCanonicalUrl({
    canonicalHostname: input.canonicalHostname,
    pageSlug: "",
    locale: input.defaultLocale ?? "en",
    defaultLocale: input.defaultLocale ?? "en",
  });

  const graph: Array<Record<string, unknown>> = [];

  const orgNode: Record<string, unknown> = {
    "@type": input.organizationType ?? "School",
    name: input.schoolName,
    ...(rootUrl ? { url: rootUrl } : {}),
    ...(input.logoUrl ? { logo: input.logoUrl } : {}),
    ...(input.email ? { email: input.email } : {}),
    ...(input.phone ? { telephone: input.phone } : {}),
    ...(input.address ? { address: { "@type": "PostalAddress", streetAddress: input.address } } : {}),
  };
  graph.push(orgNode);

  graph.push({
    "@type": "WebSite",
    name: input.schoolName,
    ...(rootUrl ? { url: rootUrl } : {}),
    inLanguage: input.defaultLocale ?? "en",
  });

  graph.push({
    "@type": "WebPage",
    name: input.pageTitle,
    ...(pageUrl ? { url: pageUrl } : {}),
    ...(input.pageDescription ? { description: input.pageDescription } : {}),
    inLanguage: input.defaultLocale ?? "en",
  });

  const segments = input.pageSlug.split("/").filter(Boolean);
  if (segments.length > 0 && rootUrl) {
    const items: Array<Record<string, unknown>> = [
      { "@type": "ListItem", position: 1, name: "Home", item: rootUrl },
    ];
    let accum = "";
    segments.forEach((seg, index) => {
      accum = accum ? `${accum}/${seg}` : seg;
      const itemUrl = resolveCanonicalUrl({
        canonicalHostname: input.canonicalHostname,
        pageSlug: accum,
        locale: input.defaultLocale ?? "en",
        defaultLocale: input.defaultLocale ?? "en",
      });
      items.push({
        "@type": "ListItem",
        position: index + 2,
        name: index === segments.length - 1 ? input.pageTitle : seg,
        ...(itemUrl ? { item: itemUrl } : {}),
      });
    });
    graph.push({ "@type": "BreadcrumbList", itemListElement: items });
  }

  if (input.event) {
    graph.push({
      "@type": "Event",
      name: input.event.title,
      startDate: input.event.startAt,
      ...(input.event.endAt ? { endDate: input.event.endAt } : {}),
      ...(input.event.venue
        ? { location: { "@type": "Place", name: input.event.venue } }
        : {}),
      ...(input.event.description ? { description: input.event.description } : {}),
    });
  }

  if (input.jobPosting) {
    graph.push({
      "@type": "JobPosting",
      title: input.jobPosting.title,
      description: input.jobPosting.description,
      employmentType: input.jobPosting.employmentType,
      hiringOrganization: { "@type": "Organization", name: input.schoolName },
      ...(input.jobPosting.postedAt ? { datePosted: input.jobPosting.postedAt } : {}),
      ...(input.jobPosting.validThrough ? { validThrough: input.jobPosting.validThrough } : {}),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
