import { Project } from "../../../types/project";

export interface ProjectList {
  projects: Project[];
  status: StatusEnum;
  error: string | null;
}

export enum StatusEnum {
  INITIAL = "initial",
  LOADING = "loading",
  SUCCEEDED = "succeeded",
  FAILED = "failed",
}
