import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';

export class AuthConstruct extends Construct {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    this.userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: 'DischargeSathiUserPool',
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: true },
        fullname: { required: true, mutable: true },
        phoneNumber: { required: false, mutable: true },
      },
      customAttributes: {
        preferred_language: new cognito.StringAttribute({ mutable: true }),
        clinic_id: new cognito.StringAttribute({ mutable: true }),
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: false,
      },
      mfa: cognito.Mfa.OPTIONAL,
      mfaSecondFactor: {
        sms: false,
        otp: true,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    new cognito.CfnUserPoolGroup(this, 'PatientGroup', {
      userPoolId: this.userPool.userPoolId,
      groupName: 'patient',
      description: 'Discharged patients viewing simplified plans and medication reminders',
      precedence: 10,
    });

    new cognito.CfnUserPoolGroup(this, 'CaregiverGroup', {
      userPoolId: this.userPool.userPoolId,
      groupName: 'caregiver',
      description: 'Family caregivers viewing linked patient recovery plans and missed-dose alerts',
      precedence: 20,
    });

    new cognito.CfnUserPoolGroup(this, 'ClinicGroup', {
      userPoolId: this.userPool.userPoolId,
      groupName: 'clinic',
      description: 'Doctors and clinic staff reviewing OCR flags and patient adherence',
      precedence: 30,
    });

    new cognito.CfnUserPoolGroup(this, 'AdminGroup', {
      userPoolId: this.userPool.userPoolId,
      groupName: 'admin',
      description: 'Hospital administrators verifying discharge workflows, analytics, and audit logs',
      precedence: 40,
    });

    this.userPoolClient = new cognito.UserPoolClient(this, 'WebAppClient', {
      userPool: this.userPool,
      generateSecret: false,
      authFlows: {
        userSrp: true,
        userPassword: true,
      },
      preventUserExistenceErrors: true,
      accessTokenValidity: cdk.Duration.hours(2),
      idTokenValidity: cdk.Duration.hours(2),
      refreshTokenValidity: cdk.Duration.days(30),
    });
  }
}

