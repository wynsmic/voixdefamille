import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { AppStack } from '../lib/app-stack';
import { ENVS } from '../lib/config';
import { SharedStack } from '../lib/shared-stack';

function synth(envName: 'staging' | 'prod') {
  const app = new App();
  const env = { account: '123456789012', region: 'eu-west-3' };
  const shared = new SharedStack(app, 'Shared', { env, githubRepo: 'org/repo' });
  const stack = new AppStack(app, `App-${envName}`, {
    env,
    config: ENVS[envName],
    repository: shared.repository,
    imageTag: 'abc123',
    auth0Issuer: 'https://tenant.eu.auth0.com/',
    auth0Audience: 'SupApi',
  });
  return { app: Template.fromStack(stack), shared: Template.fromStack(shared) };
}

describe('AppStack', () => {
  it('never wires the e2e test issuer into production', () => {
    const prod = JSON.stringify(synth('prod').app.toJSON());
    expect(prod).not.toContain('AUTH_TEST_PUBLIC_KEY');
    const staging = JSON.stringify(synth('staging').app.toJSON());
    expect(staging).toContain('AUTH_TEST_PUBLIC_KEY');
  });

  it('protects the production database', () => {
    synth('prod').app.hasResource('AWS::RDS::DBInstance', {
      Properties: Match.objectLike({ DeletionProtection: true, StorageEncrypted: true }),
      DeletionPolicy: 'Snapshot',
    });
  });

  it('rolls back failed deployments automatically', () => {
    synth('staging').app.hasResourceProperties('AWS::ECS::Service', {
      DeploymentConfiguration: Match.objectLike({
        DeploymentCircuitBreaker: { Enable: true, Rollback: true },
      }),
    });
  });

  it('pins the image to the CI-built tag and checks DB readiness', () => {
    const t = synth('staging').app;
    t.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: Match.arrayWith([
        Match.objectLike({ Image: Match.objectLike({ 'Fn::Join': Match.anyValue() }) }),
      ]),
    });
    t.hasResourceProperties('AWS::ElasticLoadBalancingV2::TargetGroup', {
      HealthCheckPath: '/hb/ready',
    });
  });

  it('alarms on 5xx, latency, unhealthy hosts, error logs and the database', () => {
    synth('prod').app.resourceCountIs('AWS::CloudWatch::Alarm', 6);
  });

  it('lets only GitHub environments of the repo assume the deploy role', () => {
    synth('prod').shared.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'memori-github-deploy',
      AssumeRolePolicyDocument: Match.objectLike({
        Statement: Match.arrayWith([
          Match.objectLike({
            Condition: Match.objectLike({
              StringLike: {
                'token.actions.githubusercontent.com:sub': 'repo:org/repo:environment:*',
              },
            }),
          }),
        ]),
      }),
    });
  });
});
