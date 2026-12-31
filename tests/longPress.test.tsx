import React from "react";
import {fireEvent,render} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {useLongPress} from "../lib/useLongPress";

function Card({open}:{open:()=>void}){
  const hold=useLongPress();
  return <article {...hold(open)}>Travel</article>;
}
function start(){
  vi.useFakeTimers();
  const open=vi.fn();
  const click=vi.fn();
  const view=render(<><Card open={open}/><button onClick={click}>Action</button></>);
  const card=view.getByRole("article");
  fireEvent(card,Object.assign(new MouseEvent("pointerdown",{bubbles:true}),{isPrimary:true}));
  return {card,open,click,action:view.getByRole("button")};
}
afterEach(()=>{vi.runOnlyPendingTimers();vi.useRealTimers()});
it("ignores the release click on the overlay and accepts the next tap",()=>{
  const {card,open,click,action}=start();
  vi.advanceTimersByTime(500);
  expect(open).toHaveBeenCalledOnce();
  fireEvent.pointerUp(card);
  fireEvent.click(action,{detail:1});
  expect(click).not.toHaveBeenCalled();
  fireEvent.pointerDown(action);
  fireEvent.click(action,{detail:1});
  expect(click).toHaveBeenCalledOnce();
});
it("accepts a new tap even when the browser omitted the release click",()=>{
  const {action,click}=start();
  vi.advanceTimersByTime(500);
  fireEvent.pointerDown(action);
  fireEvent.click(action,{detail:1});
  expect(click).toHaveBeenCalledOnce();
});
it.each(["scroll","pointercancel","pointerup"])("cancels on %s",type=>{
  const {card,open}=start();
  fireEvent(card,new Event(type,{bubbles:true}));
  vi.advanceTimersByTime(600);
  expect(open).not.toHaveBeenCalled();
});
