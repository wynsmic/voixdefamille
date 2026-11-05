import { CfnOutput, Duration, RemovalPolicy, Stack, StackProps, Tags } from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cwActions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecsPatterns from 'aws-cdk-lib/aws-ecs-patterns';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secrets from 'aws-cdk-lib/aws-secretsmanager';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subs from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';
import type { EnvConfig } from './config';

export interface AppStackProps extends StackProps {
  config: EnvConfig;
  repository: ecr.IRepository;
  /** Image tag (git sha) built and pushed by CI. */
  imageTag: string;
  auth0Issuer: string;
  auth0Audience: string;
  alertEmail?: string;
}

/**
 * One environment (staging or prod):
 *  API on ECS Fargate behind an ALB, fronted by CloudFront (HTTPS + WebSocket
 *  without a custom domain), PostgreSQL on RDS, web SPA on S3 + CloudFront,
 *  JSON logs in CloudWatch, alarms to SNS.
 */
export class AppStack extends Stack {
  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);
    const { config } = props;
    Tags.of(this).add('app', 'memori');
    Tags.of(this).add('env', config.name);

    // Network: no NAT gateway (cost). Tasks get public IPs but only accept ALB traffic;
    // the database sits in isolated subnets.
    const vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: 'public', subnetType: ec2.SubnetType.PUBLIC },
        { name: 'db', subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      ],
    });

    const db = new rds.DatabaseInstance(this, 'Db', {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_16 }),
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T4G,
        config.db.instanceClass === 'micro' ? ec2.InstanceSize.MICRO : ec2.InstanceSize.SMALL,
      ),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      databaseName: 'memori',
      credentials: rds.Credentials.fromGeneratedSecret('memori', {
        // Keep the password URL-safe: the container builds POSTGRES_URL from it.
        excludeCharacters: ' %+~`#$&*()|[]{}:;<>?!\'/@"\\=,.^',
      }),
      allocatedStorage: 20,
      maxAllocatedStorage: 100,
      storageEncrypted: true,
      multiAz: config.db.multiAz,
      backupRetention: Duration.days(config.db.backupDays),
      deletionProtection: config.db.deletionProtection,
      removalPolicy: config.db.deletionProtection ? RemovalPolicy.SNAPSHOT : RemovalPolicy.DESTROY,
      cloudwatchLogsExports: ['postgresql'],
    });

    const logGroup = new logs.LogGroup(this, 'ApiLogs', {
      logGroupName: `/memori/${config.name}/api`,
      retention: config.logRetentionDays as logs.RetentionDays,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const testIssuerKey = config.allowTestIssuer
      ? new secrets.Secret(this, 'TestIssuerPublicKey', {
          secretName: `memori/${config.name}/auth-test-public-key`,
          description: 'PEM public key of the e2e test token issuer (set by an operator).',
        })
      : undefined;

    const cluster = new ecs.Cluster(this, 'Cluster', { vpc, containerInsights: true });

    const api = new ecsPatterns.ApplicationLoadBalancedFargateService(this, 'Api', {
      cluster,
      desiredCount: config.desiredCount,
      cpu: 512,
      memoryLimitMiB: 1024,
      assignPublicIp: true,
      taskSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      publicLoadBalancer: true,
      circuitBreaker: { enable: true, rollback: true },
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      healthCheckGracePeriod: Duration.seconds(60),
      taskImageOptions: {
        image: ecs.ContainerImage.fromEcrRepository(props.repository, props.imageTag),
        containerName: 'api',
        containerPort: 3002,
        logDriver: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: 'api' }),
        environment: {
          NODE_ENV: config.name === 'prod' ? 'production' : 'staging',
          SERVER_PORT: '3002',
          LOG_LEVEL: 'info',
          APP_VERSION: props.imageTag,
          AUTH0_ISSUER: props.auth0Issuer,
          AUTH0_AUDIENCE: props.auth0Audience,
          DB_HOST: db.dbInstanceEndpointAddress,
          DB_PORT: db.dbInstanceEndpointPort,
          DB_NAME: 'memori',
        },
        secrets: {
          DB_USER: ecs.Secret.fromSecretsManager(db.secret!, 'username'),
          DB_PASSWORD: ecs.Secret.fromSecretsManager(db.secret!, 'password'),
          ...(testIssuerKey
            ? { AUTH_TEST_PUBLIC_KEY: ecs.Secret.fromSecretsManager(testIssuerKey) }
            : {}),
        },
      },
    });
    api.targetGroup.configureHealthCheck({
      path: '/hb/ready',
      healthyThresholdCount: 2,
      interval: Duration.seconds(15),
    });
    api.targetGroup.setAttribute('deregistration_delay.timeout_seconds', '15');
    // Socket.io falls back to long-polling: keep a client on the same task.
    api.targetGroup.enableCookieStickiness(Duration.hours(1));
    db.connections.allowDefaultPortFrom(api.service, 'API tasks to PostgreSQL');

    // HTTPS (and WSS) for the API without owning a domain: CloudFront in front of the ALB.
    const apiCdn = new cloudfront.Distribution(this, 'ApiCdn', {
      comment: `memori ${config.name} api`,
      defaultBehavior: {
        origin: new origins.LoadBalancerV2Origin(api.loadBalancer, {
          protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
        cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER,
      },
    });

    const webBucket = new s3.Bucket(this, 'WebBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });
    const webCdn = new cloudfront.Distribution(this, 'WebCdn', {
      comment: `memori ${config.name} web`,
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(webBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      // Single-page app: unknown paths serve index.html.
      errorResponses: [403, 404].map((httpStatus) => ({
        httpStatus,
        responseHttpStatus: 200,
        responsePagePath: '/index.html',
        ttl: Duration.seconds(0),
      })),
    });
    const webUrl = `https://${webCdn.distributionDomainName}`;
    api.taskDefinition.defaultContainer!.addEnvironment('CORS_ORIGINS', webUrl);

    this.addMonitoring(config, api, db, logGroup, props.alertEmail);

    new CfnOutput(this, 'ApiUrl', { value: `https://${apiCdn.distributionDomainName}` });
    new CfnOutput(this, 'WebUrl', { value: webUrl });
    new CfnOutput(this, 'WebBucketName', { value: webBucket.bucketName });
    new CfnOutput(this, 'WebDistributionId', { value: webCdn.distributionId });
    new CfnOutput(this, 'ClusterName', { value: cluster.clusterName });
    new CfnOutput(this, 'ServiceName', { value: api.service.serviceName });
    new CfnOutput(this, 'TaskDefinitionArn', { value: api.taskDefinition.taskDefinitionArn });
    new CfnOutput(this, 'TaskSubnets', {
      value: vpc.publicSubnets.map((s) => s.subnetId).join(','),
    });
    new CfnOutput(this, 'TaskSecurityGroup', {
      value: api.service.connections.securityGroups[0].securityGroupId,
    });
    new CfnOutput(this, 'LogGroupName', { value: logGroup.logGroupName });
    if (testIssuerKey)
      new CfnOutput(this, 'TestIssuerSecretArn', { value: testIssuerKey.secretArn });
  }

  private addMonitoring(
    config: EnvConfig,
    api: ecsPatterns.ApplicationLoadBalancedFargateService,
    db: rds.DatabaseInstance,
    logGroup: logs.LogGroup,
    alertEmail?: string,
  ) {
    const topic = new sns.Topic(this, 'Alarms', { topicName: `memori-${config.name}-alarms` });
    if (alertEmail) topic.addSubscription(new subs.EmailSubscription(alertEmail));
    const notify = new cwActions.SnsAction(topic);

    // pino writes "level":50 for error and 60 for fatal.
    const errorLogs = new logs.MetricFilter(this, 'ErrorLogs', {
      logGroup,
      metricNamespace: 'Memori',
      metricName: `${config.name}-api-error-logs`,
      filterPattern: logs.FilterPattern.numberValue('$.level', '>=', 50),
      metricValue: '1',
      defaultValue: 0,
    });

    const alarms: cloudwatch.Alarm[] = [
      api.loadBalancer.metrics
        .httpCodeTarget(elbv2.HttpCodeTarget.TARGET_5XX_COUNT, {
          period: Duration.minutes(5),
          statistic: 'Sum',
        })
        .createAlarm(this, 'Api5xx', {
          alarmName: `memori-${config.name}-api-5xx`,
          threshold: 5,
          evaluationPeriods: 1,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }),
      api.loadBalancer.metrics
        .targetResponseTime({ period: Duration.minutes(5), statistic: 'p95' })
        .createAlarm(this, 'ApiLatencyP95', {
          alarmName: `memori-${config.name}-api-latency-p95`,
          threshold: 1.5,
          evaluationPeriods: 3,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }),
      api.targetGroup.metrics
        .unhealthyHostCount({ period: Duration.minutes(1) })
        .createAlarm(this, 'ApiUnhealthyHosts', {
          alarmName: `memori-${config.name}-api-unhealthy`,
          threshold: 1,
          evaluationPeriods: 3,
        }),
      errorLogs
        .metric({ period: Duration.minutes(5), statistic: 'Sum' })
        .createAlarm(this, 'ApiErrorLogs', {
          alarmName: `memori-${config.name}-api-error-logs`,
          threshold: 10,
          evaluationPeriods: 1,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }),
      db.metricCPUUtilization({ period: Duration.minutes(5) }).createAlarm(this, 'DbCpu', {
        alarmName: `memori-${config.name}-db-cpu`,
        threshold: 80,
        evaluationPeriods: 3,
      }),
      db.metricFreeStorageSpace({ period: Duration.minutes(15) }).createAlarm(this, 'DbStorage', {
        alarmName: `memori-${config.name}-db-storage`,
        threshold: 2 * 1024 ** 3,
        comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
        evaluationPeriods: 1,
      }),
    ];
    alarms.forEach((a) => {
      a.addAlarmAction(notify);
      a.addOkAction(notify);
    });

    new cloudwatch.Dashboard(this, 'Dashboard', {
      dashboardName: `memori-${config.name}`,
      widgets: [
        [
          new cloudwatch.GraphWidget({
            title: 'Requests / 5xx',
            left: [api.loadBalancer.metrics.requestCount()],
            right: [api.loadBalancer.metrics.httpCodeTarget(elbv2.HttpCodeTarget.TARGET_5XX_COUNT)],
          }),
          new cloudwatch.GraphWidget({
            title: 'Latency p50/p95',
            left: [
              api.loadBalancer.metrics.targetResponseTime({ statistic: 'p50' }),
              api.loadBalancer.metrics.targetResponseTime({ statistic: 'p95' }),
            ],
          }),
        ],
        [
          new cloudwatch.GraphWidget({
            title: 'API CPU / memory',
            left: [api.service.metricCpuUtilization(), api.service.metricMemoryUtilization()],
          }),
          new cloudwatch.GraphWidget({
            title: 'DB CPU / connections',
            left: [db.metricCPUUtilization()],
            right: [db.metricDatabaseConnections()],
          }),
        ],
        [new cloudwatch.AlarmStatusWidget({ title: 'Alarms', alarms, width: 24 })],
      ],
    });
  }
}
