import {
  Annotations,
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  StackProps,
  Tags,
} from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cwActions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecsPatterns from 'aws-cdk-lib/aws-ecs-patterns';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53Targets from 'aws-cdk-lib/aws-route53-targets';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secrets from 'aws-cdk-lib/aws-secretsmanager';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as subs from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';
import type { EnvConfig } from './config';

export interface AppStackProps extends StackProps {
  config: EnvConfig;
  repository: ecr.IRepository;
  /** Image tag (git sha) built and pushed by CI. */
  imageTag: string;
  /**
   * Sender address of sign-in emails, e.g. "no-reply@voixdefamille.fr". Its domain must be
   * verified in SES (runbook). Staging without it logs emails instead of sending them.
   */
  mailFrom?: string;
  /** 'stripe' once the Stripe secret is filled (runbook §5); 'fake' otherwise. */
  paymentProvider?: 'fake' | 'stripe';
  /** Opens sales (requires the reviewed CGV). Staging: always open with fake payments for e2e. */
  checkoutOpen?: boolean;
  alertEmail?: string;
  /** Own domain (optional until DNS is delegated to Route 53): names, zone and us-east-1 certificate. */
  domain?: {
    names: string[];
    zoneName: string;
    hostedZoneId: string;
    certificate: acm.ICertificate;
  };
}

/**
 * One environment (staging or prod):
 *  API on ECS Fargate behind an ALB, fronted by CloudFront (HTTPS
 *  without a custom domain), PostgreSQL on RDS, web SPA on S3 + CloudFront,
 *  JSON logs in CloudWatch, alarms to SNS.
 */
export class AppStack extends Stack {
  constructor(scope: Construct, id: string, props: AppStackProps) {
    // The CloudFront certificate comes from a us-east-1 stack.
    super(scope, id, { ...props, crossRegionReferences: Boolean(props.domain) });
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

    // Customer-managed key: chosen before the first deploy (changing an RDS key means a migration).
    const dataKey = new kms.Key(this, 'DataKey', {
      description: `memori ${config.name} database encryption`,
      enableKeyRotation: true,
      removalPolicy: config.db.deletionProtection ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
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
      storageEncryptionKey: dataKey,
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
          description: 'PEM public key of the e2e test token issuer (set by an operator).',
        })
      : undefined;

    // Signs session access tokens (ADR 0005). Rotating it signs everyone out.
    const sessionKey = new secrets.Secret(this, 'SessionSigningKey', {
      generateSecretString: { passwordLength: 64, excludePunctuation: true },
    });
    // Stripe keys, filled by an operator: {"secretKey": "rk_…", "webhookSecret": "whsec_…"}.
    const stripeKeys = new secrets.Secret(this, 'StripeKeys', {
      description: 'Stripe restricted key and webhook signing secret (set by an operator).',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ secretKey: 'unset' }),
        generateStringKey: 'webhookSecret',
      },
    });
    const paymentProvider = props.paymentProvider ?? 'fake';
    const checkoutOpen = config.name === 'staging' ? true : Boolean(props.checkoutOpen);
    if (config.name === 'prod' && checkoutOpen && paymentProvider !== 'stripe') {
      throw new Error('Production checkout requires paymentProvider=stripe');
    }
    const sendsEmail = config.name === 'prod' || Boolean(props.mailFrom);
    const mailFrom = props.mailFrom ?? 'no-reply@example.invalid';
    if (config.name === 'prod' && !props.mailFrom) {
      Annotations.of(this).addWarning(
        'mailFrom is not set: production cannot send sign-in emails (set the MAIL_FROM variable).',
      );
    }

    const cluster = new ecs.Cluster(this, 'Cluster', {
      vpc,
      containerInsightsV2: config.containerInsights
        ? ecs.ContainerInsights.ENABLED
        : ecs.ContainerInsights.DISABLED,
    });

    // Internal load balancer in the isolated subnets: only CloudFront (VPC origin) reaches it.
    // Never rename or replace this construct once deployed (VPC origins are slow to recreate).
    const alb = new elbv2.ApplicationLoadBalancer(this, 'ApiAlb', {
      vpc,
      internetFacing: false,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
    });

    // Durable background jobs (ADR 0006). The app moves a job to the dead-letter queue after its
    // last attempt; the redrive policy only catches crash loops. Jobs finish within the visibility
    // timeout.
    const jobsDlq = new sqs.Queue(this, 'JobsDlq', {
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: Duration.days(14),
    });
    const jobsQueue = new sqs.Queue(this, 'Jobs', {
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      visibilityTimeout: Duration.minutes(5),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: { queue: jobsDlq, maxReceiveCount: 10 },
    });

    const image = ecs.ContainerImage.fromEcrRepository(props.repository, props.imageTag);
    const appEnvironment: Record<string, string> = {
      NODE_ENV: config.name === 'prod' ? 'production' : 'staging',
      // Heap below the task memory, so Node collects garbage before the task is killed.
      NODE_OPTIONS: `--max-old-space-size=${Math.floor(config.task.memoryMiB * 0.75)}`,
      SERVER_PORT: '3002',
      LOG_LEVEL: 'info',
      APP_VERSION: props.imageTag,
      AUTH_AUDIENCE: 'memori',
      MAIL_TRANSPORT: sendsEmail ? 'ses' : 'disabled',
      MAIL_FROM: `Voix de Famille <${mailFrom}>`,
      PAYMENT_PROVIDER: paymentProvider,
      CHECKOUT_ENABLED: String(checkoutOpen),
      STRIPE_REQUIRE_TERMS: String(config.name === 'prod'),
      JOB_QUEUE_DRIVER: 'sqs',
      JOBS_QUEUE_URL: jobsQueue.queueUrl,
      JOBS_DLQ_URL: jobsDlq.queueUrl,
      DB_HOST: db.dbInstanceEndpointAddress,
      DB_PORT: db.dbInstanceEndpointPort,
      DB_NAME: 'memori',
    };
    const appSecrets: Record<string, ecs.Secret> = {
      DB_USER: ecs.Secret.fromSecretsManager(db.secret!, 'username'),
      DB_PASSWORD: ecs.Secret.fromSecretsManager(db.secret!, 'password'),
      AUTH_JWT_SECRET: ecs.Secret.fromSecretsManager(sessionKey),
      STRIPE_SECRET_KEY: ecs.Secret.fromSecretsManager(stripeKeys, 'secretKey'),
      STRIPE_WEBHOOK_SECRET: ecs.Secret.fromSecretsManager(stripeKeys, 'webhookSecret'),
      ...(testIssuerKey
        ? { AUTH_TEST_PUBLIC_KEY: ecs.Secret.fromSecretsManager(testIssuerKey) }
        : {}),
    };
    /** What an app task (API, worker) may do besides reading its secrets. */
    const grantAppAccess = (
      task: ecs.TaskDefinition,
      service: ecs.FargateService,
      runsJobs: boolean,
    ) => {
      db.connections.allowDefaultPortFrom(service, 'App tasks to PostgreSQL');
      // Every task enqueues (outbox relay); only tasks running jobs consume and dead-letter.
      jobsQueue.grantSendMessages(task.taskRole);
      if (runsJobs) {
        jobsQueue.grantConsumeMessages(task.taskRole);
        jobsDlq.grantSendMessages(task.taskRole);
      }
      if (sendsEmail) {
        task.taskRole.addToPrincipalPolicy(
          new iam.PolicyStatement({
            actions: ['ses:SendEmail'],
            // Only through the sender's verified identity (domain or address).
            resources: [mailFrom, mailFrom.split('@')[1]].map((identity) =>
              this.formatArn({ service: 'ses', resource: 'identity', resourceName: identity }),
            ),
          }),
        );
      }
    };

    const api = new ecsPatterns.ApplicationLoadBalancedFargateService(this, 'Api', {
      cluster,
      loadBalancer: alb,
      desiredCount: config.desiredCount,
      cpu: config.task.cpu,
      memoryLimitMiB: config.task.memoryMiB,
      assignPublicIp: true,
      taskSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      publicLoadBalancer: false,
      // Ingress restricted to CloudFront below: direct calls could forge X-Forwarded-For.
      openListener: false,
      circuitBreaker: { enable: true, rollback: true },
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      healthCheckGracePeriod: Duration.seconds(60),
      taskImageOptions: {
        image,
        containerName: 'api',
        containerPort: 3002,
        logDriver: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: 'api' }),
        // Without a separate worker service, the API task also runs the background work.
        environment: { ...appEnvironment, APP_ROLE: config.worker ? 'api' : 'all' },
        secrets: appSecrets,
      },
    });
    api.targetGroup.configureHealthCheck({
      path: '/hb/ready',
      healthyThresholdCount: 2,
      interval: Duration.seconds(15),
    });
    api.targetGroup.setAttribute('deregistration_delay.timeout_seconds', '15');
    grantAppAccess(api.taskDefinition, api.service, !config.worker);
    // Time for running jobs to finish on deploys and scale-in (ECS default: 30 s).
    (api.taskDefinition.node.defaultChild as ecs.CfnTaskDefinition).addPropertyOverride(
      'ContainerDefinitions.0.StopTimeout',
      120,
    );

    // Background work in its own service once traffic justifies it (config.worker).
    let worker: ecs.FargateService | undefined;
    let workerContainer: ecs.ContainerDefinition | undefined;
    if (config.worker) {
      const workerTask = new ecs.FargateTaskDefinition(this, 'WorkerTask', {
        cpu: config.task.cpu,
        memoryLimitMiB: config.task.memoryMiB,
      });
      workerContainer = workerTask.addContainer('worker', {
        image,
        command: ['node', 'dist/main-worker.js'],
        environment: { ...appEnvironment, APP_ROLE: 'worker' },
        secrets: appSecrets,
        logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: 'worker' }),
        stopTimeout: Duration.seconds(120),
      });
      worker = new ecs.FargateService(this, 'Worker', {
        cluster,
        taskDefinition: workerTask,
        desiredCount: 1,
        assignPublicIp: true,
        vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
        circuitBreaker: { enable: true, rollback: true },
        minHealthyPercent: 100,
        maxHealthyPercent: 200,
      });
      grantAppAccess(workerTask, worker, true);
    }

    // The ALB is internal, in subnets without internet route: CloudFront reaches it through the
    // VPC origin's network interfaces (private VPC addresses), so ingress is limited to the VPC.
    api.loadBalancer.connections.allowFrom(
      ec2.Peer.ipv4(vpc.vpcCidrBlock),
      ec2.Port.tcp(80),
      'CloudFront VPC origin (inside the VPC)',
    );

    const webBucket = new s3.Bucket(this, 'WebBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });
    // One distribution, one origin for the browser: / → S3 (web), /api/* and /hb* → internal ALB.
    // Same origin = no CORS, HttpOnly cookies possible, client IP set by CloudFront only.
    // /q/* is reserved for permanent QR-code redirects (printed books).
    const apiOrigin = origins.VpcOrigin.withApplicationLoadBalancer(api.loadBalancer, {
      protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
    });
    const apiBehavior: cloudfront.BehaviorOptions = {
      origin: apiOrigin,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
      cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
      originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
    };
    // Single-page app: paths without a file extension serve index.html (API 404s stay 404s).
    // App routes must therefore never contain a dot.
    // On the own domain, www.* is permanently redirected to the canonical host (one origin for
    // cookies, CORS and SEO).
    const canonicalHost = props.domain?.names[0];
    const wwwRedirect = canonicalHost
      ? `var h = r.headers.host && r.headers.host.value; if (h && h.indexOf('www.') === 0) { var qs = Object.keys(r.querystring).map(function (k) { return k + '=' + r.querystring[k].value; }).join('&'); return { statusCode: 301, statusDescription: 'Moved Permanently', headers: { location: { value: 'https://${canonicalHost}' + r.uri + (qs ? '?' + qs : '') } } }; } `
      : '';
    const spaRewrite = new cloudfront.Function(this, 'SpaRewrite', {
      code: cloudfront.FunctionCode.fromInline(
        `function handler(event) { var r = event.request; ${wwwRedirect}if (r.uri.indexOf('.') === -1) { r.uri = '/index.html'; } return r; }`,
      ),
      runtime: cloudfront.FunctionRuntime.JS_2_0,
    });
    const webHeaders = new cloudfront.ResponseHeadersPolicy(this, 'WebHeaders', {
      securityHeadersBehavior: {
        contentSecurityPolicy: {
          // MUI/emotion injects style tags: 'unsafe-inline' for styles only.
          contentSecurityPolicy: [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "font-src 'self'",
            "object-src 'none'",
            "img-src 'self' data:",
            "connect-src 'self'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self' https://checkout.stripe.com",
          ].join('; '),
          override: true,
        },
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          includeSubdomains: true,
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
      },
    });
    const webCdn = new cloudfront.Distribution(this, 'WebCdn', {
      comment: `memori ${config.name}`,
      ...(props.domain
        ? { domainNames: props.domain.names, certificate: props.domain.certificate }
        : {}),
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(webBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: webHeaders,
        functionAssociations: [
          { function: spaRewrite, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST },
        ],
      },
      additionalBehaviors: { '/api/*': apiBehavior, '/hb': apiBehavior, '/hb/*': apiBehavior },
    });
    const webUrl = props.domain
      ? `https://${props.domain.names[0]}`
      : `https://${webCdn.distributionDomainName}`;
    if (props.domain) {
      const zone = route53.HostedZone.fromHostedZoneAttributes(this, 'Zone', {
        zoneName: props.domain.zoneName,
        hostedZoneId: props.domain.hostedZoneId,
      });
      const target = route53.RecordTarget.fromAlias(new route53Targets.CloudFrontTarget(webCdn));
      props.domain.names.forEach((name, i) => {
        const recordName = name === props.domain!.zoneName ? undefined : name;
        new route53.ARecord(this, `Alias${i}`, { zone, recordName, target });
        new route53.AaaaRecord(this, `AliasV6${i}`, { zone, recordName, target });
      });
    }
    api.taskDefinition.defaultContainer!.addEnvironment('CORS_ORIGINS', webUrl);
    api.taskDefinition.defaultContainer!.addEnvironment('WEB_APP_URL', webUrl);
    // Jobs build links (gift card print page) too.
    workerContainer?.addEnvironment('WEB_APP_URL', webUrl);

    this.addMonitoring(config, api, db, logGroup, { jobsQueue, jobsDlq, worker }, props.alertEmail);

    // Same origin as the web app (single distribution).
    new CfnOutput(this, 'ApiUrl', { value: webUrl });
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
    new CfnOutput(this, 'SessionKeySecretArn', { value: sessionKey.secretArn });
    new CfnOutput(this, 'StripeKeysSecretArn', { value: stripeKeys.secretArn });
  }

  private addMonitoring(
    config: EnvConfig,
    api: ecsPatterns.ApplicationLoadBalancedFargateService,
    db: rds.DatabaseInstance,
    logGroup: logs.LogGroup,
    jobs: { jobsQueue: sqs.Queue; jobsDlq: sqs.Queue; worker?: ecs.FargateService },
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
      api.service
        .metricMemoryUtilization({ period: Duration.minutes(5) })
        .createAlarm(this, 'ApiMemory', {
          alarmName: `memori-${config.name}-api-memory`,
          threshold: 85,
          evaluationPeriods: 3,
        }),
      // Any job in the dead-letter queue needs a human (failed after its last attempt).
      jobs.jobsDlq
        .metricApproximateNumberOfMessagesVisible({
          period: Duration.minutes(5),
          statistic: 'Maximum',
        })
        .createAlarm(this, 'JobsDeadLetters', {
          alarmName: `memori-${config.name}-jobs-dead-letters`,
          threshold: 1,
          comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
          evaluationPeriods: 1,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }),
      // Jobs waiting: no consumer running, or consumers falling behind.
      jobs.jobsQueue
        .metricApproximateAgeOfOldestMessage({ period: Duration.minutes(5), statistic: 'Maximum' })
        .createAlarm(this, 'JobsBacklog', {
          alarmName: `memori-${config.name}-jobs-backlog`,
          threshold: 30 * 60,
          evaluationPeriods: 2,
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        }),
      ...(jobs.worker
        ? [
            jobs.worker
              .metricMemoryUtilization({ period: Duration.minutes(5) })
              .createAlarm(this, 'WorkerMemory', {
                alarmName: `memori-${config.name}-worker-memory`,
                threshold: 85,
                evaluationPeriods: 3,
              }),
          ]
        : []),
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
            title: 'Jobs: waiting / dead letters',
            left: [jobs.jobsQueue.metricApproximateNumberOfMessagesVisible()],
            right: [jobs.jobsDlq.metricApproximateNumberOfMessagesVisible()],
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
