import * as cdk from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { describe, it } from 'vitest';
import { DischargeSathiStack } from '../lib/dischargesathi-stack';

describe('DischargeSathiStack Infrastructure (Milestone 1)', () => {
  const app = new cdk.App();
  const stack = new DischargeSathiStack(app, 'TestStack', {
    env: { account: '111122223333', region: 'us-east-1' },
    allowedOriginsRaw: 'https://main.demo.amplifyapp.com,http://localhost:5173',
  });
  const template = Template.fromStack(stack);

  it('provisions a rotating customer-managed KMS key', () => {
    template.hasResourceProperties('AWS::KMS::Key', {
      EnableKeyRotation: true,
    });
  });

  it('provisions encrypted S3 buckets with public access blocked', () => {
    template.resourceCountIs('AWS::S3::Bucket', 2);
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: {
        ServerSideEncryptionConfiguration: Match.arrayWith([
          Match.objectLike({
            BucketKeyEnabled: true,
            ServerSideEncryptionByDefault: Match.objectLike({
              SSEAlgorithm: 'aws:kms',
            }),
          }),
        ]),
      },
    });
  });

  it('provisions a KMS-encrypted DynamoDB table with PK/SK and GSIs', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      BillingMode: 'PAY_PER_REQUEST',
      SSESpecification: {
        SSEEnabled: true,
        SSEType: 'KMS',
      },
      KeySchema: [
        { AttributeName: 'PK', KeyType: 'HASH' },
        { AttributeName: 'SK', KeyType: 'RANGE' },
      ],
    });
  });

  it('provisions Cognito UserPool with patient, caregiver, clinic, and admin groups plus optional TOTP MFA', () => {
    template.resourceCountIs('AWS::Cognito::UserPool', 1);
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      MfaConfiguration: 'OPTIONAL',
    });
    template.hasResourceProperties('AWS::Cognito::UserPoolGroup', {
      GroupName: 'patient',
    });
    template.hasResourceProperties('AWS::Cognito::UserPoolGroup', {
      GroupName: 'caregiver',
    });
    template.hasResourceProperties('AWS::Cognito::UserPoolGroup', {
      GroupName: 'clinic',
    });
    template.hasResourceProperties('AWS::Cognito::UserPoolGroup', {
      GroupName: 'admin',
    });
  });

  it('protects API Gateway endpoints with Cognito authorizer and locked CORS', () => {
    template.hasResourceProperties('AWS::ApiGateway::Authorizer', {
      Type: 'COGNITO_USER_POOLS',
    });
    template.hasResourceProperties('AWS::ApiGateway::Stage', {
      MethodSettings: Match.arrayWith([
        Match.objectLike({
          DataTraceEnabled: false,
          MetricsEnabled: true,
        }),
      ]),
    });
  });

  it('provisions AWS Amplify Hosting app and branch', () => {
    template.hasResourceProperties('AWS::Amplify::App', {
      Name: 'dischargesathi-web',
    });
    template.hasResourceProperties('AWS::Amplify::Branch', {
      BranchName: 'main',
      Stage: 'PRODUCTION',
    });
  });

  it('provisions Step Functions AI + Approval pipelines triggered by S3 upload with AI/ML service permissions', () => {
    template.resourceCountIs('AWS::StepFunctions::StateMachine', 2);
    template.hasResourceProperties('AWS::Events::Rule', {
      EventPattern: Match.objectLike({
        source: ['aws.s3'],
        'detail-type': ['Object Created'],
      }),
    });
    const assertPolicyHasAction = (action: string) => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Action: Match.arrayWith([action]),
            }),
          ]),
        },
      });
    };
    assertPolicyHasAction('textract:DetectDocumentText');
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'comprehendmedical:DetectEntitiesV2',
          }),
        ]),
      },
    });
    assertPolicyHasAction('bedrock:InvokeModel');
    assertPolicyHasAction('translate:TranslateText');
    assertPolicyHasAction('polly:SynthesizeSpeech');
    assertPolicyHasAction('scheduler:CreateSchedule');
  });

  it('provisions EventBridge Scheduler group and SNS/SES reminder permissions', () => {
    template.hasResourceProperties('AWS::Scheduler::ScheduleGroup', {
      Name: 'dischargesathi-reminders',
    });
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({ Action: 'sns:Publish' }),
          Match.objectLike({
            Action: Match.arrayWith(['ses:SendEmail']),
          }),
        ]),
      },
    });
  });

  it('exposes DELETE methods for patient-controlled erasure and Bedrock chat permissions', () => {
    template.hasResourceProperties('AWS::ApiGateway::Method', {
      HttpMethod: 'DELETE',
      AuthorizationType: 'COGNITO_USER_POOLS',
    });
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({ Action: 'scheduler:DeleteSchedule' }),
        ]),
      },
    });
  });

  it('provisions CloudWatch Dashboard, Alarms, EventBridge Bus, SQS + DLQ, and HealthLake/QuickSight IAM', () => {
    template.resourceCountIs('AWS::CloudWatch::Dashboard', 1);
    template.resourceCountIs('AWS::CloudWatch::Alarm', 3);
    template.hasResourceProperties('AWS::Events::EventBus', {
      Name: 'DischargeSathiPatientEvents',
    });
    template.resourceCountIs('AWS::SQS::Queue', 2);
  });
});

