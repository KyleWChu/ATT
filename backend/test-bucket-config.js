require('dotenv').config();
const {
  S3Client,
  GetBucketPolicyCommand,
  GetBucketEncryptionCommand,
  GetPublicAccessBlockCommand,
  GetBucketAclCommand
} = require('@aws-sdk/client-s3');

(async () => {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  S3 Bucket Configuration Check');
  console.log('═══════════════════════════════════════════════════════════════\n');

  const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  const bucket = process.env.S3_BUCKET_NAME;

  // Check bucket policy
  console.log('📋 Step 1: Check Bucket Policy');
  console.log('─────────────────────────────────────────────────────────────');
  try {
    const policyCmd = new GetBucketPolicyCommand({ Bucket: bucket });
    const policyResult = await s3Client.send(policyCmd);
    console.log('⚠️  Bucket policy exists:');
    console.log(JSON.stringify(JSON.parse(policyResult.Policy), null, 2));
    console.log('\n⚠️  This bucket policy might be blocking presigned URLs!');
  } catch (error) {
    if (error.name === 'NoSuchBucketPolicy') {
      console.log('✅ No bucket policy (good - won\'t interfere with presigned URLs)');
    } else {
      console.log('❌ Error checking bucket policy:', error.message);
    }
  }
  console.log('');

  // Check encryption
  console.log('📋 Step 2: Check Bucket Encryption');
  console.log('─────────────────────────────────────────────────────────────');
  try {
    const encCmd = new GetBucketEncryptionCommand({ Bucket: bucket });
    const encResult = await s3Client.send(encCmd);
    const rule = encResult.ServerSideEncryptionConfiguration.Rules[0];
    const sse = rule.ApplyServerSideEncryptionByDefault;

    console.log('Encryption Type:', sse.SSEAlgorithm);

    if (sse.SSEAlgorithm === 'aws:kms') {
      console.log('KMS Key:', sse.KMSMasterKeyID || 'Default');
      console.log('⚠️  Using KMS encryption - presigned URLs need kms:Decrypt permission!');
    } else if (sse.SSEAlgorithm === 'AES256') {
      console.log('✅ Using AES256 (should work with presigned URLs)');
    }
  } catch (error) {
    console.log('No encryption configured');
  }
  console.log('');

  // Check public access block
  console.log('📋 Step 3: Check Block Public Access Settings');
  console.log('─────────────────────────────────────────────────────────────');
  try {
    const blockCmd = new GetPublicAccessBlockCommand({ Bucket: bucket });
    const blockResult = await s3Client.send(blockCmd);
    const config = blockResult.PublicAccessBlockConfiguration;

    console.log('Block Public ACLs:', config.BlockPublicAcls);
    console.log('Ignore Public ACLs:', config.IgnorePublicAcls);
    console.log('Block Public Policy:', config.BlockPublicPolicy);
    console.log('Restrict Public Buckets:', config.RestrictPublicBuckets);
    console.log('✅ These settings do NOT block presigned URLs (presigned URLs are authenticated)');
  } catch (error) {
    console.log('No public access block configured');
  }
  console.log('');

  // Check ACL
  console.log('📋 Step 4: Check Bucket ACL');
  console.log('─────────────────────────────────────────────────────────────');
  try {
    const aclCmd = new GetBucketAclCommand({ Bucket: bucket });
    const aclResult = await s3Client.send(aclCmd);

    console.log('Owner:', aclResult.Owner.DisplayName);
    console.log('Grants:');
    aclResult.Grants.forEach(grant => {
      const grantee = grant.Grantee.DisplayName || grant.Grantee.URI || grant.Grantee.ID;
      console.log(`  - ${grantee}: ${grant.Permission}`);
    });
  } catch (error) {
    console.log('❌ Error checking ACL:', error.message);
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
})();
