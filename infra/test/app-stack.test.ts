import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { AppStack } from '../lib/app-stack';
import { EdgeCertStack } from '../lib/edge-cert-stack';
import { ENVS } from '../lib/config';
import { SharedStack } from '../lib/shared-stack';

function synth(
  envName: 'staging' | 'prod',
  mailFrom?: string,
  overrides: Partial<(typeof ENVS)['prod']> = {},
) {
  const app = new App();
  const env = { account: '123456789012', region: 'eu-west-3' };
  const shared = new SharedStack(app, 'Shared', { env, githubRepo: 'org/repo' });
  const stack = new AppStack(app, `App-${envName}`, {
    env,
    config: { ...ENVS[envName], ...overrides },
    repository: shared.repository,
    imageTag: 'abc123',
    mailFrom,
  });
  return { app: Template.fromStack(stack), shared: Template.fromStack(shared) };
}

function synthWithDomain() {
  const app = new App();
  const env = { account: '123456789012', region: 'eu-west-3' };
  const shared = new SharedStack(app, 'Shared', {
    env,
    githubRepo: 'org/repo',
    mailDomain: { zoneName: 'voixdefamille.fr', hostedZoneId: 'Z123' },
  });
  const cert = new EdgeCertStack(app, 'Cert', {
    env: { account: env.account, region: 'us-east-1' },
    domainNames: ['voixdefamille.fr', 'www.voixdefamille.fr'],
    zoneName: 'voixdefamille.fr',
    hostedZoneId: 'Z123',
  });
  const stack = new AppStack(app, 'App-prod-domain', {
    env,
    config: ENVS.prod,
    repository: shared.repository,
    imageTag: 'abc123',
    mailFrom: 'no-reply@voixdefamille.fr',
    domain: {
      names: ['voixdefamille.fr', 'www.voixdefamille.fr'],
      zoneName: 'voixdefamille.fr',
      hostedZoneId: 'Z123',
      certificate: cert.certificate,
    },
  });
  return {
    app: Template.fromStack(stack),
    shared: Template.fromStack(shared),
    cert: Template.fromStack(cert),
  };
}

describe('AppStack', () => {
  it('serves the own domain over HTTPS with a us-east-1 certificate and DNS aliases', () => {
    const { app, shared, cert } = synthWithDomain();
    cert.hasResourceProperties('AWS::CertificateManager::Certificate', {
      DomainName: 'voixdefamille.fr',
      SubjectAlternativeNames: ['www.voixdefamille.fr'],
      ValidationMethod: 'DNS',
    });
    app.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: ['voixdefamille.fr', 'www.voixdefamille.fr'],
      }),
    });
    app.resourceCountIs('AWS::Route53::RecordSet', 4);
    const fn = JSON.stringify(app.findResources('AWS::CloudFront::Function'));
    expect(fn).toContain('https://voixdefamille.fr');
    expect(fn).toContain('www.');
    expect(JSON.stringify(app.toJSON())).toContain('"Value":"https://voixdefamille.fr"');
    shared.hasResourceProperties('AWS::SES::EmailIdentity', {
      EmailIdentity: 'voixdefamille.fr',
      MailFromAttributes: Match.objectLike({ MailFromDomain: 'bounce.voixdefamille.fr' }),
    });
  });

  it('never wires the e2e test issuer into production', () => {
    const prod = JSON.stringify(synth('prod').app.toJSON());
    expect(prod).not.toContain('AUTH_TEST_PUBLIC_KEY');
    const staging = JSON.stringify(synth('staging').app.toJSON());
    expect(staging).toContain('AUTH_TEST_PUBLIC_KEY');
  });

  it('injects the session signing key as a secret and sends email only from the sender', () => {
    const prod = synth('prod', 'no-reply@memori.test').app;
    prod.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: Match.arrayWith([
        Match.objectLike({
          Secrets: Match.arrayWith([Match.objectLike({ Name: 'AUTH_JWT_SECRET' })]),
          Environment: Match.arrayWith([
            { Name: 'MAIL_TRANSPORT', Value: 'ses' },
            Match.objectLike({ Name: 'WEB_APP_URL' }),
          ]),
        }),
      ]),
    });
    const policies = JSON.stringify(prod.findResources('AWS::IAM::Policy'));
    expect(policies).toContain('ses:SendEmail');
    expect(policies).toContain(':identity/no-reply@memori.test');
    expect(policies).toContain(':identity/memori.test');
    const staging = JSON.stringify(synth('staging').app.toJSON());
    expect(staging).toContain('"Value":"disabled"');
    expect(staging).not.toContain('ses:SendEmail');
  });

  it('keeps the ALB internal and reachable only from inside the VPC', () => {
    const t = synth('staging').app;
    const ingress = JSON.stringify(
      Object.values(t.findResources('AWS::EC2::SecurityGroup')).map(
        (g) =>
          (g as { Properties: { SecurityGroupIngress?: unknown } }).Properties.SecurityGroupIngress,
      ),
    );
    expect(ingress).not.toContain('0.0.0.0/0');
    expect(ingress).toMatch(/"CidrIp":\{"Fn::GetAtt":\["Vpc\w+","CidrBlock"\]\}[^}]*"FromPort":80/);
  });

  it('serves web and API from one CloudFront distribution with an internal ALB', () => {
    const t = synth('staging').app;
    t.resourceCountIs('AWS::CloudFront::Distribution', 1);
    t.hasResourceProperties('AWS::ElasticLoadBalancingV2::LoadBalancer', { Scheme: 'internal' });
    t.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: Match.arrayWith([
          Match.objectLike({ PathPattern: '/api/*', ViewerProtocolPolicy: 'https-only' }),
        ]),
      }),
    });
    const dist = JSON.stringify(t.findResources('AWS::CloudFront::Distribution'));
    expect(dist).not.toContain('CustomErrorResponses');
    t.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          ContentSecurityPolicy: Match.objectLike({
            ContentSecurityPolicy: Match.stringLikeRegexp("frame-ancestors 'none'"),
          }),
        }),
      }),
    });
  });

  it('encrypts the database with a rotating customer-managed key and keeps tasks small', () => {
    const t = synth('prod').app;
    t.hasResourceProperties('AWS::KMS::Key', { EnableKeyRotation: true });
    t.hasResourceProperties('AWS::RDS::DBInstance', {
      StorageEncrypted: true,
      KmsKeyId: Match.anyValue(),
    });
    t.hasResourceProperties('AWS::ECS::TaskDefinition', { Cpu: '256', Memory: '512' });
    const secrets = JSON.stringify(t.findResources('AWS::SecretsManager::Secret'));
    expect(secrets).not.toContain('"Name"');
  });

  it('keeps production sales closed by default and injects the Stripe secrets', () => {
    const prod = JSON.stringify(synth('prod').app.toJSON());
    expect(prod).toContain('"Name":"CHECKOUT_ENABLED","Value":"false"');
    expect(prod).toContain('"Name":"STRIPE_WEBHOOK_SECRET"');
    const staging = JSON.stringify(synth('staging').app.toJSON());
    expect(staging).toContain('"Name":"CHECKOUT_ENABLED","Value":"true"');
    expect(staging).toContain('"Name":"PAYMENT_PROVIDER","Value":"fake"');
  });

  it('records an account-wide CloudTrail trail', () => {
    synth('staging').shared.hasResourceProperties('AWS::CloudTrail::Trail', {
      IsMultiRegionTrail: true,
      EnableLogFileValidation: true,
    });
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

  it('alarms on 5xx, latency, unhealthy hosts, error logs, memory, jobs and the database', () => {
    const t = synth('prod').app;
    t.resourceCountIs('AWS::CloudWatch::Alarm', 9);
    t.hasResourceProperties('AWS::CloudWatch::Alarm', {
      AlarmName: 'memori-prod-jobs-dead-letters',
      MetricName: 'ApproximateNumberOfMessagesVisible',
      Threshold: 1,
    });
  });

  it('runs jobs on an encrypted SQS queue with a dead-letter queue, in the API task by default', () => {
    const t = synth('prod').app;
    t.resourceCountIs('AWS::SQS::Queue', 2);
    t.hasResourceProperties('AWS::SQS::Queue', {
      SqsManagedSseEnabled: true,
      VisibilityTimeout: 300,
      RedrivePolicy: Match.objectLike({ maxReceiveCount: 10 }),
    });
    t.resourceCountIs('AWS::ECS::Service', 1);
    t.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: Match.arrayWith([
        Match.objectLike({
          Environment: Match.arrayWith([
            // arrayWith keeps the definition order.
            { Name: 'NODE_OPTIONS', Value: '--max-old-space-size=384' },
            { Name: 'JOB_QUEUE_DRIVER', Value: 'sqs' },
            { Name: 'APP_ROLE', Value: 'all' },
          ]),
        }),
      ]),
    });
  });

  it('moves background work to a worker service when configured', () => {
    const t = synth('prod', undefined, { worker: true }).app;
    t.resourceCountIs('AWS::ECS::Service', 2);
    t.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: [
        Match.objectLike({
          Name: 'worker',
          Command: ['node', 'dist/main-worker.js'],
          StopTimeout: 120,
          Environment: Match.arrayWith([
            { Name: 'APP_ROLE', Value: 'worker' },
            { Name: 'WEB_APP_URL', Value: Match.anyValue() },
          ]),
        }),
      ],
    });
    t.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: [
        Match.objectLike({
          Name: 'api',
          Environment: Match.arrayWith([{ Name: 'APP_ROLE', Value: 'api' }]),
        }),
      ],
    });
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
