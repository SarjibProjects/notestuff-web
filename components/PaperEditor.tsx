import "@fontsource/caveat/latin-400.css";
import "@fontsource/dancing-script/latin-400.css";
import "@fontsource/kalam/latin-400.css";
import "@fontsource/special-elite/latin-400.css";
import {PenLine,Palette,Type} from "lucide-react";
import type {CSSProperties} from "react";
import type {PaperNote} from "../lib/templates";
import styles from "./PaperEditor.module.css";

const fonts = new Map([
  ["Handwritten","Kalam, cursive"],["Cursive","'Dancing Script', cursive"],
  ["Sketch","Caveat, cursive"],["Typewriter","'Special Elite', monospace"],
  ["Classic","Georgia, serif"],["Modern","Arial, sans-serif"]
]);
const themes=["Auto","Ivory","Cloud","Sage","Rose","Lavender","Midnight"];
const inks=["Graphite","Blue","Plum","Forest","Berry","Sepia"];
type Changes=Partial<Omit<PaperNote,"type"|"id"|"x"|"y">>;

export default function PaperEditor({page,editable,change}:{
  page:PaperNote;editable:boolean;change:(patch:Changes)=>void
}){
  const theme=themes.includes(page.theme)?page.theme:"Auto";
  const ink=inks.includes(page.ink)?page.ink:inks[0];
  const font=fonts.has(page.font)?page.font:"Handwritten";
  const style={
    "--writing":fonts.get(font),
    "--size":font==="Sketch"?"26px":font==="Cursive"?"23px":font==="Handwritten"?"20px":"17px",
    "--ink":"var(--"+ink+")"
  } as CSSProperties;
  return <section className={styles.desk} data-theme={theme} style={style} aria-label="Text notebook">
    <div className={styles.page}>
      <input data-inline-editor="" aria-label="Heading" placeholder="Heading" value={page.heading}
        readOnly={!editable} onChange={e=>change({heading:e.target.value})}/>
      <textarea data-inline-editor="" aria-label="Notebook text" placeholder="Start writing…" value={page.body}
        readOnly={!editable} onChange={e=>change({body:e.target.value})}/>
    </div>
  </section>
}

export function PaperTools({page,change}:{page:PaperNote;change:(patch:Changes)=>void}){
  const theme=themes.includes(page.theme)?page.theme:"Auto";
  const ink=inks.includes(page.ink)?page.ink:inks[0];
  const font=fonts.has(page.font)?page.font:"Handwritten";
  return <div className={styles.tools}>
      <label><Type size={16}/>Font<select aria-label="Font" value={font} onChange={e=>change({font:e.target.value})}>
        {Array.from(fonts,([name,family])=><option key={name} style={{fontFamily:family}}>{name}</option>)}
      </select></label>
      <label><PenLine size={16}/>Ink<select aria-label="Ink color" value={ink} onChange={e=>change({ink:e.target.value})}>
        {inks.map(name=><option key={name}>{name}</option>)}
      </select></label>
      <label><Palette size={16}/>Paper<select aria-label="Paper theme" value={theme} onChange={e=>change({theme:e.target.value})}>
        {themes.map(name=><option key={name}>{name}</option>)}
      </select></label>
    </div>;
}
