import {linkSync,lstatSync,mkdirSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from "node:fs";
import {sourceSettings,type Source} from "./sources.ts";
import {randomUUID} from "node:crypto";
import {checkContent,hash} from "./execution.ts";
import {ensure,unique} from "./domain.ts";
import {override,type ProfileChange,type ModelMap} from "./schema.ts";

type Profile={name:string;models:ModelMap};
type Selection={source?:Source;sourceVersion?:string;project:string;name:string;custom:Profile[]};
type Library={schema:1;revision:number;profiles:Profile[];projects:Selection[]};
export type ProfileView={source?:Source;sourceVersion?:string;revision:number;profiles:Profile[];name:string;custom:ModelMap;effective:ModelMap};

// Names and provider IDs belong to one authenticated editor. Never expose other project selections.
export function profileStore(root:string,owner:string,project:string,roles:string[]){
  ensure(owner && project,"Missing profile identity");
  mkdirSync(root,{recursive:true,mode:0o700});
  const stat=lstatSync(root);
  ensure(stat.isDirectory() && !(stat.mode&0o077) && stat.uid===process.getuid?.(),"Unsafe profile directory");
  const prefix="models-"+hash(owner)+"-";
  const versions=()=>readdirSync(root).filter(x=>x.startsWith(prefix) && /^[1-9]\d*$/.test(x.slice(prefix.length)))
    .map(x=>Number(x.slice(prefix.length))).sort((a,b)=>b-a);
  const path=(n:number)=>root+"/"+prefix+n;
  const key=hash(project);
  function load():Library{
    const [revision]=versions();
    if(!revision) return {schema:1,revision:0,profiles:[],projects:[]};
    ensure(lstatSync(path(revision)).isFile(),"Unsafe profile file");
    const data:Library=JSON.parse(readFileSync(path(revision),"utf8"));
    ensure(data.schema===1 && data.revision===revision,"Invalid profile library");
    return data;
  }
  function view(data=load()):ProfileView{
    const selection=data.projects.find(x=>x.project===key);
    const name=selection?.name??"";
    const custom=selection?.custom.find(x=>x.name===name)?.models??{};
    const profile=data.profiles.find(x=>x.name===name);
    ensure(!name || profile,"Missing saved profile");
    return {source:selection?.source,sourceVersion:selection?.sourceVersion,revision:data.revision,profiles:data.profiles,name,custom,effective:{...profile?.models,...custom}};
  }
  function change(cmd:ProfileChange|{revision:number;action:"source";source?:Source}){
    const data=load();
    ensure(cmd.revision===data.revision,"Profiles changed. Refresh status.");
    const name=cmd.action==="source"?"":cmd.name.trim();
    checkContent(JSON.stringify(cmd));
    const selection:Selection=data.projects.find(x=>x.project===key)??{project:key,name:"",custom:[] as Profile[]};
    if(!data.projects.includes(selection)) data.projects.push(selection);
    if(cmd.action==="source"){
      selection.sourceVersion=cmd.source?randomUUID():undefined;
      selection.source=cmd.source?sourceSettings(cmd.source):undefined;
    }else if(cmd.action==="select"){
      ensure(!name || data.profiles.some(x=>x.name===name),"Unknown profile");
      selection.name=name;
    }else{
      unique(cmd.rows.map(x=>x.role),"profile role");
      const models:ModelMap={};
      for(const {role,choice} of cmd.rows){
        ensure(roles.includes(role),"Unknown profile role");
        const {provider,model,thinking}=choice;
        override({provider,model,thinking});
        models[role]={provider,model,thinking};
      }
      if(cmd.action==="save"){
        ensure(name && !data.profiles.some(x=>x.name===name),"Choose a unique profile name");
        ensure(roles.every(id=>models[id]),"Choose a model for each role");
        data.profiles.push({name,models});
      }else{
        ensure(name && selection.name===name,"Select a profile first");
        selection.custom=selection.custom.filter(x=>x.name!==name).concat({name,models});
      }
    }
    const tmp=root+"/"+randomUUID();
    writeFileSync(tmp,JSON.stringify({...data,revision:data.revision+1}),{flag:"wx",mode:0o600});
    try{
      ensure((versions()[0]??0)===data.revision,"Profiles changed. Refresh status.");
      linkSync(tmp,path(data.revision+1));
    }finally{unlinkSync(tmp)}
    if(data.revision>1) try{unlinkSync(path(data.revision-1))}catch(e){if((e as NodeJS.ErrnoException).code!=="ENOENT") throw e}
  }
  return {view,change};
}
