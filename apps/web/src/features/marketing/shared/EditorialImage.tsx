import Image from "next/image";
import { cn } from "@arclivo/ui";

export interface EditorialPhoto {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export const editorialImageSizes = {
  wide: "(min-width: 1380px) 1280px, calc(100vw - 6vw)",
  half: "(min-width: 1380px) 620px, (min-width: 1024px) 46vw, calc(100vw - 2rem)",
  third: "(min-width: 1380px) 410px, (min-width: 1024px) 30vw, (min-width: 768px) 45vw, calc(100vw - 2rem)",
};

export function EditorialImage({
  photo,
  sizes,
  className,
  imageClassName,
  transition = false,
  priority = false,
}: {
  photo: EditorialPhoto;
  sizes: string;
  className?: string;
  imageClassName?: string;
  transition?: boolean;
  priority?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[10px] border border-[#E4E7EC] bg-[#F1F5F9]",
        className,
      )}
    >
      <Image
        key={photo.src}
        src={photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        sizes={sizes}
        priority={priority}
        className={cn(
          "block size-full object-cover transition-transform duration-500 ease-out",
          transition && "marketing-photo-transition",
          imageClassName,
        )}
      />
    </div>
  );
}
