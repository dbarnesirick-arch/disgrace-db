/* Disgrace shared web auth. Bump EPOCH only for a planned reauthentication release. */
(() => {
"use strict";
const EPOCH=1, STORAGE="disgrace.auth.session", LOCK="disgrace.auth.session.lock";
const BASE="https://jkldzdkvglprbgalxxqx.supabase.co", KEY="sb_publishable_yQtyXouG1W1IrUMAdPZU1g_niDk-FCf";
let memory=null, stamp="", persistent=true;
try{localStorage.getItem(STORAGE)}catch{persistent=false}
function read(){if(!persistent)return memory;try{const s=JSON.parse(localStorage.getItem(STORAGE)||"null");return s&&s.epoch===EPOCH&&typeof s.stamp==="string"&&typeof s.access==="string"&&typeof s.refresh==="string"&&Number.isFinite(s.expires)?s:null}catch{return null}}
function write(s){memory=s;if(persistent){try{if(s)localStorage.setItem(STORAGE,JSON.stringify(s));else localStorage.removeItem(STORAGE)}catch{persistent=false}}}
function locked(fn){if(persistent&&navigator.locks)return navigator.locks.request(LOCK,fn);if(persistent){persistent=false;memory=null}return fn()}
function convert(a,id){if(!a?.access_token||!a?.refresh_token||!Number.isFinite(Number(a.expires_in)))throw Error("Invalid authentication response.");return {epoch:EPOCH,stamp:id,access:a.access_token,refresh:a.refresh_token,expires:Date.now()+Number(a.expires_in)*1000}}
async function adopt(a){return locked(async()=>{const s=convert(a,crypto.randomUUID());stamp=s.stamp;write(s);return s.access})}
async function get(){return locked(async()=>{const s=read();if(!s||stamp&&stamp!==s.stamp)throw Error("Session changed. Sign in again.");stamp=s.stamp;if(s.expires>Date.now()+90000)return s.access;const r=await fetch(BASE+"/auth/v1/token?grant_type=refresh_token",{method:"POST",cache:"no-store",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:s.refresh})});const a=await r.json().catch(()=>null);if(!r.ok){if([400,401,403].includes(r.status)){write(null);stamp="";throw Error("Session expired or revoked. Sign in again.")}throw Error("Session refresh unavailable. Retry when connected.")}const next=convert(a,s.stamp);write(next);return next.access})}
async function signOut(){return locked(async()=>{const s=read();if(!s||stamp&&s.stamp!==stamp){stamp="";return}write(null);stamp="";if(s){const r=await fetch(BASE+"/auth/v1/logout?scope=local",{method:"POST",cache:"no-store",headers:{apikey:KEY,Authorization:"Bearer "+s.access,"Content-Type":"application/json"},body:"{}"});if(!r.ok)throw Error("Signed out locally; server revocation could not be confirmed.")}})}
window.addEventListener("storage",e=>{if(e.key===STORAGE||e.key===null){const s=read();if((s?.stamp||"")!==stamp)location.reload()}});
window.DisgraceAuth={adopt,get,signOut,hasSession:()=>!!read(),persistent:()=>persistent&&!!navigator.locks};
})();