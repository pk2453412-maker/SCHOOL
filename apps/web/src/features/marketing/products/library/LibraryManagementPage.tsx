"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useMemo, useState } from "react";
import { Barcode, BookMarked, Library, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import { editorialPhotos } from "../../content/editorial-photos";

import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

interface SampleBookItem {
  accession: string;
  isbn: string;
  title: string;
  author: string;
  category: "Science" | "Literature" | "History" | "Mathematics";
  shelf: string;
  status: "Available" | "Issued" | "Reserved" | "Overdue";
  memberNote: string;
}

const sampleCatalog: readonly SampleBookItem[] = [
  {
    accession: "LIB-2026-000101",
    isbn: "978-81-7709-187-8",
    title: "Concepts of Physics · Vol. I",
    author: "H. C. Verma",
    category: "Science",
    shelf: "Rack A · Shelf 02",
    status: "Available",
    memberNote: "2 physical copies ready for barcode issue",
  },
  {
    accession: "LIB-2026-000214",
    isbn: "978-0-14-344234-1",
    title: "Malgudi Days (School Edition)",
    author: "R. K. Narayan",
    category: "Literature",
    shelf: "Rack C · Shelf 01",
    status: "Issued",
    memberNote: "Borrowed by Grade VIII-A · Due Friday",
  },
  {
    accession: "LIB-2026-000309",
    isbn: "978-0-19-807740-4",
    title: "A History of Modern India",
    author: "Bipan Chandra",
    category: "History",
    shelf: "Rack D · Shelf 04",
    status: "Reserved",
    memberNote: "Hold placed for Class XI Humanities seminar",
  },
  {
    accession: "LIB-2026-000412",
    isbn: "978-93-5283-456-2",
    title: "Higher Algebra Problem Book",
    author: "Hall & Knight",
    category: "Mathematics",
    shelf: "Rack B · Shelf 03",
    status: "Overdue",
    memberNote: "3 days past due · Return reminder queued",
  },
];

const faqs = [
  {
    question: "Does Arclivo support ISBN and barcode-based book issue and return?",
    answer:
      "Yes. Librarians import catalogs via CSV with ISBN-10/ISBN-13 validation, assign sequential accession numbers and barcodes per copy, and track issue, return, and reservation status.",
  },
  {
    question: "How are overdue books and library fines handled?",
    answer:
      "Return due dates track automatically against active issue transactions, highlighting overdue copies and recording fine assessments per library member.",
  },
  {
    question: "Can we verify physical shelf stock without disrupting daily lending?",
    answer:
      "Yes. Stock verification workflows reconcile scanned accession numbers against active issued copies and shelf locations.",
  },
] as const;

export function LibraryManagementPage() {
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [search, setSearch] = useState("");

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sampleCatalog.filter((book) => {
      const catOk = categoryFilter === "All" || book.category === categoryFilter;
      const qOk =
        !q ||
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.accession.toLowerCase().includes(q) ||
        book.isbn.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [categoryFilter, search]);

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="library" demo="/book-demo?interest=school-erp" />
      <div id="explore" className={s.experience} data-page="library">
        {/* INTERACTIVE CATALOGUE EXPLORER */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Interactive Library Catalogue</span>
                <h2 className={s.title}>Find a book or check a loan.</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <label htmlFor="library-demo-search" className="sr-only">
                    Search sample library books
                  </label>
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#475467]"
                    aria-hidden="true"
                  />
                  <input
                    id="library-demo-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, ISBN, accession..."
                    className="h-10 rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] pr-3 pl-9 text-xs text-[#101828]"
                  />
                </div>
              </div>
            </div>

            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Filter library books by subject"
            >
              {["All", "Science", "Literature", "History", "Mathematics"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={categoryFilter === cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={cn(
                    "cursor-pointer rounded-[6px] border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    categoryFilter === cat
                      ? "border-[#1746D1] bg-[#1746D1] text-white"
                      : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-[12px] border border-[#E4E7EC] bg-[#FFFFFF]">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#F8FAFC] px-5 py-3 text-xs font-semibold text-[#475467]">
                <span>Fictional Catalogue Preview ({filteredBooks.length} titles)</span>
                <span className="font-mono text-[11px] text-[#1746D1]">
                  Barcode &amp; Accession Sync
                </span>
              </div>
              {filteredBooks.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#475467]">
                  No sample titles matched that filter. Reset search or select All subjects.
                </div>
              ) : (
                <ul className="divide-y divide-[#E4E7EC]">
                  {filteredBooks.map((book) => (
                    <li
                      key={book.accession}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#1746D1]">
                          <span>{book.accession}</span>
                          <span className="text-[#CBD5E1]">•</span>
                          <span className="text-[#475467]">ISBN {book.isbn}</span>
                        </div>
                        <p className="text-sm font-bold text-[#081B38]">{book.title}</p>
                        <p className="text-xs text-[#475467]">
                          {book.author} · {book.shelf} · {book.memberNote}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "w-fit shrink-0 rounded-[5px] px-2.5 py-1 text-xs font-semibold",
                          book.status === "Available" && "bg-[#D1FAE5] text-[#065F46]",
                          book.status === "Issued" && "bg-[#EFF5FF] text-[#1746D1]",
                          book.status === "Reserved" && "bg-[#F1F5F9] text-[#081B38]",
                          book.status === "Overdue" && "bg-[#FEF3C7] text-[#78350F]",
                        )}
                      >
                        {book.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* EDITORIAL SECOND ROW WITH LIBRARY COLLABORATION PHOTO */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <EditorialImage
                  photo={editorialPhotos["campus-library-collaboration"]}
                  sizes={editorialImageSizes.half}
                  className="aspect-[16/10]"
                />
              </div>
              <div className="grid gap-5 sm:grid-cols-3 lg:col-span-7">
                {[
                  {
                    icon: Barcode,
                    title: "Accession & Barcodes",
                    copy: "Patterned accession codes and copy barcodes prevent duplicate physical issues.",
                  },
                  {
                    icon: BookMarked,
                    title: "Reservations & Fines",
                    copy: "Hold requests, return windows, and overdue fine ledgers stay transparent.",
                  },
                  {
                    icon: Library,
                    title: "Stock Verification",
                    copy: "Audit physical racks against issued books without taking the library offline.",
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.title}
                      className="space-y-2.5 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-5"
                    >
                      <span className="flex size-8 items-center justify-center rounded-[6px] bg-[#EFF5FF] text-[#1746D1]">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <h3 className="marketing-font-display text-sm font-bold text-[#081B38]">
                        {card.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#475467]">{card.copy}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "HR & Payroll", href: "/products/hr-payroll" }}
          nextLink={{ label: "Transport Management", href: "/products/transport" }}
          items={[
            {
              category: "Product",
              title: "Inventory Management",
              summary:
                "Manage textbooks, laboratory stock, uniforms, and school assets on append-only ledgers.",
              href: "/products/inventory",
            },
            {
              category: "Product",
              title: "Learning Management",
              summary:
                "Connect reading lists and reference PDFs straight to classroom subject modules.",
              href: "/products/lms",
            },
            {
              category: "Solution",
              title: "For School Operations Teams",
              summary:
                "See how librarians, hostel wardens, and transport desks run daily workflows.",
              href: "/solutions/school-operations",
            },
          ]}
        />
      </div>
      <PageClose
        page="library"
        primaryHref="/book-demo?interest=school-erp"
        secondaryHref="/features#school-operations"
        secondaryLabel="All features"
      />
    </main>
  );
}
