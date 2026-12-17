import { Plus, Trash2, X } from "lucide-react";
import { destinationFromHref, type DestinationValue } from "@/lib/admin/destination";
import { navigationThumbnailName } from "@/lib/homepage/navigation";
import { cn } from "@/lib/cn";
import CustomSelect from "./CustomSelect";
import DestinationSelect from "./DestinationSelect";
import MediaDropzone from "./MediaDropzone";
import { saleEntries, type MenuEntry, type NavigationLink, type SaleOption } from "./navigation-items";

interface Props {
  item: NavigationLink;
  index: number;
  open: boolean;
  error: string;
  otherHrefs: string[];
  saleOptions: SaleOption[];
  onUpdate: (changes: Partial<NavigationLink>) => void;
  onSwitchSide: () => void;
  onClose: () => void;
}

const button = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-zinc-300 bg-white px-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800";

export default function NavigationSettings({
  item, index, open, error, otherHrefs, saleOptions, onUpdate, onSwitchSide, onClose,
}: Props) {
  const sale = item.href === "/sale";
  const menu = item.type !== "link" && !sale;

  function choose(destination: DestinationValue | null) {
    if (!destination) return onUpdate({ href: "", ...(sale ? { type: "link", items: [] } : {}) });
    const values = { label: destination.label, href: destination.href };
    if (destination.href === "/sale") {
      onUpdate({ ...values, type: "dropdown", items: saleEntries(saleOptions) });
    } else {
      onUpdate({ ...values, ...(sale ? { type: "link", items: [] } : {}) });
    }
  }

  function updateEntry(key: string, changes: Partial<MenuEntry>) {
    onUpdate({ items: item.items.map(entry => entry.key === key ? { ...entry, ...changes } : entry) });
  }

  return (
    <section hidden={!open} id={`settings-${item.key}`} tabIndex={-1}
      className="mt-4 min-w-0 scroll-mt-4 rounded-xl border border-zinc-300 bg-white p-3 focus-visible:outline-2 focus-visible:outline-amber-800 sm:p-4">
      {open && (
        <>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold wrap-anywhere text-zinc-900">{item.label || "New link"}</h4>
            <button aria-label="Close link settings" type="button" className={button} onClick={onClose}><X aria-hidden size={16} /></button>
          </div>
          {error && <p className="mb-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_180px_180px]">
            <DestinationSelect
              className="min-w-0 sm:col-span-2 xl:col-span-1"
              defaultValue={item.href ? destinationFromHref(item.href, item.label) : null}
              forbiddenHrefPrefixes={["/sale/"]}
              forbiddenHrefs={[...otherHrefs, ...(saleOptions.length ? [] : ["/sale"])]}
              label="Page" onChange={choose}
            />
            <CustomSelect label="Position" value={item.side} searchable={false} triggerClassName="min-h-11"
              options={[{ value: "left", label: "Left of logo" }, { value: "right", label: "Right of logo" }]}
              onChange={([side]) => { if (side !== item.side) onSwitchSide(); }} />
            {sale ? (
              <div className="text-sm text-zinc-700">
                <p className="mb-1 text-[13px] font-medium leading-5">Link type</p>
                <p className="flex min-h-11 items-center rounded-md border border-zinc-200 bg-zinc-50 px-3">Sale dropdown</p>
              </div>
            ) : (
              <CustomSelect label="Link type" value={item.type} searchable={false} triggerClassName="min-h-11"
                options={[{ value: "link", label: "Simple link" }, { value: "mega", label: "Mega menu" }, { value: "dropdown", label: "Dropdown" }]}
                onChange={([type]) => {
                  if (type === "link" || type === "mega" || type === "dropdown") onUpdate({ type });
                }} />
            )}
          </div>
          {sale && (
            <CustomSelect className="mt-3" value={item.items.map(sub => sub.href)} label="Sales shown in dropdown"
              multiple triggerClassName="min-h-11" placeholder="Select available sales" emptyMessage="There are no available sales."
              options={saleOptions.map(option => ({ value: option.href, label: option.name, description: option.href }))}
              onChange={values => onUpdate({ items: saleEntries(saleOptions.filter(option => values.includes(option.href))) })} />
          )}
        </>
      )}
      {menu && (
        <div className="mt-4 border-t border-zinc-200 pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-zinc-800">Menu items</p>
            <button type="button" className={cn(button, "disabled:opacity-50")} disabled={item.items.length >= 20}
              onClick={() => onUpdate({ items: [...item.items, { key: crypto.randomUUID(), name: "", href: "", image: "" }] })}>
              <Plus aria-hidden size={16} /> Add item
            </button>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {item.items.map((sub, subIndex) => (
              <div key={sub.key} className="min-w-0 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                {open && (
                  <>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-xs font-medium text-zinc-700">Item {subIndex + 1}</p>
                      <button aria-label={`Remove menu item ${subIndex + 1}`} type="button" className={cn(button, "border-red-200 text-red-700 hover:bg-red-50")}
                        onClick={() => onUpdate({ items: item.items.filter(entry => entry.key !== sub.key) })}>
                        <Trash2 aria-hidden size={16} />
                      </button>
                    </div>
                    <DestinationSelect
                      defaultValue={sub.href ? destinationFromHref(sub.href, sub.name) : null}
                      forbiddenHrefPrefixes={["/sale/"]}
                      forbiddenHrefs={["/sale", ...item.items.filter(entry => entry.key !== sub.key).map(entry => entry.href).filter(Boolean)]}
                      label="Page"
                      onChange={destination => updateEntry(sub.key, { name: destination?.label ?? "", href: destination?.href ?? "" })}
                    />
                    <label className="mt-3 block text-[13px] font-medium text-zinc-700">
                      Display name
                      <input className="mt-1 min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-amber-800"
                        maxLength={120} value={sub.name} onChange={event => updateEntry(sub.key, { name: event.target.value })} />
                    </label>
                  </>
                )}
                {/* Keep file inputs mounted and keyed to the menu entry even while the settings are closed. */}
                <MediaDropzone accept="image" className="mt-3" label="Menu thumbnail"
                  defaultAssets={sub.image ? [{ url: sub.image, type: "image", name: sub.name }] : []}
                  name={navigationThumbnailName(index, subIndex)}
                  onChange={assets => updateEntry(sub.key, { image: assets[0]?.url ?? "" })} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
