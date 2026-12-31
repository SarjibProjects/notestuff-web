import {it,expect} from "vitest";
import {calculate} from "../components/Calculator";
it("supports chained operations, decimals, percentage and recovery",()=>{
  const run=(keys:string[])=>keys.reduce(calculate,{entry:"0",left:0,op:"",fresh:true}).entry;
  expect(run(["2","×","3","+","4","="])).toBe("10");
  expect(run([".","1","+",".","2","="])).toBe("0.3");
  expect(run(["2","0","0","−","1","0","%","="])).toBe("180");
  expect(run(["9","÷","0","="])).toBe("Error");
  expect(run(["9","÷","0","=","4","5","⌫","±"])).toBe("-4");
});
