package app.tymline.planner;
import android.app.*;
import android.content.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import org.json.*;
import android.content.Intent;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
public class Main extends Activity {
 static Main visible;
 protected void onResume(){
  super.onResume();
  visible=this;
  sync();
 }
 protected void onPause(){visible=null;super.onPause();}
 void sync(){
  if(page!=null)page.post(()->page.evaluateJavascript("window.syncRecording && window.syncRecording()",null));
 }
 public void onRequestPermissionsResult(int req,String[] names,int[] results){
  super.onRequestPermissionsResult(req,names,results);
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
  // One inexact wakeup, recalculated from the original local date after each delivery.
  static synchronized void schedule(Context c,boolean fire){
   AlarmManager am=c.getSystemService(AlarmManager.class);
   SharedPreferences p=prefs(c);
   long now=System.currentTimeMillis(),after=fire?p.getLong("next",now):now,next=Long.MAX_VALUE;
   try{
    JSONArray events=new JSONArray(p.getString("marks","[]"));
    for(int i=0;i<events.length();i++){
     JSONObject e=events.getJSONObject(i);
     if(e.isNull("alert"))continue;
     int lead=e.getInt("alert"),step=e.optInt("step",1);
     String unit=e.getString("unit");
     LocalDate base=LocalDate.parse(e.getString("from"));
     LocalDate today=Instant.ofEpochMilli(after).atZone(ZoneId.systemDefault()).toLocalDate().plusDays(lead);
     ChronoUnit u=unit.equals("year")?ChronoUnit.YEARS:unit.equals("month")?ChronoUnit.MONTHS:unit.equals("week")?ChronoUnit.WEEKS:ChronoUnit.DAYS;
     if(step<1)continue;
     long k=unit.equals("once")?0:Math.max(0,u.between(base,today)/step-1);
     JSONObject paid=e.optJSONObject("paid");
     for(int j=0;j<6+(paid==null?0:paid.length());j++,k++){
      LocalDate d=base.plus(k*step,u);
      long at=d.minusDays(lead).atTime(9,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
      if(at>=after&&(paid==null||!paid.has(d.toString()))){
       if(at>now){next=Math.min(next,at);break;}
       if(fire)try{
        c.getSystemService(NotificationManager.class).notify(e.getString("id"),2,builder(c,"Reminders").setContentTitle(e.getString("title")).setContentText(d.toString()).setAutoCancel(true).build());
       }catch(SecurityException ignored){}
      }
      if(unit.equals("once"))break;
     }
    }
   }catch(Exception ignored){}
   p.edit().putLong("next",next).apply();
   if(next==Long.MAX_VALUE)am.cancel(alarm(c));
   else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,alarm(c));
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
 WebView page;
 public void onCreate(Bundle b){
  super.onCreate(b);
  FrameLayout frame=new FrameLayout(this);
  frame.setBackgroundColor(0xff0d0e12);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   frame.setOnApplyWindowInsetsListener((v,i)->{
    android.graphics.Insets s=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(s.left,s.top,s.right,s.bottom);return WindowInsets.CONSUMED;
   });
  }
  page=new WebView(this);
  page.setHapticFeedbackEnabled(true);
  frame.addView(page);setContentView(frame);
  page.setBackgroundColor(0xff0d0e12);
  WebSettings prefs=page.getSettings();
  prefs.setJavaScriptEnabled(true);prefs.setDomStorageEnabled(true);
  prefs.setAllowFileAccess(false);prefs.setAllowContentAccess(false);prefs.setBlockNetworkLoads(true);
  // Local page only. File access requires the Android document picker.
  page.addJavascriptInterface(new Object(){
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
    new Thread(()->Alerts.schedule(Main.this,false)).start();
   }
   @JavascriptInterface public void pulse(int kind){
    page.post(()->{
     int effect=HapticFeedbackConstants.VIRTUAL_KEY;
     if(kind==1&&Build.VERSION.SDK_INT>=30)effect=HapticFeedbackConstants.CONFIRM;
     if(kind==2&&Build.VERSION.SDK_INT>=27)effect=HapticFeedbackConstants.CLOCK_TICK;
     if(kind==3&&Build.VERSION.SDK_INT>=30)effect=HapticFeedbackConstants.REJECT;
     if(kind==4&&Build.VERSION.SDK_INT>=34)effect=HapticFeedbackConstants.TOGGLE_ON;
     if(kind==5&&Build.VERSION.SDK_INT>=34)effect=HapticFeedbackConstants.TOGGLE_OFF;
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
   public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){return true;}
  });
  try(InputStream in=getAssets().open("index.html")){
   ByteArrayOutputStream out=new ByteArrayOutputStream();
   byte[] buf=new byte[8192];int n;
   while((n=in.read(buf))!=-1)out.write(buf,0,n);
   page.loadDataWithBaseURL("https://tymline.invalid/",out.toString("UTF-8"),"text/html","UTF-8",null);
  }catch(IOException e){throw new RuntimeException(e);}
  if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,()->back());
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
     page.post(()->page.evaluateJavascript("window.receiveBackup && window.receiveBackup('"+value+"')",null));
    }
   }catch(Exception e){message(request==41?"Backup failed":"Could not open backup");}
  }).start();
 }
 void back(){page.evaluateJavascript("window.goBack && goBack()",r->{if(!"true".equals(r))moveTaskToBack(true);});}
 public void onBackPressed(){back();}
}
