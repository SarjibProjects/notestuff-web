import {it,expect} from "vitest";
import {render,screen,fireEvent} from "@testing-library/react";
import LocationFields from "../components/LocationFields";
import {accountLocations,formLocations} from "../lib/locations";

it("defaults existing origins only, preserving explicit selections",()=>{
  const old={created_at:"2026-12-29T12:00:00Z"};
  expect(accountLocations(old)).toEqual({origin_country:"NP",origin_city:"Kathmandu",residence_country:"",residence_city:""});
  expect(accountLocations({...old,user_metadata:{origin_country:"US",residence_country:"NP"}}).origin_country).toBe("US");
  expect(accountLocations({created_at:"2027-01-01T12:00:00Z"}).origin_country).toBe("");
});
it("requires four registration fields and keeps residence separate",()=>{
  const {container}=render(<form><LocationFields/></form>);
  const form=container.querySelector("form")!;
  expect(form.checkValidity()).toBe(false);
  for(const [label,value] of Object.entries({"Country of origin":"NP","City of origin":" Pokhara ","Country of residence":"US","City of residence":"Irving"})){
    fireEvent.change(screen.getByLabelText(label),{target:{value}});
  }
  expect(form.checkValidity()).toBe(true);
  const data=new FormData(form);
  expect(formLocations(data,true)).toEqual({origin_country:"NP",origin_city:"Pokhara",residence_country:"US",residence_city:"Irving"});
  data.set("residence_city"," ");
  expect(formLocations(data,true)).toBeNull();
});
