import {countries,type Locations} from "@/lib/locations";

const regions=new Intl.DisplayNames(["en"],{type:"region"});
const options=countries.map(code=>({code,label:regions.of(code)??code}))
  .sort((a,b)=>a.label.localeCompare(b.label,"en"));
const control="block w-full min-w-0 mt-1 rounded-xl py-3 px-2 text-base font-normal border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-indigo-500";

export default function LocationFields({initial}:{initial?:Locations}){
  return <div className="space-y-4 text-sm font-medium">
    {(["origin","residence"] as const).map(kind=>{
      const home=kind==="origin";
      const required=home||!initial;
      return <fieldset key={kind} className="min-w-0">
        <legend className="font-semibold mb-2">{home?"Place of origin":"Current residence"}{!required?" (optional)":""}</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0">Country
            <select aria-label={home?"Country of origin":"Country of residence"} name={kind+"_country"} required={required}
              autoComplete={home?"off":"country"} defaultValue={initial?.[`${kind}_country`]??""} className={control}>
              <option value="">Select…</option>
              {options.map(({code,label})=><option key={code} value={code}>{label}</option>)}
            </select>
          </label>
          <label className="min-w-0">City
            <input aria-label={home?"City of origin":"City of residence"} name={kind+"_city"} required={required} maxLength={100}
              autoComplete={home?"off":"address-level2"} defaultValue={initial?.[`${kind}_city`]} className={control}/>
          </label>
        </div>
      </fieldset>
    })}
  </div>
}
