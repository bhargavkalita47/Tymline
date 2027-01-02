package app.tymline.planner;
import android.app.*;
import android.content.*;
import java.time.*;

import org.json.*;
import android.content.Intent;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.graphics.drawable.AnimatedVectorDrawable;
import android.animation.ValueAnimator;
import java.io.*;
public class Main extends Activity {
 // Android runs the three vector rotations independently of JavaScript.
 // Only the small ImageView changes while the WebView prepares its first frame.
 static final class LaunchRings extends ImageView {
  private final AnimatedVectorDrawable motion;
  LaunchRings(Context context){
   super(context);
   motion=(AnimatedVectorDrawable)context.getDrawable(getResources().getIdentifier("launch_motion","drawable",context.getPackageName()));
   setImageDrawable(motion);
   setContentDescription("Opening Tymline");
  }
  @Override public void onVisibilityAggregated(boolean visible){
   super.onVisibilityAggregated(visible);
   if(visible && ValueAnimator.areAnimatorsEnabled())motion.start();
   else motion.stop();
  }
  @Override protected void onDetachedFromWindow(){
   motion.stop();
   super.onDetachedFromWindow();
  }
 }
 static Main visible;
 protected void onResume(){
  super.onResume();
  visible=this;
  if(Alerts.prefs(this).contains("marks"))new Thread(()->Alerts.schedule(Main.this,true)).start();
  sync();
 }
 protected void onPause(){visible=null;vault.pause();super.onPause();}
 void sync(){
  WebView current=page;
  if(current!=null)current.post(()->{if(page==current)current.evaluateJavascript("window.syncRecording && window.syncRecording()",null);});
 }
 public void onRequestPermissionsResult(int req,String[] names,int[] results){
  super.onRequestPermissionsResult(req,names,results);
  if(req==78){
   if(results.length==0||results[0]!=0)message("Notifications are off. You can enable them in Settings.");
   sync();
  }
  if(req==77){
   if(results.length>0&&results[0]==0)Alerts.recording(this);
   else message("Notifications off. Open Tymline to finish recording.");
  }
 }
 public static class Alerts extends BroadcastReceiver{
  static final int flags=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
  static SharedPreferences prefs(Context c){return c.getSharedPreferences("planner",0);}
  static Notification.Builder builder(Context c,String channel){
   NotificationManager n=c.getSystemService(NotificationManager.class);
   n.createNotificationChannel(new NotificationChannel(channel,channel,channel.equals("Recording")?2:3));
   return new Notification.Builder(c,channel).setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
    .setVisibility(Notification.VISIBILITY_PRIVATE)
    .setContentIntent(PendingIntent.getActivity(c,0,new Intent(c,Main.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),flags));
  }
  static void recording(Context c){
   try{updateRecording(c);}catch(RuntimeException e){android.util.Log.w("Tymline","Recording notification unavailable",e);}
  }
  static void updateRecording(Context c){
   SharedPreferences p=prefs(c);
   String id=p.getString("live","");
   NotificationManager n=c.getSystemService(NotificationManager.class);
   if(id.isEmpty()||id.equals(p.getString("stopped",""))){n.cancel(1);return;}
   Intent stop=new Intent(c,Alerts.class).setAction("finish").setData(android.net.Uri.parse("tymline:activity/"+id)).putExtra("id",id);
   try{
    n.notify(1,builder(c,"Recording").setContentTitle("Recording activity")
     .setWhen(p.getLong("since",0)).setUsesChronometer(true).setOngoing(true).setOnlyAlertOnce(true)
     .addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,"Finish activity",PendingIntent.getBroadcast(c,1,stop,flags)).build()).build());
   }catch(SecurityException ignored){}
  }
  static PendingIntent alarm(Context c){
   return PendingIntent.getBroadcast(c,2,new Intent(c,Alerts.class).setAction("remind"),flags);
  }
  static ReminderRule rule(JSONObject e)throws Exception{
   ReminderRule r=new ReminderRule(e.getString("from"),e.optString("until",""),e.getString("unit"),
       e.optInt("step",1),e.getInt("alert"),e.optInt("minute",540));
   JSONObject skipped=e.optJSONObject("paid");
   if(skipped!=null){
    java.util.Iterator<String> keys=skipped.keys();
    while(keys.hasNext())r.excluded.add(LocalDate.parse(keys.next()));
   }
   JSONArray pauses=e.optJSONArray("breaks");
   if(pauses!=null)for(int j=0;j<pauses.length();j++){
    JSONArray span=pauses.getJSONArray(j);
    r.pauses.add(new LocalDate[]{LocalDate.parse(span.getString(0)),LocalDate.parse(span.getString(1))});
   }
   return r;
  }
  static void send(Context c,JSONObject e,LocalDate day,long time)throws Exception{
   String id=e.getString("id");
   String kind=e.optString("kind","Reminder");
   String date=day.format(java.time.format.DateTimeFormatter.ofPattern("EEE, d MMM"));
   String label=kind+" · "+date;
   if(e.optInt("alert",0)==0)label+=" · "+android.text.format.DateFormat.getTimeFormat(c).format(new java.util.Date(time));
   Intent open=new Intent(c,Main.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
     .setData(android.net.Uri.parse("tymline:day/"+day)).putExtra("day",day.toString());
   c.getSystemService(NotificationManager.class).notify(id,2,builder(c,"Reminders")
     .setContentTitle(e.getString("title")).setContentText(label).setWhen(time)
     .setContentIntent(PendingIntent.getActivity(c,2,open,flags)).setAutoCancel(true).build());
  }
  // One wakeup covers simultaneous alerts. Preserve a pending late wakeup on unrelated edits.
  static synchronized void schedule(Context c,boolean fire){
   try{updateSchedule(c,fire);}catch(RuntimeException e){android.util.Log.w("Tymline","Alarm service unavailable",e);}
  }
  static void updateSchedule(Context c,boolean fire){
   AlarmManager am=c.getSystemService(AlarmManager.class);
   SharedPreferences p=prefs(c);
   long now=System.currentTimeMillis(),pending=p.getLong("next",Long.MAX_VALUE),next=Long.MAX_VALUE;
   long after=fire&&pending<=now?Math.max(now-6*3600000L,pending-1):now;
   ZoneId zone=ZoneId.systemDefault();
   JSONArray events;
   try{events=new JSONArray(p.getString("marks","[]"));}catch(Exception ex){return;}
   for(int i=0;i<events.length();i++)try{
    JSONObject e=events.getJSONObject(i);
    if(e.isNull("alert"))continue;
    ReminderRule r=rule(e);
    LocalDate d=r.next(after,zone);
    if(d==null)continue;
    long at=r.at(d,zone);
    if(at<=now){
     try{send(c,e,d,at);}catch(SecurityException ignored){}
     d=r.next(now,zone);
     if(d==null)continue;
     at=r.at(d,zone);
    }
    next=Math.min(next,at);
   }catch(Exception badRow){android.util.Log.w("Tymline","Skipped invalid reminder");}
   p.edit().putLong("next",next).apply();
   if(next==Long.MAX_VALUE){am.cancel(alarm(c));return;}
   if(Build.VERSION.SDK_INT<31||am.canScheduleExactAlarms()){
    try{am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,alarm(c));return;}
    catch(SecurityException ignored){}
   }
   am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,alarm(c));
  }
  public void onReceive(Context c,Intent i){
   String action=i.getAction();
   if("finish".equals(action)){
    SharedPreferences p=prefs(c);
    String id=p.getString("live","");
    if(id.isEmpty()||!id.equals(i.getStringExtra("id"))||id.equals(p.getString("stopped","")))return;
    p.edit().putString("stopped",id).putLong("end",System.currentTimeMillis()).apply();
    recording(c);
    if(visible!=null)visible.sync();
   }else{
    schedule(c,"remind".equals(action));
    if(!"remind".equals(action))recording(c);
   }
  }
 }
 final java.util.concurrent.atomic.AtomicReference<String> destination=new java.util.concurrent.atomic.AtomicReference<>("");
 void readDay(Intent i){
  try{
   String d=i.getStringExtra("day");
   if(d!=null&&d.length()==10)destination.set(LocalDate.parse(d).toString());
  }catch(Exception ignored){}
 }
 protected void onNewIntent(Intent i){super.onNewIntent(i);readDay(i);sync();}
 WebView page;
 JournalLock vault=new JournalLock(this);
 public void onCreate(Bundle b){
  super.onCreate(b);
  if(b==null)readDay(getIntent());
  FrameLayout frame=new FrameLayout(this);
  frame.setBackgroundColor(0xff0d0e12);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   frame.setOnApplyWindowInsetsListener((v,i)->{
    android.graphics.Insets s=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(s.left,s.top,s.right,s.bottom);return WindowInsets.CONSUMED;
   });
  }
  try{page=new WebView(this);}
  catch(RuntimeException|LinkageError error){
   recovery("Update or enable Android System WebView and Chrome, then tap to retry.");
   return;
  }
  page.addJavascriptInterface(vault,"JournalLock");
  page.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
  page.setHapticFeedbackEnabled(true);
  frame.addView(page);
  final WebView initialPage=page;
  // Match the starting window until the actual, drawn WebView is ready.
  final FrameLayout launch=new FrameLayout(this);
  launch.setBackgroundColor(0xff101116);
  launch.addView(new LaunchRings(this),new FrameLayout.LayoutParams(
    FrameLayout.LayoutParams.WRAP_CONTENT,FrameLayout.LayoutParams.WRAP_CONTENT,Gravity.CENTER));
  launch.setClickable(true);
  frame.addView(launch);
  setContentView(frame);
  getWindow().setBackgroundDrawable(null);
  final Runnable failed=()->{
   if(page==initialPage&&launch.getParent()!=null&&!isFinishing()&&!isDestroyed()){
    vault.dispose();
    page=null;
    frame.removeView(initialPage);
    initialPage.destroy();
    recovery("Tymline couldn't open. Tap to retry.");
   }
  };
  // Error recovery only. A successful launch never waits for a timer.
  initialPage.postDelayed(failed,30000);
  page.setBackgroundColor(0xff0d0e12);
  WebSettings prefs=page.getSettings();
  prefs.setJavaScriptEnabled(true);prefs.setDomStorageEnabled(true);
  prefs.setAllowFileAccess(false);prefs.setAllowContentAccess(false);prefs.setBlockNetworkLoads(true);
  // Local page only. File access requires the Android document picker.
  page.addJavascriptInterface(new Object(){
   @JavascriptInterface public void ready(){
    initialPage.post(()->{
     if(page!=initialPage||isDestroyed()||isFinishing())return;
     initialPage.postVisualStateCallback(1,new WebView.VisualStateCallback(){
      public void onComplete(long id){
       if(page!=initialPage||isDestroyed()||isFinishing())return;
       initialPage.removeCallbacks(failed);
       frame.removeView(launch);
      }
     });
    });
   }
   @JavascriptInterface public boolean limitedGraphics(){
    ActivityManager manager=getSystemService(ActivityManager.class);
    return manager!=null&&(manager.isLowRamDevice()||manager.getMemoryClass()<=128);
   }
   @JavascriptInterface public String alertStatus(){
    NotificationManager nm=getSystemService(NotificationManager.class);
    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
     return Alerts.prefs(Main.this).getBoolean("asked",false)?"blocked":"ask";
    NotificationChannel ch=nm.getNotificationChannel("Reminders");
    return nm.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=0)?"ok":"blocked";
   }
   @JavascriptInterface public void requestAlerts(){
    page.post(()->{
     if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
      Alerts.prefs(Main.this).edit().putBoolean("asked",true).apply();
      requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},78);
     }
    });
   }
   @JavascriptInterface public boolean precise(){
    return Build.VERSION.SDK_INT<31||getSystemService(AlarmManager.class).canScheduleExactAlarms();
   }
   @JavascriptInterface public void openTiming(){
    page.post(()->{
     if(Build.VERSION.SDK_INT>=31)try{
      startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
          android.net.Uri.parse("package:"+getPackageName())));
     }catch(Exception ex){message("Open Alarms & reminders in Android settings.");}
    });
   }
   @JavascriptInterface public void openAlerts(){
    page.post(()->{
     try{startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
       .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));}
     catch(Exception ex){message("Open Android settings and allow notifications for Tymline Mobile.");}
    });
   }
   @JavascriptInterface public String requestedDay(){
    return destination.getAndSet("");
   }
   @JavascriptInterface public void refreshAlerts(){
    if(Alerts.prefs(Main.this).getLong("next",Long.MAX_VALUE)<=System.currentTimeMillis())
     new Thread(()->Alerts.schedule(Main.this,true)).start();
   }
   @JavascriptInterface public void permission(){
    page.post(()->{
     if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
      requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},77);
    });
   }
   @JavascriptInterface public long finished(String id){
    SharedPreferences p=Alerts.prefs(Main.this);
    return id.equals(p.getString("stopped",""))?p.getLong("end",0):0;
   }
   @JavascriptInterface public void recording(String id,long start){
    Alerts.prefs(Main.this).edit().putString("live",id).putLong("since",start).apply();
    page.post(()->Alerts.recording(Main.this));
   }
   @JavascriptInterface public void reminders(String marks){
    SharedPreferences p=Alerts.prefs(Main.this);
    if(marks.equals(p.getString("marks","[]")))return;
    p.edit().putString("marks",marks).apply();
    new Thread(()->Alerts.schedule(Main.this,true)).start();
   }
   @JavascriptInterface public void pulse(int kind){
    page.post(()->{
     int effect=HapticFeedbackConstants.VIRTUAL_KEY;
     if(kind==1&&Build.VERSION.SDK_INT>=30)effect=HapticFeedbackConstants.CONFIRM;
     if(kind==2&&Build.VERSION.SDK_INT>=27)effect=HapticFeedbackConstants.CLOCK_TICK;
     if(kind==3&&Build.VERSION.SDK_INT>=30)effect=HapticFeedbackConstants.REJECT;
     if(kind==4&&Build.VERSION.SDK_INT>=34)effect=HapticFeedbackConstants.TOGGLE_ON;
     if(kind==5&&Build.VERSION.SDK_INT>=34)effect=HapticFeedbackConstants.TOGGLE_OFF;
     if(page==null)return;
     if(!page.performHapticFeedback(effect)&&effect!=HapticFeedbackConstants.VIRTUAL_KEY)
      page.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
    });
   }
   @JavascriptInterface public String read(){
    return getSharedPreferences("planner",0).getString("current",null);
   }
   @JavascriptInterface public void store(String data){
    getSharedPreferences("planner",0).edit().putString("current",data).apply();
   }
   @JavascriptInterface public void backup(String data){
    page.post(()->{
     pending=data;
     pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).putExtra(Intent.EXTRA_TITLE,"Tymline-"+System.currentTimeMillis()+".json"),41);
    });
   }
   @JavascriptInterface public void restore(){
    page.post(()->pick(new Intent(Intent.ACTION_OPEN_DOCUMENT),42));
   }
  },"TymlineFeedback");
  page.setWebViewClient(new WebViewClient(){
   @Override public boolean onRenderProcessGone(WebView w,RenderProcessGoneDetail detail){
    if(page==w){
     page=null;
     vault.dispose();
     frame.removeView(w);
     w.destroy();
     if(!isFinishing()&&!isDestroyed())recovery("Tymline stopped displaying the planner. Tap to reopen.");
    }
    return true;
   }
   public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){return true;}
  });
  // Decompress and decode the local bundle away from the UI thread. Keep
  // the existing WebView origin, native bridge and offline restrictions.
  new Thread(()->{
   try(InputStream in=getAssets().open("index.html")){
    byte[] bytes=new byte[in.available()];
    new DataInputStream(in).readFully(bytes);
    String html=new String(bytes,java.nio.charset.StandardCharsets.UTF_8);
    runOnUiThread(()->{
     if(page==initialPage&&!isFinishing()&&!isDestroyed())
      initialPage.loadDataWithBaseURL("https://tymline.invalid/",html,"text/html","UTF-8",null);
    });
   }catch(IOException e){runOnUiThread(failed);}
  },"Tymline-assets").start();
  if(Build.VERSION.SDK_INT>=33)Back33.register(this);
 }
 // Keep the Android 13 callback interface out of classes loaded on older phones.
 private static final class Back33{
  static void register(Main host){
   host.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,host::back);
  }
 }
 void recovery(String text){
  android.widget.Button retry=new android.widget.Button(this);
  retry.setText(text);
  retry.setOnClickListener(v->{v.setEnabled(false);recreate();});
  setContentView(retry);
 }
 String pending;
 void pick(Intent action,int request){
  try{startActivityForResult(action.addCategory(Intent.CATEGORY_OPENABLE).setType("application/json"),request);}
  catch(Exception e){pending=null;message("File picker unavailable");}
 }
 void message(String text){
  runOnUiThread(()->android.widget.Toast.makeText(Main.this,text,android.widget.Toast.LENGTH_SHORT).show());
 }
 protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==84){vault.result(result==RESULT_OK);return;}
  final String snapshot=pending;
  pending=null;
  if(result!=RESULT_OK||data==null||data.getData()==null)return;
  final android.net.Uri uri=data.getData();
  if(!"content".equals(uri.getScheme()))return;
  new Thread(()->{
   try{
    if(request==41){
     if(snapshot==null)throw new IOException();
     try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
      out.write(snapshot.getBytes("UTF-8"));
     }
     message("Backup saved");
    }else if(request==42){
     ByteArrayOutputStream bytes=new ByteArrayOutputStream();
     try(InputStream in=getContentResolver().openInputStream(uri)){
      byte[] buf=new byte[8192];int n;
      while((n=in.read(buf))!=-1){
       if(bytes.size()+n>16777216)throw new IOException();
       bytes.write(buf,0,n);
      }
     }
     final String value=android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);
     runOnUiThread(()->{if(page!=null)page.evaluateJavascript("window.receiveBackup && window.receiveBackup('"+value+"')",null);});
    }
   }catch(Exception e){message(request==41?"Backup failed":"Could not open backup");}
  }).start();
 }
 void back(){if(page==null){finish();return;}page.evaluateJavascript("window.goBack && goBack()",r->{if(!"true".equals(r))moveTaskToBack(true);});}
 public void onBackPressed(){back();}
}
