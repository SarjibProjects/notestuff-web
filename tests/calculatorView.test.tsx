import {it,expect,vi,beforeEach} from "vitest";
import {render,screen,fireEvent} from "@testing-library/react";
import Calculator from "../components/Calculator";

beforeEach(()=>{
  Object.assign(HTMLDialogElement.prototype,{
    showModal(this:HTMLDialogElement){this.open=true},close(this:HTMLDialogElement){this.open=false}
  });
});
it("accepts keyboard and button input and closes",()=>{
  const close=vi.fn();
  render(<Calculator close={close}/>);
  const dialog=screen.getByRole("dialog");
  fireEvent.click(screen.getByText("8"));
  for(const key of ["/","2","Enter"])fireEvent.keyDown(dialog,{key});
  expect(screen.getByRole("status").textContent).toBe("4");
  fireEvent.click(screen.getByLabelText("Close calculator"));
  expect(close).toHaveBeenCalledOnce();
});

it("copies only the result, keeps account history across opens and clears it",async()=>{
  const writeText=vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator,"clipboard",{value:{writeText},configurable:true});
  const open=(account:string)=>render(<Calculator account={account} close={()=>{}}/>);
  const click=(text:string)=>fireEvent.click(screen.getByText(text));
  const first=open("first");
  for(const key of ["7","×","6","="])click(key);
  fireEvent.click(screen.getByLabelText("Copy result 42"));
  await screen.findByText("Copied");
  expect(writeText).toHaveBeenCalledWith("42");
  click("AC");
  first.unmount();
  const other=open("second");
  click("History");
  expect(screen.getByText("No calculations yet")).toBeInTheDocument();
  other.unmount();
  const again=open("first");
  click("History");
  expect(screen.getByText("7 × 6 =")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Copy result 42"));
  await screen.findByText("Copied");
  expect(writeText).toHaveBeenCalledTimes(2);
  click("Clear history");
  again.unmount();
  open("first");
  click("History");
  expect(screen.getByText("No calculations yet")).toBeInTheDocument();
});
