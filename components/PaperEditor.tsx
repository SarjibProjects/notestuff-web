import "@fontsource/caveat/latin-400.css";
import "@fontsource/dancing-script/latin-400.css";
import "@fontsource/kalam/latin-400.css";
import "@fontsource/special-elite/latin-400.css";
import {PenLine,Palette,Type} from "lucide-react";
import type {CSSProperties} from "react";
import type {PaperNote} from "../lib/templates";
import styles from "./PaperEditor.module.css";

import PaperField,{fonts,fontSize,paperDoc,formatRange,type PaperSelection} from "./PaperField";
const themes=["Auto","Ivory","Cloud","Sage","Rose","Lavender","Midnight"];
const inks=["Graphite","Blue","Plum","Forest","Berry","Sepia"];
type Changes=Partial<Omit<PaperNote,"type"|"id"|"x"|"y">>;

export default function PaperEditor({page,editable,change,select}:{
  select?:(selection:PaperSelection|null)=>void;
  page:PaperNote;editable:boolean;change:(patch:Changes)=>void
}){
  const theme=themes.includes(page.theme)?page.theme:"Auto";
  const ink=inks.includes(page.ink)?page.ink:inks[0];
  const font=fonts.has(page.font)?page.font:"Handwritten";
  const style={
    "--writing":fonts.get(font),
    "--size":fontSize(font),
    "--ink":"var(--"+ink+")"
  } as CSSProperties;
  return <section className={styles.desk} data-theme={theme} style={style} aria-label="Text notebook">
    <div className={styles.page}>
      <PaperField field="heading" className={styles.heading} editable={editable} select={select}
        text={page.heading} runs={page.headingFonts} update={(heading,headingFonts)=>change({heading,headingFonts})}/>
      <PaperField field="body" className={styles.body} editable={editable} select={select}
        text={page.body} runs={page.bodyFonts} update={(body,bodyFonts)=>change({body,bodyFonts})}/>
    </div>
  </section>
}

export function PaperTools({page,change,selection,finish}:{selection?:PaperSelection|null;finish?:()=>void;page:PaperNote;change:(patch:Changes)=>void}){
  const theme=themes.includes(page.theme)?page.theme:"Auto";
  const ink=inks.includes(page.ink)?page.ink:inks[0];
  const font=fonts.has(page.font)?page.font:"Handwritten";
  const range=selection&&selection.text===page[selection.field]?selection:null;
  function styleFont(name:string){
    if(selection&&!range)return;
    if(!range){change({font:name});return}
    const key=range.field==="body"?"bodyFonts":"headingFonts";
    change({[key]:formatRange(paperDoc(range.text,page[key]),range.from,range.to,name)});
    finish?.();
  }
  return <div className={styles.tools}>
      {range&&<p className="truncate text-sm font-semibold">Selection · “{range.text.slice(range.from,range.to)}”</p>}
      <label><Type size={16}/>Font<select aria-label="Font" disabled={!!selection&&!range} value={range?"":font} onChange={e=>styleFont(e.target.value)}>
        {range&&<><option disabled value="">Choose font</option><option value="default">Use note default</option></>}
        {Array.from(fonts,([name,family])=><option key={name} style={{fontFamily:family}}>{name}</option>)}
      </select></label>
      <p className="text-xs opacity-75">{selection&&!range?"Text changed. Select the words again.":range?"Only the selected text will change.":"Select text before opening Tools to style individual words."}</p>
      <label><PenLine size={16}/>Ink<select aria-label="Ink color" value={ink} onChange={e=>change({ink:e.target.value})}>
        {inks.map(name=><option key={name}>{name}</option>)}
      </select></label>
      <label><Palette size={16}/>Paper<select aria-label="Paper theme" value={theme} onChange={e=>change({theme:e.target.value})}>
        {themes.map(name=><option key={name}>{name}</option>)}
      </select></label>
    </div>;
}
