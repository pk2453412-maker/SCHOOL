"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { editorialPhotos, type EditorialPhotoKey } from "../content/editorial-photos";
import { useMarketingLocale } from "../localization";
import s from "./editorial.module.css";

type Text = [label: string, title: string, accent: string, intro: string];
type Story = {
  en: Text;
  hi: Text;
  photo: EditorialPhotoKey;
  action: [href: string, label: string, hindi: string];
  next?: [href: string, label: string, hindi: string];
  dark?: boolean;
};
const stories = {
  about: {
    en: [
      "About ArclivoLabs",
      "Infrastructure for schools",
      "that grow together.",
      "A teacher marks attendance. A parent checks the bus route. An accountant finds a receipt. We build the software that connects those moments.",
    ],
    hi: [
      "आर्कलिवो लैब्स",
      "एक स्कूल के",
      "सभी काम साथ।",
      "शिक्षक की हाज़िरी से लेकर अभिभावक के बस रूट और फ़ीस की रसीद तक, हम रोज़ के इन कामों को एक जगह जोड़ते हैं।",
    ],
    photo: "school-morning-arrival",
    action: ["/company/vision", "Our vision", "हमारी सोच"],
    next: ["/book-demo", "Book a demo", "डेमो बुक करें"],
  },
  vision: {
    en: [
      "Our vision",
      "More of the day",
      "for teaching.",
      "We want a change in a timetable to reach the right classroom and the right family without a second round of calls, messages or paperwork.",
    ],
    hi: [
      "हमारी सोच",
      "पढ़ाने के लिए",
      "और समय।",
      "समय सारणी में बदलाव हो तो उसकी जानकारी सही कक्षा और परिवार तक पहुँचे। बार-बार फ़ोन करने या काग़ज़ भरने की ज़रूरत न पड़े।",
    ],
    photo: "primary-school-learning",
    action: ["#explore", "Our commitments", "हमारे संकल्प"],
    next: ["/roadmap", "Product roadmap", "आगे की योजनाएँ"],
    dark: true,
  },
  careers: {
    en: [
      "Careers at ArclivoLabs",
      "Build for the people",
      "behind a school day.",
      "Work on the details that matter at 8 a.m. A class list that’s ready. A bus route a parent can find. A register a teacher can trust.",
    ],
    hi: [
      "करियर",
      "स्कूलों के लिए",
      "हमारे साथ काम करें।",
      "हम शिक्षकों, परिवारों और स्कूल टीमों के रोज़मर्रा के काम आसान बनाने वाले सॉफ़्टवेयर पर काम करते हैं।",
    ],
    photo: "school-teacher-team",
    action: ["#explore", "Meet the teams", "हमारी टीमें"],
    next: ["/contact?category=general-company", "Get in touch", "संपर्क करें"],
  },
  partners: {
    en: [
      "School partnerships",
      "Know your schools.",
      "Bring us together.",
      "Introduce Arclivo to the schools you work with. We’ll help their teams explore the software, plan a rollout and get started.",
    ],
    hi: [
      "साझेदारी",
      "अपने क्षेत्र के स्कूलों को",
      "हमसे जोड़ें।",
      "आप स्कूलों से परिचय कराएँ। हम उनकी टीम को सॉफ़्टवेयर दिखाने और शुरुआत की योजना बनाने में मदद करेंगे।",
    ],
    photo: "school-leadership-planning",
    action: ["/partner/apply", "Apply to partner", "आवेदन करें"],
    next: ["/partner/login", "Partner login", "पार्टनर लॉगिन"],
    dark: true,
  },
  help: {
    en: [
      "Customer support",
      "Help with your",
      "school account.",
      "Find a login guide, set up the school app or contact the team that handles your account.",
    ],
    hi: [
      "ग्राहक सहायता",
      "स्कूल खाते के लिए",
      "सहायता पाएँ।",
      "लॉगिन और ऐप सेटअप के निर्देश देखें या अपने खाते की सहायता टीम से संपर्क करें।",
    ],
    photo: "parent-school-connection",
    action: ["/help", "Browse help guides", "सहायता गाइड"],
    next: ["/login", "Sign in", "लॉगिन करें"],
  },
  technology: {
    en: [
      "Technology",
      "Built for",
      "institutional independence.",
      "Follow a school record from the screen to storage. See where Arclivo checks who can read it, who can make changes and which school it belongs to.",
    ],
    hi: [
      "तकनीक",
      "हर स्कूल का डेटा",
      "अलग और सुरक्षित।",
      "देखें कि आर्कलिवो हर रिकॉर्ड का स्कूल और उसे देखने या बदलने वाले की अनुमति कैसे जाँचता है।",
    ],
    photo: "digital-learning-library",
    action: ["#explore", "Explore the architecture", "तकनीक देखें"],
    next: ["/security", "Security controls", "सुरक्षा"],
    dark: true,
  },
  roadmap: {
    en: [
      "Product roadmap",
      "What we’re building",
      "for schools.",
      "Follow ideas from early research to release. Plans and dates may change as we test each feature with school workflows.",
    ],
    hi: [
      "उत्पाद रोडमैप",
      "स्कूलों के लिए",
      "आगे क्या है?",
      "शुरुआती विचारों से जारी सुविधाओं तक की प्रगति देखें। जाँच के दौरान योजनाएँ और तारीखें बदल सकती हैं।",
    ],
    photo: "campus-library-collaboration",
    action: ["#explore", "Browse by stage", "चरण देखें"],
    next: ["/changelog", "Release notes", "नए अपडेट"],
  },
  trust: {
    en: [
      "Trust Center",
      "School records.",
      "Clear boundaries.",
      "See how Arclivo separates school data, checks permissions and limits access to student information. Review the controls in place today.",
    ],
    hi: [
      "भरोसा और सुरक्षा",
      "स्कूल के रिकॉर्ड,",
      "तय अनुमतियाँ।",
      "जानें कि स्कूलों का डेटा कैसे अलग रखा जाता है और विद्यार्थी की जानकारी देखने की अनुमति कैसे जाँची जाती है।",
    ],
    photo: "school-administration-office",
    action: ["#explore", "Review safeguards", "सुरक्षा देखें"],
    next: ["/status", "Inspect Live Runtime Health", "सिस्टम की स्थिति"],
    dark: true,
  },
} satisfies Record<string, Story>;

export function Portrait({
  photo,
  priority = true,
}: {
  photo: EditorialPhotoKey;
  priority?: boolean;
}) {
  const image = editorialPhotos[photo];
  return (
    <div className={s.portrait}>
      <Image
        src={image.src}
        alt={image.alt}
        fill
        sizes="(max-width: 820px) 94vw, 48vw"
        preload={priority}
      />
      <svg className={s.sun} aria-hidden viewBox="0 0 70 62" fill="none">
        <path
          d="M5 47L31 53M24 17L42 37M55 4L57 25"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
export function Heading({ en, hi, children }: { en: Text; hi: Text; children?: ReactNode }) {
  const { locale } = useMarketingLocale();
  const [label, title, accent, intro] = locale === "hi" ? hi : en;
  return (
    <div className={s.intro} lang={locale}>
      <p className={s.label}>{label}</p>
      <h1>
        {title} <em>{accent}</em>
      </h1>
      <p className={s.description}>{intro}</p>
      {children}
    </div>
  );
}
export function StoryHero({ name }: { name: keyof typeof stories }) {
  const { locale } = useMarketingLocale();
  const story: Story = stories[name];
  const lang = locale === "hi" ? 2 : 1;
  const { action, next } = story;
  return (
    <section className={s.hero} data-dark={story.dark}>
      <div className={"marketing-container " + s.spread}>
        <Heading en={story.en} hi={story.hi}>
          <div className={s.actions}>
            <Link
              href={action[0]}
              className="marketing-action"
              data-variant={story.dark ? "gold" : undefined}
            >
              {action[lang]}
              {action[0].startsWith("#") ? (
                <ArrowDown size={18} aria-hidden />
              ) : (
                <ArrowRight size={18} aria-hidden />
              )}
            </Link>
            {next && (
              <Link className={s.link} href={next[0]}>
                {next[lang]} <ArrowRight size={16} aria-hidden />
              </Link>
            )}
          </div>
          {name === "partners" && (
            <Link className={s.statusLink} href="/partner/application-status">
              {lang === 2 ? "आवेदन की स्थिति देखें" : "Check application status"}
            </Link>
          )}
        </Heading>
        <Portrait photo={story.photo} />
      </div>
    </section>
  );
}

export function StartPanel({
  en,
  hi,
  children,
  dark = false,
}: {
  en: Text;
  hi: Text;
  children?: ReactNode;
  dark?: boolean;
}) {
  return (
    <section className={s.start} data-dark={dark}>
      <div className={"marketing-container " + s.lead}>
        <Heading en={en} hi={hi} />
        {children && <div className={s.companion}>{children}</div>}
      </div>
    </section>
  );
}

export function Enquiry({
  en,
  hi,
  photo,
  children,
  aside,
  kind,
}: {
  en: Text;
  hi: Text;
  photo?: EditorialPhotoKey;
  children: ReactNode;
  aside?: ReactNode;
  kind: "booking" | "contact" | "quote" | "callback";
}) {
  return (
    <main id="main-content" className={s.page} data-form={kind}>
      <section className={s.enquiry}>
        <div className={"marketing-container " + s.columns}>
          <div className={s.story}>
            <Heading en={en} hi={hi} />
            {photo && <Portrait photo={photo} />}
            {aside}
          </div>
          <div className={s.paper} id="request">
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}
