using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Reflection;
using System.Text.Json;
using System.Security.Cryptography;

namespace Blink;
internal static class Program
{
    internal static readonly string Root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ProjecttLab","BlinkDesktop");
    internal static Stream Resource(string name)=>Assembly.GetExecutingAssembly().GetManifestResourceStream(name)!;
    internal static void Launch(string target)=>Process.Start(new ProcessStartInfo(target){UseShellExecute=true});
    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if(args.Contains("--test"))return Checks.Run();
        bool smoke=args.Contains("--smoke");
        using var mutex=new Mutex(true,smoke?null:@"Local\ProjecttLab.BlinkDesktop.Main",out bool first);
        if(!first){
            if(EventWaitHandle.TryOpenExisting(@"Local\ProjecttLab.BlinkDesktop.Show",out var signal)){using(signal)signal.Set();}
            return 0;
        }
        using var form=new Shell(smoke,args.Contains("--tray"));
        Application.Run(form);
        return smoke&&!form.Passed?1:0;
    }
}

internal sealed class Shell : Form
{
    readonly WebView2 view=new(){Dock=DockStyle.Fill,AllowExternalDrop=false};
    readonly NotifyIcon tray=new(){Text="Blink Desktop"};
    readonly System.Windows.Forms.Timer timer=new(){Interval=60000};
    readonly CancellationTokenSource close=new();
    readonly List<Inbox> accounts=[];
    readonly AccountStore store;
    readonly AlertLog ledger;
    readonly Notifications alerts;
    readonly ToolStripMenuItem sound=new("Ring for new mail");
    readonly ToolStripMenuItem pending=new("Pending emails");
    bool saveFailure;
    readonly string root;
    readonly bool smoke,background;
    readonly EventWaitHandle? signal;
    RegisteredWaitHandle? waiter;
    bool quitting,busy,updating,ready,hideTip;
    public bool Passed {get;private set;}
    Release? release;
    string? installer;
    string updateText="Check for a new Windows version on GitHub.";
    static readonly JsonSerializerOptions json=new(JsonSerializerDefaults.Web);
    static string Home=>"https://app.blink.invalid/index.html";
    public Shell(bool smoke,bool background)
    {
        this.smoke=smoke;this.background=background;
        root=smoke?Path.Combine(Path.GetTempPath(),"BlinkSmoke-"+Guid.NewGuid().ToString("N")):Program.Root;
        Directory.CreateDirectory(root);
        store=new(root);
        ledger=AlertLog.Load(root);
        alerts=new(ledger,OpenAlert,SaveAlerts,smoke?()=>{}:null);
        Text="Blink Desktop";Width=1220;Height=820;MinimumSize=new Size(480,470);
        StartPosition=FormStartPosition.CenterScreen;
        using(var src=Program.Resource("blink.ico")){using var icon=new Icon(src,48,48);Icon=(Icon)icon.Clone();}
        ApplyTrayIcon();
        DpiChanged+=(_,_)=>ApplyTrayIcon();
        tray.ContextMenuStrip=new ContextMenuStrip();
        tray.ContextMenuStrip.Items.Add("Open Blink",null,(_,_)=>Reveal());
        tray.ContextMenuStrip.Items.Add("Refresh inbox",null,async(_,_)=>await Sync());
        pending.Click+=(_,_)=>alerts.Expand();
        pending.Enabled=false;
        tray.ContextMenuStrip.Items.Add(pending);
        sound.Checked=ledger.Sound;
        sound.Click+=(_,_)=>{ledger.Sound=!ledger.Sound;SaveAlerts();};
        tray.ContextMenuStrip.Items.Add(sound);
        tray.ContextMenuStrip.Items.Add("Test / stop 5 sample alerts",null,(_,_)=>alerts.TestPreview());
        tray.ContextMenuStrip.Items.Add("Updates",null,(_,_)=>{Reveal();Send(new{type="openUpdates"});});
        tray.ContextMenuStrip.Items.Add(new ToolStripSeparator());
        tray.ContextMenuStrip.Items.Add("Exit Blink",null,(_,_)=>Quit());
        tray.MouseClick+=(_,e)=>{if(e.Button==MouseButtons.Left)Reveal();};
        tray.BalloonTipClicked+=(_,_)=>Reveal();
        Controls.Add(view);
        if(!smoke){
            signal=new(false,EventResetMode.AutoReset,@"Local\ProjecttLab.BlinkDesktop.Show");
            waiter=ThreadPool.RegisterWaitForSingleObject(signal,(_,_)=>{if(IsHandleCreated&&!IsDisposed)BeginInvoke(new Action(Reveal));},null,-1,false);
        }
        Shown+=async(_,_)=>await Start();
        timer.Tick+=async(_,_)=>await Sync();
        FormClosing+=(_,e)=>{
            if(!smoke&&!quitting&&e.CloseReason==CloseReason.UserClosing&&ready){
                e.Cancel=true;Hide();
                if(!hideTip){hideTip=true;tray.ShowBalloonTip(3000,"Blink is in the tray","Right-click its icon and choose Exit Blink to quit.",ToolTipIcon.Info);}
                return;
            }
            ready=false;close.Cancel();timer.Stop();tray.Visible=false;
        };
        FormClosed+=(_,_)=>{alerts.Dispose();timer.Dispose();tray.Dispose();waiter?.Unregister(null);signal?.Dispose();};
    }
    void ApplyTrayIcon(){
        int px=(int)Math.Round(16d*DeviceDpi/96);
        using var stream=Program.Resource("blink.ico");
        using var i=new Icon(stream,px,px);
        var old=tray.Icon;tray.Icon=(Icon)i.Clone();old?.Dispose();
    }
    void Reveal(){if(IsDisposed)return;Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Activate();}
    void Quit(){quitting=true;Close();}
    void Send(object data){
        if(ready&&!IsDisposed&&!close.IsCancellationRequested)view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(data,json));
    }
    async Task Start()
    {
        try{
            if(!smoke)accounts.AddRange(store.Read().Select(v=>new Inbox(v)));
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(root,"WebView"));
            await view.EnsureCoreWebView2Async(env);
            var web=view.CoreWebView2;
            web.Settings.AreDevToolsEnabled=false;
            web.Settings.AreDefaultContextMenusEnabled=false;
            web.Settings.IsPasswordAutosaveEnabled=false;
            web.Settings.IsGeneralAutofillEnabled=false;
            web.Settings.AreHostObjectsAllowed=false;
            web.Settings.IsWebMessageEnabled=true;
            web.Settings.IsStatusBarEnabled=false;
            web.NavigationStarting+=(_,e)=>e.Cancel=e.Uri!=Home;
            web.NewWindowRequested+=(_,e)=>e.Handled=true;
            web.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
            web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            web.WebResourceRequested+=(_,e)=>{
                if(e.Request.Uri==Home)
                    e.Response=env.CreateWebResourceResponse(Program.Resource("ui.html"),200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                else if(!e.Request.Uri.StartsWith("data:",StringComparison.Ordinal))
                    e.Response=env.CreateWebResourceResponse(null,403,"Blocked","Content-Type: text/plain");
            };
            web.WebMessageReceived+=async(_,e)=>{
                if(e.Source!=Home||close.IsCancellationRequested)return;
                try{await Command(e.TryGetWebMessageAsString());}
                catch(Exception){Send(new{type="notice",text="Could not complete that action. Please try again."});}
            };
            web.Navigate(Home);
            for(int i=0;i<200&&!ready&&!close.IsCancellationRequested;i++)await Task.Delay(100);
            if(!ready&&!close.IsCancellationRequested)throw new InvalidOperationException();
        }catch(Exception e){
            if(close.IsCancellationRequested)return;
            if(smoke)Console.Error.WriteLine(e.GetType().Name);
            else if(e is WebView2RuntimeNotFoundException){
                if(MessageBox.Show("Install Microsoft Edge WebView2 Runtime to use Blink Desktop. Open Microsoft’s download page?","Blink Desktop",MessageBoxButtons.YesNo)==DialogResult.Yes)
                    Program.Launch("https://developer.microsoft.com/microsoft-edge/webview2/");
            }else MessageBox.Show("Blink could not load the local UI or saved account settings. Close any other copy and try again. Your mail is unchanged.","Blink Desktop");
            Quit();
        }
    }
    void Render(bool changed){
        Send(new{type="sync",busy,accounts=accounts.Select(a=>new{address=a.Login.Address,status=a.Status,ready=a.Ready}),
             messages=changed?accounts.SelectMany(a=>a.Items).OrderByDescending(m=>m.At).ToArray():null});
    }
    void SaveAlerts(){
        if(smoke)return;
        sound.Checked=ledger.Sound;
        pending.Enabled=alerts.Count>0;
        pending.Text=$"Pending emails ({alerts.Count})";
        tray.Text=alerts.Count>0?$"Blink Desktop • {alerts.Count} pending":"Blink Desktop";
        Send(new{type="alertStatus",count=alerts.Count,sound=ledger.Sound});
        try{ledger.Save(root);saveFailure=false;}
        catch(Exception){
            if(!saveFailure)Send(new{type="notice",text="Could not save notification history. Check available disk space."});
            saveFailure=true;
        }
    }
    void OpenAlert(Letter m,bool sample){
        Reveal();
        Send(new{type="openLetter",letter=m,sample});
    }
    void Track(IEnumerable<Inbox> updated){
        HashSet<string> added=[];
        foreach(var box in updated.Where(x=>x.Synced)){
            added.UnionWith(ledger.Merge(box.Login.Address,box.Generation,box.Highest,box.Tracked));
        }
        alerts.Reconcile(accounts.SelectMany(x=>x.Tracked),added);
        SaveAlerts();
    }
    async Task Sync()
    {
        if(!ready||busy||smoke||accounts.Count==0)return;
        busy=true;Render(false);
        try{
            await Task.WhenAll(accounts.Select(a=>a.Refresh(close.Token,ledger.For(a.Login.Address))));
            if(!close.IsCancellationRequested)Track(accounts);
        }finally{busy=false;Render(true);}
    }
    async Task Connect()
    {
        if(busy)return;
        using var form=new ConnectForm();
        if(form.ShowDialog(this)!=DialogResult.OK)return;
        if(busy)return;
        var inbox=new Inbox(form.Value);
        busy=true;Render(false);
        try{
            await inbox.Refresh(close.Token,ledger.For(inbox.Login.Address));
            if(!inbox.Ready){Send(new{type="notice",text=inbox.Status});return;}
            var next=accounts.Where(a=>a.Login.Address!=inbox.Login.Address).Append(inbox).ToList();
            store.Save(next.Select(x=>x.Login).ToList());
            accounts.Clear();accounts.AddRange(next);Track([inbox]);
            Send(new{type="connected"});
        } finally {busy=false;Render(true);}
    }
    void Remove(string address){
        var selected=accounts.FirstOrDefault(a=>a.Login.Address==address);
        if(busy||selected==null||MessageBox.Show(this,"Disconnect "+address+" and clear its saved sign-in from Blink Desktop?","Disconnect account",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
        store.Save(accounts.Where(x=>x!=selected).Select(a=>a.Login).ToList());
        accounts.Remove(selected);ledger.Accounts.Remove(address);Track([]);Render(true);
    }
    void UpdateState()=>Send(new{type="update",version=Updates.Current.ToString(3),busy=updating,text=updateText,
        available=release!=null&&release.Version>=Updates.Current?release.Version.ToString(3):null,downloaded=installer!=null});
    async Task Update(string action)
    {
        if(updating)return;
        if(action=="status"){UpdateState();return;}
        updating=true;
        try{
            if(action=="check"){
                release=null;installer=null;updateText="Checking GitHub…";UpdateState();
                release=await Updates.Check(close.Token);
                updateText=release==null?"No Windows release is available yet.":release.Version>Updates.Current?$"Version {release.Version} is ready to download.":release.Version==Updates.Current?"You have the latest version. You can download a fresh installer below.":"This version is newer than the release on GitHub.";
            }
            else if(action=="download"&&release!=null&&release.Version>=Updates.Current){
                installer=null;updateText="Starting download…";UpdateState();
                var progress=new Progress<int>(n=>{if(updating&&installer==null){updateText=$"Downloading installer… {n}%";UpdateState();}});
                installer=await Updates.Download(release,Path.Combine(root,"Updates"),progress,close.Token);
                updateText="Download verified. Install when you are ready to close Blink Desktop.";
            }
            else if(action=="install"&&installer!=null&&release!=null){
                if(MessageBox.Show(this,"Close Blink Desktop and start the verified setup program?","Install Blink Desktop",MessageBoxButtons.OKCancel)!=DialogResult.OK)return;
                if(!Updates.Matches(installer,release)){installer=null;throw new InvalidDataException();}
                Program.Launch(installer);Quit();
            }
        }catch(Exception){updateText="Could not connect to GitHub or verify this release. Please check again.";}
        finally{updating=false;UpdateState();}
    }
    async Task Command(string msg){
        if(msg=="ready"&&!ready){
            ready=true;
            if(smoke){
                string result=await view.CoreWebView2.ExecuteScriptAsync("(()=>{document.getElementById('updates').click();return document.getElementById('dialog').open && !!document.getElementById('checkNow') && !!document.getElementById('manage')})()");
                try{
                    if(result!="true")return;
                    var pane=await view.CoreWebView2.ExecuteScriptAsync("(()=>{document.getElementById('dialog').close();document.getElementById('alerts').click();return !!document.getElementById('previewAlerts')})()");
                    if(pane!="true")return;
                    alerts.TestPreview();
                    if(!alerts.Showing||alerts.Expanded)return;
                    alerts.Toggle();
                    if(!alerts.Expanded)return;
                    alerts.CheckButtons();
                    if(alerts.CurrentKey!="sample@example.com/1/5")return;
                    alerts.Take(true);
                    for(int attempt=0;attempt<30;attempt++){
                        string opened=await view.CoreWebView2.ExecuteScriptAsync("document.getElementById('letter').innerText.includes('Monthly digest')");
                        if(opened=="true"){Passed=true;break;}
                        await Task.Delay(80);
                    }
                }finally{Quit();}
                return;
            }
            tray.Visible=true;Render(true);UpdateState();SaveAlerts();
            if(background&&accounts.Count>0)Hide();
            timer.Start();await Sync();return;
        }
        if(!ready||smoke)return;
        switch(msg){
            case "alerts":alerts.Expand();break;
            case "sampleAlerts":alerts.TestPreview();break;
            case "toggleSound":ledger.Sound=!ledger.Sound;SaveAlerts();break;
            case "connect":await Connect();break;
            case "sync":await Sync();break;
            case "gmail":Program.Launch("https://mail.google.com/");break;
            case "releases":Program.Launch("https://github.com/ProjecttLab/Blink/releases");break;
            case "exit":Quit();break;
            default:
                if(msg.StartsWith("remove:"))Remove(msg[7..]);
                if(msg.StartsWith("update:"))await Update(msg[7..]);
                break;
        }
    }
}
