import {expect,it,vi} from "vitest";
import {render,screen,fireEvent} from "@testing-library/react";
import Calendar from "../components/Calendar";

it("retains the selected date across modes and opens reminders on the chosen day",()=>{
  const add=vi.fn();
  const day=new Date(2026,11,31,12);
  render(<Calendar allowNepali now={day.getTime()} items={[]} add={add} edit={vi.fn()}/>);
  const click=(name:string|RegExp)=>fireEvent.click(screen.getByRole("button",{name}));
  click("नेपाली");
  expect(screen.getByText("पौष २०८३")).toBeInTheDocument();
  click(/Fri Jan 01 2027/);
  click("English");
  expect(screen.getByText("January 2027")).toBeInTheDocument();
  click("Add reminder");
  expect(add).toHaveBeenCalledWith(new Date(2027,0,1,12));
  click("Previous month");
  expect(screen.getByText("December 2026")).toBeInTheDocument();
  click("Next month");
  click("Today");
  expect(screen.getByRole("button",{name:day.toDateString()})).toHaveAttribute("aria-pressed","true");
});

it("hides Nepali mode for other origins even with a saved preference",()=>{
  localStorage.setItem("calendar.mode","bs");
  const props={now:new Date(2026,11,31).getTime(),items:[],add:vi.fn(),edit:vi.fn()};
  const {rerender}=render(<Calendar {...props} allowNepali/>);
  expect(screen.getByText("पौष २०८३")).toBeInTheDocument();
  rerender(<Calendar {...props} allowNepali={false}/>);
  expect(screen.queryByText("नेपाली")).toBeNull();
  expect(screen.queryByText("पौष २०८३")).toBeNull();
  expect(screen.getByText("December 2026")).toBeInTheDocument();
  localStorage.removeItem("calendar.mode");
});
