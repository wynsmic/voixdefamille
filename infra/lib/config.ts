export type EnvName = 'staging' | 'prod';

export interface EnvConfig {
  name: EnvName;
  /** Database sizing and safety nets. */
  db: {
    instanceClass: 'micro' | 'small';
    backupDays: number;
    deletionProtection: boolean;
    multiAz: boolean;
  };
  /** API tasks (one is enough for the MVP). */
  desiredCount: number;
  /** Fargate task size: 0.25 vCPU / 512 MiB covers the MVP (≈ 54 €/month floor, docs/team/sre.md). */
  task: { cpu: 256 | 512 | 1024; memoryMiB: number };
  /** Background work in its own service; otherwise the API task runs it (APP_ROLE=all). */
  worker: boolean;
  /** Container Insights costs per metric: off until traffic justifies it. */
  containerInsights: boolean;
  /** Staging accepts tokens from the e2e test issuer; production never does. */
  allowTestIssuer: boolean;
  logRetentionDays: number;
}

export const ENVS: Record<EnvName, EnvConfig> = {
  staging: {
    name: 'staging',
    db: { instanceClass: 'micro', backupDays: 3, deletionProtection: false, multiAz: false },
    desiredCount: 1,
    task: { cpu: 256, memoryMiB: 512 },
    worker: false,
    containerInsights: false,
    allowTestIssuer: true,
    logRetentionDays: 14,
  },
  prod: {
    name: 'prod',
    // Multi-AZ (+ ≈ 27 $/month) is switched on with the first real recording (founder decision).
    db: { instanceClass: 'small', backupDays: 14, deletionProtection: true, multiAz: false },
    desiredCount: 1,
    task: { cpu: 256, memoryMiB: 512 },
    worker: false,
    containerInsights: false,
    allowTestIssuer: false,
    logRetentionDays: 90,
  },
};
