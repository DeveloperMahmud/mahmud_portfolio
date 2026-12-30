import crypto from 'node:crypto';

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const normalizedKey=()=>crypto.createHash('sha256').update(process.env.MFA_ENCRYPTION_KEY?.trim()||process.env.JWT_SECRET?.trim()||'dev-only-secret-change-me').digest();
export const randomSecret=()=>base32Encode(crypto.randomBytes(20));
export const randomRecoveryCodes=()=>Array.from({length:8},()=>`${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`);
export const recoveryHash=(code:string)=>crypto.createHmac('sha256',normalizedKey()).update(code.replace(/[^a-z0-9]/gi,'').toUpperCase()).digest('hex');
export const ipHash=(ip:string)=>crypto.createHmac('sha256',normalizedKey()).update(ip).digest('hex');

function base32Encode(input:Buffer){let bits=0,value=0,out='';for(const byte of input){value=(value<<8)|byte;bits+=8;while(bits>=5){out+=alphabet[(value>>>(bits-5))&31];bits-=5}}if(bits)out+=alphabet[(value<<(5-bits))&31];return out}
function base32Decode(input:string){let bits=0,value=0,out:number[]=[];for(const char of input.replace(/=+$/,'').toUpperCase()){const index=alphabet.indexOf(char);if(index<0)throw new Error('Invalid authenticator secret');value=(value<<5)|index;bits+=5;if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8}}return Buffer.from(out)}
function token(secret:string,time:number){const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(time/30_000)));const digest=crypto.createHmac('sha1',base32Decode(secret)).update(counter).digest(),offset=digest[digest.length-1]&15;return String((digest.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,'0')}
export function verifyTotp(secret:string,code:string,now=Date.now()){if(!/^\d{6}$/.test(code))return false;return [-1,0,1].some(step=>{const expected=token(secret,now+step*30_000);return crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(code))})}
export function encryptSecret(secret:string){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',normalizedKey(),iv),body=Buffer.concat([cipher.update(secret,'utf8'),cipher.final()]);return ['v1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),body.toString('base64url')].join('.')}
export function decryptSecret(value:string){const [version,iv,tag,body]=value.split('.');if(version!=='v1'||!iv||!tag||!body)throw new Error('Invalid encrypted secret');const decipher=crypto.createDecipheriv('aes-256-gcm',normalizedKey(),Buffer.from(iv,'base64url'));decipher.setAuthTag(Buffer.from(tag,'base64url'));return decipher.update(Buffer.from(body,'base64url'))+decipher.final('utf8')}
export function authenticatorUri(secret:string,email:string,issuer='Mahmud Portfolio CMS'){const label=encodeURIComponent(`${issuer}:${email}`);return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`}
export function deviceLabel(userAgent:string){const browser=/Edg\//.test(userAgent)?'Edge':/Chrome\//.test(userAgent)?'Chrome':/Firefox\//.test(userAgent)?'Firefox':/Safari\//.test(userAgent)?'Safari':'Browser';const system=/Windows/i.test(userAgent)?'Windows':/Android/i.test(userAgent)?'Android':/(iPhone|iPad)/i.test(userAgent)?'iOS':/Mac OS/i.test(userAgent)?'macOS':/Linux/i.test(userAgent)?'Linux':'Unknown OS';return `${browser} · ${system}`}

export function canSendLoginEmail(email:string){
  const from=process.env.RESEND_FROM_EMAIL?.trim();
  if(!process.env.RESEND_API_KEY?.trim()||!from)return false;
  const owner=process.env.RESEND_OWNER_EMAIL?.trim()||process.env.ADMIN_EMAIL?.trim();
  return !/@resend\.dev$/i.test(from)||owner?.toLowerCase()===email.toLowerCase();
}

// The prefix keeps these short-lived claims outside the password-reset hash namespace.
export function loginCodeHash(nonce:string,code:string){
  return 'login:'+crypto.createHmac('sha256',normalizedKey()).update(JSON.stringify(['login',nonce,code])).digest('hex');
}
export const newLoginCode=()=>String(crypto.randomInt(1000000)).padStart(6,'0');

async function sendLoginMessage(email:string,subject:string,text:string){
  if(!canSendLoginEmail(email))return false;
  const key=process.env.RESEND_API_KEY?.trim(),from=process.env.RESEND_FROM_EMAIL?.trim();
  const sender=process.env.RESEND_FROM_NAME||'Mahmud Portfolio CMS';
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({from:sender+' <'+from+'>',to:[email],subject,text}),signal:AbortSignal.timeout(8000)
  }).catch(()=>null);
  return Boolean(response?.ok);
}
export function sendLoginCode(email:string,code:string,device:string){
  return sendLoginMessage(email,'Verify your CMS sign-in',
    'Your sign-in code for '+device+' is '+code+'. It expires in five minutes. Never share this code. If you did not request it, change your password.');
}
export function sendNewDeviceEmail(input:{email:string;device:string;occurredAt:Date}){
  return sendLoginMessage(input.email,'New CMS sign-in',
    'A new CMS session started on '+input.device+' at '+input.occurredAt.toISOString()+'. If this was not you, reset your password and revoke other sessions from Account.');
}
