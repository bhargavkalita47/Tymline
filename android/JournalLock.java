package app.tymline.planner;

import android.app.*;
import android.content.Intent;
import android.hardware.biometrics.BiometricPrompt;
import android.os.*;
import android.security.keystore.*;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import java.security.KeyStore;
import java.nio.charset.StandardCharsets;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.JSONObject;

// A short Keystore authorization unwraps one entry key. Only that key
// remains available for autosave, and only while the editor is open.
public final class JournalLock {
 private static final String ALIAS="journal.v1";
 private final Main host;
 private CancellationSignal pending;
 private boolean credential,ready;
 private String entry,wrapped;
 private SecretKey session;
 JournalLock(Main host){this.host=host;}

 private static SecretKey master(boolean create)throws Exception{
  KeyStore store=KeyStore.getInstance("AndroidKeyStore");
  store.load(null);
  if(store.containsAlias(ALIAS))return (SecretKey)store.getKey(ALIAS,null);
  if(!create)throw new IllegalStateException();
  KeyGenerator generator=KeyGenerator.getInstance("AES","AndroidKeyStore");
  KeyGenParameterSpec.Builder spec=new KeyGenParameterSpec.Builder(ALIAS,
    KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
    .setKeySize(256).setBlockModes("GCM").setEncryptionPaddings("NoPadding")
    .setUserAuthenticationRequired(true);
  if(Build.VERSION.SDK_INT>=30)spec.setUserAuthenticationParameters(30,
    KeyProperties.AUTH_BIOMETRIC_STRONG|KeyProperties.AUTH_DEVICE_CREDENTIAL);
  else spec.setUserAuthenticationValidityDurationSeconds(30);
  generator.init(spec.build());
  return generator.generateKey();
 }
 private static String encrypt(SecretKey key,String label,byte[] bytes)throws Exception{
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  c.init(Cipher.ENCRYPT_MODE,key);
  c.updateAAD(label.getBytes(StandardCharsets.UTF_8));
  return Base64.encodeToString(c.getIV(),2)+"."+Base64.encodeToString(c.doFinal(bytes),2);
 }
 private static byte[] decrypt(SecretKey key,String label,String data)throws Exception{
  String[] parts=data.split("[.]");
  if(parts.length!=2)throw new IllegalArgumentException();
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  c.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.decode(parts[0],2)));
  c.updateAAD(label.getBytes(StandardCharsets.UTF_8));
  return c.doFinal(Base64.decode(parts[1],2));
 }
 @JavascriptInterface public void authenticate(){
  host.runOnUiThread(()->{
   if(pending!=null||host.page==null)return;
   try{
   KeyguardManager kg=host.getSystemService(KeyguardManager.class);
   pending=new CancellationSignal();
   if(!kg.isDeviceSecure()){complete(false);host.message("Set up a screen lock in Android Settings first");return;}
    if(Build.VERSION.SDK_INT>=30)prompt(pending);
    else{
     Intent i=kg.createConfirmDeviceCredentialIntent("Tymline journal","Verify your screen lock");
     credential=true;
     host.startActivityForResult(i,84);
    }
   }catch(Exception e){complete(false);host.message("Screen lock unavailable");}
  });
 }
 private void prompt(CancellationSignal signal){
  new BiometricPrompt.Builder(host).setTitle("Tymline journal")
   .setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG|
     android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
   .build().authenticate(signal,host.getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){
     if(signal==pending)complete(true);
    }
    public void onAuthenticationError(int code,CharSequence msg){
     if(signal==pending){complete(false);if(code!=5&&code!=10)host.message(msg.toString());}
    }
   });
 }
 void result(boolean ok){if(credential)complete(ok);}
 private synchronized void complete(boolean ok){
  credential=false;
  pending=null;
  if(host.page==null)return;
  ready=ok;
  if(ok)host.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  host.page.evaluateJavascript("window.journalResult && window.journalResult("+ok+")",null);
 }
 @JavascriptInterface public synchronized String begin(String id,String blob){
  if(!ready)return null;
  ready=false;
  try{
   entry=id;
   if(blob.isEmpty()){
    KeyGenerator g=KeyGenerator.getInstance("AES");g.init(256);
    session=g.generateKey();
    wrapped=encrypt(master(true),"key:"+id,session.getEncoded());
    return "";
   }
   JSONObject box=new JSONObject(blob);
   wrapped=box.getString("key");
   session=new SecretKeySpec(decrypt(master(false),"key:"+id,wrapped),"AES");
   return new String(decrypt(session,"note:"+id,box.getString("data")),StandardCharsets.UTF_8);
  }catch(Exception e){end();return null;}
 }
 @JavascriptInterface public synchronized String seal(String id,String value){
  try{
   if(!id.equals(entry)||session==null)return null;
   return new JSONObject().put("key",wrapped).put("data",encrypt(session,"note:"+id,value.getBytes(StandardCharsets.UTF_8))).toString();
  }catch(Exception e){return null;}
 }
 @JavascriptInterface public synchronized void end(){
  session=null;wrapped=null;entry=null;ready=false;
  if(host.page==null)return;
  host.page.post(()->{
   synchronized(this){
    if(session==null&&!ready)host.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
   }
  });
 }
 synchronized void dispose(){
  CancellationSignal old=pending;
  pending=null;credential=false;
  session=null;wrapped=null;entry=null;ready=false;
  if(old!=null)old.cancel();
 }
 synchronized void pause(){
  if(session!=null||ready){
   session=null;wrapped=null;entry=null;ready=false;
   host.page.setVisibility(android.view.View.INVISIBLE);
   host.page.evaluateJavascript("window.hideJournal && window.hideJournal()",r->{
    if(host.page==null)return;
    host.page.postVisualStateCallback(1,new android.webkit.WebView.VisualStateCallback(){
     public void onComplete(long id){if(host.page==null)return;host.page.setVisibility(android.view.View.VISIBLE);end();}
    });
   });
  }
 }
}
