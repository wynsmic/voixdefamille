#!/usr/bin/env node
import { App } from 'aws-cdk-lib';
import { AppStack } from '../lib/app-stack';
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

const shared = new SharedStack(app, 'MemoriShared', {
  env,
  githubRepo: ctx('githubRepo') ?? 'wynsmic/memory',
});

const stackIds: Record<EnvName, string> = { staging: 'MemoriStaging', prod: 'MemoriProd' };
for (const name of Object.keys(ENVS) as EnvName[]) {
  new AppStack(app, stackIds[name], {
    env,
    config: ENVS[name],
    repository: shared.repository,
    imageTag: ctx('imageTag') ?? 'latest',
    mailFrom: ctx('mailFrom')?.includes('@') ? ctx('mailFrom') : undefined,
    paymentProvider: ctx('paymentProvider') === 'stripe' ? 'stripe' : 'fake',
    checkoutOpen: ctx('checkoutOpen') === 'true',
    alertEmail: ctx('alertEmail')?.includes('@') ? ctx('alertEmail') : undefined,
  });
}
