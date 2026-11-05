import { ProjectMetadata } from '../../../types/ProjectMetadata';

export interface ProjectList {
  projects: ProjectMetadata[];
  status: StatusEnum;
  error: string | null;
  needsRefetch: boolean;
}

export enum StatusEnum {
  INITIAL = 'initial',
  LOADING = 'loading',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
}
