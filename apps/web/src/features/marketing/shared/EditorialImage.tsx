import Image from "next/image";
import { cn } from "@arclivo/ui";

export interface EditorialPhoto {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export const editorialImageSizes = {
  wide: "(min-width: 1440px) 1328px, calc(100vw - 7vw)",
  half: "(min-width: 1440px) 640px, (min-width: 1024px) 45vw, calc(100vw - 2.5rem)",
  third: "(min-width: 1440px) 420px, (min-width: 1024px) 30vw, (min-width: 768px) 45vw, calc(100vw - 2.5rem)",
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
        "relative overflow-hidden rounded-[3px] border border-[#DCDCD5]/80 bg-[#E7E4DC]",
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
