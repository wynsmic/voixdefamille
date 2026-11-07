import { CfnOutput, Duration, RemovalPolicy, Stack, StackProps } from 'aws-cdk-lib';
import * as cloudtrail from 'aws-cdk-lib/aws-cloudtrail';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

export interface SharedStackProps extends StackProps {
  /** owner/repo allowed to assume the CI role through GitHub OIDC. */
  githubRepo: string;
  /** Sending domain (once DNS is on Route 53): SES identity with DKIM and a custom MAIL FROM. */
  mailDomain?: { zoneName: string; hostedZoneId: string };
}

/**
 * Resources shared by staging and prod:
 *  - one ECR repository: the image tested on staging is the exact image promoted to prod;
 *  - the GitHub Actions deploy role (OIDC, no long-lived AWS keys);
 *  - a read-only "ops" role used by Claude (and humans) to watch logs, metrics and alarms.
 */
export class SharedStack extends Stack {
  readonly repository: ecr.Repository;

  constructor(scope: Construct, id: string, props: SharedStackProps) {
    super(scope, id, props);

    if (props.mailDomain) {
      const zone = route53.HostedZone.fromHostedZoneAttributes(this, 'MailZone', props.mailDomain);
      // Easy DKIM records and the bounce.<domain> MAIL FROM (MX + SPF) are created in the zone,
      // so SES mail aligns with DMARC without touching the Google Workspace SPF at the apex.
      new ses.EmailIdentity(this, 'MailIdentity', {
        identity: ses.Identity.publicHostedZone(zone),
        mailFromDomain: `bounce.${props.mailDomain.zoneName}`,
      });
    }

    // Account-wide audit trail of management events (first trail is free); kept one year.
    const trailBucket = new s3.Bucket(this, 'TrailBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ expiration: Duration.days(365) }],
    });
    new cloudtrail.Trail(this, 'Trail', {
      bucket: trailBucket,
      isMultiRegionTrail: true,
      includeGlobalServiceEvents: true,
      enableFileValidation: true,
      managementEvents: cloudtrail.ReadWriteType.ALL,
    });

    this.repository = new ecr.Repository(this, 'ApiRepository', {
      repositoryName: 'memori-api',
      imageScanOnPush: true,
      imageTagMutability: ecr.TagMutability.IMMUTABLE,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ maxImageCount: 50, description: 'keep the last 50 images' }],
    });

    const github = new iam.OpenIdConnectProvider(this, 'GithubOidc', {
      url: 'https://token.actions.githubusercontent.com',
      clientIds: ['sts.amazonaws.com'],
    });

    const deployRole = new iam.Role(this, 'GithubDeployRole', {
      roleName: 'memori-github-deploy',
      maxSessionDuration: Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(github.openIdConnectProviderArn, {
        StringEquals: { 'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com' },
        StringLike: {
          // Only workflows running in GitHub environments of this repo can deploy.
          'token.actions.githubusercontent.com:sub': `repo:${props.githubRepo}:environment:*`,
        },
      }),
    });
    // CDK deploys go through the bootstrap roles (least privilege lives there).
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ['sts:AssumeRole'],
        resources: [`arn:aws:iam::${this.account}:role/cdk-hnb659fds-*`],
      }),
    );
    this.repository.grantPullPush(deployRole);
    // Migrations: CI registers a one-off task definition (new image) and runs it before deploying.
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ['ecs:RunTask'],
        resources: ['*'],
        conditions: { StringEquals: { 'aws:ResourceTag/app': 'memori' } },
      }),
    );
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ['iam:PassRole'],
        resources: [
          `arn:aws:iam::${this.account}:role/MemoriStaging-*`,
          `arn:aws:iam::${this.account}:role/MemoriProd-*`,
        ],
        conditions: { StringEquals: { 'iam:PassedToService': 'ecs-tasks.amazonaws.com' } },
      }),
    );
    // Web app publication.
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ['s3:ListBucket', 's3:PutObject', 's3:DeleteObject'],
        resources: ['arn:aws:s3:::memoristaging-webbucket*', 'arn:aws:s3:::memoriprod-webbucket*'],
      }),
    );
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ['logs:GetLogEvents', 'logs:FilterLogEvents'],
        resources: [`arn:aws:logs:${this.region}:${this.account}:log-group:/memori/*`],
      }),
    );
    // Read-only / registration calls that do not support resource-level permissions.
    deployRole.addToPolicy(
      new iam.PolicyStatement({
        actions: [
          'ecs:DescribeTasks',
          'ecs:DescribeServices',
          'ecs:DescribeTaskDefinition',
          'ecs:RegisterTaskDefinition',
          'ecs:TagResource',
          'cloudformation:DescribeStacks',
          'cloudfront:CreateInvalidation',
          'ecr:GetAuthorizationToken',
          'ecr:DescribeImages',
        ],
        resources: ['*'],
      }),
    );

    const opsRole = new iam.Role(this, 'OpsReadOnlyRole', {
      roleName: 'memori-ops-readonly',
      maxSessionDuration: Duration.hours(4),
      assumedBy: new iam.CompositePrincipal(
        new iam.AccountRootPrincipal(),
        new iam.WebIdentityPrincipal(github.openIdConnectProviderArn, {
          StringEquals: { 'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com' },
          StringLike: { 'token.actions.githubusercontent.com:sub': `repo:${props.githubRepo}:*` },
        }),
      ),
      description:
        'Read-only access for monitoring: logs, metrics, alarms, ECS/RDS state. No data access.',
    });
    opsRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName('CloudWatchReadOnlyAccess'),
    );
    opsRole.addToPolicy(
      new iam.PolicyStatement({
        actions: [
          'ecs:Describe*',
          'ecs:List*',
          'rds:DescribeDBInstances',
          'rds:DescribeEvents',
          'elasticloadbalancing:Describe*',
          'cloudformation:DescribeStacks',
          'cloudformation:DescribeStackEvents',
          'ecr:DescribeImages',
        ],
        resources: ['*'],
      }),
    );

    new CfnOutput(this, 'RepositoryUri', { value: this.repository.repositoryUri });
    new CfnOutput(this, 'DeployRoleArn', { value: deployRole.roleArn });
    new CfnOutput(this, 'OpsRoleArn', { value: opsRole.roleArn });
  }
}
