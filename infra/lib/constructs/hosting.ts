import * as amplify from 'aws-cdk-lib/aws-amplify';
import { Construct } from 'constructs';

export interface HostingConstructProps {
  apiEndpoint: string;
  userPoolId: string;
  userPoolClientId: string;
  region: string;
}

export class HostingConstruct extends Construct {
  public readonly appId: string;
  public readonly branchName = 'main';
  public readonly defaultDomain: string;

  constructor(scope: Construct, id: string, props: HostingConstructProps) {
    super(scope, id);

    // Configured for manual zip artifact upload via `npm run deploy` (no Git token needed)
    const amplifyApp = new amplify.CfnApp(this, 'AmplifyApp', {
      name: 'dischargesathi-web',
      platform: 'WEB',
      customRules: [
        {
          source: '</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>',
          target: '/index.html',
          status: '200',
        },
      ],
      environmentVariables: [
        { name: 'VITE_API_BASE_URL', value: props.apiEndpoint },
        { name: 'VITE_COGNITO_USER_POOL_ID', value: props.userPoolId },
        { name: 'VITE_COGNITO_CLIENT_ID', value: props.userPoolClientId },
        { name: 'VITE_AWS_REGION', value: props.region },
        { name: 'VITE_DEMO_MODE', value: 'false' },
      ],
    });

    new amplify.CfnBranch(this, 'MainBranch', {
      appId: amplifyApp.attrAppId,
      branchName: this.branchName,
      stage: 'PRODUCTION',
      enableAutoBuild: false,
    });

    this.appId = amplifyApp.attrAppId;
    this.defaultDomain = amplifyApp.attrDefaultDomain;
  }
}

