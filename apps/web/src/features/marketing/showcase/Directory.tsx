"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import { useState } from "react";
import { Tabs } from "../homepage/HomeElements";
import { editorialPhotos } from "../content/editorial-photos";
import { PageCover } from "./PageCover";
import { PageClose } from "./PageBands";
import { pages, type PageKey } from "./pages";
import { hindiCopy, hindiNames } from "./hindi";
import { useMarketingLocale } from "../localization";
import s from "./showcase.module.css";

type Group = {
  hi: { label: string; heading: string };
  label: string;
  heading: string;
  items: PageKey[];
};
const products: Group[] = [
  {
    label: "Manage",
    heading: "Start at the school office.",
    hi: { label: "प्रबंधन", heading: "स्कूल कार्यालय से शुरुआत करें।" },
    items: [
      "erp",
      "admissions",
      "student-management",
      "attendance",
      "people",
      "finance",
      "documents",
    ],
  },
  {
    label: "Educate",
    heading: "Plan the week in class.",
    hi: { label: "पढ़ाई", heading: "हफ़्ते की पढ़ाई की योजना बनाएँ।" },
    items: ["lms", "timetable", "homework", "examinations", "library"],
  },
  {
    label: "Connect",
    heading: "Keep families in the loop.",
    hi: { label: "संपर्क", heading: "परिवारों को ख़बर देते रहें।" },
    items: ["website-builder", "communication", "mobile-apps"],
  },
  {
    label: "Understand",
    heading: "See what needs attention.",
    hi: { label: "विश्लेषण", heading: "देखें कहाँ ध्यान देना है।" },
    items: ["analytics", "automation", "multi-branch"],
  },
  {
    label: "Operations",
    heading: "Look after the campus.",
    hi: { label: "संचालन", heading: "परिसर की व्यवस्था सँभालें।" },
    items: ["transport", "hostel", "inventory"],
  },
];
const solutions: Group[] = [
  {
    label: "School leadership",
    heading: "Start with the decisions you make.",
    hi: { label: "स्कूल नेतृत्व", heading: "अपनी ज़िम्मेदारी के अनुसार चुनें।" },
    items: ["SchoolOwners", "Principals", "Administrators", "Accountants"],
  },
  {
    label: "School community",
    heading: "From today’s class to tonight’s homework.",
    hi: { label: "स्कूल समुदाय", heading: "कक्षा से घर तक की पढ़ाई।" },
    items: ["Teachers", "Parents", "Students", "SchoolOperations"],
  },
  {
    label: "School type",
    heading: "Find the way your school works.",
    hi: { label: "स्कूल का प्रकार", heading: "अपने स्कूल के हिसाब से चुनें।" },
    items: ["Schools", "SchoolGroups", "MultiBranchSchools", "ResidentialSchools"],
  },
];
export const directoryGroups = { products, solutions };
function matchRank(key: PageKey, term: string) {
  const item = pages[key];
  const names = [item.label, hindiNames[item.href], key].map((name) =>
    name?.toLowerCase().normalize("NFC"),
  );
  if (names.includes(term)) return 3;
  if (names.some((name) => name?.includes(term))) return 2;
  const details = [
    item.href,
    item.description,
    item.title,
    item.emphasis,
    ...Object.values(hindiCopy[key]),
  ]
    .join(" ")
    .toLowerCase()
    .normalize("NFC");
  return details.includes(term) ? 1 : 0;
}

export function Directory({ kind }: { kind: keyof typeof directoryGroups }) {
  const [index, set] = useState(0);
  const [query, search] = useState("");
  const hi = useMarketingLocale().locale === "hi";
  const groups = directoryGroups[kind].map((g) => (hi ? { ...g, ...g.hi } : g));
  const group = groups[index]!;
  const product = kind === "products",
    page = product ? "overview" : "Solutions";
  const term = query.trim().toLowerCase().normalize("NFC");
  const searchLabel = hi ? (product ? "उत्पाद खोजें" : "भूमिका या स्कूल का प्रकार खोजें") : "Search " + kind;
  const results = term
    ? groups
        .flatMap((g) => g.items)
        .map((key) => ({ key, rank: matchRank(key, term) }))
        .filter(({ rank }) => rank > 0)
        .sort((a, b) => b.rank - a.rank)
        .map(({ key }) => key)
    : group.items;
  const featured = results[0] ? pages[results[0]] : undefined;
  const photo = featured && editorialPhotos[featured.photo];
  return (
    <main className={s.page} id="main-content">
      <PageCover page={page} />
      <section className={s.directory} id="explore">
        <div className="marketing-container">
          <div className={s.bar}>
            <h2 className={s.title}>
              {hi
                ? product
                  ? "उत्पाद देखें"
                  : "समाधान देखें"
                : product
                  ? "Explore products"
                  : "Explore solutions"}
            </h2>
            <div className={s.search}>
              <Search aria-hidden size={18} />
              <input
                type="search"
                aria-label={searchLabel}
                value={query}
                placeholder={hi || product ? searchLabel : "Find a role or school type"}
                onChange={(e) => search(e.target.value)}
              />
              {query && (
                <button
                  aria-label={hi ? "खोज मिटाएँ" : "Clear search"}
                  type="button"
                  onClick={() => search("")}
                >
                  <X size={17} aria-hidden />
                </button>
              )}
            </div>
          </div>
          <Tabs
            title={
              hi
                ? product
                  ? "उत्पाद श्रेणियाँ"
                  : "समाधान श्रेणियाँ"
                : product
                  ? "Product families"
                  : "Solution groups"
            }
            items={groups.map((g, i) => (
              <span key={g.label}>
                <small>0{i + 1}</small> {g.label}
              </span>
            ))}
            value={index}
            change={(i) => {
              set(i);
              search("");
            }}
            className={s.filters}
          />
          {term && (
            <p className={s.count} role="status">
              {hi ? (
                results.length + " परिणाम मिले"
              ) : (
                <>
                  {results.length} {results.length === 1 ? "match" : "matches"} across all {kind}
                </>
              )}
            </p>
          )}
          {featured && photo ? (
            <div
              role="tabpanel"
              aria-label={term ? (hi ? "खोज परिणाम" : "Search results") : group.label}
              className={s.collection}
            >
              <div className={s.feature} key={featured.href}>
                <Image src={photo.src} alt={photo.alt} fill sizes="(max-width:760px) 95vw, 42vw" />
                <h3>
                  {term
                    ? hi
                      ? (hindiNames[featured.href] ?? featured.label)
                      : featured.label
                    : group.heading}
                </h3>
              </div>
              <div className={s.entries}>
                {results.map((key) => {
                  const item = pages[key];
                  return (
                    <Link key={key} prefetch={false} href={item.href}>
                      <div>
                        <h3>
                          {hi ? (hindiNames[item.href] ?? item.label) : item.label}
                          {key === "mobile-apps" && <small>{hi ? "झलक" : "Preview"}</small>}
                        </h3>
                        <p>{hi ? hindiCopy[key].description : item.description}</p>
                      </div>
                      <ArrowUpRight size={22} aria-hidden />
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className={s.empty}>
              {hi ? "कोई परिणाम नहीं मिला। कुछ और खोजें या " : "No matches. Try another search or "}
              <button onClick={() => search("")}>{hi ? "खोज मिटाएँ" : "clear the search"}</button>
              {hi ? "।" : "."}
            </div>
          )}
        </div>
      </section>
      <section className={s.links}>
        <div className="marketing-container">
          {(product
            ? [
                ["Search all features", "/features"],
                ["Find your role", "/solutions"],
                ["Take the guided tour", "/tour"],
              ]
            : [
                ["View all products", "/products"],
                ["Try the demo school", "/demo/school"],
                ["Plan your rollout", "/implementation"],
              ]
          ).map(([label, href]) => (
            <Link href={href!} key={href}>
              {hi ? (hindiNames[href!] ?? label) : label}
              <ArrowRight aria-hidden size={20} />
            </Link>
          ))}
        </div>
      </section>
      <PageClose page={page} />
    </main>
  );
}
