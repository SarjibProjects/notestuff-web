import {expect,it} from "vitest";
import {bs,monthDays,shift} from "../lib/calendar";

it("matches Poush across the Gregorian new year",()=>{
  const d=new Date(2026,11,31);
  expect(bs(d)?.format("D MMMM YYYY","np")).toBe("१६ पौष २०८३");
  const days=monthDays(d,true);
  expect(days[0]).toEqual(new Date(2026,11,16,12));
  expect(days[16]).toEqual(new Date(2027,0,1,12));
  expect(days).toHaveLength(30);
  expect(bs(shift(days[29],1))?.getBS().date).toBe(1);
});
it("handles leap day and Nepali new year",()=>{
  expect(monthDays(new Date(2028,1,1),false)).toHaveLength(29);
  expect(bs(new Date(2026,3,14))?.getBS()).toMatchObject({date:1,month:0,year:2083});
});
