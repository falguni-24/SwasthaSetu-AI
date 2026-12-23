import * as cdk from 'aws-cdk-lib';
import { DischargeSathiStack } from '../lib/dischargesathi-stack';

const app = new cdk.App();

const region = process.env.AWS_REGION ?? process.env.CDK_DEFAULT_REGION ?? 'us-east-1';
const account = process.env.AWS_ACCOUNT_ID ?? process.env.CDK_DEFAULT_ACCOUNT;
const allowedOriginsRaw =
  (app.node.tryGetContext('allowedOrigins') as string | undefined) ??
  process.env.ALLOWED_ORIGINS;

new DischargeSathiStack(app, 'DischargeSathiStack', {
  env: account ? { account, region } : { region },
  allowedOriginsRaw,
  description: 'DischargeSathi serverless AI post-discharge care platform',
});
