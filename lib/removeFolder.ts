type Tree={folders:Record<string,string>;locations:Record<string,string>};

// Retain child IDs so notes inside nested folders never lose their location.
export function removeFolder(tree:Tree,path:string){
  const entries=Object.entries(tree.folders);
  const id=entries.find(([,p])=>p===path)?.[0];
  if(!path||!id)throw Error("Folder not found");
  const parent=path.split("/").slice(0,-1).join("/");
  const parentId=entries.find(([,p])=>p===parent)?.[0];
  const folders={...tree.folders},locations={...tree.locations};
  delete folders[id];
  for(const [note,folder] of Object.entries(locations)){
    if(folder!==id)continue;
    if(parentId)locations[note]=parentId;
    else delete locations[note];
  }
  const used=new Set(Object.values(folders).filter(p=>!p.startsWith(path+"/")));
  for(const [,child] of entries){
    if(!child.startsWith(path+"/"))continue;
    const name=child.slice(path.length+1);
    if(name.includes("/"))continue;
    const base=parent?parent+"/"+name:name;
    let dest=base;
    for(let i=2;used.has(dest);i++)dest=base+" ("+i+")";
    used.add(dest);
    for(const [key,p] of entries){
      if(p===child||p.startsWith(child+"/"))folders[key]=dest+p.slice(child.length);
    }
  }
  return {...tree,folders,locations};
}
