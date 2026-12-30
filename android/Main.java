package app.tymline.planner;
import android.app.Activity;
import android.content.Intent;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
public class Main extends Activity {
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
