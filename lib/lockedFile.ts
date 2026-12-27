/** A download only the password opens: a web page holding the locked file and the few lines that unlock it in the browser.
 * Nothing is sent anywhere when it is opened. */
import { createCipheriv, pbkdf2, randomBytes } from "node:crypto";
import { promisify } from "node:util";

export const MIN_PASSWORD = 10;
const ROUNDS = 600_000;
// In the background, so the site keeps answering while a password is stretched.
const stretch = promisify(pbkdf2);

export async function lockedPage(data: Buffer, fileName: string, password: string): Promise<string> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await stretch(password, salt, ROUNDS, 32, "sha256"), iv);
  // The browser expects the check tag at the end of the locked bytes.
  const locked = Buffer.concat([cipher.update(data), cipher.final(), cipher.getAuthTag()]);
  const safeName = fileName.replace(/[^\w.-]/g, "_");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Locked backup: ${safeName}</title></head><body style="font-family:system-ui,sans-serif;max-width:28rem;margin:3rem auto;padding:0 1rem">
<h1 style="font-size:1.2rem">Locked backup</h1><p>${safeName}</p>
<form id="f"><input id="p" type="password" placeholder="Password" required style="padding:.6rem;width:100%;box-sizing:border-box"><button style="margin-top:.6rem;padding:.6rem 1.2rem">Unlock and save</button></form><p id="m"></p>
<script>
const b=(t)=>Uint8Array.from(atob(t),(c)=>c.charCodeAt(0));
const salt="${salt.toString("base64")}",iv="${iv.toString("base64")}",data="${locked.toString("base64")}";
document.getElementById("f").onsubmit=async(e)=>{e.preventDefault();const m=document.getElementById("m");m.textContent="Working...";
try{const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(document.getElementById("p").value),"PBKDF2",false,["deriveKey"]);
const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b(salt),iterations:${ROUNDS},hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["decrypt"]);
const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:b(iv)},key,b(data));
const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([plain]));a.download="${safeName}";a.click();m.textContent="Saved.";}
catch{m.textContent="Wrong password, or the file is damaged.";}};
</script></body></html>`;
}

export async function lockedDownload(data: Buffer, fileName: string, password: string): Promise<Response> {
  return new Response(await lockedPage(data, fileName, password), {
    headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${fileName}.locked.html"`, "Cache-Control": "no-store" },
  });
}

/** The password typed in the download form, or null when it is too short. */
export async function formPassword(request: Request): Promise<string | null> {
  const value = String((await request.formData().catch(() => null))?.get("password") ?? "");
  return value.length >= MIN_PASSWORD && value.length <= 200 ? value : null;
}
