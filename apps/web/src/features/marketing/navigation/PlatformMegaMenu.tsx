"use client";

import Link from "next/link";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { editorialPhotos } from "../content/editorial-photos";
import { EditorialImage } from "../shared/EditorialImage";
import { label, panels, sections, menuLabels, type Menu, type Entry } from "./directory";
import s from "./navigation.module.css";

export function MenuLink({ item, onClose }: { item: Entry; onClose: () => void }) {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <Link prefetch={false} className={s.row} href={item.href} onClick={onClose}>
      <span>{label(item, hi)}</span>
      {item.status === "PREVIEW" && <small>{hi ? "झलक" : "Preview"}</small>}
    </Link>
  );
}

export function MenuFeature({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const { feature, photo } = panels[menu];
  const hi = useMarketingLocale().locale === "hi";
  return (
    <Link prefetch={false} className={s.feature} href={feature.href} onClick={onClose}>
      <EditorialImage
        photo={editorialPhotos[photo]}
        sizes="(max-width: 620px) 90vw, 320px"
        className={s.photo}
      />
      <span>
        {label(feature, hi)} <ArrowUpRight size={19} aria-hidden />
      </span>
    </Link>
  );
}

export function PlatformMegaMenu({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const { locale, t } = useMarketingLocale();
  const hi = locale === "hi";
  const panel = panels[menu];
  return (
    <div
      className={s.panel}
      id={menu + "-dropdown"}
      role="region"
      aria-label={hi ? t(menuLabels[menu]) : panel.name}
    >
      <div className={`marketing-container ${s.layout}`}>
        <div className={s.columns} data-menu={menu}>
          {sections[menu].map(({ title, hindi, items, icon: Icon }) => (
            <section className={s.group} key={title}>
              <Icon size={23} strokeWidth={1.6} aria-hidden />
              <h2>{hi ? hindi : title}</h2>
              {items.map((item) => (
                <MenuLink key={item.href} item={item} onClose={onClose} />
              ))}
            </section>
          ))}
        </div>
        <MenuFeature menu={menu} onClose={onClose} />
      </div>
      <div className={s.shortcutBand}>
        <div className={`marketing-container ${s.shortcuts}`}>
          {panel.shortcuts.map((item) => (
            <Link prefetch={false} key={item.href} href={item.href} onClick={onClose}>
              {label(item, hi)}
              <ArrowRight size={15} aria-hidden />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
