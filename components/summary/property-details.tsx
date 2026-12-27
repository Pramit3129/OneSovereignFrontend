import type { SummaryProperty } from "@/lib/types";

import { Editable, useEditing } from "./editable";
import { isEmpty, NOT_SET, SectionHeading } from "./parts";
import { propertyRecord } from "./records";

function squareFeet(value: string | null): string {
  return value === null ? NOT_SET : Number(value).toLocaleString("en-CA") + " sq ft";
}

function Detail({ label, empty, children }: { label: string; empty: boolean; children: React.ReactNode }) {
  const editing = useEditing();
  if (empty && !editing) return null;

  return (
    <div className="grid grid-cols-[minmax(7rem,11rem)_1fr] gap-4 border-b border-[var(--color-line)] py-2.5 leading-5 print:py-[5px]">
      <dt className="text-[var(--color-muted)]">{label}:</dt>
      <dd className="min-w-0 break-words whitespace-pre-line">{children}</dd>
    </div>
  );
}

function ageWords(age: number | null): string {
  if (age === null) return NOT_SET;
  return age === 1 ? "1 year" : age + " years";
}

function ofProperty(property: SummaryProperty, name: string, value: React.ReactNode) {
  return (
    <Editable record={propertyRecord(property)} names={[name]}>
      {value}
    </Editable>
  );
}

export function PropertyDetails({ properties, construction }: { properties: SummaryProperty[]; construction: boolean }) {
  const editing = useEditing();
  if (!editing && properties.length === 0) return null;

  return (
    <section className="mt-14 print:mt-8">
      <SectionHeading>Property details</SectionHeading>
      {properties.length === 0 && <p className="text-sm text-[var(--color-muted)]">{NOT_SET}</p>}
      <div className="flex flex-col gap-5">
        {properties.map((property) => (
          <dl key={property.propertyId} className="break-inside-avoid text-sm print:text-xs">
            {properties.length > 1 && <p className="mb-1 font-medium">{property.proposedAddress}</p>}
            <Detail label="Property Address" empty={isEmpty(property.proposedAddress)}>{ofProperty(property, "proposedAddress", property.proposedAddress)}</Detail>
            <Detail label="Lot Size" empty={isEmpty(property.lotSize)}>{ofProperty(property, "lotSize", squareFeet(property.lotSize))}</Detail>
            <Detail label="Living Space" empty={isEmpty(property.livingSpace)}>{ofProperty(property, "livingSpace", squareFeet(property.livingSpace))}</Detail>
            {/* A new build is 0 years old whatever year is stored. */}
            <Detail label="Age" empty={isEmpty(property.age)}>{construction ? ageWords(property.age) : ofProperty(property, "yearBuilt", ageWords(property.age))}</Detail>
            <Detail label="Bedrooms" empty={isEmpty(property.bedrooms)}>{ofProperty(property, "bedrooms", property.bedrooms ?? NOT_SET)}</Detail>
            <Detail label="Bathrooms" empty={isEmpty(property.bathrooms)}>{ofProperty(property, "bathrooms", property.bathrooms === null ? NOT_SET : Number(property.bathrooms))}</Detail>
            <Detail label="Description" empty={isEmpty(property.description)}>{ofProperty(property, "description", property.description || NOT_SET)}</Detail>
          </dl>
        ))}
      </div>
    </section>
  );
}
