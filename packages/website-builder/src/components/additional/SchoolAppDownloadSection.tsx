import { z } from "zod";
import type { WebsiteSectionRenderProps } from "../../types";
import { SchoolAppDownloadOptions } from "./SchoolAppDownloadOptions";

export const schoolAppDownloadSectionSchema = z.object({
  heading: z.string().trim().min(1).max(120).default("Download Our School App"),
  description: z.string().trim().max(300).optional(),
  showApplicationLogo: z.boolean().default(true),
  showQrCode: z.boolean().default(true),
  showInstructions: z.boolean().default(true),
  showAndroid: z.boolean().default(true),
  showIphone: z.boolean().default(true),
}).strict();

type Config = z.infer<typeof schoolAppDownloadSectionSchema>;

export function SchoolAppDownloadSection({ sectionId, config, media, school, mode }: WebsiteSectionRenderProps<Config>) {
  const headingId = sectionId + "-app-download-heading";
  const logo = config.showApplicationLogo && school.logoAssetId ? media[school.logoAssetId] : undefined;
  return <section className="website-section app-download-section" aria-labelledby={headingId}>
    <div className="website-container">
      <p className="section-eyebrow">{school.schoolName}</p>
      <h2 id={headingId}>{config.heading}</h2>
      {config.description ? <p>{config.description}</p> : null}
      <SchoolAppDownloadOptions android={config.showAndroid} iphone={config.showIphone} qr={config.showQrCode}
        logo={logo?.approvedForPublic ? logo.url : null} preview={mode === "preview"} />
      {config.showInstructions ? <p className="app-download-note">See verified installation instructions and current platform availability on the download page.</p> : null}
    </div>
  </section>;
}
