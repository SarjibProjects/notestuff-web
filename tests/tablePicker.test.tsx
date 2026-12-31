import React from "react";
import {render,fireEvent} from "@testing-library/react";
import {it,expect,vi,afterEach} from "vitest";
import TablePicker from "../components/TablePicker";

afterEach(()=>vi.unstubAllGlobals());
it("previews a rectangle before inserting columns then rows",()=>{
  vi.stubGlobal("ResizeObserver",class {observe(){} disconnect(){}});
  const insert=vi.fn();
  const view=render(<TablePicker insert={insert}/>);
  const cell=view.getByLabelText("2 columns, 3 rows");
  fireEvent.pointerOver(cell);
  expect(view.container.querySelectorAll("[data-lit=true]")).toHaveLength(6);
  expect(insert).not.toHaveBeenCalled();
  fireEvent.click(cell);
  expect(insert).toHaveBeenCalledWith(2,3);
  fireEvent.click(view.getByLabelText("10 columns, 10 rows"));
  expect(insert).toHaveBeenLastCalledWith(10,10);
});
