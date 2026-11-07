import { Stack, StackProps } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { Construct } from 'constructs';

export interface EdgeCertStackProps extends StackProps {
  /** Names served by CloudFront, e.g. ["voixdefamille.fr", "www.voixdefamille.fr"]. */
  domainNames: string[];
  zoneName: string;
  hostedZoneId: string;
}

/** CloudFront certificates must live in us-east-1: one small stack per environment. */
export class EdgeCertStack extends Stack {
  readonly certificate: acm.ICertificate;

  constructor(scope: Construct, id: string, props: EdgeCertStackProps) {
    super(scope, id, { ...props, crossRegionReferences: true });
    const zone = route53.HostedZone.fromHostedZoneAttributes(this, 'Zone', {
      zoneName: props.zoneName,
      hostedZoneId: props.hostedZoneId,
    });
    const [primary, ...alternates] = props.domainNames;
    this.certificate = new acm.Certificate(this, 'Certificate', {
      domainName: primary,
      subjectAlternativeNames: alternates,
      validation: acm.CertificateValidation.fromDns(zone),
    });
  }
}
