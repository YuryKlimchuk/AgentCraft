import {ensure} from "./domain.ts";

export function focus<T extends {status:string}>(tasks:T[]){
  return tasks.find(t=>!["CANCELLED","DONE"].includes(t.status))??tasks.at(-1);
}

export type Flow="feature"|"bug-fix"|"market-research"|"documentation-only";
export function route(input:{flow:Flow;product?:boolean;guide?:boolean;openSpec?:boolean;checklist?:boolean}){
  ensure(!input.openSpec || input.flow==="feature" || input.flow==="bug-fix","OpenSpec requires development");
  if(input.flow==="market-research") return input.product?["research","brief"]:["research"];
  if(input.flow==="documentation-only") return input.guide?["discovery","guide"]:["discovery"];
  ensure(input.flow==="feature" || input.flow==="bug-fix","Unknown workflow");
  const product=input.flow==="feature" && input.product;
  return [...product?["brief"]:[],"requirements",...input.openSpec?["specification"]:[],"design","test-plan",...input.checklist || input.openSpec?["checklist"]:[],
    "implementation","review","qa",...product?["evaluation"]:[]];
}
export const producer:Record<string,string>={research:"product-owner",brief:"product-owner",evaluation:"product-owner",
  discovery:"analyst",guide:"developer",specification:"architect",requirements:"analyst",design:"architect",checklist:"architect","test-plan":"qa-planner",
  implementation:"developer",review:"code-reviewer",qa:"qa-tester"};
