import React, {useEffect, useState} from 'react';
import {supabase} from './supabase';

const toBytes = value => {
  const base64 = value.replace(/-/g,'+').replace(/_/g,'/') + '='.repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(base64), c=>c.charCodeAt(0));
};

async function callPush(body) {
  const {data,error} = await supabase.functions.invoke('send-push',{body});
  if(error) {
    const detail = await error.context?.json?.().catch(()=>null);
    throw new Error(detail?.error || error.message);
  }
  return data;
}

export default function NotifyButton({role, trackingCode, mobile}) {
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);

  const [enabled,setEnabled] = useState(false);
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  // Is phone par subscription server ko bhejta hai.
  async function register() {
    const {publicKey} = await callPush({action:'key'});
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription()
      || await registration.pushManager.subscribe({
        userVisibleOnly:true, applicationServerKey:toBytes(publicKey)
      });
    await callPush({
      action:'subscribe', role, subscription:subscription.toJSON(),
      tracking_code:trackingCode, mobile
    });
    setEnabled(true);
  }

  // Permission ek dafa mil chuki ho to dobara button dabane ki zaroorat nahi.
  useEffect(()=>{
    if(supported && Notification.permission==='granted') {
      setEnabled(true);
      register().catch(error=>{
        setEnabled(false);
        setStatus('Notification on nahi hui: '+error.message);
      });
    }
  },[role,trackingCode]);

  async function enable() {
    if(!supported) {
      setStatus('Is browser mein notification nahi chalti. iPhone par pehle "Add to Home Screen" karein.');
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      if(await Notification.requestPermission() !== 'granted') {
        setStatus('Permission nahi mili. Browser settings mein notifications Allow karein.');
        return;
      }
      await register();
    } catch(error) {
      setStatus('Notification on nahi hui: '+error.message);
    } finally {
      setBusy(false);
    }
  }

  if(enabled) return <small>🔔 Notifications on hain</small>;

  return (
    <div>
      <button type="button" className="primary" disabled={busy} onClick={enable}>
        {busy ? 'Please wait...' : '🔔 Enable Notifications'}
      </button>
      {status && <p className="notice">{status}</p>}
    </div>
  );
}
