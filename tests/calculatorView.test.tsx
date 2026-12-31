import {it,expect,vi} from "vitest";
import {render,screen,fireEvent} from "@testing-library/react";
import Calculator from "../components/Calculator";

it("accepts keyboard and button input and closes",()=>{
  Object.assign(HTMLDialogElement.prototype,{
    showModal(this:HTMLDialogElement){this.open=true},close(this:HTMLDialogElement){this.open=false}
  });
  const close=vi.fn();
  render(<Calculator close={close}/>);
  const dialog=screen.getByRole("dialog");
  fireEvent.click(screen.getByText("8"));
  for(const key of ["/","2","Enter"])fireEvent.keyDown(dialog,{key});
  expect(screen.getByRole("status").textContent).toBe("4");
  fireEvent.click(screen.getByLabelText("Close calculator"));
  expect(close).toHaveBeenCalledOnce();
});
