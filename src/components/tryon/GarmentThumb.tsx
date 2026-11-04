import { getGarment } from "@/lib/garments";
import type { GarmentChoice, GarmentTemplate } from "@/types/tryon";
import { GarmentFlat } from "./GarmentFlat";

type Source = { template: GarmentTemplate } | { choice: GarmentChoice };

/** Vignette d'un vêtement à plat sur fond clair, comme une photo de catalogue. */
export function GarmentThumb({ source, className }: { source: Source; className?: string }) {
  const choice = "choice" in source ? source.choice : null;
  const template = "template" in source ? source.template : getGarment(choice?.templateId ?? null);
  const upload = choice?.upload ?? null;
  const photo = upload?.url ?? template?.photo;
  const color = choice?.color ?? template?.defaultColor;

  return (
    <span className={`grid place-items-center overflow-hidden bg-[#ebe7e1] ${className ?? ""}`}>
      {photo ? (
        // Photo locale ou fichier du dossier public : pas d'optimisation utile ici.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt={template?.label ?? "Vêtement importé"} className="size-full object-contain" decoding="async" />
      ) : (
        template && <GarmentFlat shape={template.shape} color={(color ?? template.defaultColor).hex} className="size-full p-1.5" />
      )}
    </span>
  );
}
