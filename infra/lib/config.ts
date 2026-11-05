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
  /** One task until the signaling gateway gets a shared (Redis) adapter. */
  desiredCount: number;
  /** Staging accepts tokens from the e2e test issuer; production never does. */
  allowTestIssuer: boolean;
  logRetentionDays: number;
}

export const ENVS: Record<EnvName, EnvConfig> = {
  staging: {
    name: 'staging',
    db: { instanceClass: 'micro', backupDays: 3, deletionProtection: false, multiAz: false },
    desiredCount: 1,
    allowTestIssuer: true,
    logRetentionDays: 14,
  },
  prod: {
    name: 'prod',
    db: { instanceClass: 'small', backupDays: 14, deletionProtection: true, multiAz: false },
    desiredCount: 1,
    allowTestIssuer: false,
    logRetentionDays: 90,
  },
};
