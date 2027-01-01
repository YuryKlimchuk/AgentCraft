import {ensure} from "./domain.ts";

export type Flow="feature"|"bug-fix"|"market-research"|"documentation-only";
export function route(input:{flow:Flow;product?:boolean;checklist?:boolean}){
  if(input.flow==="market-research") return input.product?["research","brief"]:["research"];
  if(input.flow==="documentation-only") return ["discovery"];
  ensure(input.flow==="feature" || input.flow==="bug-fix","Unknown workflow");
  const product=input.flow==="feature" && input.product;
  return [...product?["brief"]:[],"requirements","design","test-plan",...input.checklist?["checklist"]:[],
    "implementation","review","qa",...product?["evaluation"]:[]];
}
export const producer:Record<string,string>={research:"product-owner",brief:"product-owner",evaluation:"product-owner",
  discovery:"analyst",requirements:"analyst",design:"architect",checklist:"architect","test-plan":"qa-planner",
  implementation:"developer",review:"code-reviewer",qa:"qa-tester"};
