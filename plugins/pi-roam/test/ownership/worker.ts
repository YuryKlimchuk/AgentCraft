// Test-only task registered through the public extension API. No runtime plugin imports.
import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { defineExtension, defineTask } from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";

import { probe } from "./plugin.ts";
export const ownerTask = defineTask<null,{phase:"hold"},null>({
  name:probe.id("owner"),version:1,
  initial:()=>({phase:"hold"}),
  phases:{
    hold:(_,runtime,c)=>runtime.commit(()=>({
      status:"terminal",outcome:{status:"completed",result:null}
    }),c)
  },
  abort:(_,runtime,c)=>runtime.commit(()=>({
    status:"terminal",outcome:{status:"aborted"}
  }),c)
});

export default defineFacet(host=>{
  contribute(host,probe.id("fixture"),self=>{
    self.contribute(HarnessPlugins,[defineExtension({name:probe.id("lifetime"),tasks:[ownerTask]})]);
  });
});
