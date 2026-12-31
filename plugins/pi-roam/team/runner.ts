import type {Repo} from "./repository.ts";

// Only the trusted packager can provision a local verifier.
export type Runner={repo:Repo;verifier:string};
export const runner:Runner|undefined=undefined;
