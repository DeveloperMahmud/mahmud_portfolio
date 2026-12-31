const insecureSecrets=new Set(['','replace-with-a-long-random-secret','dev-only-secret-change-me','change-me']);

export function signingKeyReady(env = process.env){
  const value=env.JWT_SECRET?.trim() || '';
  return value.length >= 32 && !insecureSecrets.has(value);
}

export function searchConsoleReady(env = process.env){
  return ['CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN','PROPERTY']
    .every(field => Boolean(env['GOOGLE_SEARCH_CONSOLE_'+field]?.trim()));
}

// A hosting override must not turn off deployed session and origin protections.
export function productionRuntime(env = process.env) {
  return env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production';
}

export function validateEnvironment(){
  const production=productionRuntime();
  const productionDeployment=production&&process.env.VERCEL_ENV!=='preview';
  const missing:string[]=[];
  if(!process.env.DATABASE_URL?.trim())missing.push('DATABASE_URL');
  if(production&&!signingKeyReady())missing.push('JWT_SECRET (at least 32 random characters)');
  // Preview deployments may intentionally use an isolated database without
  // access to production media. Uploads remain unavailable until a Preview-
  // scoped storage provider is configured, but public preview pages can load.
  if(productionDeployment&&!process.env.BLOB_READ_WRITE_TOKEN?.trim())missing.push('BLOB_READ_WRITE_TOKEN');
  if(missing.length)throw new Error(`Required production configuration is missing or unsafe: ${missing.join(', ')}`);
  return {optional:{email:Boolean(process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL),durableMedia:Boolean(process.env.BLOB_READ_WRITE_TOKEN||process.env.S3_BUCKET||process.env.GITHUB_TOKEN),errorMonitoring:process.env.ERROR_MONITORING_ENABLED==='true'&&Boolean(process.env.SENTRY_DSN),indexNow:Boolean(process.env.INDEXNOW_KEY),searchConsole:searchConsoleReady()}};
}
