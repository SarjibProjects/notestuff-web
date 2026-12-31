import {it,vi,expect} from "vitest";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import Notebook from "../components/Notebook";
const storage=vi.hoisted(()=>({noteLibrary:{folders:{a:"School",b:"School/Math",c:"Work"},locations:{one:"a",two:"b",three:"c"}}}));
vi.mock("../lib/supabase",()=>({supabase:{auth:{
  getUser:async()=>({data:{user:{user_metadata:storage}}}),
  updateUser:async({data}:{data:typeof storage})=>{
    Object.assign(storage,data);
    return {data:{user:{user_metadata:storage}}};
  }
}}}));
it("keeps all root thumbnails, scopes filters and moves nested folders with their notes",async()=>{
  const notes=["one","two","three"].map(id=>({id,title:id,first:"paper",updated_at:""}));
  render(<Notebook notes={notes} create={vi.fn()} open={vi.fn()} tag={vi.fn()} loading={false}/>);
  const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
  await screen.findByLabelText("Open folder School");
  expect(screen.getAllByRole("article")).toHaveLength(3);
  expect(screen.getByRole("separator")).toBeInTheDocument();
  click("Open folder School");
  click("Text");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.getByText("one")).toBeInTheDocument();
  click("Open folder School/Math");
  click("New subfolder");
  expect(screen.getByLabelText("Inside")).toHaveValue("School/Math");
  fireEvent.change(screen.getByLabelText("Folder name"),{target:{value:"Algebra"}});
  click("Create folder");
  await screen.findByRole("heading",{name:"Algebra"});
  click("Up one folder");
  click("Rename or move");
  fireEvent.change(screen.getByLabelText("Inside"),{target:{value:"Work"}});
  click("Save changes");
  await waitFor(()=>expect(storage.noteLibrary.folders.b).toBe("Work/Math"));
  expect(screen.getByLabelText("Open folder Work/Math/Algebra")).toBeInTheDocument();
  expect(screen.getByText("two")).toBeInTheDocument();
  click("My Notes");
  expect(screen.getAllByRole("article")).toHaveLength(3);
});
