"use client";

import Link from "next/link";
import { useMarketingLocale } from "@/features/marketing/localization";
import { roleGuides, roleKeys } from "@/features/marketing/product-assistant/role-guides";
import { defaultTasks } from "@/features/marketing/product-assistant/role-defaults";
import { roleTasks, taskById } from "@/features/marketing/product-assistant/role-tasks";
import { roleRevision } from "@/features/marketing/product-assistant/role-search";

const localTasks = roleTasks.filter((t) => !t.source);
const section =
  "scroll-mt-32 rounded-2xl border border-(--marketing-border) bg-white p-5 target:border-(--marketing-cobalt) target:ring-2 target:ring-blue-100 sm:p-7";
const chip =
  "rounded-lg bg-(--marketing-soft-blue) px-3 py-2 text-sm font-medium text-(--marketing-cobalt) hover:underline";

export default function RoleDirectory() {
  const { locale: lang } = useMarketingLocale();
  const hi = lang === "hi";
  return (
    <main className="mx-auto max-w-6xl px-5 py-12 text-(--marketing-navy) sm:py-16" lang={lang}>
      <Link href="/help" className="text-sm font-semibold text-(--marketing-cobalt)">
        ← {hi ? "सहायता केंद्र" : "Help Center"}
      </Link>
      <h1 id="roles" className="mt-5 scroll-mt-32 text-4xl font-bold tracking-tight">
        {hi ? "भूमिका के अनुसार सहायता" : "Help by role"}
      </h1>
      <p className="mt-4 max-w-3xl leading-7 text-(--marketing-slate)">
        {hi
          ? "अपनी भूमिका चुनकर सामान्य काम और उनके चरण देखें। आपकी वास्तविक अनुमति स्कूल, शाखा और सक्रिय सुविधाओं पर निर्भर है। यहाँ भूमिका चुनने से पहुँच नहीं बदलती।"
          : "Choose a role to see common tasks and instructions. Your actual permissions depend on your school, branch and enabled features. Selecting a guide does not change your access."}
      </p>
      <p className="mt-3 text-xs font-semibold text-(--marketing-slate)">
        {roleKeys.length} {hi ? "भूमिकाएँ" : "roles"} · {hi ? "संस्करण" : "Guide version"}{" "}
        {roleRevision}
      </p>
      <nav aria-label={hi ? "भूमिकाएँ" : "Roles"} className="my-8 flex flex-wrap gap-2">
        {roleKeys.map((key) => (
          <a key={key} className={chip} href={"#" + key.toLowerCase()}>
            {roleGuides[key].name[lang]}
          </a>
        ))}
      </nav>
      <div className="grid items-start gap-4 md:grid-cols-2">
        {roleKeys.map((key) => {
          const role = roleGuides[key];
          const ids = [...new Set([...role.tasks, ...defaultTasks[key]])];
          return (
            <article key={key} id={key.toLowerCase()} className={section}>
              <h2 className="text-xl font-semibold">{role.name[lang]}</h2>
              <p className="my-3 leading-6 text-(--marketing-slate)">{role.focus[lang]}</p>
              <div className="flex flex-wrap gap-2">
                {ids.map((id) => {
                  const t = taskById.get(id);
                  if (!t) return null;
                  return t.source ? (
                    <Link key={id} className={chip} prefetch={false} href={"/help/" + t.source}>
                      {t.label[lang]} ↗
                    </Link>
                  ) : (
                    <a key={id} className={chip} href={"#task-" + id}>
                      {t.label[lang]}
                    </a>
                  );
                })}
              </div>
              <a href="#roles" className="mt-4 inline-block text-xs font-medium hover:underline">
                ↑ {hi ? "सभी भूमिकाएँ" : "All roles"}
              </a>
            </article>
          );
        })}
      </div>
      <h2 className="mt-14 mb-6 text-3xl font-bold">{hi ? "काम के चरण" : "Task instructions"}</h2>
      <div className="grid items-start gap-4 md:grid-cols-2">
        {localTasks.map((t) => (
          <article key={t.id} id={"task-" + t.id} className={section}>
            <h3 className="text-lg font-semibold">{t.label[lang]}</h3>
            <p className="mt-2 leading-7 text-(--marketing-slate)">{t.answer[lang]}</p>
            <a href="#roles" className="mt-4 inline-block text-xs font-medium hover:underline">
              ↑ {hi ? "सभी भूमिकाएँ" : "All roles"}
            </a>
          </article>
        ))}
      </div>
    </main>
  );
}
