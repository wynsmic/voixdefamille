#!/usr/bin/env node
import { App } from 'aws-cdk-lib';
import { AppStack } from '../lib/app-stack';
import { EdgeCertStack } from '../lib/edge-cert-stack';
import { ENVS, type EnvName } from '../lib/config';
import { SharedStack } from '../lib/shared-stack';

/**
 * cdk deploy MemoriShared                                    (once, by an operator)
 * cdk deploy MemoriStaging -c imageTag=<sha>                 (CI)
 * cdk deploy MemoriProd    -c imageTag=<sha>                 (CI, after manual approval)
 */
const app = new App();
const ctx = (key: string) => app.node.tryGetContext(key) as string | undefined;
// Environment-agnostic synth (CI, tests) unless a real 12-digit account id is provided.
const account = /^\d{12}$/.test(ctx('account') ?? '') ? ctx('account') : undefined;
const env = { account, region: ctx('region') ?? 'eu-west-3' };

// Own domain: needs the Route 53 zone (runbook) and a concrete account (cross-region certificate).
const domain = ctx('domain') && ctx('hostedZoneId') && account ? ctx('domain')! : undefined;
const hostedZoneId = ctx('hostedZoneId') ?? '';
const domainNames: Record<EnvName, string[]> = {
  prod: [domain ?? '', `www.${domain}`],
  staging: [`staging.${domain}`],
};

const shared = new SharedStack(app, 'MemoriShared', {
  env,
  githubRepo: ctx('githubRepo') ?? 'wynsmic/voixdefamille',
  mailDomain: domain ? { zoneName: domain, hostedZoneId } : undefined,
});

const stackIds: Record<EnvName, string> = { staging: 'MemoriStaging', prod: 'MemoriProd' };
for (const name of Object.keys(ENVS) as EnvName[]) {
  const cert = domain
    ? new EdgeCertStack(app, `${stackIds[name]}Cert`, {
        env: { account, region: 'us-east-1' },
        domainNames: domainNames[name],
        zoneName: domain,
        hostedZoneId,
      })
    : undefined;
  new AppStack(app, stackIds[name], {
    env,
    domain:
      domain && cert
        ? {
            names: domainNames[name],
            zoneName: domain,
            hostedZoneId,
            certificate: cert.certificate,
          }
        : undefined,
    config: ENVS[name],
    repository: shared.repository,
    imageTag: ctx('imageTag') ?? 'latest',
    // Production defaults to no-reply@<domain>; staging keeps logging mail unless MAIL_FROM is set.
    mailFrom: ctx('mailFrom')?.includes('@')
      ? ctx('mailFrom')
      : domain && name === 'prod'
        ? `no-reply@${domain}`
        : undefined,
    paymentProvider: ctx('paymentProvider') === 'stripe' ? 'stripe' : 'fake',
    checkoutOpen: ctx('checkoutOpen') === 'true',
    alertEmail: ctx('alertEmail')?.includes('@') ? ctx('alertEmail') : undefined,
  });
}
