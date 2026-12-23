import * as cdk from 'aws-cdk-lib';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export interface SecurityConstructProps {
  allowedOriginsRaw?: string;
}

export class SecurityConstruct extends Construct {
  public readonly kmsKey: kms.Key;
  public readonly allowedOrigins: string[];

  constructor(scope: Construct, id: string, props: SecurityConstructProps = {}) {
    super(scope, id);

    // Parse explicit CORS origins; never default to wildcard '*'
    const raw =
      props.allowedOriginsRaw ??
      process.env.ALLOWED_ORIGINS ??
      'http://localhost:5173';
    this.allowedOrigins = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== '*');

    if (this.allowedOrigins.length === 0) {
      this.allowedOrigins.push('http://localhost:5173');
    }

    this.kmsKey = new kms.Key(this, 'DataEncryptionKey', {
      alias: 'alias/dischargesathi-cmk',
      description: 'Customer-managed KMS key for DischargeSathi S3, DynamoDB, and SNS encryption',
      enableKeyRotation: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      pendingWindow: cdk.Duration.days(7),
    });

    // Allow Amazon S3 event notifications / SNS / SQS to use KMS key when needed
    this.kmsKey.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: 'AllowEventsSnsSqsUsage',
        principals: [
          new iam.ServicePrincipal('events.amazonaws.com'),
          new iam.ServicePrincipal('sns.amazonaws.com'),
          new iam.ServicePrincipal('sqs.amazonaws.com'),
        ],
        actions: ['kms:GenerateDataKey*', 'kms:Decrypt'],
        resources: ['*'],
      })
    );
  }
}

