import type { SummaryProperty } from "@/lib/types";

import { NOT_SET, SectionHeading } from "./parts";

function squareFeet(value: string | null): string {
  return value === null ? NOT_SET : Number(value).toLocaleString("en-CA") + " sq ft";
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,11rem)_1fr] gap-4 border-b border-[var(--color-line)] py-2.5 leading-5 print:py-[5px]">
      <dt className="text-[var(--color-muted)]">{label}:</dt>
      <dd className="min-w-0 break-words whitespace-pre-line">{children}</dd>
    </div>
  );
}

export function PropertyDetails({ properties }: { properties: SummaryProperty[] }) {
  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Property details</SectionHeading>
      {properties.length === 0 && <p className="text-sm text-[var(--color-muted)]">{NOT_SET}</p>}
      <div className="flex flex-col gap-5">
        {properties.map((property) => (
          <dl key={property.propertyId} className="break-inside-avoid text-sm print:text-xs">
            {properties.length > 1 && <p className="mb-1 font-medium">{property.proposedAddress}</p>}
            <Detail label="Property Address">{property.proposedAddress}</Detail>
            <Detail label="Lot Size">{squareFeet(property.lotSize)}</Detail>
            <Detail label="Living Space">{squareFeet(property.livingSpace)}</Detail>
            <Detail label="Age">{property.age === null ? NOT_SET : property.age === 1 ? "1 year" : property.age + " years"}</Detail>
            <Detail label="Bedrooms">{property.bedrooms ?? NOT_SET}</Detail>
            <Detail label="Bathrooms">{property.bathrooms === null ? NOT_SET : Number(property.bathrooms)}</Detail>
            <Detail label="Description">{property.description || NOT_SET}</Detail>
          </dl>
        ))}
      </div>
    </section>
  );
}
